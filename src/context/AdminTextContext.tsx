import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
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
import { useLearning } from './LearningContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export const PRIMARY_ADMIN_EMAIL = 'sunnychen085@gmail.com';
const OVERRIDES_CACHE_KEY = 'fluentis_admin_text_overrides_v1';

export interface TextOverrideRecord {
  overrideKey: string;
  originalText: string;
  customText: string;
  scope: string; // 'global' or NavTab id
  isPublished: boolean;
  updatedBy: string;
  updatedAtMs?: number;
}

export type AdminInteractionMode = 'edit' | 'navigate';

interface AdminTextContextValue {
  isAdmin: boolean;
  adminChecked: boolean;
  overrides: Record<string, TextOverrideRecord>;
  overrideList: TextOverrideRecord[];
  activeScope: string;
  editMode: boolean;
  interactionMode: AdminInteractionMode;
  managerOpen: boolean;
  savingOverride: boolean;
  setEditMode: (val: boolean) => void;
  toggleEditMode: () => void;
  setInteractionMode: (mode: AdminInteractionMode) => void;
  setManagerOpen: (open: boolean) => void;
  resolveOverride: (originalText: string, scope?: string) => TextOverrideRecord | null;
  saveOverride: (params: {
    originalText: string;
    customText: string;
    scope?: string;
  }) => Promise<boolean>;
  deleteOverride: (overrideKey: string) => Promise<void>;
  resetAllOverrides: () => Promise<void>;
  importOverrides: (
    items: { originalText: string; customText: string; scope?: string }[]
  ) => Promise<number>;
}

function fnv1aHex(input: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function sanitizeScope(scope?: string): string {
  const cleaned = (scope || 'global')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 40);
  return cleaned || 'global';
}

export function makeOverrideKey(scope: string, originalText: string): string {
  const cleanScope = sanitizeScope(scope);
  const norm = originalText.trim().slice(0, 2000);
  const h1 = fnv1aHex(`${cleanScope}::${norm}`, 0x811c9dc5);
  const h2 = fnv1aHex(`${norm}::${cleanScope}::${norm.length}`, 0x9e3779b1);
  return `txt_${cleanScope}_${h1}${h2}`.slice(0, 128);
}

function loadCachedOverrides(): Record<string, TextOverrideRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OVERRIDES_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, TextOverrideRecord>;
    }
  } catch {
    // Ignore corrupt cache
  }
  return {};
}

