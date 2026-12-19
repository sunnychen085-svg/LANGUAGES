import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { addDays, diffDays, getTodayKey, sanitizeId } from '../lib/dates';
import { calculateSm2Update, isCardDue, type SrsQuality } from '../lib/srs';
import { DEFAULT_CAT_AVATAR_URL } from '../data/languages';
import type {
  ActivityMetricKey,
  AiCorrectionHistoryItem,
  CefrLevel,
  DailyStudyLog,
  LanguageCode,
  NativeLanguageCode,
  SavedVideoTranscript,
  SrsCard,
  UserProfile,
  VideoKaraokeResult,
  VocabularyItem,
} from '../types/learning';

const GUEST_STORAGE_KEY = 'fluentis_guest_state_v1';
const THEME_STORAGE_KEY = 'fluentis_theme_v1';
const IMPORTED_VOCAB_STORAGE_KEY = 'fluentis_imported_vocab_v1';

interface LearningContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  authError: string | null;
  profile: UserProfile;
  srsCards: SrsCard[];
  dueCards: SrsCard[];
  importedVocab: VocabularyItem[];
  dailyLogs: Record<string, DailyStudyLog>;
  aiHistory: AiCorrectionHistoryItem[];
  videoTranscripts: SavedVideoTranscript[];
  todayLog: DailyStudyLog;
  toastMessage: string | null;
  showReminderBanner: boolean;
  dismissReminderBanner: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  toggleTheme: () => void;
  updatePreferences: (
    patch: Partial<
      Pick<
        UserProfile,
        | 'displayName'
        | 'photoURL'
        | 'activeLanguage'
        | 'nativeLanguage'
        | 'targetLevel'
        | 'dailyGoalMinutes'
        | 'reminderEnabled'
        | 'reminderTime'
        | 'theme'
      >
    >
  ) => Promise<void>;
  addSrsCard: (card: {
    itemId: string;
    language: LanguageCode;
    category: SrsCard['category'];
    level: CefrLevel;
    front: string;
    back: string;
    example: string;
  }) => Promise<boolean>;
  addSrsCardsBatch: (
    cards: {
      itemId: string;
      language: LanguageCode;
      category: SrsCard['category'];
      level: CefrLevel;
      front: string;
      back: string;
      example: string;
    }[]
  ) => Promise<number>;
  addImportedVocab: (items: VocabularyItem[]) => number;
  clearImportedVocab: (language: LanguageCode) => void;
  reviewSrsCard: (cardId: string, quality: SrsQuality) => Promise<void>;
  removeSrsCard: (cardId: string) => Promise<void>;
  recordActivity: (params: {
    metric: ActivityMetricKey;
    minutes?: number;
    xp?: number;
    language?: LanguageCode;
  }) => Promise<void>;
  saveAiCorrection: (entry: {
    language: LanguageCode;
    sourceType: 'writing' | 'speaking';
    originalText: string;
    correctedText: string;
    errorCount: number;
    estimatedLevel: CefrLevel;
    summary: string;
  }) => Promise<void>;
  deleteAiCorrection: (id: string) => Promise<void>;
  saveVideoTranscript: (entry: {
    fileName: string;
    mediaKind: 'video' | 'audio';
    durationSec: number;
    targetLanguage: LanguageCode;
    nativeLanguage: NativeLanguageCode;
    result: VideoKaraokeResult;
  }) => Promise<SavedVideoTranscript>;
  deleteVideoTranscript: (id: string) => Promise<void>;
  applyRestoredState: (restored: {
    profile: UserProfile;
    srsCards: SrsCard[];
    dailyLogs: Record<string, DailyStudyLog>;
    aiHistory: AiCorrectionHistoryItem[];
    videoTranscripts: SavedVideoTranscript[];
    importedVocab: VocabularyItem[];
  }) => void;
  notify: (msg: string) => void;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function createDefaultGuestProfile(): UserProfile {
  return {
    uid: 'guest',
    displayName: 'Mèo Học Giỏi',
    email: '',
    photoURL: DEFAULT_CAT_AVATAR_URL,
    activeLanguage: 'en',
    nativeLanguage: 'vi',
    targetLevel: 'B1',
    dailyGoalMinutes: 20,
    reminderEnabled: true,
    reminderTime: '20:00',
    theme: getInitialTheme(),
    currentStreak: 0,
    longestStreak: 0,
    lastStudyDate: '',
    totalXp: 0,
    totalMinutes: 0,
  };
}

