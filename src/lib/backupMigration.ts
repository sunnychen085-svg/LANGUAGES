import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { DEFAULT_CAT_AVATAR_URL } from '../data/languages';
import type {
  AiCorrectionHistoryItem,
  CefrLevel,
  DailyStudyLog,
  EbookDocument,
  EbookUnitDoc,
  LanguageCode,
  SavedVideoTranscript,
  SrsCard,
  UserProfile,
  VocabularyItem,
} from '../types/learning';
import { sanitizeId } from './dates';
import {
  listEbooks,
  listEbookUnits,
  saveEbookUnit,
  updateEbookDoc,
  updateEbookUnitContent,
  updateEbookUnitProgress,
} from './ebookStorage';
import { db } from './firebase';

const IMPORTED_VOCAB_STORAGE_KEY = 'fluentis_imported_vocab_v1';
const OVERRIDES_CACHE_KEY = 'fluentis_admin_text_overrides_v1';
const VALID_LANGUAGES = new Set<LanguageCode>([
  'en',
  'zh',
  'yue',
  'ru',
  'ja',
  'fr',
  'de',
  'ko',
  'es',
]);
const VALID_LEVELS = new Set<CefrLevel>(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export interface BackupTextOverrideItem {
  originalText: string;
  customText: string;
  scope: string;
}

export interface BackupEbookBundle {
  book: EbookDocument;
  units: EbookUnitDoc[];
}

export interface FluentisFullBackup {
  app: 'fluentis';
  version: 1;
  exportedAtIso: string;
  profile: Omit<UserProfile, 'uid' | 'email'>;
  srsCards: SrsCard[];
  dailyLogs: Record<string, DailyStudyLog>;
  aiHistory: AiCorrectionHistoryItem[];
  videoTranscripts: SavedVideoTranscript[];
  importedVocab: VocabularyItem[];
  ebooks: BackupEbookBundle[];
  textOverrides: BackupTextOverrideItem[];
}

export interface RestoredLearningState {
  profile: UserProfile;
  srsCards: SrsCard[];
  dailyLogs: Record<string, DailyStudyLog>;
  aiHistory: AiCorrectionHistoryItem[];
  videoTranscripts: SavedVideoTranscript[];
  importedVocab: VocabularyItem[];
}

export interface RestoreBackupResult {
  restored: RestoredLearningState;
  counts: {
    srsCards: number;
    dailyLogs: number;
    aiHistory: number;
    videoTranscripts: number;
    importedVocab: number;
    ebooks: number;
    ebookUnits: number;
    textOverrides: number;
  };
  warnings: string[];
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function safeLang(val: unknown): LanguageCode {
  return typeof val === 'string' && VALID_LANGUAGES.has(val as LanguageCode)
    ? (val as LanguageCode)
    : 'en';
}

function safeLevel(val: unknown): CefrLevel {
  return typeof val === 'string' && VALID_LEVELS.has(val as CefrLevel)
    ? (val as CefrLevel)
    : 'B1';
}

function safeDocId(raw: unknown, prefix: string, maxLen = 80): string {
  const str = typeof raw === 'string' ? raw.trim() : '';
  if (VALID_ID_RE.test(str) && str.length <= maxLen) return str;
  const cleaned = sanitizeId(str || `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  return (cleaned || `${prefix}_${Date.now()}`).slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export async function exportFullBackup(params: {
  uid: string | null;
  profile: UserProfile;
  srsCards: SrsCard[];
  dailyLogs: Record<string, DailyStudyLog>;
  aiHistory: AiCorrectionHistoryItem[];
  videoTranscripts: SavedVideoTranscript[];
  importedVocab: VocabularyItem[];
  textOverrides: BackupTextOverrideItem[];
  onProgress?: (label: string) => void;
}): Promise<{ backup: FluentisFullBackup; totalUnits: number; fileName: string }> {
  params.onProgress?.('Đang gom danh sách Ebook & các bài học đã quét...');
  const books = await listEbooks(params.uid);
  const ebookBundles: BackupEbookBundle[] = [];
  let totalUnits = 0;

  for (let i = 0; i < books.length; i += 1) {
    const book = books[i];
    params.onProgress?.(`Đang đọc sách ${i + 1}/${books.length}: ${book.title}...`);
    const units = await listEbookUnits(params.uid, book.id);
    totalUnits += units.length;
    ebookBundles.push({ book, units });
  }

  const { uid: _omitUid, email: _omitEmail, ...portableProfile } = params.profile;

  const backup: FluentisFullBackup = {
    app: 'fluentis',
    version: 1,
    exportedAtIso: new Date().toISOString(),
    profile: {
      ...portableProfile,
      nativeLanguage: 'vi',
    },
    srsCards: params.srsCards,
    dailyLogs: params.dailyLogs,
    aiHistory: params.aiHistory,
    videoTranscripts: params.videoTranscripts,
    importedVocab: params.importedVocab,
    ebooks: ebookBundles,
    textOverrides: params.textOverrides,
  };

  const today = new Date().toISOString().slice(0, 10);
  const fileName = `fluentis-full-backup-${today}.json`;

  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return { backup, totalUnits, fileName };
}

export function parseBackupFileText(rawText: string): FluentisFullBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Tệp không đúng định dạng JSON hợp lệ.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Nội dung tệp sao lưu không hợp lệ.');
  }
  const obj = parsed as Partial<FluentisFullBackup>;
  if (obj.app !== 'fluentis' || obj.version !== 1 || !obj.profile) {
    throw new Error('Đây không phải tệp sao lưu toàn bộ của Fluentis.');
  }
  return {
    app: 'fluentis',
    version: 1,
    exportedAtIso: String(obj.exportedAtIso || new Date().toISOString()),
    profile: obj.profile,
    srsCards: Array.isArray(obj.srsCards) ? obj.srsCards : [],
    dailyLogs: obj.dailyLogs && typeof obj.dailyLogs === 'object' ? obj.dailyLogs : {},
    aiHistory: Array.isArray(obj.aiHistory) ? obj.aiHistory : [],
    videoTranscripts: Array.isArray(obj.videoTranscripts) ? obj.videoTranscripts : [],
    importedVocab: Array.isArray(obj.importedVocab) ? obj.importedVocab : [],
    ebooks: Array.isArray(obj.ebooks) ? obj.ebooks : [],
    textOverrides: Array.isArray(obj.textOverrides) ? obj.textOverrides : [],
  };
}

export async function restoreFullBackup(params: {
  backup: FluentisFullBackup;
  uid: string | null;
  email: string;
  currentProfile: UserProfile;
  isAdmin: boolean;
  importOverrides: (items: BackupTextOverrideItem[]) => Promise<number>;
  onProgress?: (label: string) => void;
}): Promise<RestoreBackupResult> {
  const { backup, uid, email, currentProfile, isAdmin, importOverrides, onProgress } = params;
  const targetUid = uid || 'guest';
  const warnings: string[] = [];

  // 1. Restore Profile (preferences + progress stats)
  onProgress?.('Đang khôi phục hồ sơ, chỉ số XP & chuỗi streak...');
  const rawProf = backup.profile;
  const nextProfile: UserProfile = {
    uid: targetUid,
    displayName: String(rawProf.displayName || currentProfile.displayName || 'Mèo Học Giỏi')
      .trim()
      .slice(0, 100),
    email: (email || currentProfile.email || '').slice(0, 200),
    photoURL: String(rawProf.photoURL || currentProfile.photoURL || DEFAULT_CAT_AVATAR_URL)
      .trim()
      .slice(0, 500),
    activeLanguage: safeLang(rawProf.activeLanguage),
    nativeLanguage: 'vi',
    targetLevel: safeLevel(rawProf.targetLevel),
    dailyGoalMinutes: Math.round(clampNum(rawProf.dailyGoalMinutes, 5, 180, 20)),
    reminderEnabled: Boolean(rawProf.reminderEnabled),
    reminderTime:
      typeof rawProf.reminderTime === 'string' && TIME_RE.test(rawProf.reminderTime)
        ? rawProf.reminderTime
        : '20:00',
    theme: rawProf.theme === 'dark' ? 'dark' : 'light',
    currentStreak: Math.round(clampNum(rawProf.currentStreak, 0, 10000, 0)),
    longestStreak: Math.round(clampNum(rawProf.longestStreak, 0, 10000, 0)),
    lastStudyDate:
      typeof rawProf.lastStudyDate === 'string' && DATE_KEY_RE.test(rawProf.lastStudyDate)
        ? rawProf.lastStudyDate
        : '',
    totalXp: Math.round(clampNum(rawProf.totalXp, 0, 10000000, 0)),
    totalMinutes: Math.round(clampNum(rawProf.totalMinutes, 0, 1000000, 0)),
  };

  if (uid) {
    const userRef = doc(db, 'users', uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          ...nextProfile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        // Split into Action 1 (preferences) and Action 2 (stats) so non-admin accounts also pass firestore.rules
        await updateDoc(userRef, {
          displayName: nextProfile.displayName,
          photoURL: nextProfile.photoURL,
          activeLanguage: nextProfile.activeLanguage,
          nativeLanguage: 'vi',
          targetLevel: nextProfile.targetLevel,
          dailyGoalMinutes: nextProfile.dailyGoalMinutes,
          reminderEnabled: nextProfile.reminderEnabled,
          reminderTime: nextProfile.reminderTime,
          theme: nextProfile.theme,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(userRef, {
          currentStreak: nextProfile.currentStreak,
          longestStreak: nextProfile.longestStreak,
          lastStudyDate: nextProfile.lastStudyDate,
          totalXp: nextProfile.totalXp,
          totalMinutes: nextProfile.totalMinutes,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      warnings.push(
        `Không thể đồng bộ hồ sơ lên đám mây: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  // 2. Restore SRS Cards
  const restoredCards: SrsCard[] = [];
  const rawCards = backup.srsCards.slice(0, 500);
  if (rawCards.length > 0) {
    onProgress?.(`Đang khôi phục ${rawCards.length} thẻ ghi nhớ (SRS)...`);
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  for (let i = 0; i < rawCards.length; i += 1) {
    const c = rawCards[i];
    if (!c || typeof c !== 'object') continue;
    const itemId = safeDocId(c.itemId || c.id, `card_${i + 1}`, 80);
    const category: SrsCard['category'] =
      c.category === 'vocabulary' ||
      c.category === 'grammar' ||
      c.category === 'collocation' ||
      c.category === 'idiom' ||
      c.category === 'custom'
        ? c.category
        : 'vocabulary';
    const status: SrsCard['status'] =
      c.status === 'new' ||
      c.status === 'learning' ||
      c.status === 'review' ||
      c.status === 'mastered'
        ? c.status
        : 'new';
    const front = String(c.front || '').trim().slice(0, 300);
    const back = String(c.back || '').trim().slice(0, 600);
    if (!front || !back) continue;

    const cleanCard: SrsCard = {
      id: itemId,
      userId: targetUid,
      itemId,
      language: safeLang(c.language),
      category,
      level: safeLevel(c.level),
      front,
      back,
      example: String(c.example || '').trim().slice(0, 500),
      easeFactor: clampNum(c.easeFactor, 1.3, 5.0, 2.5),
      interval: Math.round(clampNum(c.interval, 0, 3650, 0)),
      repetitions: Math.round(clampNum(c.repetitions, 0, 1000, 0)),
      status,
      nextReviewDate:
        typeof c.nextReviewDate === 'string' && DATE_KEY_RE.test(c.nextReviewDate)
          ? c.nextReviewDate
          : todayStr,
      lastReviewedDate:
        typeof c.lastReviewedDate === 'string' && DATE_KEY_RE.test(c.lastReviewedDate)
          ? c.lastReviewedDate
          : '',
    };
    restoredCards.push(cleanCard);

    if (uid) {
      const cardRef = doc(db, 'users', uid, 'srsCards', itemId);
      try {
        const snap = await getDoc(cardRef);
        if (!snap.exists()) {
          await setDoc(cardRef, {
            userId: uid,
            itemId: cleanCard.itemId,
            language: cleanCard.language,
            category: cleanCard.category,
            level: cleanCard.level,
            front: cleanCard.front,
            back: cleanCard.back,
            example: cleanCard.example,
            easeFactor: cleanCard.easeFactor,
            interval: cleanCard.interval,
            repetitions: cleanCard.repetitions,
            status: cleanCard.status,
            nextReviewDate: cleanCard.nextReviewDate,
            lastReviewedDate: cleanCard.lastReviewedDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(cardRef, {
            easeFactor: cleanCard.easeFactor,
            interval: cleanCard.interval,
            repetitions: cleanCard.repetitions,
            status: cleanCard.status,
            nextReviewDate: cleanCard.nextReviewDate,
            lastReviewedDate: cleanCard.lastReviewedDate,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        warnings.push(`Bỏ qua 1 thẻ SRS (${itemId}) do lỗi lưu.`);
      }
    }
  }

  // 3. Restore Daily Logs
  const restoredLogs: Record<string, DailyStudyLog> = {};
  const logEntries = Object.entries(backup.dailyLogs || {}).filter(([k]) => DATE_KEY_RE.test(k));
  if (logEntries.length > 0) {
    onProgress?.(`Đang khôi phục lịch học ${logEntries.length} ngày...`);
  }
  for (const [dateKey, l] of logEntries) {
    if (!l || typeof l !== 'object') continue;
    const cleanLog: DailyStudyLog = {
      userId: targetUid,
      date: dateKey,
      language: safeLang(l.language),
      minutesStudied: Math.round(clampNum(l.minutesStudied, 0, 1440, 0)),
      xpEarned: Math.round(clampNum(l.xpEarned, 0, 50000, 0)),
      cardsReviewed: Math.round(clampNum(l.cardsReviewed, 0, 5000, 0)),
      grammarDone: Math.round(clampNum(l.grammarDone, 0, 500, 0)),
      vocabDone: Math.round(clampNum(l.vocabDone, 0, 500, 0)),
      collocationDone: Math.round(clampNum(l.collocationDone, 0, 500, 0)),
      listeningDone: Math.round(clampNum(l.listeningDone, 0, 500, 0)),
      speakingDone: Math.round(clampNum(l.speakingDone, 0, 500, 0)),
      aiChecksDone: Math.round(clampNum(l.aiChecksDone, 0, 500, 0)),
    };
    restoredLogs[dateKey] = cleanLog;

    if (uid) {
      const logRef = doc(db, 'users', uid, 'dailyLogs', dateKey);
      try {
        const snap = await getDoc(logRef);
        if (!snap.exists()) {
          await setDoc(logRef, {
            ...cleanLog,
            userId: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(logRef, {
            language: cleanLog.language,
            minutesStudied: cleanLog.minutesStudied,
            xpEarned: cleanLog.xpEarned,
            cardsReviewed: cleanLog.cardsReviewed,
            grammarDone: cleanLog.grammarDone,
            vocabDone: cleanLog.vocabDone,
            collocationDone: cleanLog.collocationDone,
            listeningDone: cleanLog.listeningDone,
            speakingDone: cleanLog.speakingDone,
            aiChecksDone: cleanLog.aiChecksDone,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        warnings.push(`Bỏ qua lịch sử ngày ${dateKey}.`);
      }
    }
  }

  // 4. Restore AI History
  const restoredAiHistory: AiCorrectionHistoryItem[] = [];
  const rawAi = backup.aiHistory.slice(0, 60);
  if (rawAi.length > 0) {
    onProgress?.(`Đang khôi phục ${rawAi.length} lịch sử AI sửa lỗi...`);
  }
  for (let i = 0; i < rawAi.length; i += 1) {
    const a = rawAi[i];
    if (!a || typeof a !== 'object') continue;
    const originalText = String(a.originalText || '').trim().slice(0, 2000);
    const correctedText = String(a.correctedText || '').trim().slice(0, 2000);
    if (!originalText || !correctedText) continue;
    const id = safeDocId(a.id, `corr_${Date.now()}_${i}`, 100);
    const cleanAi: AiCorrectionHistoryItem = {
      id,
      userId: targetUid,
      language: safeLang(a.language),
      sourceType: a.sourceType === 'speaking' ? 'speaking' : 'writing',
      originalText,
      correctedText,
      errorCount: Math.round(clampNum(a.errorCount, 0, 100, 0)),
      estimatedLevel: safeLevel(a.estimatedLevel),
      summary: String(a.summary || '').trim().slice(0, 600),
      createdAtMs: Number(a.createdAtMs) || Date.now(),
    };
    restoredAiHistory.push(cleanAi);

    if (uid) {
      const ref = doc(db, 'users', uid, 'aiCorrections', id);
      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            userId: uid,
            language: cleanAi.language,
            sourceType: cleanAi.sourceType,
            originalText: cleanAi.originalText,
            correctedText: cleanAi.correctedText,
            errorCount: cleanAi.errorCount,
            estimatedLevel: cleanAi.estimatedLevel,
            summary: cleanAi.summary,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        warnings.push(`Bỏ qua 1 bản ghi AI sửa lỗi.`);
      }
    }
  }

  // 5. Restore Video Karaoke Transcripts
  const restoredVideos: SavedVideoTranscript[] = [];
  const rawVideos = backup.videoTranscripts.slice(0, 40);
  if (rawVideos.length > 0) {
    onProgress?.(`Đang khôi phục ${rawVideos.length} bản chép lời Video Karaoke...`);
  }
  for (let i = 0; i < rawVideos.length; i += 1) {
    const v = rawVideos[i];
    if (!v || typeof v !== 'object' || !Array.isArray(v.segments) || v.segments.length === 0) {
      continue;
    }
    const id = safeDocId(v.id, `vid_${Date.now()}_${i}`, 100);
    const cleanVid: SavedVideoTranscript = {
      id,
      userId: targetUid,
      fileName: String(v.fileName || 'video.mp4').trim().slice(0, 180),
      mediaKind: v.mediaKind === 'audio' ? 'audio' : 'video',
      durationSec: Math.round(clampNum(v.durationSec, 0, 7200, 0)),
      targetLanguage: safeLang(v.targetLanguage),
      nativeLanguage: 'vi',
      title: String(v.title || 'Bản chép lời').trim().slice(0, 160),
      detectedLanguage: String(v.detectedLanguage || '').trim().slice(0, 60),
      phoneticSystem: String(v.phoneticSystem || '').trim().slice(0, 80),
      summary: String(v.summary || '').trim().slice(0, 800),
      segments: stripUndefined(v.segments.slice(0, 120)),
      keyVocab: stripUndefined((Array.isArray(v.keyVocab) ? v.keyVocab : []).slice(0, 15)),
      createdAtMs: Number(v.createdAtMs) || Date.now(),
    };
    restoredVideos.push(cleanVid);

    if (uid) {
      const ref = doc(db, 'users', uid, 'videoTranscripts', id);
      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            userId: uid,
            fileName: cleanVid.fileName,
            mediaKind: cleanVid.mediaKind,
            durationSec: cleanVid.durationSec,
            targetLanguage: cleanVid.targetLanguage,
            nativeLanguage: 'vi',
            title: cleanVid.title,
            detectedLanguage: cleanVid.detectedLanguage,
            phoneticSystem: cleanVid.phoneticSystem,
            summary: cleanVid.summary,
            segments: cleanVid.segments,
            keyVocab: cleanVid.keyVocab,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        warnings.push(`Bỏ qua bản chép lời video "${cleanVid.title}".`);
      }
    }
  }

  // 6. Restore Imported Vocab (localStorage)
  const restoredVocab = Array.isArray(backup.importedVocab) ? backup.importedVocab : [];
  if (typeof window !== 'undefined' && restoredVocab.length > 0) {
    try {
      window.localStorage.setItem(IMPORTED_VOCAB_STORAGE_KEY, JSON.stringify(restoredVocab));
    } catch {
      // ignore storage quota errors
    }
  }

  // 7. Restore Ebooks + ALL Scanned Units & Progress
  let ebooksRestored = 0;
  let unitsRestored = 0;
  const rawEbooks = Array.isArray(backup.ebooks) ? backup.ebooks : [];

  for (let bIdx = 0; bIdx < rawEbooks.length; bIdx += 1) {
    const bundle = rawEbooks[bIdx];
    if (!bundle?.book) continue;
    const srcBook = bundle.book;
    const srcUnits = Array.isArray(bundle.units) ? bundle.units : [];
    const ebookId = safeDocId(srcBook.id, `ebook_${Date.now()}_${bIdx}`, 100);
    const totalPages = Math.round(clampNum(srcBook.totalPages, 1, 3000, 1));
    const scannedPages = Math.round(clampNum(srcBook.scannedPages, 0, totalPages, 0));
    const lastScannedPage = Math.round(clampNum(srcBook.lastScannedPage, 0, totalPages, 0));
    const status: EbookDocument['status'] =
      srcBook.status === 'scanning' ||
      srcBook.status === 'paused' ||
      srcBook.status === 'completed' ||
      srcBook.status === 'error'
        ? srcBook.status
        : 'completed';
    const cleanTitle = String(srcBook.title || 'Ebook').trim().slice(0, 180) || 'Ebook';
    const cleanFileName = String(srcBook.fileName || 'ebook.pdf').trim().slice(0, 200) || 'ebook.pdf';
    const cleanSummary = String(srcBook.summary || '').trim().slice(0, 800);
    const unitCount = Math.round(clampNum(srcBook.unitCount, 0, 1000, srcUnits.length));
    const exerciseCount = Math.round(clampNum(srcBook.exerciseCount, 0, 20000, 0));
    const completedExercises = Math.round(clampNum(srcBook.completedExercises, 0, 20000, 0));

    onProgress?.(
      `Đang khôi phục sách ${bIdx + 1}/${rawEbooks.length}: ${cleanTitle} (${srcUnits.length} bài)...`
    );

    if (uid) {
      const bookRef = doc(db, 'users', uid, 'ebooks', ebookId);
      try {
        const snap = await getDoc(bookRef);
        if (!snap.exists()) {
          await setDoc(bookRef, {
            userId: uid,
            title: cleanTitle,
            fileName: cleanFileName,
            language: safeLang(srcBook.language),
            nativeLanguage: 'vi',
            totalPages,
            scannedPages,
            lastScannedPage,
            unitCount,
            exerciseCount,
            completedExercises,
            status,
            summary: cleanSummary,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateEbookDoc(uid, ebookId, totalPages, {
            title: cleanTitle,
            scannedPages,
            lastScannedPage,
            unitCount,
            exerciseCount,
            completedExercises,
            status,
            summary: cleanSummary,
          });
        }
        ebooksRestored += 1;
      } catch (err) {
        warnings.push(
          `Không thể lưu ebook "${cleanTitle}": ${err instanceof Error ? err.message : String(err)}`
        );
        continue;
      }
    } else {
      // Guest/local restore: write directly into localStorage ebook library
      const existingBooks = await listEbooks(null);
      const localDoc: EbookDocument = {
        id: ebookId,
        userId: 'local',
        title: cleanTitle,
        fileName: cleanFileName,
        language: safeLang(srcBook.language),
        nativeLanguage: 'vi',
        totalPages,
        scannedPages,
        lastScannedPage,
        unitCount,
        exerciseCount,
        completedExercises,
        status,
        summary: cleanSummary,
        createdAtMs: Number(srcBook.createdAtMs) || Date.now(),
        updatedAtMs: Date.now(),
      };
      const mergedBooks = [localDoc, ...existingBooks.filter((b) => b.id !== ebookId)];
      window.localStorage.setItem('fluentis_ebooks_v1', JSON.stringify(mergedBooks));
      ebooksRestored += 1;
    }

    // Restore every unit of this ebook
    for (let uIdx = 0; uIdx < srcUnits.length; uIdx += 1) {
      const u = srcUnits[uIdx];
      if (!u || typeof u !== 'object') continue;
      if (uIdx % 5 === 0 || uIdx === srcUnits.length - 1) {
        onProgress?.(
          `Đang khôi phục sách ${bIdx + 1}/${rawEbooks.length} · Bài ${uIdx + 1}/${srcUnits.length}...`
        );
      }
      const unitId = safeDocId(u.id, `u${uIdx + 1}`, 100);
      const pageStart = Math.round(clampNum(u.pageStart, 1, 3000, 1));
      const pageEnd = Math.round(clampNum(u.pageEnd, pageStart, 3000, pageStart));
      const unitPayload: Omit<EbookUnitDoc, 'userId' | 'createdAtMs' | 'updatedAtMs'> = {
        id: unitId,
        ebookId,
        orderIndex: Math.round(clampNum(u.orderIndex, 0, 2000, uIdx)),
        pageStart,
        pageEnd,
        title: String(u.title || `Trang ${pageStart}`).trim().slice(0, 200),
        titleVi: String(u.titleVi || '').trim().slice(0, 200),
        aiSummaryVi: String(u.aiSummaryVi || '').trim().slice(0, 1000),
        lessonSections: stripUndefined(Array.isArray(u.lessonSections) ? u.lessonSections : []),
        keyVocab: stripUndefined(Array.isArray(u.keyVocab) ? u.keyVocab : []),
        exercises: stripUndefined(Array.isArray(u.exercises) ? u.exercises : []),
        progress: stripUndefined(u.progress || {
          mcqAnswers: {},
          fillAnswers: {},
          matchingAnswers: {},
          rewriteAnswers: {},
          checkedIds: {},
          correctCount: 0,
          totalCount: 0,
        }),
      };

      try {
        if (uid) {
          const unitRef = doc(db, 'users', uid, 'ebooks', ebookId, 'units', unitId);
          const snap = await getDoc(unitRef);
          if (!snap.exists()) {
            await saveEbookUnit(uid, unitPayload);
          } else {
            const fullUnit: EbookUnitDoc = {
              ...unitPayload,
              userId: uid,
              createdAtMs: Date.now(),
              updatedAtMs: Date.now(),
            };
            await updateEbookUnitContent(uid, fullUnit);
            await updateEbookUnitProgress(uid, ebookId, unitId, unitPayload.progress);
          }
        } else {
          await saveEbookUnit(null, unitPayload);
        }
        unitsRestored += 1;
      } catch {
        warnings.push(`Bỏ qua bài "${unitPayload.title}" do lỗi lưu.`);
      }
    }
  }

  // 8. Restore Admin Text Overrides
  let overridesRestored = 0;
  const rawOverrides = Array.isArray(backup.textOverrides)
    ? backup.textOverrides.filter(
        (it) => it && typeof it.originalText === 'string' && it.originalText.trim().length > 0
      )
    : [];
  if (rawOverrides.length > 0) {
    onProgress?.(`Đang khôi phục ${rawOverrides.length} tùy chỉnh văn bản giao diện...`);
    if (isAdmin && uid) {
      try {
        overridesRestored = await importOverrides(rawOverrides);
      } catch {
        warnings.push('Không thể đồng bộ tùy chỉnh văn bản lên đám mây.');
      }
    } else if (typeof window !== 'undefined') {
      // Cache locally even if signed into a non-admin account so custom UI text still appears
      try {
        const existingRaw = window.localStorage.getItem(OVERRIDES_CACHE_KEY);
        const existing = existingRaw ? (JSON.parse(existingRaw) as Record<string, unknown>) : {};
        for (const item of rawOverrides) {
          const scope = (item.scope || 'global').replace(/[^a-zA-Z0-9_-]/g, '') || 'global';
          const key = `local_${scope}_${item.originalText.slice(0, 32).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
          existing[key] = {
            overrideKey: key,
            originalText: item.originalText,
            customText: item.customText,
            scope,
            isPublished: true,
            updatedBy: targetUid,
            updatedAtMs: Date.now(),
          };
        }
        window.localStorage.setItem(OVERRIDES_CACHE_KEY, JSON.stringify(existing));
        overridesRestored = rawOverrides.length;
      } catch {
        // ignore
      }
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('fluentis:backup-restored'));
  }

  return {
    restored: {
      profile: nextProfile,
      srsCards: restoredCards,
      dailyLogs: restoredLogs,
      aiHistory: restoredAiHistory,
      videoTranscripts: restoredVideos,
      importedVocab: restoredVocab,
    },
    counts: {
      srsCards: restoredCards.length,
      dailyLogs: Object.keys(restoredLogs).length,
      aiHistory: restoredAiHistory.length,
      videoTranscripts: restoredVideos.length,
      importedVocab: restoredVocab.length,
      ebooks: ebooksRestored,
      ebookUnits: unitsRestored,
      textOverrides: overridesRestored,
    },
    warnings,
  };
}
