import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  FileUp,
  Languages,
  Layers,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ScanText,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { LANGUAGES } from '../data/languages';
import { playTextAudio } from '../lib/audio';
import {
  buildAnswerKeyHintForBatch,
  extractAllEbookPages,
  type ExtractedEbookBundle,
  type ExtractedEbookPage,
} from '../lib/ebookExtractor';
import {
  countExercisesInUnit,
  createEmptyUnitProgress,
  createEbookDoc,
  deleteEbookWithUnits,
  listEbooks,
  listEbookUnits,
  saveEbookUnit,
  updateEbookDoc,
  updateEbookUnitContent,
  updateEbookUnitProgress,
} from '../lib/ebookStorage';
import type {
  EbookDocument,
  EbookExerciseBlock,
  EbookKeyVocab,
  EbookLessonSection,
  EbookUnitDoc,
  EbookUnitProgress,
  LanguageCode,
} from '../types/learning';
import { EbookExercisePanel } from './EbookExercisePanel';

interface ScanBatchLogEntry {
  rangeLabel: string;
  pageStart: number;
  pageEnd: number;
  status: 'ok' | 'meta' | 'error';
  detail: string;
}

interface ScannedBatchApiUnit {
  pageStart: number;
  pageEnd: number;
  title: string;
  titleVi: string;
  aiSummaryVi: string;
  lessonSections: EbookLessonSection[];
  keyVocab: EbookKeyVocab[];
  exercises: EbookExerciseBlock[];
}

