import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Lightbulb,
  RotateCcw,
  Search,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import {
  COLLOCATION_BOOKS,
  getUnitsByBook,
} from '../data/collocationsCurriculum';
import { COLLOCATION_ITEMS } from '../data/englishCurriculum';
import {
  formatLevelLabel,
  getLanguageFramework,
  LANGUAGES,
  matchesLevelFilter,
} from '../data/languages';
import { playTextAudio } from '../lib/audio';
import type {
  CefrLevel,
  CollocationBookId,
  CollocationEntry,
  CollocationItem,
  CollocationRegister,
  CollocationUnit,
  LevelBand,
} from '../types/learning';
import { CollocationExerciseRunner } from './CollocationExerciseRunner';
import { LevelFilterBar } from './LevelFilterBar';

type CollocationMode = 'course' | 'bank';
type UnitPane = 'lesson' | 'exercises';
type PatternFilter = 'ALL' | CollocationItem['pattern'];

const PATTERNS: { value: PatternFilter; label: string }[] = [
  { value: 'ALL', label: 'Mọi cấu trúc' },
  { value: 'Verb + Noun', label: 'Verb + Noun' },
  { value: 'Adj + Noun', label: 'Adj + Noun' },
  { value: 'Adv + Adj', label: 'Adv + Adj' },
  { value: 'Verb + Prep', label: 'Verb + Prep' },
  { value: 'Noun + Noun', label: 'Noun + Noun' },
];

const REGISTER_LABELS: Record<CollocationRegister, string> = {
  neutral: 'Trung tính',
  formal: 'Trang trọng',
  informal: 'Thân mật',
  academic: 'Học thuật',
  journalistic: 'Báo chí',
  literary: 'Văn chương',
};

const COMPLETED_STORAGE_KEY = 'fluentis_collocation_completed_units_v1';

