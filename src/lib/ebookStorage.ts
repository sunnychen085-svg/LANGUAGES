import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  EbookDocument,
  EbookScanStatus,
  EbookUnitDoc,
  EbookUnitProgress,
  LanguageCode,
  NativeLanguageCode,
} from '../types/learning';

const LS_EBOOKS_KEY = 'fluentis_ebooks_v1';
const LS_UNITS_PREFIX = 'fluentis_ebook_units_v1_';

export function createEmptyUnitProgress(): EbookUnitProgress {
  return {
    mcqAnswers: {},
    fillAnswers: {},
    matchAnswers: {},
    rewriteAnswers: {},
    checkedBlocks: {},
    correctCount: 0,
    totalCount: 0,
  };
}

export function countExercisesInUnit(unit: Pick<EbookUnitDoc, 'exercises'>): number {
  let count = 0;
  for (const block of unit.exercises) {
    if (block.type === 'mcq' && block.mcqItems) count += block.mcqItems.length;
    else if (block.type === 'fill-blank' && block.fillItems) count += block.fillItems.length;
    else if (block.type === 'matching' && block.matchingPairs) count += block.matchingPairs.length;
    else if (block.type === 'rewrite' && block.rewriteItems) count += block.rewriteItems.length;
  }
  return count;
}

function makeValidDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
}