interface ScannedBatchApiResponse {
  metaPagesNote: string;
  bookSummaryHint: string;
  units: ScannedBatchApiUnit[];
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const CJK_REGEX = /[\u4e00-\u9fff]/;

function hasCjkText(value?: string | null): boolean {
  return Boolean(value && CJK_REGEX.test(value));
}

function collectChineseExplanationStrings(unit: EbookUnitDoc): string[] {
  const unique = new Set<string>();
  const add = (val?: string | null) => {
    const trimmed = val?.trim();
    if (trimmed && CJK_REGEX.test(trimmed)) {
      unique.add(trimmed);
    }
  };

  add(unit.titleVi);
  add(unit.aiSummaryVi);
  for (const sec of unit.lessonSections) {
    add(sec.aiExplanationVi);
    for (const kp of sec.keyPoints) add(kp);
  }
  for (const kv of unit.keyVocab) {
    add(kv.meaningVi);
  }
  for (const ex of unit.exercises) {
    add(ex.instructionVi);
    for (const m of ex.mcqItems || []) add(m.explanationVi);
    for (const f of ex.fillItems || []) {
      add(f.hintVi);
      add(f.explanationVi);
    }
    for (const p of ex.matchingPairs || []) add(p.noteVi);
    for (const r of ex.rewriteItems || []) {
      add(r.targetHintVi);
      add(r.explanationVi);
    }
  }
  return Array.from(unique);
}

function applyTranslatedExplanations(
  unit: EbookUnitDoc,
  map: Map<string, string>
): EbookUnitDoc {
  const tr = (val: string): string => {
    const trimmed = val?.trim();
    if (!trimmed) return val;
    return map.get(trimmed) ?? val;
  };
  return {
    ...unit,
    titleVi: tr(unit.titleVi),
    aiSummaryVi: tr(unit.aiSummaryVi),
    lessonSections: unit.lessonSections.map((sec) => ({
      ...sec,
      aiExplanationVi: tr(sec.aiExplanationVi),
      keyPoints: sec.keyPoints.map((kp) => tr(kp)),
    })),
    keyVocab: unit.keyVocab.map((kv) => ({
      ...kv,
      meaningVi: tr(kv.meaningVi),
    })),
    exercises: unit.exercises.map((ex) => {
      const next: EbookExerciseBlock = {
        ...ex,
        instructionVi: tr(ex.instructionVi),
      };
      if (ex.mcqItems) {
        next.mcqItems = ex.mcqItems.map((m) => ({
          ...m,
          explanationVi: tr(m.explanationVi),
        }));
      }
      if (ex.fillItems) {
        next.fillItems = ex.fillItems.map((f) => ({
          ...f,
          hintVi: tr(f.hintVi),
          explanationVi: tr(f.explanationVi),
        }));
      }
      if (ex.matchingPairs) {
        next.matchingPairs = ex.matchingPairs.map((p) => ({
          ...p,
          noteVi: tr(p.noteVi),
        }));
      }
      if (ex.rewriteItems) {
        next.rewriteItems = ex.rewriteItems.map((r) => ({
          ...r,
          targetHintVi: tr(r.targetHintVi),
          explanationVi: tr(r.explanationVi),
        }));
      }
      return next;
    }),
  };
}

function buildMissingRangesFromUnits(
  totalPages: number,
  existingUnits: EbookUnitDoc[],
  chunkSize: number
): Array<{ start: number; end: number }> {
  const covered = new Set<number>();
  for (const u of existingUnits) {
    for (let p = u.pageStart; p <= u.pageEnd; p += 1) {
      covered.add(p);
    }
  }
  const missingPages: number[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (!covered.has(p)) missingPages.push(p);
  }
  if (missingPages.length === 0) return [];

  // Group into contiguous spans, then split each span by chunkSize
  const ranges: Array<{ start: number; end: number }> = [];
  let spanStart = missingPages[0];
  let spanPrev = missingPages[0];

  const pushSpan = (start: number, end: number) => {
    for (let p = start; p <= end; p += chunkSize) {
      ranges.push({ start: p, end: Math.min(end, p + chunkSize - 1) });
    }
  };

  for (let i = 1; i < missingPages.length; i += 1) {
    const cur = missingPages[i];
    if (cur === spanPrev + 1) {
      spanPrev = cur;
    } else {
      pushSpan(spanStart, spanPrev);
      spanStart = cur;
      spanPrev = cur;
    }
  }
  pushSpan(spanStart, spanPrev);
  return ranges;
}

export function EbookStudioTab() {
  const { user, profile, srsCards, addSrsCard, recordActivity, notify } = useLearning();
  const uid = user?.uid ?? null;

  // Library & selected book state
  const [ebooks, setEbooks] = useState<EbookDocument[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [selectedEbookId, setSelectedEbookId] = useState<string | null>(null);
  const [units, setUnits] = useState<EbookUnitDoc[]>([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [activeUnitIdx, setActiveUnitIdx] = useState(0);
  const [unitSearch, setUnitSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Study view controls
  const [showAiNotes, setShowAiNotes] = useState(true);
  const [mobilePane, setMobilePane] = useState<'lesson' | 'exercise'>('lesson');
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Upload & full-book scanning state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [pendingBundle, setPendingBundle] = useState<ExtractedEbookBundle | null>(null);
  const [resumeTargetEbookId, setResumeTargetEbookId] = useState<string | null>(null);
  const [bookTitleInput, setBookTitleInput] = useState('');
  const [scanLanguage, setScanLanguage] = useState<LanguageCode>(profile.activeLanguage);
  const [batchSize, setBatchSize] = useState<2 | 4 | 6>(4);
  const [extractingProgress, setExtractingProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);

  // Active live scanning state
  const [isScanning, setIsScanning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const pauseRequestedRef = useRef(false);
  const [scanStatusLine, setScanStatusLine] = useState('');
  const [scanErrorBanner, setScanErrorBanner] = useState<string | null>(null);
  const [scanLogs, setScanLogs] = useState<ScanBatchLogEntry[]>([]);
  const [showScanLog, setShowScanLog] = useState(false);
  const [failedRanges, setFailedRanges] = useState<Array<{ start: number; end: number }>>([]);
  const activeBundleRef = useRef<ExtractedEbookBundle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Legacy Chinese -> Vietnamese explanation conversion state
  const [translatingVi, setTranslatingVi] = useState(false);
  const [translateProgress, setTranslateProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const translateStopRef = useRef(false);

  useEffect(() => {
    setScanLanguage(profile.activeLanguage);
  }, [profile.activeLanguage]);

  const loadLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    try {
      const list = await listEbooks(uid);
      setEbooks(list);
      setSelectedEbookId((prev) => {
        if (prev && list.some((b) => b.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
      if (list.length === 0) {
        setScannerOpen(true);
      }
    } catch {
      // handled in storage helper
    } finally {
      setLoadingLibrary(false);
    }
  }, [uid]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    const onRestored = () => {
      void loadLibrary();
    };
    window.addEventListener('fluentis:backup-restored', onRestored);
    return () => window.removeEventListener('fluentis:backup-restored', onRestored);
  }, [loadLibrary]);

  const selectedEbook = useMemo(
    () => ebooks.find((b) => b.id === selectedEbookId) ?? null,
    [ebooks, selectedEbookId]
  );

  // Load units whenever selected ebook changes
  useEffect(() => {
    if (!selectedEbookId) {
      setUnits([]);
      setActiveUnitIdx(0);
      return;
    }
    let cancelled = false;
    setLoadingUnits(true);
    listEbookUnits(uid, selectedEbookId)
      .then((loaded) => {
        if (cancelled) return;
        setUnits(
          [...loaded].sort((a, b) => a.pageStart - b.pageStart || a.orderIndex - b.orderIndex)
        );
        setActiveUnitIdx(0);
      })
      .catch(() => {
        if (!cancelled) setUnits([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingUnits(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, selectedEbookId]);

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return units;
    return units.filter(
      (u) =>
        u.title.toLowerCase().includes(q) ||
        u.titleVi.toLowerCase().includes(q) ||
        `trang ${u.pageStart}`.includes(q)
    );
  }, [units, unitSearch]);

  const activeUnit = units[activeUnitIdx] ?? null;

  const chineseExplanationUnits = useMemo(
    () => units.filter((u) => collectChineseExplanationStrings(u).length > 0),
    [units]
  );

  const activeUnitHasChinese = useMemo(
    () => Boolean(activeUnit && collectChineseExplanationStrings(activeUnit).length > 0),
    [activeUnit]
  );

  const savedCardFronts = useMemo(
    () => new Set(srsCards.map((c) => c.front.trim().toLowerCase())),
    [srsCards]
  );

  const handleFileChosen = async (file: File | null, targetResumeBook?: EbookDocument) => {
    if (!file) return;
    setExtractError(null);
    setPendingBundle(null);
    setExtractingProgress({ current: 0, total: 1, label: 'Đang mở tệp ebook...' });

    try {
      const bundle = await extractAllEbookPages(file, (current, total, label) => {
        setExtractingProgress({ current, total, label });
      });
      setPendingBundle(bundle);
      activeBundleRef.current = bundle;
      setBookTitleInput(targetResumeBook ? targetResumeBook.title : bundle.suggestedTitle);
      setResumeTargetEbookId(targetResumeBook ? targetResumeBook.id : null);
      if (targetResumeBook) {
        setScanLanguage(targetResumeBook.language);
      }
      // Smart default batch size: 2 pages (<=40p), 4 pages (41..100p), 6 pages (>100p)
      setBatchSize(bundle.totalPages > 100 ? 6 : bundle.totalPages > 40 ? 4 : 2);
      setScannerOpen(true);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Không thể đọc tệp này. Vui lòng thử tệp PDF/TXT hợp lệ.'
      );
    } finally {
      setExtractingProgress(null);
    }
  };

  const scanOneBatchWithRetry = async (
    batchPages: ExtractedEbookPage[],
    params: {
      language: LanguageCode;
      bookTitle: string;
      previousUnitTitle: string;
      answerKeyHint: string;
    }
  ): Promise<ScannedBatchApiResponse> => {
    const rangeText =
      batchPages[0].pageNumber === batchPages[batchPages.length - 1].pageNumber
        ? `Trang ${batchPages[0].pageNumber}`
        : `Trang ${batchPages[0].pageNumber}–${batchPages[batchPages.length - 1].pageNumber}`;

    let lastError: Error & { status?: number; isDailyLimit?: boolean } = new Error('Lỗi kết nối AI');

    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (pauseRequestedRef.current) {
        throw Object.assign(new Error('Người dùng đã tạm dừng.'), { status: 0 });
      }
      try {
        const res = await fetch('/api/ai/scan-ebook-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pages: batchPages.map((p) => ({
              pageNumber: p.pageNumber,
              text: p.text,
              imageBase64: p.imageBase64,
              mimeType: p.mimeType,
            })),
            language: params.language,
            nativeLanguage: 'vi',
            bookTitle: params.bookTitle,
            previousUnitTitle: params.previousUnitTitle,
            answerKeyHint: params.answerKeyHint,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          const errObj = Object.assign(new Error(data?.error || `HTTP ${res.status}`), {
            status: res.status,
            isDailyLimit: Boolean(data?.isDailyLimit),
          });
          throw errObj;
        }
        return data as ScannedBatchApiResponse;
      } catch (err) {
        const typedErr = (
          err instanceof Error ? err : new Error(String(err))
        ) as Error & { status?: number; isDailyLimit?: boolean };
        lastError = typedErr;

        // If daily Free Tier quota is exhausted, abort retries immediately so we auto-pause cleanly
        if (typedErr.status === 429 && typedErr.isDailyLimit) {
          throw typedErr;
        }

        if (attempt < 2) {
          // For per-minute 429, wait a meaningful cooldown (15s -> 30s) with visible countdown
          const waitSec = typedErr.status === 429 ? (attempt === 0 ? 15 : 30) : attempt === 0 ? 2 : 5;
          for (let sec = waitSec; sec > 0; sec -= 1) {
            if (pauseRequestedRef.current) break;
            setScanStatusLine(
              typedErr.status === 429
                ? `${rangeText}: AI tạm chạm giới hạn phút (429) — tự chờ ${sec}s rồi thử lại...`
                : `${rangeText}: đang thử lại sau ${sec}s (lần ${attempt + 2}/3)...`
            );
            await sleep(1000);
          }
        }
      }
    }
    throw lastError;
  };

  const runBatchRangesScan = async (
    ebook: EbookDocument,
    bundle: ExtractedEbookBundle,
    ranges: Array<{ start: number; end: number }>,
    existingUnits: EbookUnitDoc[],
    options?: { coversAllRemaining?: boolean }
  ) => {
    setIsScanning(true);
    setIsPaused(false);
    setScanErrorBanner(null);
    pauseRequestedRef.current = false;
    setSelectedEbookId(ebook.id);

    let runningUnits = [...existingUnits].sort(
      (a, b) => a.pageStart - b.pageStart || a.orderIndex - b.orderIndex
    );
    let runningScannedPages = ebook.scannedPages;
    let runningLastPage = ebook.lastScannedPage;
    let runningSummary = ebook.summary;
    const newFailedRanges: Array<{ start: number; end: number }> = [];
    const answerKeySet = new Set(bundle.answerKeyPages);
    let consecutiveQuotaFailures = 0;
    let pausedDueToError: string | null = null;

    const persistEbookProgress = async (status: EbookDocument['status']) => {
      const totalExercises = runningUnits.reduce((sum, u) => sum + countExercisesInUnit(u), 0);
      await updateEbookDoc(uid, ebook.id, bundle.totalPages, {
        status,
        scannedPages: runningScannedPages,
        lastScannedPage: runningLastPage,
        unitCount: runningUnits.length,
        exerciseCount: totalExercises,
        summary: runningSummary,
      });
      setEbooks((prev) =>
        prev.map((b) =>
          b.id === ebook.id
            ? {
                ...b,
                status,
                scannedPages: runningScannedPages,
                lastScannedPage: runningLastPage,
                unitCount: runningUnits.length,
                exerciseCount: totalExercises,
                summary: runningSummary,
              }
            : b
        )
      );
      return totalExercises;
    };

    for (const range of ranges) {
      if (pauseRequestedRef.current) {
        setIsPaused(true);
        setScanStatusLine(`Đã tạm dừng tại trang ${runningLastPage}/${bundle.totalPages}.`);
        await persistEbookProgress('paused');
        setIsScanning(false);
        return;
      }

      const batchPages = bundle.pages.filter(
        (p) => p.pageNumber >= range.start && p.pageNumber <= range.end
      );
      if (batchPages.length === 0) continue;

      const rangeLabel =
        range.start === range.end ? `Trang ${range.start}` : `Trang ${range.start}–${range.end}`;

      // Fast local pass: if EVERY page in this batch is an Answer Key page or blank page,
      // account for it immediately without wasting Gemini API quota!
      const allAnswerKeyOrBlank = batchPages.every(
        (p) =>
          answerKeySet.has(p.pageNumber) ||
          (!p.isVisualFallback && p.text.replace(/\s+/g, '').length < 25)
      );

      if (allAnswerKeyOrBlank) {
        const hasKey = batchPages.some((p) => answerKeySet.has(p.pageNumber));
        setScanLogs((prev) => [
          {
            rangeLabel,
            pageStart: range.start,
            pageEnd: range.end,
            status: 'meta',
            detail: hasKey
              ? 'Trang Đáp án cuối sách (đã nạp làm bộ đối chiếu bài tập — không tốn lượt AI)'
              : 'Trang trắng / ít chữ (đã bỏ qua tự động)',
          },
          ...prev,
        ]);
        runningScannedPages = Math.min(bundle.totalPages, runningScannedPages + batchPages.length);
        runningLastPage = Math.max(runningLastPage, range.end);
        await persistEbookProgress(
          runningScannedPages >= bundle.totalPages ? 'completed' : 'scanning'
        );
        continue;
      }

      setScanStatusLine(
        `AI đang phân tích ${rangeLabel} / ${bundle.totalPages} trang (${Math.round(
          (runningScannedPages / bundle.totalPages) * 100
        )}%)...`
      );

      try {
        const answerKeyHint = buildAnswerKeyHintForBatch(batchPages, bundle.answerKeyMap);
        const prevUnitTitle = runningUnits[runningUnits.length - 1]?.title || '';

        const result = await scanOneBatchWithRetry(batchPages, {
          language: ebook.language,
          bookTitle: ebook.title,
          previousUnitTitle: prevUnitTitle,
          answerKeyHint,
        });

        consecutiveQuotaFailures = 0;

        if (!runningSummary && result.bookSummaryHint) {
          runningSummary = result.bookSummaryHint;
        }

        if (result.units.length > 0) {
          for (const apiUnit of result.units) {
            const savedUnit = await saveEbookUnit(uid, {
              ebookId: ebook.id,
              orderIndex: runningUnits.length,
              pageStart: apiUnit.pageStart,
              pageEnd: apiUnit.pageEnd,
              title: apiUnit.title,
              titleVi: apiUnit.titleVi,
              aiSummaryVi: apiUnit.aiSummaryVi,
              lessonSections: apiUnit.lessonSections,
              keyVocab: apiUnit.keyVocab,
              exercises: apiUnit.exercises,
              progress: createEmptyUnitProgress(),
            });
            runningUnits = [...runningUnits, savedUnit].sort(
              (a, b) => a.pageStart - b.pageStart || a.orderIndex - b.orderIndex
            );
          }
          setUnits(runningUnits);
          setScanLogs((prev) => [
            {
              rangeLabel,
              pageStart: range.start,
              pageEnd: range.end,
              status: 'ok',
              detail: `Tạo ${result.units.length} bài học (${result.units.reduce(
                (s, u) => s + u.exercises.length,
                0
              )} phần bài tập)${result.metaPagesNote ? ` · ${result.metaPagesNote}` : ''}`,
            },
            ...prev,
          ]);
        } else {
          setScanLogs((prev) => [
            {
              rangeLabel,
              pageStart: range.start,
              pageEnd: range.end,
              status: 'meta',
              detail: result.metaPagesNote || 'Trang bìa / Mục lục / Đáp án / Trang trắng (đã đối chiếu)',
            },
            ...prev,
          ]);
        }

        runningScannedPages = Math.min(bundle.totalPages, runningScannedPages + batchPages.length);
        runningLastPage = Math.max(runningLastPage, range.end);
        await persistEbookProgress(
          runningScannedPages >= bundle.totalPages ? 'completed' : 'scanning'
        );

        // Gentle 700ms pacing delay between API batches to avoid RPM burst throttling on long books
        if (!pauseRequestedRef.current) {
          await sleep(700);
        }
      } catch (err) {
        const typedErr = (
          err instanceof Error ? err : new Error(String(err))
        ) as Error & { status?: number; isDailyLimit?: boolean };
        const errMsg = typedErr.message || 'Lỗi quét lượt này';

        newFailedRanges.push(range);
        setScanLogs((prev) => [
          {
            rangeLabel,
            pageStart: range.start,
            pageEnd: range.end,
            status: 'error',
            detail: errMsg,
          },
          ...prev,
        ]);

        if (typedErr.status === 429) {
          consecutiveQuotaFailures += 1;
        }

        // Auto-pause immediately on daily quota exhaustion OR 2 consecutive 429 errors
        // so we NEVER burn through pages 45..318 silently!
        if ((typedErr.status === 429 && typedErr.isDailyLimit) || consecutiveQuotaFailures >= 2) {
          pausedDueToError = errMsg;
          setIsPaused(true);
          setScanErrorBanner(errMsg);
          setShowScanLog(true);
          break;
        } else {
          setScanErrorBanner(`${rangeLabel}: ${errMsg}`);
        }
      }
    }

    setFailedRanges(newFailedRanges);

    // If this run covered every remaining page cleanly with zero failures & no pause,
    // guarantee scannedPages reaches 100% (totalPages) and mark completed!
    const allRemainingCompleted =
      !pausedDueToError &&
      newFailedRanges.length === 0 &&
      (Boolean(options?.coversAllRemaining) || runningScannedPages >= bundle.totalPages);

    if (allRemainingCompleted) {
      runningScannedPages = bundle.totalPages;
      runningLastPage = bundle.totalPages;
    }

    const finalStatus: EbookDocument['status'] = pausedDueToError
      ? 'paused'
      : newFailedRanges.length > 0
        ? 'error'
        : runningScannedPages >= bundle.totalPages
          ? 'completed'
          : 'paused';

    const totalExercises = await persistEbookProgress(finalStatus);

    if (pausedDueToError) {
      const nextResumePage = Math.min(bundle.totalPages, runningLastPage + 1);
      setScanStatusLine(
        runningLastPage >= bundle.totalPages
          ? `Đã tạm dừng ở trang cuối (${bundle.totalPages}/${bundle.totalPages}). Còn ${bundle.totalPages - runningScannedPages} trang bị gián đoạn cần quét bù.`
          : `Đã tự động tạm dừng tại trang ${runningLastPage}/${bundle.totalPages} để giữ an toàn dữ liệu. Bấm "Quét tiếp từ trang ${nextResumePage}" khi sẵn sàng.`
      );
    } else if (finalStatus === 'completed') {
      setScanErrorBanner(null);
      setScanStatusLine(
        `Hoàn tất quét 100% (${bundle.totalPages}/${bundle.totalPages} trang) · ${runningUnits.length} bài học · ${totalExercises} câu bài tập.`
      );
      notify(`Đã quét đủ ${bundle.totalPages}/${bundle.totalPages} trang ebook "${ebook.title}"!`);
    } else if (newFailedRanges.length > 0) {
      setScanStatusLine(
        `Đã quét ${runningScannedPages}/${bundle.totalPages} trang. Còn ${newFailedRanges.length} đoạn lỗi — bấm "Quét lại đoạn lỗi" để đảm bảo đủ 100%.`
      );
    } else if (runningLastPage >= bundle.totalPages) {
      const missingCount = Math.max(0, bundle.totalPages - runningScannedPages);
      setScanStatusLine(
        `Đã quét tới trang cuối (${bundle.totalPages}/${bundle.totalPages}). Còn ${missingCount} trang từng bị lỗi ở lần quét trước — bấm "Quét bù trang còn thiếu" hoặc "Đánh dấu hoàn tất".`
      );
    } else {
      setScanStatusLine(
        `Đã dừng tại trang ${runningLastPage}/${bundle.totalPages} (${runningUnits.length} bài học · ${totalExercises} câu bài tập).`
      );
    }
    setIsScanning(false);
  };

  const handleStartFullScan = async () => {
    if (!pendingBundle || isScanning) return;
    setScanLogs([]);
    setFailedRanges([]);

    let targetBook: EbookDocument;
    let existingUnits: EbookUnitDoc[] = [];
    let ranges: Array<{ start: number; end: number }> = [];
    let coversAllRemaining = false;

    if (resumeTargetEbookId) {
      const found = ebooks.find((b) => b.id === resumeTargetEbookId);
      if (found) {
        targetBook = found;
        existingUnits = await listEbookUnits(uid, found.id);
        if (found.lastScannedPage >= pendingBundle.totalPages) {
          // Book already reached last page earlier with middle gaps: scan ONLY missing pages!
          ranges = buildMissingRangesFromUnits(pendingBundle.totalPages, existingUnits, batchSize);
          coversAllRemaining = true;
        } else {
          const startPage = Math.max(1, found.lastScannedPage + 1);
          for (let p = startPage; p <= pendingBundle.totalPages; p += batchSize) {
            ranges.push({
              start: p,
              end: Math.min(pendingBundle.totalPages, p + batchSize - 1),
            });
          }
          coversAllRemaining = found.scannedPages >= found.lastScannedPage;
        }
      } else {
        targetBook = await createEbookDoc(uid, {
          title: bookTitleInput.trim() || pendingBundle.suggestedTitle,
          fileName: pendingBundle.fileName,
          language: scanLanguage,
          nativeLanguage: 'vi',
          totalPages: pendingBundle.totalPages,
        });
        setEbooks((prev) => [targetBook, ...prev]);
        for (let p = 1; p <= pendingBundle.totalPages; p += batchSize) {
          ranges.push({
            start: p,
            end: Math.min(pendingBundle.totalPages, p + batchSize - 1),
          });
        }
        coversAllRemaining = true;
      }
    } else {
      targetBook = await createEbookDoc(uid, {
        title: bookTitleInput.trim() || pendingBundle.suggestedTitle,
        fileName: pendingBundle.fileName,
        language: scanLanguage,
        nativeLanguage: 'vi',
        totalPages: pendingBundle.totalPages,
      });
      setEbooks((prev) => [targetBook, ...prev]);
      setUnits([]);
      for (let p = 1; p <= pendingBundle.totalPages; p += batchSize) {
        ranges.push({
          start: p,
          end: Math.min(pendingBundle.totalPages, p + batchSize - 1),
        });
      }
      coversAllRemaining = true;
    }

    activeBundleRef.current = pendingBundle;
    setPendingBundle(null);
    setResumeTargetEbookId(null);

    if (ranges.length === 0) {
      // Every page is already covered! Finalize immediately to 100%.
      await updateEbookDoc(uid, targetBook.id, pendingBundle.totalPages, {
        scannedPages: pendingBundle.totalPages,
        lastScannedPage: pendingBundle.totalPages,
        status: 'completed',
      });
      setEbooks((prev) =>
        prev.map((b) =>
          b.id === targetBook.id
            ? {
                ...b,
                scannedPages: pendingBundle.totalPages,
                lastScannedPage: pendingBundle.totalPages,
                status: 'completed',
              }
            : b
        )
      );
      setScanStatusLine(
        `Hoàn tất quét 100% (${pendingBundle.totalPages}/${pendingBundle.totalPages} trang).`
      );
      notify(`Ebook "${targetBook.title}" đã đủ 100% số trang!`);
      return;
    }

    await runBatchRangesScan(targetBook, pendingBundle, ranges, existingUnits, {
      coversAllRemaining,
    });
  };

  const handleRetryFailedRanges = async () => {
    if (!selectedEbook || !activeBundleRef.current || failedRanges.length === 0 || isScanning) {
      return;
    }
    const toRetry = [...failedRanges];
    setFailedRanges([]);
    await runBatchRangesScan(selectedEbook, activeBundleRef.current, toRetry, units);
  };

  const handlePauseScan = () => {
    pauseRequestedRef.current = true;
    setScanStatusLine('Đang lưu lượt quét hiện tại rồi tạm dừng...');
  };

  const handleMarkCompleted = async (ebook: EbookDocument) => {
    await updateEbookDoc(uid, ebook.id, ebook.totalPages, {
      scannedPages: ebook.totalPages,
      lastScannedPage: ebook.totalPages,
      status: 'completed',
    });
    setEbooks((prev) =>
      prev.map((b) =>
        b.id === ebook.id
          ? {
              ...b,
              scannedPages: ebook.totalPages,
              lastScannedPage: ebook.totalPages,
              status: 'completed',
            }
          : b
      )
    );
    setScanErrorBanner(null);
    setFailedRanges([]);
    setScanStatusLine(
      `Đã hoàn tất (${ebook.totalPages}/${ebook.totalPages} trang) · ${ebook.unitCount} bài học · ${ebook.exerciseCount} câu bài tập.`
    );
    notify(`Đã đánh dấu hoàn tất ebook "${ebook.title}".`);
  };

  const handleResumeInMemory = async () => {
    if (!selectedEbook || !activeBundleRef.current || isScanning) return;
    const bundle = activeBundleRef.current;
    let ranges: Array<{ start: number; end: number }> = [];
    let coversAllRemaining = false;

    if (selectedEbook.lastScannedPage >= bundle.totalPages) {
      ranges = buildMissingRangesFromUnits(bundle.totalPages, units, batchSize);
      coversAllRemaining = true;
      if (ranges.length === 0) {
        await handleMarkCompleted(selectedEbook);
        return;
      }
    } else {
      const startPage = Math.max(1, selectedEbook.lastScannedPage + 1);
      for (let p = startPage; p <= bundle.totalPages; p += batchSize) {
        ranges.push({
          start: p,
          end: Math.min(bundle.totalPages, p + batchSize - 1),
        });
      }
      coversAllRemaining = selectedEbook.scannedPages >= selectedEbook.lastScannedPage;
    }

    await runBatchRangesScan(selectedEbook, bundle, ranges, units, { coversAllRemaining });
  };

  const handleTranslateUnitsToVi = async (targetUnits: EbookUnitDoc[]) => {
    if (!selectedEbook || translatingVi || targetUnits.length === 0) return;
    setTranslatingVi(true);
    translateStopRef.current = false;
    setTranslateProgress({ done: 0, total: targetUnits.length });

    let convertedCount = 0;
    let remainingAfterCount = 0;
    try {
      for (let i = 0; i < targetUnits.length; i += 1) {
        if (translateStopRef.current) break;
        const unit = targetUnits[i];
        const strings = collectChineseExplanationStrings(unit);
        if (strings.length === 0) {
          setTranslateProgress({ done: i + 1, total: targetUnits.length });
          continue;
        }

        const translatedMap = new Map<string, string>();
        for (let start = 0; start < strings.length; start += 25) {
          if (translateStopRef.current) break;
          const chunk = strings.slice(start, start + 25);
          const res = await fetch('/api/ai/translate-strings-vi', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              texts: chunk,
              targetLanguage: selectedEbook.language,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data?.error || `Lỗi dịch HTTP ${res.status}`);
          }
          const arr = Array.isArray(data.translations) ? (data.translations as string[]) : [];
          chunk.forEach((orig, idx) => {
            const tr = arr[idx];
            if (typeof tr === 'string' && tr.trim()) {
              translatedMap.set(orig, tr.trim());
            }
          });
        }

        if (translateStopRef.current) break;
        const updatedUnit = applyTranslatedExplanations(unit, translatedMap);
        const saved = await updateEbookUnitContent(uid, updatedUnit);
        setUnits((prev) => prev.map((u) => (u.id === saved.id ? saved : u)));
        if (collectChineseExplanationStrings(saved).length > 0) {
          remainingAfterCount += 1;
        } else {
          convertedCount += 1;
        }
        setTranslateProgress({ done: i + 1, total: targetUnits.length });

        if (i + 1 < targetUnits.length) {
          await sleep(450);
        }
      }

      if (hasCjkText(selectedEbook.summary)) {
        try {
          const res = await fetch('/api/ai/translate-strings-vi', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              texts: [selectedEbook.summary],
              targetLanguage: selectedEbook.language,
            }),
          });
          const data = await res.json();
          const newSummary = Array.isArray(data.translations) ? data.translations[0] : '';
          if (typeof newSummary === 'string' && newSummary.trim()) {
            await updateEbookDoc(uid, selectedEbook.id, selectedEbook.totalPages, {
              summary: newSummary.trim(),
            });
            setEbooks((prev) =>
              prev.map((b) => (b.id === selectedEbook.id ? { ...b, summary: newSummary.trim() } : b))
            );
          }
        } catch {
          // non-critical summary translation failure
        }
      }

      if (convertedCount > 0 && remainingAfterCount === 0) {
        notify(
          translateStopRef.current
            ? `Đã tạm dừng — đã chuyển ${convertedCount} bài sang giải thích tiếng Việt.`
            : `Đã chuyển giải thích của ${convertedCount} bài sang tiếng Việt!`
        );
      } else if (remainingAfterCount > 0) {
        notify(
          `Đã cập nhật, nhưng vẫn còn ${remainingAfterCount} bài sót vài ký tự tiếng Trung — bấm dịch lại lần nữa nhé.`
        );
      }
    } catch (err) {
      notify(
        err instanceof Error
          ? `Tạm dừng dịch (${convertedCount}/${targetUnits.length} bài đã lưu): ${err.message}`
          : 'Không thể dịch giải thích lúc này.'
      );
    } finally {
      setTranslatingVi(false);
      setTranslateProgress(null);
      translateStopRef.current = false;
    }
  };

  const handleDeleteEbook = async (ebookId: string) => {
    await deleteEbookWithUnits(uid, ebookId);
    const remaining = ebooks.filter((b) => b.id !== ebookId);
    setEbooks(remaining);
    if (selectedEbookId === ebookId) {
      setSelectedEbookId(remaining[0]?.id ?? null);
    }
    setConfirmDeleteId(null);
    notify('Đã xóa ebook khỏi thư viện.');
  };

  const handleSaveUnitProgress = async (
    nextProgress: EbookUnitProgress,
    newlyCorrectCount: number
  ) => {
    if (!selectedEbook || !activeUnit) return;
    const updatedUnits = units.map((u) =>
      u.id === activeUnit.id ? { ...u, progress: nextProgress } : u
    );
    setUnits(updatedUnits);

    const totalCompleted = updatedUnits.reduce((sum, u) => sum + (u.progress?.correctCount || 0), 0);
    setEbooks((prev) =>
      prev.map((b) =>
        b.id === selectedEbook.id ? { ...b, completedExercises: totalCompleted } : b
      )
    );

    await updateEbookUnitProgress(uid, selectedEbook.id, activeUnit.id, nextProgress);
    await updateEbookDoc(uid, selectedEbook.id, selectedEbook.totalPages, {
      completedExercises: totalCompleted,
    });

    if (newlyCorrectCount > 0) {
      void recordActivity({
        metric: 'grammarDone',
        minutes: Math.max(1, Math.min(10, Math.ceil(newlyCorrectCount / 2))),
        xp: newlyCorrectCount * 8,
        language: selectedEbook.language,
      });
    }
  };

  const handlePlayAudio = async (id: string, text: string) => {
    if (!text.trim() || !selectedEbook) return;
    setSpeakingId(id);
    await playTextAudio(text.slice(0, 1200), selectedEbook.language, {
      onEnded: () => setSpeakingId((cur) => (cur === id ? null : cur)),
    });
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
    } catch {
      notify('Không thể sao chép vào bộ nhớ tạm.');
    }
  };

  const handleSaveVocabToSrs = async (vocab: EbookKeyVocab) => {
    if (!selectedEbook) return;
    const itemId = `eb_${vocab.term
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 40)}_${Date.now().toString(36).slice(-4)}`;
    const added = await addSrsCard({
      itemId,
      language: selectedEbook.language,
      category: 'vocabulary',
      level: profile.targetLevel || 'B1',
      front: vocab.term.slice(0, 280),
      back: `${vocab.phonetic ? `${vocab.phonetic} · ` : ''}${vocab.meaningVi}`.slice(0, 580),
      example: (vocab.example || vocab.term).slice(0, 480),
    });
    if (added) {
      notify(`Đã lưu "${vocab.term}" vào bộ thẻ SRS.`);
    }
  };

  const scanPercent = selectedEbook
    ? Math.min(100, Math.round((selectedEbook.scannedPages / Math.max(1, selectedEbook.totalPages)) * 100))
    : 0;

  return (
    <div className="space-y-5">
      {/* Header + Library Bar */}
      <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ScanText className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                Ebook AI Studio
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Quét trọn vẹn từng trang ebook (PDF / TXT) thành không gian học 2 cột: bài giảng gốc kèm giải thích AI bên trái, bài tập tương tác bên phải.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setResumeTargetEbookId(null);
              setScannerOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {scannerOpen ? 'Thu gọn khung quét' : 'Quét Ebook mới'}
          </button>
        </div>

        {/* Saved Ebooks Shelf */}
        {loadingLibrary ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
            <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
            Đang tải danh sách ebook đã quét...
          </div>
        ) : ebooks.length > 0 ? (
          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
            {ebooks.map((book) => {
              const isSelected = book.id === selectedEbookId;
              const pct = Math.min(
                100,
                Math.round((book.scannedPages / Math.max(1, book.totalPages)) * 100)
              );
              const langName = LANGUAGES.find((l) => l.code === book.language)?.nativeName || book.language;

              return (
                <div
                  key={book.id}
                  onClick={() => setSelectedEbookId(book.id)}
                  className={`min-w-[235px] max-w-[280px] shrink-0 rounded-xl border p-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/25'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] hover:border-rose-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {book.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {langName} · {book.scannedPages}/{book.totalPages} trang ({pct}%)
                      </p>
                    </div>
                    {confirmDeleteId === book.id ? (
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => void handleDeleteEbook(book.id)}
                          className="rounded-md bg-rose-600 text-white px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
                        >
                          Xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md border border-[#F0E1E7] dark:border-[#2E2740] px-1.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(book.id);
                        }}
                        title="Xóa ebook"
                        className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-[#2A243B] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        book.status === 'completed'
                          ? 'bg-emerald-500'
                          : book.status === 'error'
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      {book.unitCount} bài · {book.exerciseCount} câu
                    </span>
                    <span
                      className={
                        book.status === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                          : 'text-rose-600 dark:text-rose-400 font-medium'
                      }
                    >
                      {book.status === 'completed'
                        ? 'Đủ 100%'
                        : book.status === 'scanning'
                          ? 'Đang quét'
                          : 'Chưa xong'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Upload & Scanner Configuration Drawer */}
      {scannerOpen && (
        <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                {resumeTargetEbookId
                  ? 'Chọn lại tệp Ebook để quét tiếp các trang còn lại'
                  : 'Tải lên Ebook để AI quét toàn bộ 100% số trang'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hỗ trợ sách PDF văn bản, PDF ảnh scan (tự động OCR bằng AI), tệp .TXT / .MD dù ngắn 5 trang hay dài hàng trăm trang.
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              const target = resumeTargetEbookId
                ? ebooks.find((b) => b.id === resumeTargetEbookId)
                : undefined;
              void handleFileChosen(f, target);
              e.target.value = '';
            }}
            className="hidden"
          />

          {/* Dropzone */}
          {!pendingBundle && !extractingProgress && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0] ?? null;
                const target = resumeTargetEbookId
                  ? ebooks.find((b) => b.id === resumeTargetEbookId)
                  : undefined;
                void handleFileChosen(f, target);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-2xl border-2 border-dashed border-[#E6D1DA] dark:border-[#393050] hover:border-rose-500 bg-[#FDF8FA] dark:bg-[#13101A] p-8 text-center transition-colors cursor-pointer"
            >
              <FileUp className="w-9 h-9 text-rose-500 mx-auto mb-3" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Kéo thả tệp PDF / TXT / MD vào đây hoặc bấm để chọn từ máy
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                AI sẽ tự đọc từng trang từ trang 1 đến trang cuối cùng, tự đối chiếu Answer Key (nếu có) và lưu tự động từng đợt.
              </p>
            </div>
          )}

          {/* Extracting PDF pages progress */}
          {extractingProgress && (
            <div className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                  {extractingProgress.label}
                </span>
                <span className="tabular-nums">
                  {extractingProgress.current}/{extractingProgress.total}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-[#2A243B] overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{
                    width: `${Math.round(
                      (extractingProgress.current / Math.max(1, extractingProgress.total)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {extractError && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{extractError}</span>
            </div>
          )}

          {/* Ready-to-Scan Configuration */}
          {pendingBundle && (
            <div className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-5 h-5 text-rose-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {pendingBundle.fileName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Tổng cộng {pendingBundle.totalPages} trang
                      {pendingBundle.pages.some((p) => p.isVisualFallback)
                        ? ` · ${pendingBundle.pages.filter((p) => p.isVisualFallback).length} trang OCR ảnh`
                        : ' · PDF văn bản rõ nét'}
                      {pendingBundle.answerKeyPages.length > 0
                        ? ` · Đã tìm thấy Answer Key (${pendingBundle.answerKeyPages.length} trang)`
                        : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingBundle(null);
                    setResumeTargetEbookId(null);
                  }}
                  className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  Đổi tệp khác
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Tên sách hiển thị
                  </label>
                  <input
                    type="text"
                    value={bookTitleInput}
                    onChange={(e) => setBookTitleInput(e.target.value)}
                    maxLength={180}
                    className="w-full rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Ngôn ngữ của Ebook
                  </label>
                  <select
                    value={scanLanguage}
                    onChange={(e) => setScanLanguage(e.target.value as LanguageCode)}
                    className="w-full rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-rose-500"
                  >
                    {LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.nameVi} ({l.nativeName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Độ chi tiết mỗi lượt quét
                  </label>
                  <select
                    value={batchSize}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBatchSize(v === 6 ? 6 : v === 4 ? 4 : 2);
                    }}
                    className="w-full rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-rose-500"
                  >
                    <option value={2}>2 trang / lượt (Chi tiết nhất, sách &le; 40 trang)</option>
                    <option value={4}>4 trang / lượt (Cân bằng, sách 40–100 trang)</option>
                    <option value={6}>6 trang / lượt (Nhanh &amp; tiết kiệm lượt AI, sách &gt; 100 trang)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Mỗi lượt quét xong sẽ hiện ngay bài học & bài tập bên dưới — bạn có thể học ngay trong lúc AI tiếp tục quét hết sách.
                </p>
                <button
                  type="button"
                  onClick={() => void handleStartFullScan()}
                  disabled={isScanning}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {resumeTargetEbookId
                    ? 'Tiếp tục quét phần còn lại'
                    : `Bắt đầu quét đủ ${pendingBundle.totalPages} trang`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Scan Progress & Page Coverage Banner */}
      {selectedEbook &&
        (isScanning ||
          selectedEbook.scannedPages < selectedEbook.totalPages ||
          failedRanges.length > 0 ||
          scanLogs.length > 0) && (
          <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isScanning ? (
                    <Loader2 className="w-4 h-4 animate-spin text-rose-500 shrink-0" />
                  ) : selectedEbook.status === 'completed' ? (
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className="tabular-nums">
                    Độ phủ trang: {selectedEbook.scannedPages} / {selectedEbook.totalPages} trang ({scanPercent}%)
                  </span>
                </div>
                {scanStatusLine && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    {scanStatusLine}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isScanning ? (
                  <button
                    type="button"
                    onClick={handlePauseScan}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Tạm dừng
                  </button>
                ) : selectedEbook.scannedPages < selectedEbook.totalPages ? (
                  selectedEbook.lastScannedPage >= selectedEbook.totalPages ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            activeBundleRef.current &&
                            activeBundleRef.current.fileName === selectedEbook.fileName
                          ) {
                            void handleResumeInMemory();
                          } else {
                            setResumeTargetEbookId(selectedEbook.id);
                            setScannerOpen(true);
                            fileInputRef.current?.click();
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Quét bù {selectedEbook.totalPages - selectedEbook.scannedPages} trang còn thiếu
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleMarkCompleted(selectedEbook)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Đánh dấu hoàn tất
                      </button>
                    </>
                  ) : activeBundleRef.current &&
                    activeBundleRef.current.fileName === selectedEbook.fileName ? (
                    <button
                      type="button"
                      onClick={() => void handleResumeInMemory()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Quét tiếp từ trang {selectedEbook.lastScannedPage + 1}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setResumeTargetEbookId(selectedEbook.id);
                        setScannerOpen(true);
                        fileInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Chọn lại tệp để quét tiếp từ trang {selectedEbook.lastScannedPage + 1}
                    </button>
                  )
                ) : null}

                {failedRanges.length > 0 && !isScanning && (
                  <button
                    type="button"
                    onClick={() => void handleRetryFailedRanges()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Quét lại {failedRanges.length} đoạn lỗi
                  </button>
                )}

                {scanLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowScanLog((prev) => !prev)}
                    className="rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {showScanLog ? 'Ẩn nhật ký trang' : `Nhật ký (${scanLogs.length})`}
                  </button>
                )}
              </div>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#2A243B] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  selectedEbook.status === 'completed'
                    ? 'bg-emerald-500'
                    : isPaused
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${scanPercent}%` }}
              />
            </div>

            {scanErrorBanner && (
              <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{scanErrorBanner}</span>
              </div>
            )}

            {showScanLog && scanLogs.length > 0 && (
              <div className="max-h-44 overflow-y-auto rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] border border-[#F0E1E7] dark:border-[#2E2740] p-3 space-y-1.5 text-xs">
                {scanLogs.map((log, idx) => (
                  <div key={`${log.rangeLabel}_${idx}`} className="flex items-start gap-2">
                    <span
                      className={`font-semibold shrink-0 tabular-nums ${
                        log.status === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : log.status === 'meta'
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {log.rangeLabel}:
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">{log.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      {/* ===================================================================== */}
      {/* SPLIT-SCREEN STUDY STUDIO (Left: Ebook Lesson | Right: Exercises)     */}
      {/* ===================================================================== */}
      {selectedEbook && (
        <div className="space-y-4">
          {chineseExplanationUnits.length > 0 && (
            <div className="rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                <Languages className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {translatingVi && translateProgress
                    ? `Đang chuyển giải thích sang tiếng Việt (${translateProgress.done}/${translateProgress.total} bài)...`
                    : chineseExplanationUnits.length === 1
                      ? `Còn 1 bài (${chineseExplanationUnits[0].title}) đang lưu giải thích tiếng Trung.`
                      : `Có ${chineseExplanationUnits.length} bài đã quét trước đó đang lưu giải thích tiếng Trung.`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {translatingVi ? (
                  <button
                    type="button"
                    onClick={() => {
                      translateStopRef.current = true;
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Dừng dịch
                  </button>
                ) : (
                  <>
                    {!activeUnitHasChinese && chineseExplanationUnits[0] && (
                      <button
                        type="button"
                        onClick={() => {
                          const idx = units.findIndex((u) => u.id === chineseExplanationUnits[0].id);
                          if (idx >= 0) setActiveUnitIdx(idx);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 dark:border-amber-600 bg-white dark:bg-[#1B1726] text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Mở bài đó
                      </button>
                    )}
                    {activeUnit && activeUnitHasChinese && (
                      <button
                        type="button"
                        onClick={() => void handleTranslateUnitsToVi([activeUnit])}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400 dark:border-amber-600 bg-white dark:bg-[#1B1726] text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Languages className="w-3.5 h-3.5" />
                        Dịch bài này sang tiếng Việt
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleTranslateUnitsToVi(chineseExplanationUnits)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Languages className="w-3.5 h-3.5" />
                      Dịch toàn bộ {chineseExplanationUnits.length} bài sang tiếng Việt
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Unit Navigation & Search Bar */}
          <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <button
                type="button"
                disabled={activeUnitIdx <= 0}
                onClick={() => setActiveUnitIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center justify-center rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] p-2 text-slate-600 dark:text-slate-300 hover:border-rose-400 disabled:opacity-40 cursor-pointer shrink-0"
                title="Bài trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={activeUnit?.id || ''}
                onChange={(e) => {
                  const idx = units.findIndex((u) => u.id === e.target.value);
                  if (idx >= 0) setActiveUnitIdx(idx);
                }}
                disabled={units.length === 0}
                className="flex-1 min-w-0 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-rose-500"
              >
                {units.length === 0 ? (
                  <option value="">Đang chờ quét bài học đầu tiên...</option>
                ) : (
                  filteredUnits.map((u) => {
                    const realIdx = units.findIndex((x) => x.id === u.id);
                    const exCount = countExercisesInUnit(u);
                    return (
                      <option key={u.id} value={u.id}>
                        Bài {realIdx + 1} (Tr. {u.pageStart}
                        {u.pageEnd > u.pageStart ? `–${u.pageEnd}` : ''}): {u.title} · {exCount} câu
                      </option>
                    );
                  })
                )}
              </select>

              <button
                type="button"
                disabled={activeUnitIdx >= units.length - 1}
                onClick={() => setActiveUnitIdx((i) => Math.min(units.length - 1, i + 1))}
                className="inline-flex items-center justify-center rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] p-2 text-slate-600 dark:text-slate-300 hover:border-rose-400 disabled:opacity-40 cursor-pointer shrink-0"
                title="Bài tiếp theo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {units.length > 4 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={unitSearch}
                    onChange={(e) => setUnitSearch(e.target.value)}
                    placeholder="Tìm bài / số trang..."
                    className="w-44 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] pl-8 pr-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-rose-500"
                  />
                </div>
              )}

              {/* Mobile Split-Screen Switcher */}
              <div className="flex lg:hidden rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] p-0.5 bg-[#FDF8FA] dark:bg-[#13101A]">
                <button
                  type="button"
                  onClick={() => setMobilePane('lesson')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mobilePane === 'lesson'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Bài giảng
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePane('exercise')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mobilePane === 'exercise'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Bài tập
                </button>
              </div>
            </div>
          </div>

          {loadingUnits ? (
            <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-12 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-rose-500 mx-auto mb-2" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Đang tải bài giảng và bài tập của ebook...
              </p>
            </div>
          ) : !activeUnit ? (
            <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-10 text-center space-y-2">
              <BookOpen className="w-8 h-8 text-rose-400 mx-auto" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {isScanning
                  ? 'AI đang quét các trang đầu tiên — bài học sẽ tự động hiện ra ngay tại đây...'
                  : 'Chưa có bài học nào trong ebook này.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT PANE: VERBATIM EBOOK LESSON + AI EXPLANATION */}
              <section
                className={`lg:col-span-6 space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 ${
                  mobilePane === 'lesson' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-5 space-y-4">
                  {/* Lesson Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400 tabular-nums">
                        Bài giảng từ Ebook · Trang {activeUnit.pageStart}
                        {activeUnit.pageEnd > activeUnit.pageStart ? `–${activeUnit.pageEnd}` : ''}
                      </p>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5 leading-snug">
                        {activeUnit.title}
                      </h3>
                      {activeUnit.titleVi && (
                        <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                          {activeUnit.titleVi}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAiNotes((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        showAiNotes
                          ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {showAiNotes ? 'Đang hiện giải thích AI' : 'Hiện giải thích AI'}
                    </button>
                  </div>

                  {/* Brief Unit AI Summary */}
                  {showAiNotes && activeUnit.aiSummaryVi && (
                    <div className="rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/50 p-3.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      <span className="font-semibold text-rose-700 dark:text-rose-300">
                        Tóm tắt nhanh:{' '}
                      </span>
                      {activeUnit.aiSummaryVi}
                    </div>
                  )}

                  {/* Verbatim Lesson Sections */}
                  {activeUnit.lessonSections.length > 0 ? (
                    <div className="space-y-5">
                      {activeUnit.lessonSections.map((sec) => (
                        <article key={sec.id} className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {sec.heading}
                            </h4>
                            {sec.originalText && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handlePlayAudio(sec.id, sec.originalText)}
                                  title="Nghe đọc đoạn bài giảng này"
                                  className={`p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] transition-colors cursor-pointer ${
                                    speakingId === sec.id
                                      ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/30'
                                      : 'text-slate-500 hover:text-rose-600'
                                  }`}
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyText(sec.id, sec.originalText)}
                                  title="Sao chép văn bản gốc từ ebook"
                                  className="p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-slate-500 hover:text-rose-600 transition-colors cursor-pointer"
                                >
                                  {copiedId === sec.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Original Textbook Verbatim Copy */}
                          {sec.originalText && (
                            <div className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] border border-[#F0E1E7] dark:border-[#2E2740] p-4 text-[14.5px] leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line font-normal">
                              {sec.originalText}
                            </div>
                          )}

                          {/* Concise AI Explanation Card */}
                          {showAiNotes && (sec.aiExplanationVi || sec.keyPoints?.length > 0) && (
                            <div className="rounded-xl bg-amber-50/55 dark:bg-amber-950/15 border border-amber-200/70 dark:border-amber-900/40 p-3.5 space-y-2">
                              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5" />
                                Giải thích từ AI
                              </p>
                              {sec.aiExplanationVi && (
                                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                                  {sec.aiExplanationVi}
                                </p>
                              )}
                              {sec.keyPoints && sec.keyPoints.length > 0 && (
                                <ul className="space-y-1 pt-1">
                                  {sec.keyPoints.map((kp, kIdx) => (
                                    <li
                                      key={`${sec.id}_kp_${kIdx}`}
                                      className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2 leading-relaxed"
                                    >
                                      <span className="text-rose-500 font-bold mt-0.5">•</span>
                                      <span>{kp}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Trang này tập trung vào phần bài tập thực hành ở cột bên phải.
                    </p>
                  )}

                  {/* Key Vocab & Phrases with 1-Click SRS */}
                  {activeUnit.keyVocab && activeUnit.keyVocab.length > 0 && (
                    <div className="pt-4 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-rose-500" />
                        Từ vựng & Cụm từ trọng tâm ({activeUnit.keyVocab.length})
                      </p>
                      <div className="divide-y divide-[#F0E1E7] dark:divide-[#2E2740] rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A]">
                        {activeUnit.keyVocab.map((v, vIdx) => {
                          const alreadySaved = savedCardFronts.has(v.term.trim().toLowerCase());
                          return (
                            <div
                              key={`${activeUnit.id}_v_${vIdx}`}
                              className="p-3 flex items-start justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-baseline gap-x-2">
                                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    {v.term}
                                  </span>
                                  {v.phonetic && (
                                    <span className="text-xs text-rose-600 dark:text-rose-400 font-mono">
                                      {v.phonetic}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                                  {v.meaningVi}
                                </p>
                                {v.example && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400 italic mt-0.5">
                                    “{v.example}”
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handlePlayAudio(`v_${vIdx}`, v.term)}
                                  className="p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-slate-500 hover:text-rose-600 cursor-pointer"
                                  title="Nghe phát âm"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={alreadySaved}
                                  onClick={() => void handleSaveVocabToSrs(v)}
                                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                    alreadySaved
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 cursor-default'
                                      : 'border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-slate-700 dark:text-slate-200 hover:border-rose-500 hover:text-rose-600'
                                  }`}
                                >
                                  {alreadySaved ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      Đã lưu
                                    </>
                                  ) : (
                                    <>
                                      <BookmarkPlus className="w-3 h-3" />
                                      Lưu SRS
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* RIGHT PANE: INTERACTIVE EXERCISES FROM THE EBOOK */}
              <section
                className={`lg:col-span-6 ${
                  mobilePane === 'exercise' ? 'block' : 'hidden lg:block'
                }`}
              >
                <EbookExercisePanel
                  unitId={activeUnit.id}
                  exercises={activeUnit.exercises}
                  progress={activeUnit.progress}
                  onSaveProgress={handleSaveUnitProgress}
                />
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