function createStarterGuestCards(): SrsCard[] {
  const today = getTodayKey();
  return [
    {
      id: 'en_col_a1_make_mistake',
      userId: 'guest',
      itemId: 'en_col_a1_make_mistake',
      language: 'en',
      category: 'collocation',
      level: 'A1',
      front: 'make a mistake',
      back: 'mắc lỗi, phạm sai lầm (không dùng "do a mistake")',
      example: 'Do not be afraid to make a mistake when speaking a new language.',
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      status: 'new',
      nextReviewDate: today,
      lastReviewedDate: '',
    },
    {
      id: 'en_voc_b1_consistent',
      userId: 'guest',
      itemId: 'en_voc_b1_consistent',
      language: 'en',
      category: 'vocabulary',
      level: 'B1',
      front: 'consistent /kənˈsɪs.tənt/',
      back: 'nhất quán, kiên trì đều đặn (adj)',
      example: 'Fifteen minutes of consistent practice beats cramming once a week.',
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      status: 'new',
      nextReviewDate: today,
      lastReviewedDate: '',
    },
    {
      id: 'en_gr_b1_present_perfect',
      userId: 'guest',
      itemId: 'en_gr_b1_present_perfect',
      language: 'en',
      category: 'grammar',
      level: 'B1',
      front: 'Present Perfect: S + have/has + V3/ed',
      back: 'Thì Hiện tại hoàn thành — nối quá khứ với hiện tại (since / for / already)',
      example: 'We have completed twelve speaking sessions since October.',
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      status: 'new',
      nextReviewDate: today,
      lastReviewedDate: '',
    },
  ];
}

function createEmptyDailyLog(userId: string, date: string, language: LanguageCode): DailyStudyLog {
  return {
    userId,
    date,
    language,
    minutesStudied: 0,
    xpEarned: 0,
    cardsReviewed: 0,
    grammarDone: 0,
    vocabDone: 0,
    collocationDone: 0,
    listeningDone: 0,
    speakingDone: 0,
    aiChecksDone: 0,
  };
}

function loadGuestState(): {
  profile: UserProfile;
  srsCards: SrsCard[];
  dailyLogs: Record<string, DailyStudyLog>;
  aiHistory: AiCorrectionHistoryItem[];
  videoTranscripts: SavedVideoTranscript[];
} {
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        profile: { ...createDefaultGuestProfile(), ...(parsed.profile || {}), nativeLanguage: 'vi' },
        srsCards: Array.isArray(parsed.srsCards) ? parsed.srsCards : createStarterGuestCards(),
        dailyLogs: parsed.dailyLogs && typeof parsed.dailyLogs === 'object' ? parsed.dailyLogs : {},
        aiHistory: Array.isArray(parsed.aiHistory) ? parsed.aiHistory : [],
        videoTranscripts: Array.isArray(parsed.videoTranscripts) ? parsed.videoTranscripts : [],
      };
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return {
    profile: createDefaultGuestProfile(),
    srsCards: createStarterGuestCards(),
    dailyLogs: {},
    aiHistory: [],
    videoTranscripts: [],
  };
}

const LearningContext = createContext<LearningContextValue | null>(null);