function loadCompletedUnits(): Record<string, number> {
  try {
    const raw = localStorage.getItem(COMPLETED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function CollocationTab() {
  const { profile, srsCards, addSrsCard, recordActivity, notify } = useLearning();
  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const isEnglish = profile.activeLanguage === 'en';

  const [mode, setMode] = useState<CollocationMode>('course');
  // null = compact curriculum list; non-null = inside opened book workspace
  const [openBookId, setOpenBookId] = useState<CollocationBookId | null>(null);
  const [shelfSearch, setShelfSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [unitPane, setUnitPane] = useState<UnitPane>('lesson');
  const [completedUnits, setCompletedUnits] = useState<Record<string, number>>(() =>
    loadCompletedUnits()
  );

  // Quick Bank state
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [pattern, setPattern] = useState<PatternFilter>('ALL');
  const [bankSearch, setBankSearch] = useState('');
  const [bankSubMode, setBankSubMode] = useState<'browse' | 'practice'>('browse');
  const [bankQuizIdx, setBankQuizIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<Record<string, number>>({});

  const savedCardIds = useMemo(() => new Set(srsCards.map((c) => c.itemId)), [srsCards]);

  // Reset section filter & search when switching opened book
  useEffect(() => {
    setSectionFilter('ALL');
    setCourseSearch('');
  }, [openBookId]);

  const allBookSummaries = useMemo(() => {
    const ids: CollocationBookId[] = ['advanced', 'intermediate'];
    return ids.map((bId) => {
      const meta = COLLOCATION_BOOKS[bId];
      const units = getUnitsByBook(bId);
      const completed = units.filter((u) => completedUnits[u.id] !== undefined).length;
      const phraseCount = units.reduce(
        (sum, u) => sum + u.lessonSections.reduce((s, sec) => s + sec.entries.length, 0),
        0
      );
      const exerciseCount = units.reduce((sum, u) => sum + u.exercises.length, 0);
      return {
        id: bId,
        meta,
        unitCount: units.length,
        completedCount: completed,
        phraseCount,
        exerciseCount,
      };
    });
  }, [completedUnits]);

  const filteredShelfBooks = useMemo(() => {
    const q = shelfSearch.trim().toLowerCase();
    if (!q) return allBookSummaries;
    return allBookSummaries.filter(
      (b) =>
        b.meta.title.toLowerCase().includes(q) ||
        b.meta.subtitleVi.toLowerCase().includes(q) ||
        b.meta.levelRange.toLowerCase().includes(q)
    );
  }, [allBookSummaries, shelfSearch]);

  const bookUnits = useMemo(
    () => (openBookId ? getUnitsByBook(openBookId) : []),
    [openBookId]
  );

  const bookSections = useMemo(() => {
    const seen = new Map<string, string>();
    for (const u of bookUnits) {
      if (!seen.has(u.sectionId)) {
        seen.set(u.sectionId, u.sectionTitleVi);
      }
    }
    return Array.from(seen.entries()).map(([id, label]) => ({ id, label }));
  }, [bookUnits]);

  const filteredUnits = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return bookUnits.filter((u) => {
      if (sectionFilter !== 'ALL' && u.sectionId !== sectionFilter) return false;
      if (!q) return true;
      if (
        u.title.toLowerCase().includes(q) ||
        u.titleVi.toLowerCase().includes(q) ||
        u.overviewVi.toLowerCase().includes(q) ||
        `unit ${u.unitNumber}`.includes(q) ||
        String(u.unitNumber) === q
      ) {
        return true;
      }
      return u.lessonSections.some((sec) =>
        sec.entries.some(
          (e) =>
            e.phrase.toLowerCase().includes(q) ||
            e.meaningVi.toLowerCase().includes(q) ||
            e.example.toLowerCase().includes(q)
        )
      );
    });
  }, [bookUnits, sectionFilter, courseSearch]);

  const activeUnit: CollocationUnit | null = useMemo(() => {
    if (!filteredUnits.length) return null;
    return filteredUnits.find((u) => u.id === selectedUnitId) ?? filteredUnits[0];
  }, [filteredUnits, selectedUnitId]);

  const activeUnitIndex = useMemo(() => {
    if (!activeUnit) return -1;
    return filteredUnits.findIndex((u) => u.id === activeUnit.id);
  }, [filteredUnits, activeUnit]);

  const bookMeta = openBookId ? COLLOCATION_BOOKS[openBookId] : null;

  const bookCompletionCount = useMemo(
    () => bookUnits.filter((u) => completedUnits[u.id] !== undefined).length,
    [bookUnits, completedUnits]
  );

  const totalBookEntries = useMemo(
    () =>
      bookUnits.reduce(
        (sum, u) => sum + u.lessonSections.reduce((s, sec) => s + sec.entries.length, 0),
        0
      ),
    [bookUnits]
  );

  const handleOpenBook = (bookId: CollocationBookId) => {
    setOpenBookId(bookId);
    const units = getUnitsByBook(bookId);
    if (units.length > 0) {
      setSelectedUnitId(units[0].id);
    }
    setUnitPane('lesson');
  };

  const handleSaveEntryToSrs = async (entry: CollocationEntry, unit: CollocationUnit) => {
    await addSrsCard({
      itemId: entry.id,
      language: 'en',
      category: 'collocation',
      level: unit.level,
      front: entry.phrase,
      back: entry.avoidWrong
        ? `${entry.meaningVi} (Tránh: ${entry.avoidWrong})`
        : entry.meaningVi,
      example: entry.example,
    });
  };

  const handleSaveWholeUnitToSrs = async (unit: CollocationUnit) => {
    const allEntries = unit.lessonSections.flatMap((sec) => sec.entries);
    const unsaved = allEntries.filter((e) => !savedCardIds.has(e.id));
    if (unsaved.length === 0) {
      notify('Tất cả cụm từ của bài học này đã nằm trong bộ thẻ SRS.');
      return;
    }
    for (const entry of unsaved) {
      await handleSaveEntryToSrs(entry, unit);
    }
    notify(`Đã lưu ${unsaved.length} cụm Collocation của Unit ${unit.unitNumber} vào SRS!`);
  };

  const handleCompleteUnit = async (unit: CollocationUnit, scorePct: number) => {
    const alreadyDone = completedUnits[unit.id] !== undefined;
    const nextMap = {
      ...completedUnits,
      [unit.id]: Math.max(scorePct, completedUnits[unit.id] ?? 0),
    };
    setCompletedUnits(nextMap);
    try {
      localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore storage quota errors
    }

    await recordActivity({
      metric: 'collocationDone',
      minutes: 5,
      xp: alreadyDone ? 10 : 25,
      language: 'en',
    });

    notify(
      alreadyDone
        ? `Đã cập nhật kết quả Unit ${unit.unitNumber} (${scorePct}%) · +10 XP!`
        : `Chúc mừng! Hoàn thành Unit ${unit.unitNumber} (${scorePct}%) · +25 XP!`
    );
  };

  const handleNextUnit = () => {
    if (activeUnitIndex >= 0 && activeUnitIndex + 1 < filteredUnits.length) {
      setSelectedUnitId(filteredUnits[activeUnitIndex + 1].id);
      setUnitPane('lesson');
    }
  };

  // Quick Bank filtered list
  const bankItems = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return COLLOCATION_ITEMS.filter((c) => {
      if (c.language !== profile.activeLanguage) return false;
      if (!matchesLevelFilter(c.level, band, exactLevel)) return false;
      if (pattern !== 'ALL' && c.pattern !== pattern) return false;
      if (!q) return true;
      return (
        c.phrase.toLowerCase().includes(q) ||
        c.meaningVi.toLowerCase().includes(q) ||
        c.avoidWrong.toLowerCase().includes(q) ||
        (c.sourceLibrary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [profile.activeLanguage, band, exactLevel, pattern, bankSearch]);

  const handleBankQuizAnswer = async (item: CollocationItem, optIdx: number) => {
    const alreadyAnswered = quizChoice[item.id] !== undefined;
    setQuizChoice((prev) => ({ ...prev, [item.id]: optIdx }));
    if (!alreadyAnswered && optIdx === item.quizAnswerIndex) {
      await recordActivity({
        metric: 'collocationDone',
        minutes: 2,
        xp: 15,
        language: item.language,
      });
    }
  };

  const effectiveMode: CollocationMode = isEnglish ? mode : 'bank';

  return (
    <div className="space-y-6">
      {/* Header & Top Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            {isEnglish
              ? 'Collocation — Giáo trình & Luyện tập'
              : `Collocation — Cụm từ tự nhiên (${activeLang.nameVi})`}
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            {isEnglish
              ? 'Học bài giảng và làm bài tập chuyên sâu theo từng Unit của bộ giáo trình Cambridge Collocations in Use.'
              : `Học cách kết hợp từ chuẩn bản xứ để tránh lỗi dịch từng chữ, phân loại theo chuẩn ${getLanguageFramework(activeLang.code).name} kèm luyện tập ẩn đáp án.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          {isEnglish && (
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF2F5] dark:bg-[#231E31] border border-[#F0E1E7] dark:border-[#2E2740] shrink-0"
              role="tablist"
              aria-label="Chế độ học Collocation"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'course'}
                onClick={() => setMode('course')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  effectiveMode === 'course'
                    ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Giáo trình ({allBookSummaries.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={effectiveMode === 'bank'}
                onClick={() => setMode('bank')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  effectiveMode === 'bank'
                    ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Tra cứu theo cấu trúc</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODE 1: COMPACT COLLOCATION CURRICULUM -> FOCUSED UNIT WORKSPACE    */}
      {/* =================================================================== */}
      {effectiveMode === 'course' && !openBookId && (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl overflow-hidden">
          {/* Compact Curriculum Header */}
          <div className="px-5 py-4 border-b border-[#F0E1E7] dark:border-[#2E2740] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-rose-500 shrink-0" />
                <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                  Giáo trình Collocation theo Unit
                </h2>
                <span className="text-xs font-mono text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
                  ({allBookSummaries.length} bộ)
                </span>
              </div>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Chọn giáo trình để học từng Unit kèm bài tập tương tác chi tiết.
              </p>
            </div>

            {allBookSummaries.length >= 2 && (
              <div className="relative w-full sm:w-60 shrink-0">
                <Search className="w-3.5 h-3.5 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={shelfSearch}
                  onChange={(e) => setShelfSearch(e.target.value)}
                  placeholder="Tìm sách trong tủ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
              </div>
            )}
          </div>

          {/* Tidy Compact Book Rows */}
          <div className="divide-y divide-[#F5E9EE] dark:divide-[#262036]">
            {filteredShelfBooks.map((book) => {
              const pct =
                book.unitCount > 0 ? Math.round((book.completedCount / book.unitCount) * 100) : 0;
              return (
                <div
                  key={book.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#FDF8FA]/80 dark:hover:bg-[#231E31]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenBook(book.id)}
                    className="flex items-start gap-3.5 text-left flex-1 min-w-0 group"
                  >
                    <div className="w-11 h-12 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/25 flex flex-col items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4 text-rose-600 dark:text-rose-300" />
                      <span className="text-[10px] font-mono font-semibold text-rose-700 dark:text-rose-300 mt-0.5 leading-none">
                        {book.meta.levelRange}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6] group-hover:text-rose-600 dark:group-hover:text-rose-300 transition-colors">
                          {book.meta.title}
                        </span>
                      </div>
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] line-clamp-1">
                        {book.meta.subtitleVi}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
                        <span className="font-medium text-[#2B2129] dark:text-[#E5D7E5]">
                          {book.unitCount} Unit
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{book.phraseCount} cụm từ</span>
                        <span aria-hidden="true">·</span>
                        <span>{book.exerciseCount} bài tập</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          Đã học {book.completedCount}/{book.unitCount} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full max-w-xs h-1.5 rounded-full bg-[#F5E9EE] dark:bg-[#262036] overflow-hidden mt-1">
                        <div
                          className="h-full bg-rose-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    {book.meta.pdfAssetPath && (
                      <a
                        href={book.meta.pdfAssetPath}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] hover:bg-white dark:hover:bg-[#1B1726] transition-colors whitespace-nowrap shrink-0"
                        title="Mở tệp PDF gốc"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>PDF</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenBook(book.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Mở sách</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredShelfBooks.length === 0 && (
              <div className="p-8 text-center text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                Không tìm thấy sách nào khớp từ khóa "{shelfSearch}".
              </div>
            )}
          </div>
        </div>
      )}

      {effectiveMode === 'course' && openBookId && bookMeta && (
        <div className="space-y-4">
          {/* Slim, Uncluttered Reader Bar */}
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setOpenBookId(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Danh sách giáo trình</span>
              </button>

              <select
                aria-label="Chuyển nhanh sách trong tủ"
                value={openBookId}
                onChange={(e) => handleOpenBook(e.target.value as CollocationBookId)}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 max-w-full sm:max-w-xs"
              >
                {allBookSummaries.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.meta.title} ({b.unitCount} Unit)
                  </option>
                ))}
              </select>

              <span className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums whitespace-nowrap">
                {totalBookEntries} cụm ·{' '}
                <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  {bookCompletionCount}/{bookUnits.length} Unit
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <select
                aria-label="Lọc theo chuyên đề"
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 max-w-[220px]"
              >
                <option value="ALL">Tất cả chuyên đề ({bookUnits.length})</option>
                {bookSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.label}
                  </option>
                ))}
              </select>

              <div className="relative flex-1 sm:w-52">
                <Search className="w-3.5 h-3.5 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  placeholder="Tìm số Unit, cụm từ..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
              </div>

              {bookMeta.pdfAssetPath && (
                <a
                  href={bookMeta.pdfAssetPath}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors whitespace-nowrap shrink-0"
                  title="Mở tệp PDF gốc"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </a>
              )}
            </div>
          </div>

          {/* 2-Column Cambridge Unit Workspace */}
          {filteredUnits.length === 0 ? (
            <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
              <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                Không tìm thấy Unit phù hợp
              </p>
              <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                Thử xóa từ khóa tìm kiếm hoặc chọn lại "Tất cả chuyên đề".
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Rail: Unit Syllabus */}
              <div className="lg:col-span-4 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl divide-y divide-[#F0E1E7] dark:divide-[#2E2740] overflow-hidden lg:max-h-[78vh] lg:overflow-y-auto">
                {filteredUnits.map((unit) => {
                  const isSelected = activeUnit?.id === unit.id;
                  const unitScore = completedUnits[unit.id];
                  const phraseCount = unit.lessonSections.reduce(
                    (acc, s) => acc + s.entries.length,
                    0
                  );
                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() => {
                        setSelectedUnitId(unit.id);
                        setUnitPane('lesson');
                      }}
                      className={`w-full text-left px-4 py-3.5 transition-colors ${
                        isSelected
                          ? 'bg-rose-50/90 dark:bg-rose-500/15'
                          : 'hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                            Unit {unit.unitNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{unit.level}</span>
                        </div>
                        <div className="flex items-center gap-1.5 tabular-nums">
                          {unitScore !== undefined ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{unitScore}%</span>
                            </span>
                          ) : (
                            <span>{phraseCount} cụm</span>
                          )}
                        </div>
                      </div>
                      <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                        {unit.title}
                      </p>
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5 truncate">
                        {unit.titleVi}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Right Main Stage: Left-page Lesson / Right-page Exercises */}
              {activeUnit && (
                <div className="lg:col-span-8 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-7 space-y-6">
                  {/* Unit Header */}
                  <div className="space-y-4 pb-5 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {activeUnit.book === 'intermediate' ? 'Intermediate' : 'Advanced'} · Unit{' '}
                            {activeUnit.unitNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{activeUnit.level}</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeUnit.sectionTitleVi}</span>
                          {activeUnit.pdfPageRef && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{activeUnit.pdfPageRef}</span>
                            </>
                          )}
                        </div>
                        <h2 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                          {activeUnit.title}
                        </h2>
                        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                          {activeUnit.titleVi}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleSaveWholeUnitToSrs(activeUnit)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors whitespace-nowrap shrink-0"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Lưu cả bài vào SRS</span>
                      </button>
                    </div>

                    {/* Lesson vs Exercises Switcher (Cambridge 2-page spread!) */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div
                        className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740]"
                        role="tablist"
                        aria-label="Chuyển giữa Bài giảng và Bài tập"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={unitPane === 'lesson'}
                          onClick={() => setUnitPane('lesson')}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            unitPane === 'lesson'
                              ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                              : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                          }`}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Bài giảng (Trang trái)</span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={unitPane === 'exercises'}
                          onClick={() => setUnitPane('exercises')}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            unitPane === 'exercises'
                              ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                              : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                          }`}
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>
                            Bài tập chi tiết ({activeUnit.exercises.length + 3} phần)
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* PANE A: LESSON CONTENT */}
                  {unitPane === 'lesson' && (
                    <div className="space-y-6">
                      {/* Unit Overview + Study Tip */}
                      <div className="space-y-3">
                        <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                          {activeUnit.overviewVi}
                        </p>
                        <div className="rounded-xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 flex items-start gap-3">
                          <Lightbulb className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                          <p className="text-xs text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                            <strong className="text-[#2B2129] dark:text-[#F8F3F6]">
                              Mẹo học từ sách:{' '}
                            </strong>
                            {activeUnit.studyTipVi}
                          </p>
                        </div>
                      </div>

                      {/* Structured Lesson Sections (A, B, C...) */}
                      <div className="space-y-6">
                        {activeUnit.lessonSections.map((sec) => (
                          <section
                            key={sec.code}
                            className="space-y-3.5 pt-5 border-t border-[#F5E9EE] dark:border-[#262036] first:pt-0 first:border-t-0"
                          >
                            <div className="space-y-1">
                              <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                                <span className="font-mono text-rose-600 dark:text-rose-400 mr-2">
                                  {sec.code}.
                                </span>
                                {sec.heading} — {sec.headingVi}
                              </h3>
                              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] leading-relaxed">
                                {sec.explanationVi}
                              </p>
                            </div>

                            <div className="divide-y divide-[#F5E9EE] dark:divide-[#262036] rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] overflow-hidden">
                              {sec.entries.map((entry) => {
                                const isSaved = savedCardIds.has(entry.id);
                                return (
                                  <div
                                    key={entry.id}
                                    className="p-4 bg-white dark:bg-[#1B1726] space-y-2"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                      <div className="space-y-0.5 min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="text-base font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                                            {entry.phrase}
                                          </span>
                                          <div className="inline-flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void playTextAudio(entry.phrase, 'en', { accent: 'en-GB' })
                                              }
                                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-mono rounded-md border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-300 hover:border-rose-400 transition-colors"
                                              aria-label={`Phát âm Anh-Anh ${entry.phrase}`}
                                            >
                                              <Volume2 className="w-3 h-3" />
                                              <span>UK</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                void playTextAudio(entry.phrase, 'en', { accent: 'en-US' })
                                              }
                                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-mono rounded-md border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-300 hover:border-rose-400 transition-colors"
                                              aria-label={`Phát âm Anh-Mỹ ${entry.phrase}`}
                                            >
                                              <Volume2 className="w-3 h-3" />
                                              <span>US</span>
                                            </button>
                                          </div>
                                          {entry.register && entry.register !== 'neutral' && (
                                            <span className="text-xs text-[#7A6873] dark:text-[#A99CB4]">
                                              · {REGISTER_LABELS[entry.register]}
                                            </span>
                                          )}
                                          {entry.pattern && (
                                            <span className="text-xs text-[#7A6873] dark:text-[#A99CB4]">
                                              · {entry.pattern}
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-sm font-medium text-[#4A3A44] dark:text-[#D9CBD9]">
                                          {entry.meaningVi}
                                        </p>
                                      </div>

                                      <button
                                        type="button"
                                        disabled={isSaved}
                                        onClick={() => void handleSaveEntryToSrs(entry, activeUnit)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                                          isSaved
                                            ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 cursor-default'
                                            : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                                        }`}
                                      >
                                        {isSaved ? (
                                          <>
                                            <BookmarkCheck className="w-3.5 h-3.5" />
                                            <span>Đã lưu SRS</span>
                                          </>
                                        ) : (
                                          <>
                                            <BookmarkPlus className="w-3.5 h-3.5" />
                                            <span>Lưu SRS</span>
                                          </>
                                        )}
                                      </button>
                                    </div>

                                    {/* Example sentence */}
                                    <div className="flex items-start justify-between gap-2 pt-1">
                                      <div className="space-y-0.5">
                                        <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6]">
                                          {entry.example}
                                        </p>
                                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                                          {entry.exampleVi}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void playTextAudio(entry.example, 'en', { accent: 'en-GB' })
                                          }
                                          className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300"
                                          aria-label="Nghe câu ví dụ giọng Anh-Anh"
                                        >
                                          UK
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void playTextAudio(entry.example, 'en', { accent: 'en-US' })
                                          }
                                          className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300"
                                          aria-label="Nghe câu ví dụ giọng Anh-Mỹ"
                                        >
                                          US
                                        </button>
                                      </div>
                                    </div>

                                    {(entry.avoidWrong || entry.noteVi) && (
                                      <div className="pt-1 space-y-0.5 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                                        {entry.avoidWrong && (
                                          <p>
                                            Tránh dùng:{' '}
                                            <span className="line-through text-red-600 dark:text-red-400 font-medium">
                                              {entry.avoidWrong}
                                            </span>
                                          </p>
                                        )}
                                        {entry.noteVi && <p>Lưu ý: {entry.noteVi}</p>}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        ))}
                      </div>

                      {/* CTA to Jump to Exercises */}
                      <div className="pt-4 border-t border-[#F0E1E7] dark:border-[#2E2740] flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          Đã nắm vững bài giảng Unit {activeUnit.unitNumber}? Thực hành ngay để ghi nhớ sâu!
                        </p>
                        <button
                          type="button"
                          onClick={() => setUnitPane('exercises')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <span>Làm bài tập Unit {activeUnit.unitNumber}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* PANE B: INTERACTIVE EXERCISES */}
                  {unitPane === 'exercises' && (
                    <CollocationExerciseRunner
                      key={activeUnit.id}
                      unit={activeUnit}
                      isUnitCompleted={completedUnits[activeUnit.id] !== undefined}
                      hasNextUnit={
                        activeUnitIndex >= 0 && activeUnitIndex + 1 < filteredUnits.length
                      }
                      onCompleteUnit={(u, pct) => void handleCompleteUnit(u, pct)}
                      onNextUnit={handleNextUnit}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE 2: QUICK COLLOCATION BANK (BY CEFR & PATTERN + BLIND DRILL)    */}
      {/* =================================================================== */}
      {effectiveMode === 'bank' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <LevelFilterBar
              band={band}
              exactLevel={exactLevel}
              onBandChange={(b) => {
                setBand(b);
                setBankQuizIdx(0);
              }}
              onExactLevelChange={(l) => {
                setExactLevel(l);
                setBankQuizIdx(0);
              }}
              totalCount={bankItems.length}
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF2F5] dark:bg-[#231E31] border border-[#F0E1E7] dark:border-[#2E2740]"
                role="tablist"
                aria-label="Chế độ tra cứu hoặc luyện tập ẩn đáp án"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={bankSubMode === 'browse'}
                  onClick={() => setBankSubMode('browse')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    bankSubMode === 'browse'
                      ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                      : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Tra cứu ({bankItems.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={bankSubMode === 'practice'}
                  onClick={() => {
                    setBankSubMode('practice');
                    setBankQuizIdx(0);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    bankSubMode === 'practice'
                      ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                      : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Luyện tập (Ẩn đáp án)</span>
                </button>
              </div>

              {bankSubMode === 'browse' && (
                <div className="relative w-full sm:w-64 shrink-0">
                  <Search className="w-4 h-4 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={bankSearch}
                    onChange={(e) => setBankSearch(e.target.value)}
                    placeholder="Tìm cụm collocation..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] dark:placeholder:text-[#7D6D85] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Pattern Filter Bar */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Lọc theo cấu trúc collocation"
          >
            {PATTERNS.map((p) => {
              const active = pattern === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => {
                    setPattern(p.value);
                    setBankQuizIdx(0);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-rose-500 bg-rose-500 text-white'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {bankItems.length === 0 ? (
            <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
              <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                Chưa có cụm Collocation cho bộ lọc này
              </p>
              <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                Thử chọn "Mọi cấu trúc" hoặc chuyển sang Tiếng Anh, Tiếng Pháp, Tiếng Tây Ban Nha để khám phá các cụm collocation chuẩn bản xứ.
              </p>
            </div>
          ) : bankSubMode === 'browse' ? (
            <div className="space-y-4">
              {bankItems.map((item) => {
                const isSaved = savedCardIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {formatLevelLabel(item.language, item.level)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.pattern}</span>
                          {item.sourceLibrary && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.sourceLibrary}</span>
                            </>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                            {item.phrase}
                          </h3>
                          {item.language === 'en' ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.phrase, 'en', { accent: 'en-GB' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label={`Phát âm Anh-Anh ${item.phrase}`}
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>UK</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.phrase, 'en', { accent: 'en-US' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label={`Phát âm Anh-Mỹ ${item.phrase}`}
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>US</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void playTextAudio(item.phrase, item.language)}
                              className="p-1.5 rounded-lg text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-400 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
                              aria-label={`Phát âm ${item.phrase}`}
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <p className="text-sm font-medium text-[#4A3A44] dark:text-[#D9CBD9]">
                          {item.meaningVi}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void addSrsCard({
                            itemId: item.id,
                            language: item.language,
                            category: 'collocation',
                            level: item.level,
                            front: item.phrase,
                            back: `${item.meaningVi} (Tránh dùng: ${item.avoidWrong})`,
                            example: item.example,
                          })
                        }
                        disabled={isSaved}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                          isSaved
                            ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 cursor-default'
                            : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                        }`}
                      >
                        {isSaved ? (
                          <>
                            <BookmarkCheck className="w-3.5 h-3.5" />
                            <span>Đã lưu SRS</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5" />
                            <span>Lưu vào SRS</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Contrast + Example grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                      <div className="space-y-1.5">
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          Tránh dịch từng từ:{' '}
                          <span className="line-through text-red-600 dark:text-red-400 font-medium">
                            {item.avoidWrong}
                          </span>
                        </p>
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] leading-relaxed">
                          {item.contextVi}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6]">{item.example}</p>
                          {item.language === 'en' ? (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.example, 'en', { accent: 'en-GB' })
                                }
                                className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label="Nghe câu ví dụ giọng Anh-Anh"
                              >
                                UK
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.example, 'en', { accent: 'en-US' })
                                }
                                className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label="Nghe câu ví dụ giọng Anh-Mỹ"
                              >
                                US
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void playTextAudio(item.example, item.language)}
                              className="p-1 text-[#9E8895] hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                              aria-label="Nghe câu ví dụ"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{item.exampleVi}</p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            (() => {
              const safeIdx = Math.min(bankQuizIdx, bankItems.length - 1);
              const current = bankItems[safeIdx];
              const chosen = quizChoice[current.id];
              const answeredCount = bankItems.filter((it) => quizChoice[it.id] !== undefined).length;
              const correctCount = bankItems.filter(
                (it) => quizChoice[it.id] === it.quizAnswerIndex
              ).length;

              return (
                <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        Câu {safeIdx + 1}/{bankItems.length}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">
                        {formatLevelLabel(current.language, current.level)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{current.pattern}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        Đúng {correctCount}/{answeredCount}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setQuizChoice({});
                        setBankQuizIdx(0);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Làm lại</span>
                    </button>
                  </div>

                  <div className="space-y-4">
                    <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                      {current.quizPrompt}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {current.quizOptions.map((opt, idx) => {
                        const isChosen = chosen === idx;
                        const isCorrect = idx === current.quizAnswerIndex;
                        let cls =
                          'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#E5D7E5] hover:border-rose-400';
                        if (chosen !== undefined) {
                          if (isCorrect) {
                            cls =
                              'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200';
                          } else if (isChosen) {
                            cls =
                              'border-red-500 bg-red-50/80 dark:bg-red-950/35 text-red-900 dark:text-red-200';
                          }
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => void handleBankQuizAnswer(current, idx)}
                            className={`flex items-center justify-between gap-2 px-4 py-3 text-sm font-medium rounded-xl border text-left transition-colors ${cls}`}
                          >
                            <span>{opt}</span>
                            {chosen !== undefined && isCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                            {chosen !== undefined && isChosen && !isCorrect && (
                              <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {chosen !== undefined && (
                      <div className="rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                              {current.phrase}{' '}
                              <span className="font-normal text-[#6E5866] dark:text-[#B5A4B5]">
                                — {current.meaningVi}
                              </span>
                            </p>
                            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5">
                              Tránh dùng:{' '}
                              <span className="line-through text-red-600 dark:text-red-400 font-medium">
                                {current.avoidWrong}
                              </span>{' '}
                              · {current.contextVi}
                            </p>
                          </div>

                          {current.language === 'en' ? (
                            <div className="inline-flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(current.example, 'en', { accent: 'en-GB' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>UK</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(current.example, 'en', { accent: 'en-US' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400"
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>US</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void playTextAudio(current.example, current.language)}
                              className="p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] hover:text-rose-600 shrink-0"
                              aria-label="Nghe ví dụ"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <div className="pt-2 border-t border-[#F0E1E7] dark:border-[#2E2740] text-xs space-y-0.5">
                          <p className="text-[#2B2129] dark:text-[#F8F3F6]">{current.example}</p>
                          <p className="text-[#6E5866] dark:text-[#B5A4B5]">{current.exampleVi}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#F0E1E7] dark:border-[#2E2740]">
                    <button
                      type="button"
                      disabled={safeIdx === 0}
                      onClick={() => setBankQuizIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Câu trước</span>
                    </button>

                    <button
                      type="button"
                      disabled={safeIdx >= bankItems.length - 1}
                      onClick={() => setBankQuizIdx((i) => Math.min(bankItems.length - 1, i + 1))}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Câu tiếp theo</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