function persistCachedOverrides(map: Record<string, TextOverrideRecord>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OVERRIDES_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

const AdminTextContext = createContext<AdminTextContextValue | null>(null);

export function AdminTextProvider({
  activeScope,
  children,
}: {
  activeScope: string;
  children: React.ReactNode;
}) {
  const { user, authReady, notify } = useLearning();

  const [isDbAdmin, setIsDbAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, TextOverrideRecord>>(() =>
    loadCachedOverrides()
  );
  const [editMode, setEditModeState] = useState(false);
  const [interactionMode, setInteractionMode] = useState<AdminInteractionMode>('edit');
  const [managerOpen, setManagerOpen] = useState(false);
  const [savingOverride, setSavingOverride] = useState(false);

  const isBootstrappedAdmin = useMemo(() => {
    if (!user || !user.email) return false;
    return user.emailVerified && user.email.toLowerCase() === PRIMARY_ADMIN_EMAIL;
  }, [user]);

  const isAdmin = isBootstrappedAdmin || isDbAdmin;

  // Verify admin role document for non-bootstrapped accounts if signed in
  useEffect(() => {
    let cancelled = false;

    if (!authReady) return;
    if (!user) {
      setIsDbAdmin(false);
      setAdminChecked(true);
      setEditModeState(false);
      setManagerOpen(false);
      return;
    }

    if (isBootstrappedAdmin) {
      setIsDbAdmin(false);
      setAdminChecked(true);
      return;
    }

    (async () => {
      try {
        const snap = await getDoc(doc(db, 'admins', user.uid));
        if (!cancelled) {
          setIsDbAdmin(snap.exists() && user.emailVerified);
          setAdminChecked(true);
        }
      } catch {
        if (!cancelled) {
          setIsDbAdmin(false);
          setAdminChecked(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, isBootstrappedAdmin]);

  // Load published text overrides from Firestore once on startup (and refresh if admin signs in)
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    (async () => {
      try {
        const q = query(
          collection(db, 'textOverrides'),
          where('isPublished', '==', true),
          limit(500)
        );
        const snap = await getDocs(q);
        if (cancelled) return;

        const nextMap: Record<string, TextOverrideRecord> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const key = String(d.overrideKey || docSnap.id);
          const orig = String(d.originalText || '');
          if (!orig) return;
          nextMap[key] = {
            overrideKey: key,
            originalText: orig,
            customText: String(d.customText ?? ''),
            scope: sanitizeScope(String(d.scope || 'global')),
            isPublished: Boolean(d.isPublished),
            updatedBy: String(d.updatedBy || ''),
            updatedAtMs: d.updatedAt?.toMillis ? d.updatedAt.toMillis() : Date.now(),
          };
        });

        setOverrides(nextMap);
        persistCachedOverrides(nextMap);
      } catch (err) {
        console.warn('Could not fetch textOverrides from Firestore, using local cache:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, isAdmin]);

  // Global keyboard shortcut: Alt + E toggles Admin Edit Mode
  useEffect(() => {
    if (!isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        setEditModeState((prev) => {
          const next = !prev;
          notify(
            next
              ? 'Đã bật Chế độ Quản trị Sửa Text — click vào bất kỳ chữ nào để chỉnh sửa.'
              : 'Đã tắt Chế độ Sửa Text.'
          );
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdmin, notify]);

  const setEditMode = useCallback(
    (val: boolean) => {
      if (val && !isAdmin) return;
      setEditModeState(val);
      if (val) {
        setInteractionMode('edit');
      }
    },
    [isAdmin]
  );

  const toggleEditMode = useCallback(() => {
    if (!isAdmin) return;
    setEditModeState((prev) => {
      const next = !prev;
      if (next) setInteractionMode('edit');
      return next;
    });
  }, [isAdmin]);

  const resolveOverride = useCallback(
    (originalText: string, scopeOverride?: string): TextOverrideRecord | null => {
      const trimmed = originalText.trim();
      if (!trimmed) return null;
      const scope = sanitizeScope(scopeOverride || activeScope);
      const scopedKey = makeOverrideKey(scope, trimmed);
      if (overrides[scopedKey]) return overrides[scopedKey];
      if (scope !== 'global') {
        const globalKey = makeOverrideKey('global', trimmed);
        if (overrides[globalKey]) return overrides[globalKey];
      }
      return null;
    },
    [overrides, activeScope]
  );

  const deleteOverride = useCallback(
    async (overrideKey: string) => {
      if (!isAdmin || !user) return;
      setSavingOverride(true);
      try {
        setOverrides((prev) => {
          const next = { ...prev };
          delete next[overrideKey];
          persistCachedOverrides(next);
          return next;
        });

        try {
          await deleteDoc(doc(db, 'textOverrides', overrideKey));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `textOverrides/${overrideKey}`);
        }
        notify('Đã khôi phục văn bản gốc.');
      } finally {
        setSavingOverride(false);
      }
    },
    [isAdmin, user, notify]
  );

  const saveOverride = useCallback(
    async ({
      originalText,
      customText,
      scope = 'global',
    }: {
      originalText: string;
      customText: string;
      scope?: string;
    }): Promise<boolean> => {
      if (!isAdmin || !user) {
        notify('Cần đăng nhập tài khoản quản trị viên để lưu chỉnh sửa.');
        return false;
      }

      const normOrig = originalText.trim().slice(0, 2000);
      const cleanCustom = customText.slice(0, 4000);
      const cleanScope = sanitizeScope(scope);
      if (!normOrig) return false;

      const key = makeOverrideKey(cleanScope, normOrig);

      // If custom text matches original text, remove the override cleanly
      if (cleanCustom.trim() === normOrig) {
        if (overrides[key]) {
          await deleteOverride(key);
        }
        return true;
      }

      const existed = Boolean(overrides[key]);
      const record: TextOverrideRecord = {
        overrideKey: key,
        originalText: normOrig,
        customText: cleanCustom,
        scope: cleanScope,
        isPublished: true,
        updatedBy: user.uid,
        updatedAtMs: Date.now(),
      };

      setSavingOverride(true);
      setOverrides((prev) => {
        const next = { ...prev, [key]: record };
        persistCachedOverrides(next);
        return next;
      });

      const docRef = doc(db, 'textOverrides', key);
      const path = `textOverrides/${key}`;
      try {
        if (existed) {
          try {
            await updateDoc(docRef, {
              customText: record.customText,
              scope: record.scope,
              isPublished: true,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          } catch (updateErr) {
            const msg = updateErr instanceof Error ? updateErr.message : String(updateErr);
            if (msg.includes('No document to update') || msg.includes('not-found')) {
              await setDoc(docRef, {
                overrideKey: record.overrideKey,
                originalText: record.originalText,
                customText: record.customText,
                scope: record.scope,
                isPublished: true,
                updatedBy: user.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              throw updateErr;
            }
          }
        } else {
          await setDoc(docRef, {
            overrideKey: record.overrideKey,
            originalText: record.originalText,
            customText: record.customText,
            scope: record.scope,
            isPublished: true,
            updatedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        notify('Đã lưu & đồng bộ văn bản mới lên toàn hệ thống!');
        return true;
      } catch (err) {
        handleFirestoreError(err, existed ? OperationType.UPDATE : OperationType.CREATE, path);
        return false;
      } finally {
        setSavingOverride(false);
      }
    },
    [isAdmin, user, overrides, deleteOverride, notify]
  );

  const resetAllOverrides = useCallback(async () => {
    if (!isAdmin || !user) return;
    const keys = Object.keys(overrides);
    if (keys.length === 0) return;

    setSavingOverride(true);
    try {
      setOverrides({});
      persistCachedOverrides({});

      // Delete in chunks of 400 (Firestore batch limit is 500)
      for (let i = 0; i < keys.length; i += 400) {
        const chunk = keys.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((k) => batch.delete(doc(db, 'textOverrides', k)));
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, 'textOverrides');
        }
      }
      notify(`Đã khôi phục toàn bộ ${keys.length} mục văn bản về mặc định.`);
    } finally {
      setSavingOverride(false);
    }
  }, [isAdmin, user, overrides, notify]);

  const importOverrides = useCallback(
    async (
      items: { originalText: string; customText: string; scope?: string }[]
    ): Promise<number> => {
      if (!isAdmin || !user) return 0;
      const valid = items
        .map((item) => ({
          originalText: String(item.originalText || '').trim().slice(0, 2000),
          customText: String(item.customText ?? '').slice(0, 4000),
          scope: sanitizeScope(item.scope || 'global'),
        }))
        .filter((it) => it.originalText.length > 0 && it.customText.trim() !== it.originalText)
        .slice(0, 250);

      if (valid.length === 0) return 0;

      setSavingOverride(true);
      try {
        const nextMap = { ...overrides };
        const batch = writeBatch(db);

        for (const item of valid) {
          const key = makeOverrideKey(item.scope, item.originalText);
          const existed = Boolean(nextMap[key]);
          nextMap[key] = {
            overrideKey: key,
            originalText: item.originalText,
            customText: item.customText,
            scope: item.scope,
            isPublished: true,
            updatedBy: user.uid,
            updatedAtMs: Date.now(),
          };
          const ref = doc(db, 'textOverrides', key);
          if (existed) {
            batch.update(ref, {
              customText: item.customText,
              scope: item.scope,
              isPublished: true,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(ref, {
              overrideKey: key,
              originalText: item.originalText,
              customText: item.customText,
              scope: item.scope,
              isPublished: true,
              updatedBy: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }

        setOverrides(nextMap);
        persistCachedOverrides(nextMap);

        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'textOverrides');
        }
        notify(`Đã nhập & đồng bộ ${valid.length} bản chỉnh sửa văn bản!`);
        return valid.length;
      } finally {
        setSavingOverride(false);
      }
    },
    [isAdmin, user, overrides, notify]
  );

  const overrideList = useMemo(
    () =>
      Object.values(overrides).sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)),
    [overrides]
  );

  const value: AdminTextContextValue = {
    isAdmin,
    adminChecked,
    overrides,
    overrideList,
    activeScope,
    editMode,
    interactionMode,
    managerOpen,
    savingOverride,
    setEditMode,
    toggleEditMode,
    setInteractionMode,
    setManagerOpen,
    resolveOverride,
    saveOverride,
    deleteOverride,
    resetAllOverrides,
    importOverrides,
  };

  return <AdminTextContext.Provider value={value}>{children}</AdminTextContext.Provider>;
}

export function useAdminText() {
  const ctx = useContext(AdminTextContext);
  if (!ctx) throw new Error('useAdminText must be used inside AdminTextProvider');
  return ctx;
}