export function LearningProvider({ children }: { children: React.ReactNode }) {
  const initialGuest = useMemo(() => loadGuestState(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile>(initialGuest.profile);
  const [srsCards, setSrsCards] = useState<SrsCard[]>(initialGuest.srsCards);
  const [importedVocab, setImportedVocab] = useState<VocabularyItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(IMPORTED_VOCAB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as VocabularyItem[];
      }
    } catch {
      // ignore corrupt storage
    }
    return [];
  });
  const [dailyLogs, setDailyLogs] = useState<Record<string, DailyStudyLog>>(initialGuest.dailyLogs);
  const [aiHistory, setAiHistory] = useState<AiCorrectionHistoryItem[]>(initialGuest.aiHistory);
  const [videoTranscripts, setVideoTranscripts] = useState<SavedVideoTranscript[]>(
    initialGuest.videoTranscripts
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showReminderBanner, setShowReminderBanner] = useState(false);
  const [dismissedReminderDate, setDismissedReminderDate] = useState<string>('');

  const persistedLogDatesRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const lastNotifiedMinuteRef = useRef<string>('');

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, profile.theme);
  }, [profile.theme]);

  // Persist guest state to localStorage when signed out
  useEffect(() => {
    if (authReady && !user) {
      try {
        window.localStorage.setItem(
          GUEST_STORAGE_KEY,
          JSON.stringify({ profile, srsCards, dailyLogs, aiHistory, videoTranscripts })
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [authReady, user, profile, srsCards, dailyLogs, aiHistory, videoTranscripts]);

  // Listen to Firebase Auth state & load Firestore data once authenticated
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        persistedLogDatesRef.current = new Set();
        const guest = loadGuestState();
        setProfile(guest.profile);
        setSrsCards(guest.srsCards);
        setDailyLogs(guest.dailyLogs);
        setAiHistory(guest.aiHistory);
        setVideoTranscripts(guest.videoTranscripts);
        return;
      }

      setLoadingData(true);
      const uid = firebaseUser.uid;
      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);

        let loadedProfile: UserProfile;
        if (!userSnap.exists()) {
          const initialTheme = getInitialTheme();
          loadedProfile = {
            uid,
            displayName: (firebaseUser.displayName || 'Mèo Học Giỏi').slice(0, 100),
            email: (firebaseUser.email || '').slice(0, 200),
            photoURL: (firebaseUser.photoURL || DEFAULT_CAT_AVATAR_URL).slice(0, 500),
            activeLanguage: 'en',
            nativeLanguage: 'vi',
            targetLevel: 'B1',
            dailyGoalMinutes: 20,
            reminderEnabled: true,
            reminderTime: '20:00',
            theme: initialTheme,
            currentStreak: 0,
            longestStreak: 0,
            lastStudyDate: '',
            totalXp: 0,
            totalMinutes: 0,
          };
          try {
            await setDoc(userRef, {
              ...loadedProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
          }
        } else {
          const d = userSnap.data();
          loadedProfile = {
            uid,
            displayName: String(d.displayName || firebaseUser.displayName || 'Mèo Học Giỏi'),
            email: String(d.email || firebaseUser.email || ''),
            photoURL: String(d.photoURL || firebaseUser.photoURL || DEFAULT_CAT_AVATAR_URL),
            activeLanguage: (d.activeLanguage as LanguageCode) || 'en',
            nativeLanguage: 'vi',
            targetLevel: (d.targetLevel as CefrLevel) || 'B1',
            dailyGoalMinutes: Number(d.dailyGoalMinutes) || 20,
            reminderEnabled: Boolean(d.reminderEnabled),
            reminderTime: String(d.reminderTime || '20:00'),
            theme: d.theme === 'dark' ? 'dark' : 'light',
            currentStreak: Number(d.currentStreak) || 0,
            longestStreak: Number(d.longestStreak) || 0,
            lastStudyDate: String(d.lastStudyDate || ''),
            totalXp: Number(d.totalXp) || 0,
            totalMinutes: Number(d.totalMinutes) || 0,
          };
          if (d.nativeLanguage && d.nativeLanguage !== 'vi') {
            void updateDoc(userRef, {
              nativeLanguage: 'vi',
              updatedAt: serverTimestamp(),
            }).catch(() => {
              // ignore background cleanup failure
            });
          }
        }

        // Reset streak visually if user missed yesterday
        const today = getTodayKey();
        if (loadedProfile.lastStudyDate && diffDays(loadedProfile.lastStudyDate, today) > 1) {
          loadedProfile.currentStreak = 0;
        }
        setProfile(loadedProfile);

        // Fetch user's SRS cards (bounded, scoped)
        const srsPath = `users/${uid}/srsCards`;
        try {
          const srsSnap = await getDocs(
            query(collection(db, srsPath), where('userId', '==', uid), limit(250))
          );
          const cards: SrsCard[] = srsSnap.docs.map((docSnap) => {
            const c = docSnap.data();
            return {
              id: docSnap.id,
              userId: uid,
              itemId: String(c.itemId || docSnap.id),
              language: (c.language as LanguageCode) || 'en',
              category: (c.category as SrsCard['category']) || 'vocabulary',
              level: (c.level as CefrLevel) || 'B1',
              front: String(c.front || ''),
              back: String(c.back || ''),
              example: String(c.example || ''),
              easeFactor: Number(c.easeFactor) || 2.5,
              interval: Number(c.interval) || 0,
              repetitions: Number(c.repetitions) || 0,
              status: (c.status as SrsCard['status']) || 'new',
              nextReviewDate: String(c.nextReviewDate || today),
              lastReviewedDate: String(c.lastReviewedDate || ''),
            };
          });
          setSrsCards(cards);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, srsPath);
        }

        // Fetch user's daily logs (last 90 active days)
        const logsPath = `users/${uid}/dailyLogs`;
        try {
          const logsSnap = await getDocs(
            query(collection(db, logsPath), where('userId', '==', uid), limit(90))
          );
          const logsMap: Record<string, DailyStudyLog> = {};
          const persistedSet = new Set<string>();
          logsSnap.docs.forEach((docSnap) => {
            const l = docSnap.data();
            const dateKey = String(l.date || docSnap.id);
            persistedSet.add(dateKey);
            logsMap[dateKey] = {
              userId: uid,
              date: dateKey,
              language: (l.language as LanguageCode) || 'en',
              minutesStudied: Number(l.minutesStudied) || 0,
              xpEarned: Number(l.xpEarned) || 0,
              cardsReviewed: Number(l.cardsReviewed) || 0,
              grammarDone: Number(l.grammarDone) || 0,
              vocabDone: Number(l.vocabDone) || 0,
              collocationDone: Number(l.collocationDone) || 0,
              listeningDone: Number(l.listeningDone) || 0,
              speakingDone: Number(l.speakingDone) || 0,
              aiChecksDone: Number(l.aiChecksDone) || 0,
            };
          });
          persistedLogDatesRef.current = persistedSet;
          setDailyLogs(logsMap);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, logsPath);
        }

        // Fetch recent AI corrections
        const corrPath = `users/${uid}/aiCorrections`;
        try {
          const corrSnap = await getDocs(
            query(collection(db, corrPath), where('userId', '==', uid), limit(30))
          );
          const items: AiCorrectionHistoryItem[] = corrSnap.docs
            .map((docSnap) => {
              const c = docSnap.data();
              const ts = c.createdAt?.toMillis ? c.createdAt.toMillis() : Date.now();
              return {
                id: docSnap.id,
                userId: uid,
                language: (c.language as LanguageCode) || 'en',
                sourceType: (c.sourceType === 'speaking' ? 'speaking' : 'writing') as
                  | 'writing'
                  | 'speaking',
                originalText: String(c.originalText || ''),
                correctedText: String(c.correctedText || ''),
                errorCount: Number(c.errorCount) || 0,
                estimatedLevel: (c.estimatedLevel as CefrLevel) || 'B1',
                summary: String(c.summary || ''),
                createdAtMs: ts,
              };
            })
            .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
          setAiHistory(items);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, corrPath);
        }

        // Fetch saved Video Karaoke transcripts (bounded to 30 most recent)
        const vidPath = `users/${uid}/videoTranscripts`;
        try {
          const vidSnap = await getDocs(
            query(collection(db, vidPath), where('userId', '==', uid), limit(30))
          );
          const savedList: SavedVideoTranscript[] = vidSnap.docs
            .map((docSnap) => {
              const v = docSnap.data();
              const ts = v.createdAt?.toMillis ? v.createdAt.toMillis() : Date.now();
              return {
                id: docSnap.id,
                userId: uid,
                fileName: String(v.fileName || ''),
                mediaKind: (v.mediaKind === 'audio' ? 'audio' : 'video') as 'video' | 'audio',
                durationSec: Number(v.durationSec) || 0,
                targetLanguage: (v.targetLanguage as LanguageCode) || 'en',
                nativeLanguage: (v.nativeLanguage as NativeLanguageCode) || 'vi',
                title: String(v.title || 'Bản chép lời Video Karaoke'),
                detectedLanguage: String(v.detectedLanguage || ''),
                phoneticSystem: String(v.phoneticSystem || ''),
                summary: String(v.summary || ''),
                segments: Array.isArray(v.segments) ? v.segments : [],
                keyVocab: Array.isArray(v.keyVocab) ? v.keyVocab : [],
                createdAtMs: ts,
              };
            })
            .sort((a, b) => b.createdAtMs - a.createdAtMs);
          setVideoTranscripts(savedList);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, vidPath);
        }
      } catch (err) {
        console.error('Error loading user learning data:', err);
        setAuthError('Không thể đồng bộ dữ liệu Firestore. Vui lòng thử tải lại.');
      } finally {
        setLoadingData(false);
      }
    });

    return () => unsub();
  }, []);

  const todayKey = getTodayKey();
  const todayLog = useMemo(
    () => dailyLogs[todayKey] || createEmptyDailyLog(user?.uid || 'guest', todayKey, profile.activeLanguage),
    [dailyLogs, todayKey, user, profile.activeLanguage]
  );

  // Daily study reminder scheduler
  useEffect(() => {
    const checkReminder = () => {
      if (!profile.reminderEnabled) {
        setShowReminderBanner(false);
        return;
      }
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentHHMM = `${hh}:${mm}`;
      const goalMet = todayLog.minutesStudied >= profile.dailyGoalMinutes;

      if (goalMet) {
        setShowReminderBanner(false);
        return;
      }

      if (currentHHMM >= profile.reminderTime && dismissedReminderDate !== todayKey) {
        setShowReminderBanner(true);
      }

      if (currentHHMM === profile.reminderTime && lastNotifiedMinuteRef.current !== `${todayKey}_${currentHHMM}`) {
        lastNotifiedMinuteRef.current = `${todayKey}_${currentHHMM}`;
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          new Notification('Fluentis — Đến giờ học hôm nay!', {
            body: `Còn ${Math.max(1, profile.dailyGoalMinutes - todayLog.minutesStudied)} phút nữa để hoàn thành mục tiêu và giữ chuỗi streak của bạn.`,
          });
        }
      }
    };

    checkReminder();
    const timer = window.setInterval(checkReminder, 30000);
    return () => window.clearInterval(timer);
  }, [profile.reminderEnabled, profile.reminderTime, profile.dailyGoalMinutes, todayLog.minutesStudied, todayKey, dismissedReminderDate]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Đăng nhập thành công! Tiến độ học tập của bạn đang được đồng bộ.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Không thể đăng nhập bằng Google. Vui lòng cho phép popup và thử lại.');
      }
    }
  }, [notify]);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      notify('Đã đăng xuất tài khoản.');
    } catch {
      notify('Không thể đăng xuất lúc này.');
    }
  }, [notify]);

  const updatePreferences = useCallback(
    async (
      patch: Partial<
        Pick<
          UserProfile,
          | 'displayName'
          | 'photoURL'
          | 'activeLanguage'
          | 'nativeLanguage'
          | 'targetLevel'
          | 'dailyGoalMinutes'
          | 'reminderEnabled'
          | 'reminderTime'
          | 'theme'
        >
      >
    ) => {
      const clampedPatch = { ...patch };
      if (clampedPatch.displayName !== undefined) {
        const trimmed = clampedPatch.displayName.trim().slice(0, 60);
        if (!trimmed) {
          delete clampedPatch.displayName;
        } else {
          clampedPatch.displayName = trimmed;
        }
      }
      if (clampedPatch.photoURL !== undefined) {
        clampedPatch.photoURL = clampedPatch.photoURL.trim().slice(0, 500);
      }
      if (clampedPatch.dailyGoalMinutes !== undefined) {
        clampedPatch.dailyGoalMinutes = Math.max(5, Math.min(180, Math.round(clampedPatch.dailyGoalMinutes)));
      }
      if (clampedPatch.reminderTime !== undefined && !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(clampedPatch.reminderTime)) {
        delete clampedPatch.reminderTime;
      }

      if (clampedPatch.nativeLanguage !== undefined) {
        clampedPatch.nativeLanguage = 'vi';
      }

      setProfile((prev) => ({ ...prev, ...clampedPatch, nativeLanguage: 'vi' }));

      if (user) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            ...clampedPatch,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: 'light' | 'dark' = profile.theme === 'dark' ? 'light' : 'dark';
    void updatePreferences({ theme: nextTheme });
  }, [profile.theme, updatePreferences]);

  const recordActivity = useCallback(
    async ({
      metric,
      minutes = 2,
      xp = 15,
      language,
    }: {
      metric: ActivityMetricKey;
      minutes?: number;
      xp?: number;
      language?: LanguageCode;
    }) => {
      const today = getTodayKey();
      const lang = language || profile.activeLanguage;
      const uid = user?.uid || 'guest';

      const prevLog = dailyLogs[today] || createEmptyDailyLog(uid, today, lang);
      const nextLog: DailyStudyLog = {
        ...prevLog,
        userId: uid,
        date: today,
        language: lang,
        minutesStudied: Math.min(1440, prevLog.minutesStudied + minutes),
        xpEarned: Math.min(50000, prevLog.xpEarned + xp),
        [metric]: Math.min(500, (prevLog[metric] || 0) + 1),
      };

      setDailyLogs((prev) => ({ ...prev, [today]: nextLog }));

      // Compute updated streak
      let nextStreak = profile.currentStreak;
      if (profile.lastStudyDate === today) {
        nextStreak = Math.max(1, profile.currentStreak);
      } else if (profile.lastStudyDate && diffDays(profile.lastStudyDate, today) === 1) {
        nextStreak = profile.currentStreak + 1;
      } else {
        nextStreak = 1;
      }
      const nextLongest = Math.max(profile.longestStreak, nextStreak);
      const nextTotalXp = Math.min(10000000, profile.totalXp + xp);
      const nextTotalMinutes = Math.min(1000000, profile.totalMinutes + minutes);

      setProfile((prev) => ({
        ...prev,
        currentStreak: nextStreak,
        longestStreak: nextLongest,
        lastStudyDate: today,
        totalXp: nextTotalXp,
        totalMinutes: nextTotalMinutes,
      }));

      if (user) {
        const logPath = `users/${user.uid}/dailyLogs/${today}`;
        const logRef = doc(db, 'users', user.uid, 'dailyLogs', today);
        try {
          if (persistedLogDatesRef.current.has(today)) {
            await updateDoc(logRef, {
              language: nextLog.language,
              minutesStudied: nextLog.minutesStudied,
              xpEarned: nextLog.xpEarned,
              cardsReviewed: nextLog.cardsReviewed,
              grammarDone: nextLog.grammarDone,
              vocabDone: nextLog.vocabDone,
              collocationDone: nextLog.collocationDone,
              listeningDone: nextLog.listeningDone,
              speakingDone: nextLog.speakingDone,
              aiChecksDone: nextLog.aiChecksDone,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(logRef, {
              ...nextLog,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            persistedLogDatesRef.current.add(today);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, logPath);
        }

        const profilePath = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            currentStreak: nextStreak,
            longestStreak: nextLongest,
            lastStudyDate: today,
            totalXp: nextTotalXp,
            totalMinutes: nextTotalMinutes,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, profilePath);
        }
      }
    },
    [dailyLogs, profile, user]
  );

  const addSrsCard = useCallback(
    async (input: {
      itemId: string;
      language: LanguageCode;
      category: SrsCard['category'];
      level: CefrLevel;
      front: string;
      back: string;
      example: string;
    }): Promise<boolean> => {
      const cardId = sanitizeId(input.itemId);
      if (srsCards.some((c) => c.id === cardId || c.itemId === cardId)) {
        notify('Mục này đã có trong bộ thẻ Spaced Repetition của bạn.');
        return false;
      }

      const today = getTodayKey();
      const uid = user?.uid || 'guest';
      const newCard: SrsCard = {
        id: cardId,
        userId: uid,
        itemId: cardId,
        language: input.language,
        category: input.category,
        level: input.level,
        front: input.front.trim().slice(0, 300),
        back: input.back.trim().slice(0, 600),
        example: input.example.trim().slice(0, 500),
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        status: 'new',
        nextReviewDate: today,
        lastReviewedDate: '',
      };

      setSrsCards((prev) => [newCard, ...prev]);
      notify('Đã thêm vào hàng đợi ôn tập Spaced Repetition.');

      if (user) {
        const path = `users/${user.uid}/srsCards/${cardId}`;
        try {
          const { id: _ignore, ...docPayload } = newCard;
          await setDoc(doc(db, 'users', user.uid, 'srsCards', cardId), {
            ...docPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
      return true;
    },
    [srsCards, user, notify]
  );

  const addSrsCardsBatch = useCallback(
    async (
      inputs: {
        itemId: string;
        language: LanguageCode;
        category: SrsCard['category'];
        level: CefrLevel;
        front: string;
        back: string;
        example: string;
      }[]
    ): Promise<number> => {
      const existingIds = new Set(srsCards.map((c) => c.id));
      const today = getTodayKey();
      const uid = user?.uid || 'guest';
      const toCreate: SrsCard[] = [];

      for (const input of inputs) {
        const cardId = sanitizeId(input.itemId);
        if (existingIds.has(cardId)) continue;
        existingIds.add(cardId);
        toCreate.push({
          id: cardId,
          userId: uid,
          itemId: cardId,
          language: input.language,
          category: input.category,
          level: input.level,
          front: input.front.trim().slice(0, 300),
          back: input.back.trim().slice(0, 600),
          example: input.example.trim().slice(0, 500),
          easeFactor: 2.5,
          interval: 0,
          repetitions: 0,
          status: 'new',
          nextReviewDate: today,
          lastReviewedDate: '',
        });
      }

      if (toCreate.length === 0) {
        notify('Tất cả từ đã chọn đều đã có trong bộ thẻ SRS.');
        return 0;
      }

      setSrsCards((prev) => [...toCreate, ...prev]);

      if (user) {
        const batchPath = `users/${user.uid}/srsCards`;
        try {
          const batch = writeBatch(db);
          for (const card of toCreate) {
            const { id: _ignore, ...docPayload } = card;
            batch.set(doc(db, 'users', user.uid, 'srsCards', card.id), {
              ...docPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, batchPath);
        }
      }

      notify(`Đã thêm ${toCreate.length} thẻ mới vào hàng đợi Spaced Repetition.`);
      return toCreate.length;
    },
    [srsCards, user, notify]
  );

  const addImportedVocab = useCallback((items: VocabularyItem[]): number => {
    let addedCount = 0;
    setImportedVocab((prev) => {
      const existingKeys = new Set(
        prev.map((v) => `${v.language}::${v.word.trim().toLowerCase()}`)
      );
      const uniqueNew = items.filter((item) => {
        const key = `${item.language}::${item.word.trim().toLowerCase()}`;
        if (existingKeys.has(key)) return false;
        existingKeys.add(key);
        return true;
      });
      addedCount = uniqueNew.length;
      const merged = [...uniqueNew, ...prev].slice(0, 500);
      try {
        window.localStorage.setItem(IMPORTED_VOCAB_STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore storage quota
      }
      return merged;
    });
    return addedCount;
  }, []);

  const clearImportedVocab = useCallback(
    (language: LanguageCode) => {
      setImportedVocab((prev) => {
        const filtered = prev.filter((item) => item.language !== language);
        try {
          window.localStorage.setItem(IMPORTED_VOCAB_STORAGE_KEY, JSON.stringify(filtered));
        } catch {
          // ignore
        }
        return filtered;
      });
      notify('Đã xóa danh sách từ nhập thêm của ngôn ngữ hiện tại.');
    },
    [notify]
  );

  const reviewSrsCard = useCallback(
    async (cardId: string, quality: SrsQuality) => {
      const card = srsCards.find((c) => c.id === cardId);
      if (!card) return;

      const sm2 = calculateSm2Update(card, quality);
      setSrsCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...sm2 } : c)));

      if (user) {
        const path = `users/${user.uid}/srsCards/${cardId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'srsCards', cardId), {
            ...sm2,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }

      await recordActivity({
        metric: 'cardsReviewed',
        minutes: 1,
        xp: quality === 1 ? 5 : 10,
        language: card.language,
      });
    },
    [srsCards, user, recordActivity]
  );

  const removeSrsCard = useCallback(
    async (cardId: string) => {
      setSrsCards((prev) => prev.filter((c) => c.id !== cardId));
      notify('Đã xóa thẻ khỏi bộ ôn tập.');
      if (user) {
        const path = `users/${user.uid}/srsCards/${cardId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'srsCards', cardId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
    },
    [user, notify]
  );

  const saveAiCorrection = useCallback(
    async (entry: {
      language: LanguageCode;
      sourceType: 'writing' | 'speaking';
      originalText: string;
      correctedText: string;
      errorCount: number;
      estimatedLevel: CefrLevel;
      summary: string;
    }) => {
      const uid = user?.uid || 'guest';
      const id = sanitizeId(`corr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const item: AiCorrectionHistoryItem = {
        id,
        userId: uid,
        language: entry.language,
        sourceType: entry.sourceType,
        originalText: entry.originalText.trim().slice(0, 2000),
        correctedText: entry.correctedText.trim().slice(0, 2000),
        errorCount: Math.max(0, Math.min(100, entry.errorCount)),
        estimatedLevel: entry.estimatedLevel,
        summary: entry.summary.trim().slice(0, 600),
        createdAtMs: Date.now(),
      };

      setAiHistory((prev) => [item, ...prev].slice(0, 30));

      if (user) {
        const path = `users/${user.uid}/aiCorrections/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'aiCorrections', id), {
            userId: uid,
            language: item.language,
            sourceType: item.sourceType,
            originalText: item.originalText,
            correctedText: item.correctedText,
            errorCount: item.errorCount,
            estimatedLevel: item.estimatedLevel,
            summary: item.summary,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [user]
  );

  const deleteAiCorrection = useCallback(
    async (id: string) => {
      setAiHistory((prev) => prev.filter((item) => item.id !== id));
      if (user) {
        const path = `users/${user.uid}/aiCorrections/${id}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'aiCorrections', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
    },
    [user]
  );

  const saveVideoTranscript = useCallback(
    async (entry: {
      fileName: string;
      mediaKind: 'video' | 'audio';
      durationSec: number;
      targetLanguage: LanguageCode;
      nativeLanguage: NativeLanguageCode;
      result: VideoKaraokeResult;
    }): Promise<SavedVideoTranscript> => {
      const uid = user?.uid || 'guest';
      const id = sanitizeId(`vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

      // Defensive payload constraints matching firebase-blueprint.json & firestore.rules
      const sanitizedSegments = entry.result.segments.slice(0, 120).map((seg, idx) => ({
        id: String(seg.id || `seg_${idx + 1}`).slice(0, 40),
        startSec: Math.max(0, Number(seg.startSec) || 0),
        endSec: Math.max(0, Number(seg.endSec) || 0),
        text: String(seg.text || '').trim().slice(0, 400),
        phonetic: String(seg.phonetic || '').trim().slice(0, 400),
        translation: String(seg.translation || '').trim().slice(0, 400),
        words: Array.isArray(seg.words)
          ? seg.words.slice(0, 30).map((w) => ({
              word: String(w.word || '').trim().slice(0, 80),
              phonetic: String(w.phonetic || '').trim().slice(0, 80),
              meaning: String(w.meaning || '').trim().slice(0, 140),
            }))
          : [],
      }));

      const sanitizedKeyVocab = entry.result.keyVocab.slice(0, 15).map((v) => ({
        word: String(v.word || '').trim().slice(0, 120),
        phonetic: String(v.phonetic || '').trim().slice(0, 120),
        meaning: String(v.meaning || '').trim().slice(0, 240),
        example: String(v.example || '').trim().slice(0, 320),
      }));

      const item: SavedVideoTranscript = {
        id,
        userId: uid,
        fileName: entry.fileName.trim().slice(0, 180),
        mediaKind: entry.mediaKind === 'audio' ? 'audio' : 'video',
        durationSec: Math.max(0, Math.min(7200, Math.round(entry.durationSec || 0))),
        targetLanguage: entry.targetLanguage,
        nativeLanguage: entry.nativeLanguage,
        title: (entry.result.title.trim() || 'Bản chép lời Video Karaoke').slice(0, 160),
        detectedLanguage: entry.result.detectedLanguage.trim().slice(0, 60),
        phoneticSystem: entry.result.phoneticSystem.trim().slice(0, 80),
        summary: entry.result.summary.trim().slice(0, 800),
        segments: sanitizedSegments,
        keyVocab: sanitizedKeyVocab,
        createdAtMs: Date.now(),
      };

      setVideoTranscripts((prev) => [item, ...prev].slice(0, 30));

      if (user) {
        const path = `users/${user.uid}/videoTranscripts/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'videoTranscripts', id), {
            userId: uid,
            fileName: item.fileName,
            mediaKind: item.mediaKind,
            durationSec: item.durationSec,
            targetLanguage: item.targetLanguage,
            nativeLanguage: item.nativeLanguage,
            title: item.title,
            detectedLanguage: item.detectedLanguage,
            phoneticSystem: item.phoneticSystem,
            summary: item.summary,
            segments: item.segments,
            keyVocab: item.keyVocab,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }

      return item;
    },
    [user]
  );

  const deleteVideoTranscript = useCallback(
    async (id: string) => {
      setVideoTranscripts((prev) => prev.filter((item) => item.id !== id));
      notify('Đã xóa bản chép lời khỏi thư viện.');
      if (user) {
        const path = `users/${user.uid}/videoTranscripts/${id}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'videoTranscripts', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
    },
    [user, notify]
  );

  const dueCards = useMemo(
    () =>
      srsCards.filter(
        (card) => card.language === profile.activeLanguage && isCardDue(card, todayKey)
      ),
    [srsCards, profile.activeLanguage, todayKey]
  );

  const dismissReminderBanner = useCallback(() => {
    setDismissedReminderDate(todayKey);
    setShowReminderBanner(false);
  }, [todayKey]);

  const applyRestoredState = useCallback(
    (restored: {
      profile: UserProfile;
      srsCards: SrsCard[];
      dailyLogs: Record<string, DailyStudyLog>;
      aiHistory: AiCorrectionHistoryItem[];
      videoTranscripts: SavedVideoTranscript[];
      importedVocab: VocabularyItem[];
    }) => {
      setProfile({ ...restored.profile, nativeLanguage: 'vi' });
      setSrsCards(restored.srsCards);
      setDailyLogs(restored.dailyLogs);
      persistedLogDatesRef.current = new Set(Object.keys(restored.dailyLogs));
      setAiHistory(restored.aiHistory);
      setVideoTranscripts(restored.videoTranscripts);
      setImportedVocab(restored.importedVocab);
    },
    []
  );

  const value: LearningContextValue = {
    user,
    authReady,
    loadingData,
    authError,
    profile,
    srsCards,
    dueCards,
    importedVocab,
    dailyLogs,
    aiHistory,
    videoTranscripts,
    todayLog,
    toastMessage,
    showReminderBanner,
    dismissReminderBanner,
    signInWithGoogle,
    signOutUser,
    toggleTheme,
    updatePreferences,
    addSrsCard,
    addSrsCardsBatch,
    addImportedVocab,
    clearImportedVocab,
    reviewSrsCard,
    removeSrsCard,
    recordActivity,
    saveAiCorrection,
    deleteAiCorrection,
    saveVideoTranscript,
    deleteVideoTranscript,
    applyRestoredState,
    notify,
  };

  return <LearningContext.Provider value={value}>{children}</LearningContext.Provider>;
}

export function useLearning() {
  const ctx = useContext(LearningContext);
  if (!ctx) throw new Error('useLearning must be used inside LearningProvider');
  return ctx;
}

export { addDays };