function readLocalEbooks(): EbookDocument[] {
  try {
    const raw = localStorage.getItem(LS_EBOOKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEbooks(items: EbookDocument[]) {
  try {
    localStorage.setItem(LS_EBOOKS_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore quota errors
  }
}

function readLocalUnits(ebookId: string): EbookUnitDoc[] {
  try {
    const raw = localStorage.getItem(`${LS_UNITS_PREFIX}${ebookId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalUnits(ebookId: string, units: EbookUnitDoc[]) {
  try {
    localStorage.setItem(`${LS_UNITS_PREFIX}${ebookId}`, JSON.stringify(units));
  } catch {
    // ignore quota errors
  }
}

function sanitizeEbookProgress(progress?: Partial<EbookUnitProgress>): EbookUnitProgress {
  return {
    mcqAnswers: progress?.mcqAnswers && typeof progress.mcqAnswers === 'object' ? progress.mcqAnswers : {},
    fillAnswers: progress?.fillAnswers && typeof progress.fillAnswers === 'object' ? progress.fillAnswers : {},
    matchAnswers: progress?.matchAnswers && typeof progress.matchAnswers === 'object' ? progress.matchAnswers : {},
    rewriteAnswers: progress?.rewriteAnswers && typeof progress.rewriteAnswers === 'object' ? progress.rewriteAnswers : {},
    checkedBlocks: progress?.checkedBlocks && typeof progress.checkedBlocks === 'object' ? progress.checkedBlocks : {},
    correctCount: Math.max(0, Math.floor(Number(progress?.correctCount) || 0)),
    totalCount: Math.max(0, Math.floor(Number(progress?.totalCount) || 0)),
  };
}

export async function listEbooks(uid: string | null): Promise<EbookDocument[]> {
  if (!uid) {
    return readLocalEbooks().sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  }
  const path = `users/${uid}/ebooks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'ebooks'),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        title: String(data.title || 'Ebook'),
        fileName: String(data.fileName || ''),
        language: (data.language || 'en') as LanguageCode,
        nativeLanguage: (data.nativeLanguage || 'vi') as NativeLanguageCode,
        totalPages: Number(data.totalPages) || 1,
        scannedPages: Number(data.scannedPages) || 0,
        lastScannedPage: Number(data.lastScannedPage) || 0,
        unitCount: Number(data.unitCount) || 0,
        exerciseCount: Number(data.exerciseCount) || 0,
        completedExercises: Number(data.completedExercises) || 0,
        status: (data.status || 'paused') as EbookScanStatus,
        summary: String(data.summary || ''),
        createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
        updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (err) {
    // Fallback without orderBy index if composite index is still building
    try {
      const qFallback = query(
        collection(db, 'users', uid, 'ebooks'),
        where('userId', '==', uid),
        limit(40)
      );
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || uid),
            title: String(data.title || 'Ebook'),
            fileName: String(data.fileName || ''),
            language: (data.language || 'en') as LanguageCode,
            nativeLanguage: (data.nativeLanguage || 'vi') as NativeLanguageCode,
            totalPages: Number(data.totalPages) || 1,
            scannedPages: Number(data.scannedPages) || 0,
            lastScannedPage: Number(data.lastScannedPage) || 0,
            unitCount: Number(data.unitCount) || 0,
            exerciseCount: Number(data.exerciseCount) || 0,
            completedExercises: Number(data.completedExercises) || 0,
            status: (data.status || 'paused') as EbookScanStatus,
            summary: String(data.summary || ''),
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
    } catch {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }
}

export async function createEbookDoc(
  uid: string | null,
  input: {
    title: string;
    fileName: string;
    language: LanguageCode;
    nativeLanguage: NativeLanguageCode;
    totalPages: number;
    summary?: string;
  }
): Promise<EbookDocument> {
  const id = makeValidDocId('ebook');
  const now = Date.now();
  const totalPages = Math.max(1, Math.min(3000, Math.floor(input.totalPages)));
  const cleanDoc: EbookDocument = {
    id,
    userId: uid || 'local',
    title: input.title.trim().slice(0, 180) || 'Ebook',
    fileName: input.fileName.trim().slice(0, 200) || 'ebook.pdf',
    language: input.language,
    nativeLanguage: input.nativeLanguage,
    totalPages,
    scannedPages: 0,
    lastScannedPage: 0,
    unitCount: 0,
    exerciseCount: 0,
    completedExercises: 0,
    status: 'scanning',
    summary: (input.summary || '').trim().slice(0, 800),
    createdAtMs: now,
    updatedAtMs: now,
  };

  if (!uid) {
    const existing = readLocalEbooks();
    writeLocalEbooks([cleanDoc, ...existing]);
    return cleanDoc;
  }

  const path = `users/${uid}/ebooks/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'ebooks', id), {
      userId: uid,
      title: cleanDoc.title,
      fileName: cleanDoc.fileName,
      language: cleanDoc.language,
      nativeLanguage: cleanDoc.nativeLanguage,
      totalPages: cleanDoc.totalPages,
      scannedPages: 0,
      lastScannedPage: 0,
      unitCount: 0,
      exerciseCount: 0,
      completedExercises: 0,
      status: 'scanning',
      summary: cleanDoc.summary,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return cleanDoc;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateEbookDoc(
  uid: string | null,
  ebookId: string,
  totalPages: number,
  patch: Partial<
    Pick<
      EbookDocument,
      | 'title'
      | 'scannedPages'
      | 'lastScannedPage'
      | 'unitCount'
      | 'exerciseCount'
      | 'completedExercises'
      | 'status'
      | 'summary'
    >
  >
): Promise<void> {
  const safeTotal = Math.max(1, Math.min(3000, Math.floor(totalPages)));
  const payload: Record<string, unknown> = {};
  if (typeof patch.title === 'string' && patch.title.trim()) {
    payload.title = patch.title.trim().slice(0, 180);
  }
  if (typeof patch.scannedPages === 'number') {
    payload.scannedPages = Math.max(0, Math.min(safeTotal, Math.floor(patch.scannedPages)));
  }
  if (typeof patch.lastScannedPage === 'number') {
    payload.lastScannedPage = Math.max(0, Math.min(safeTotal, Math.floor(patch.lastScannedPage)));
  }
  if (typeof patch.unitCount === 'number') {
    payload.unitCount = Math.max(0, Math.min(1000, Math.floor(patch.unitCount)));
  }
  if (typeof patch.exerciseCount === 'number') {
    payload.exerciseCount = Math.max(0, Math.min(20000, Math.floor(patch.exerciseCount)));
  }
  if (typeof patch.completedExercises === 'number') {
    payload.completedExercises = Math.max(0, Math.min(20000, Math.floor(patch.completedExercises)));
  }
  if (patch.status) {
    payload.status = patch.status;
  }
  if (typeof patch.summary === 'string') {
    payload.summary = patch.summary.trim().slice(0, 800);
  }

  if (!uid) {
    const list = readLocalEbooks().map((eb) =>
      eb.id === ebookId ? { ...eb, ...payload, updatedAtMs: Date.now() } : eb
    );
    writeLocalEbooks(list);
    return;
  }

  const path = `users/${uid}/ebooks/${ebookId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'ebooks', ebookId), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listEbookUnits(uid: string | null, ebookId: string): Promise<EbookUnitDoc[]> {
  if (!uid) {
    return readLocalUnits(ebookId).sort((a, b) => a.orderIndex - b.orderIndex);
  }
  const path = `users/${uid}/ebooks/${ebookId}/units`;
  try {
    const q = query(
      collection(db, 'users', uid, 'ebooks', ebookId, 'units'),
      where('userId', '==', uid),
      where('ebookId', '==', ebookId),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId || uid),
          ebookId: String(data.ebookId || ebookId),
          orderIndex: Number(data.orderIndex) || 0,
          pageStart: Number(data.pageStart) || 1,
          pageEnd: Number(data.pageEnd) || Number(data.pageStart) || 1,
          title: String(data.title || 'Bài học'),
          titleVi: String(data.titleVi || ''),
          aiSummaryVi: String(data.aiSummaryVi || ''),
          lessonSections: Array.isArray(data.lessonSections) ? data.lessonSections : [],
          keyVocab: Array.isArray(data.keyVocab) ? data.keyVocab : [],
          exercises: Array.isArray(data.exercises) ? data.exercises : [],
          progress: sanitizeEbookProgress(data.progress),
          createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          updatedAtMs: data.updatedAt?.toMillis?.() ?? Date.now(),
        } as EbookUnitDoc;
      })
      .sort((a, b) => a.orderIndex - b.orderIndex);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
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

export async function saveEbookUnit(
  uid: string | null,
  unitInput: Omit<EbookUnitDoc, 'id' | 'userId' | 'createdAtMs' | 'updatedAtMs'> & { id?: string }
): Promise<EbookUnitDoc> {
  const unitId = (unitInput.id || makeValidDocId(`u${unitInput.orderIndex + 1}`)).replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  const pageStart = Math.max(1, Math.min(3000, Math.floor(unitInput.pageStart)));
  const pageEnd = Math.max(pageStart, Math.min(3000, Math.floor(unitInput.pageEnd)));
  const now = Date.now();

  const sanitized: EbookUnitDoc = {
    id: unitId,
    userId: uid || 'local',
    ebookId: unitInput.ebookId,
    orderIndex: Math.max(0, Math.min(2000, Math.floor(unitInput.orderIndex))),
    pageStart,
    pageEnd,
    title: unitInput.title.trim().slice(0, 200) || `Trang ${pageStart}`,
    titleVi: (unitInput.titleVi || '').trim().slice(0, 200),
    aiSummaryVi: (unitInput.aiSummaryVi || '').trim().slice(0, 1000),
    lessonSections: stripUndefined((unitInput.lessonSections || []).slice(0, 25)),
    keyVocab: stripUndefined((unitInput.keyVocab || []).slice(0, 40)),
    exercises: stripUndefined((unitInput.exercises || []).slice(0, 25)),
    progress: stripUndefined(sanitizeEbookProgress(unitInput.progress)),
    createdAtMs: now,
    updatedAtMs: now,
  };

  if (!uid) {
    const existing = readLocalUnits(sanitized.ebookId);
    const filtered = existing.filter((u) => u.id !== sanitized.id);
    writeLocalUnits(
      sanitized.ebookId,
      [...filtered, sanitized].sort((a, b) => a.orderIndex - b.orderIndex)
    );
    return sanitized;
  }

  const path = `users/${uid}/ebooks/${sanitized.ebookId}/units/${sanitized.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'ebooks', sanitized.ebookId, 'units', sanitized.id), {
      userId: uid,
      ebookId: sanitized.ebookId,
      orderIndex: sanitized.orderIndex,
      pageStart: sanitized.pageStart,
      pageEnd: sanitized.pageEnd,
      title: sanitized.title,
      titleVi: sanitized.titleVi,
      aiSummaryVi: sanitized.aiSummaryVi,
      lessonSections: sanitized.lessonSections,
      keyVocab: sanitized.keyVocab,
      exercises: sanitized.exercises,
      progress: sanitized.progress,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return sanitized;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateEbookUnitContent(
  uid: string | null,
  unit: EbookUnitDoc
): Promise<EbookUnitDoc> {
  const pageEnd = Math.max(unit.pageStart, Math.min(3000, Math.floor(unit.pageEnd)));
  const title = unit.title.trim().slice(0, 200) || `Trang ${unit.pageStart}`;
  const titleVi = (unit.titleVi || '').trim().slice(0, 200);
  const aiSummaryVi = (unit.aiSummaryVi || '').trim().slice(0, 1000);
  const lessonSections = stripUndefined((unit.lessonSections || []).slice(0, 25));
  const keyVocab = stripUndefined((unit.keyVocab || []).slice(0, 40));
  const exercises = stripUndefined((unit.exercises || []).slice(0, 25));

  const updated: EbookUnitDoc = {
    ...unit,
    pageEnd,
    title,
    titleVi,
    aiSummaryVi,
    lessonSections,
    keyVocab,
    exercises,
    updatedAtMs: Date.now(),
  };

  if (!uid) {
    const existing = readLocalUnits(unit.ebookId).map((u) => (u.id === unit.id ? updated : u));
    writeLocalUnits(unit.ebookId, existing);
    return updated;
  }

  const path = `users/${uid}/ebooks/${unit.ebookId}/units/${unit.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'ebooks', unit.ebookId, 'units', unit.id), {
      pageEnd,
      title,
      titleVi,
      aiSummaryVi,
      lessonSections,
      keyVocab,
      exercises,
      updatedAt: serverTimestamp(),
    });
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateEbookUnitProgress(
  uid: string | null,
  ebookId: string,
  unitId: string,
  progress: EbookUnitProgress
): Promise<void> {
  const cleanProgress = sanitizeEbookProgress(progress);
  if (!uid) {
    const units = readLocalUnits(ebookId).map((u) =>
      u.id === unitId ? { ...u, progress: cleanProgress, updatedAtMs: Date.now() } : u
    );
    writeLocalUnits(ebookId, units);
    return;
  }

  const path = `users/${uid}/ebooks/${ebookId}/units/${unitId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'ebooks', ebookId, 'units', unitId), {
      progress: cleanProgress,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteEbookWithUnits(uid: string | null, ebookId: string): Promise<void> {
  if (!uid) {
    const next = readLocalEbooks().filter((e) => e.id !== ebookId);
    writeLocalEbooks(next);
    try {
      localStorage.removeItem(`${LS_UNITS_PREFIX}${ebookId}`);
    } catch {
      // ignore
    }
    return;
  }

  const unitsPath = `users/${uid}/ebooks/${ebookId}/units`;
  try {
    const units = await listEbookUnits(uid, ebookId);
    for (const u of units) {
      await deleteDoc(doc(db, 'users', uid, 'ebooks', ebookId, 'units', u.id));
    }
    await deleteDoc(doc(db, 'users', uid, 'ebooks', ebookId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, unitsPath);
  }
}
