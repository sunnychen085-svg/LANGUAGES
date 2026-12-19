import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Headphones,
  Layers,
  RotateCw,
  Shuffle,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { IDIOM_ITEMS, VOCABULARY_ITEMS } from '../data/englishCurriculum';
import { formatLevelLabel, LANGUAGES, matchesLevelFilter } from '../data/languages';
import { getEnglishDualIpa } from '../data/yueDeFrCurriculum';
import { playTextAudio } from '../lib/audio';
import { previewNextIntervalLabel, type SrsQuality } from '../lib/srs';
import type { CefrLevel, EnglishAccent, LanguageCode, LevelBand, SrsCard } from '../types/learning';
import { CatPawIcon } from './CatMotifs';
import { LevelFilterBar } from './LevelFilterBar';

type DeckSource = 'due' | 'vocab' | 'idioms' | 'all-srs';
type StudyMode = 'flip' | 'quiz' | 'dictation';

interface FlashcardEntry {
  id: string;
  itemId: string;
  language: LanguageCode;
  level: CefrLevel;
  category: SrsCard['category'];
  front: string;
  reading?: string;
  back: string;
  example: string;
  exampleVi?: string;
  srsCard?: SrsCard;
}

function normalizeAnswer(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[()（）【】[\].,!?;:'"«»~～—–-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function FlashcardsTab() {
  const {
    profile,
    srsCards,
    dueCards,
    importedVocab,
    addSrsCard,
    reviewSrsCard,
    recordActivity,
  } = useLearning();

  const [deckSource, setDeckSource] = useState<DeckSource>('vocab');
  const [mode, setMode] = useState<StudyMode>('flip');
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [swapSides, setSwapSides] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Quiz & Dictation state
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [dictInput, setDictInput] = useState('');
  const [dictResult, setDictResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [sessionScore, setSessionScore] = useState(0);

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const savedCardIds = useMemo(() => new Set(srsCards.map((c) => c.itemId)), [srsCards]);

  // Build unified deck entries
  const baseDeck: FlashcardEntry[] = useMemo(() => {
    if (deckSource === 'due') {
      return dueCards
        .filter((c) => matchesLevelFilter(c.level, band, exactLevel))
        .map((c) => ({
          id: c.id,
          itemId: c.itemId,
          language: c.language,
          level: c.level,
          category: c.category,
          front: c.front,
          back: c.back,
          example: c.example,
          srsCard: c,
        }));
    }

    if (deckSource === 'all-srs') {
      return srsCards
        .filter(
          (c) =>
            c.language === profile.activeLanguage &&
            matchesLevelFilter(c.level, band, exactLevel)
        )
        .map((c) => ({
          id: c.id,
          itemId: c.itemId,
          language: c.language,
          level: c.level,
          category: c.category,
          front: c.front,
          back: c.back,
          example: c.example,
          srsCard: c,
        }));
    }

    if (deckSource === 'idioms') {
      return IDIOM_ITEMS.filter(
        (i) =>
          i.language === profile.activeLanguage &&
          matchesLevelFilter(i.level, band, exactLevel)
      ).map((i) => ({
        id: i.id,
        itemId: i.id,
        language: i.language,
        level: i.level,
        category: 'idiom',
        front: i.expression,
        reading: i.reading,
        back: `${i.meaningVi} · Nghĩa đen: ${i.literalVi}`,
        example: i.example,
        exampleVi: i.exampleVi,
      }));
    }

    // Default: Vocabulary bank (preloaded + user imported)
    const combinedVocab = [
      ...importedVocab.filter((v) => v.language === profile.activeLanguage),
      ...VOCABULARY_ITEMS.filter((v) => v.language === profile.activeLanguage),
    ];
    return combinedVocab
      .filter((v) => matchesLevelFilter(v.level, band, exactLevel))
      .map((v) => {
        let readingLabel = v.ipa;
        if (v.language === 'en') {
          const dual = getEnglishDualIpa(v);
          readingLabel =
            dual.uk && dual.us && dual.uk !== dual.us
              ? `UK ${dual.uk} · US ${dual.us}`
              : dual.uk || dual.us || v.ipa;
        }
        return {
          id: v.id,
          itemId: v.id,
          language: v.language,
          level: v.level,
          category: 'vocabulary',
          front: v.word,
          reading: readingLabel,
          back: `${v.meaningVi} (${v.partOfSpeech})`,
          example: v.example,
          exampleVi: v.exampleVi,
        };
      });
  }, [deckSource, dueCards, srsCards, importedVocab, profile.activeLanguage, band, exactLevel]);

  const deck = useMemo(() => {
    if (shuffleSeed === 0) return baseDeck;
    const copy = [...baseDeck];
    // Deterministic Fisher-Yates seeded by shuffleSeed
    let s = shuffleSeed * 9301 + 49297;
    for (let i = copy.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = s % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [baseDeck, shuffleSeed]);

  const safeIndex = deck.length > 0 ? Math.min(index, deck.length - 1) : 0;
  const current = deck[safeIndex] ?? null;

  // Reset card transient state when deck/language changes
  useEffect(() => {
    setIndex(0);
    setFlipped(false);
    setQuizChoice(null);
    setDictInput('');
    setDictResult('idle');
  }, [deckSource, profile.activeLanguage, band, exactLevel, shuffleSeed]);

  const goNext = useCallback(() => {
    if (deck.length === 0) return;
    setIndex((i) => (i + 1) % deck.length);
    setFlipped(false);
    setQuizChoice(null);
    setDictInput('');
    setDictResult('idle');
  }, [deck.length]);

  const goPrev = useCallback(() => {
    if (deck.length === 0) return;
    setIndex((i) => (i - 1 + deck.length) % deck.length);
    setFlipped(false);
    setQuizChoice(null);
    setDictInput('');
    setDictResult('idle');
  }, [deck.length]);

  const handleSpeak = useCallback(
    async (text: string, accent?: EnglishAccent) => {
      if (!current) return;
      setSpeaking(true);
      await playTextAudio(text, current.language, {
        accent,
        onEnded: () => setSpeaking(false),
      });
    },
    [current]
  );

  // Keyboard shortcuts for Flip mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (mode !== 'flip' || !current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        void handleSpeak(current.front);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, current, goNext, goPrev, handleSpeak]);

  // Build 4-option quiz choices deterministically for current card
  const quizOptions = useMemo(() => {
    if (!current || deck.length < 2) return [];
    const distractors = deck
      .filter((c) => c.id !== current.id)
      .slice(0, 20);
    // Pick 3 spread-out distractors
    const chosen: FlashcardEntry[] = [];
    const step = Math.max(1, Math.floor(distractors.length / 3));
    for (let k = 0; k < distractors.length && chosen.length < 3; k += step) {
      chosen.push(distractors[(k + safeIndex) % distractors.length]);
    }
    while (chosen.length < 3 && chosen.length < distractors.length) {
      const next = distractors.find((d) => !chosen.some((x) => x.id === d.id));
      if (!next) break;
      chosen.push(next);
    }
    const combined = [current, ...chosen];
    // Deterministic order rotation by safeIndex
    const rotate = safeIndex % combined.length;
    return [...combined.slice(rotate), ...combined.slice(0, rotate)];
  }, [current, deck, safeIndex]);

  const handleSrsRate = async (quality: SrsQuality) => {
    if (!current?.srsCard) return;
    await reviewSrsCard(current.srsCard.id, quality);
    setSessionScore((s) => s + 1);
    setFlipped(false);
  };

  const handleQuizSelect = async (idx: number, isCorrect: boolean) => {
    if (quizChoice !== null) return;
    setQuizChoice(idx);
    if (isCorrect && current) {
      setSessionScore((s) => s + 1);
      await recordActivity({
        metric: 'vocabDone',
        minutes: 1,
        xp: 10,
        language: current.language,
      });
    }
  };

  const handleDictationCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !dictInput.trim()) return;
    // Accept match against headword before parenthesis (e.g. "毎日 (まいにち)" -> "毎日")
    const primaryFront = current.front.split('(')[0].trim();
    const expectedFull = normalizeAnswer(current.front);
    const expectedHead = normalizeAnswer(primaryFront);
    const actual = normalizeAnswer(dictInput);
    const ok = actual === expectedFull || actual === expectedHead;
    setDictResult(ok ? 'correct' : 'wrong');
    if (ok) {
      setSessionScore((s) => s + 1);
      await recordActivity({
        metric: 'vocabDone',
        minutes: 1,
        xp: 12,
        language: current.language,
      });
    }
  };

  const deckTabs: { id: DeckSource; label: string; count: number }[] = [
    { id: 'vocab', label: 'Kho từ vựng', count: VOCABULARY_ITEMS.filter((v) => v.language === profile.activeLanguage).length + importedVocab.filter((v) => v.language === profile.activeLanguage).length },
    { id: 'due', label: 'SRS đến hạn', count: dueCards.length },
    { id: 'idioms', label: activeLang.tabLabels?.idioms || 'Thành ngữ', count: IDIOM_ITEMS.filter((i) => i.language === profile.activeLanguage).length },
    { id: 'all-srs', label: 'Tất cả thẻ SRS', count: srsCards.filter((c) => c.language === profile.activeLanguage).length },
  ];

  const promptFace = current ? (swapSides ? current.back : current.front) : '';
  const answerFace = current ? (swapSides ? current.front : current.back) : '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            <Layers className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>{activeLang.nameVi}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Đã hoàn thành trong phiên: {sessionScore} thẻ</span>
          </div>
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            Flashcard Studio — Luyện nhớ chủ động
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Học lật thẻ (Space), kiểm tra trắc nghiệm 4 đáp án hoặc nghe & gõ chính tả từ kho từ vựng, thành ngữ và thẻ SRS.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5" role="group" aria-label="Chế độ học flashcard">
          {(
            [
              { id: 'flip' as StudyMode, label: 'Lật thẻ' },
              { id: 'quiz' as StudyMode, label: 'Trắc nghiệm' },
              { id: 'dictation' as StudyMode, label: 'Nghe & Gõ' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                setFlipped(false);
                setQuizChoice(null);
                setDictResult('idle');
              }}
              className={`px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                mode === m.id
                  ? 'border-rose-500 bg-rose-500 text-white'
                  : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Deck Source Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn bộ thẻ">
          {deckTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDeckSource(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                deckSource === t.id
                  ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                  : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
              }`}
            >
              {t.label} ({t.count})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSwapSides((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              swapSides
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#6E5866] dark:text-[#B5A4B5]'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>{swapSides ? 'Việt → Ngoại ngữ' : 'Ngoại ngữ → Việt'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShuffleSeed((s) => s + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] whitespace-nowrap shrink-0"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Xáo trộn</span>
          </button>
        </div>
      </div>

      <LevelFilterBar
        band={band}
        exactLevel={exactLevel}
        onBandChange={setBand}
        onExactLevelChange={setExactLevel}
        totalCount={deck.length}
      />

      {/* Active Study Stage */}
      {!current ? (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 flex items-center justify-center mx-auto">
            <CatPawIcon className="w-6 h-6 text-rose-500 dark:text-rose-400" />
          </div>
          <p className="text-base font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            {deckSource === 'due'
              ? 'Tuyệt vời! Không còn thẻ SRS đến hạn hôm nay.'
              : 'Chưa có thẻ nào trong bộ lọc này.'}
          </p>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Bạn có thể chuyển sang "Kho từ vựng" hoặc "Thành ngữ" để tiếp tục luyện tập flashcard ngay.
          </p>
        </div>
      ) : (
        <div className="max-w-3xl mx-auto bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-3xl overflow-hidden">
          {/* Progress Bar */}
          <div className="h-1.5 bg-[#FDF6F9] dark:bg-[#231E31]">
            <div
              className="h-full bg-rose-500 dark:bg-rose-400 transition-transform origin-left duration-200"
              style={{ transform: `scaleX(${(safeIndex + 1) / Math.max(1, deck.length)})` }}
            />
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Top card metadata */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                  {formatLevelLabel(profile.activeLanguage, current.level)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Thẻ {safeIndex + 1} / {deck.length}
                </span>
                {current.reading && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{current.reading}</span>
                  </>
                )}
              </div>

              {!current.srsCard && (
                <button
                  type="button"
                  onClick={() =>
                    void addSrsCard({
                      itemId: current.itemId,
                      language: current.language,
                      category: current.category,
                      level: current.level,
                      front: current.reading
                        ? `${current.front} (${current.reading})`
                        : current.front,
                      back: current.back,
                      example: current.example,
                    })
                  }
                  disabled={savedCardIds.has(current.itemId)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    savedCardIds.has(current.itemId)
                      ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 cursor-default'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                  }`}
                >
                  {savedCardIds.has(current.itemId) ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>Đã có trong SRS</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Lưu vào SRS</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* MODE 1: FLIP CARD */}
            {mode === 'flip' && (
              <div className="space-y-6">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((v) => !v)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setFlipped((v) => !v);
                  }}
                  className="min-h-[240px] rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 cursor-pointer select-none hover:border-rose-300 dark:hover:border-rose-500/50 transition-colors"
                >
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#9A8592] dark:text-[#8E7EA0]">
                    {flipped ? 'Mặt sau · Đáp án & Ví dụ' : 'Mặt trước · Bấm thẻ hoặc phím Space để lật'}
                  </p>

                  {!flipped ? (
                    <>
                      <p className="text-2xl sm:text-3xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6] leading-snug">
                        {promptFace}
                      </p>
                      {current.language === 'en' ? (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleSpeak(current.front, 'en-GB');
                            }}
                            disabled={speaking}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 transition-colors whitespace-nowrap"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-rose-500" />
                            <span>{speaking ? 'Đang phát...' : 'Anh-Anh (UK)'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleSpeak(current.front, 'en-US');
                            }}
                            disabled={speaking}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 transition-colors whitespace-nowrap"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-rose-500" />
                            <span>{speaking ? 'Đang phát...' : 'Anh-Mỹ (US)'}</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleSpeak(current.front);
                          }}
                          disabled={speaking}
                          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 transition-colors"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-rose-500" />
                          <span>{speaking ? 'Đang phát...' : 'Nghe phát âm (A)'}</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3 max-w-xl">
                      <p className="text-xl sm:text-2xl font-display font-semibold text-rose-600 dark:text-rose-300 leading-snug">
                        {answerFace}
                      </p>
                      {current.example && (
                        <div className="pt-3 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-1">
                          <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] italic">
                            “{current.example}”
                          </p>
                          {current.exampleVi && (
                            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                              {current.exampleVi}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* SM-2 Rating if reviewing SRS card & flipped */}
                {flipped && current.srsCard ? (
                  <div className="space-y-2">
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Đánh giá mức độ nhớ để SM-2 lên lịch ôn tiếp theo:
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(
                        [
                          { q: 1 as SrsQuality, label: 'Quên', tone: 'border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40' },
                          { q: 2 as SrsQuality, label: 'Khó', tone: 'border-amber-200 dark:border-amber-900/70 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40' },
                          { q: 3 as SrsQuality, label: 'Tốt', tone: 'border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40' },
                          { q: 4 as SrsQuality, label: 'Dễ', tone: 'border-emerald-200 dark:border-emerald-900/70 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40' },
                        ] as const
                      ).map((btn) => (
                        <button
                          key={btn.q}
                          type="button"
                          onClick={() => void handleSrsRate(btn.q)}
                          className={`flex flex-col items-center justify-center py-2.5 px-3 rounded-xl border transition-colors ${btn.tone}`}
                        >
                          <span className="text-sm font-semibold">{btn.label}</span>
                          <span className="text-xs font-mono opacity-80 tabular-nums">
                            {previewNextIntervalLabel(current.srsCard!, btn.q)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={goPrev}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] whitespace-nowrap shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Thẻ trước</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFlipped((v) => !v)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>{flipped ? 'Úp lại mặt trước' : 'Lật xem đáp án'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={goNext}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] whitespace-nowrap shrink-0"
                    >
                      <span>Thẻ tiếp</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* MODE 2: 4-OPTION MULTIPLE CHOICE QUIZ */}
            {mode === 'quiz' && (
              <div className="space-y-5">
                {quizOptions.length < 2 ? (
                  <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5] text-center py-6">
                    Cần ít nhất 2 thẻ trong bộ lọc để tạo bài trắc nghiệm 4 đáp án.
                  </p>
                ) : (
                  <>
                    <div className="py-5 text-center space-y-3 border-y border-[#F5E9EE] dark:border-[#262036]">
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                        Chọn nghĩa chính xác cho thẻ sau (+10 XP):
                      </p>
                      <p className="text-2xl sm:text-3xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                        {promptFace}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleSpeak(current.front)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-rose-500" />
                        <span>Nghe phát âm</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {quizOptions.map((opt, idx) => {
                        const isCorrect = opt.id === current.id;
                        const isChosen = quizChoice === idx;
                        let cls =
                          'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-400';
                        if (quizChoice !== null) {
                          if (isCorrect) {
                            cls =
                              'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200';
                          } else if (isChosen) {
                            cls =
                              'border-red-500 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200';
                          }
                        }
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void handleQuizSelect(idx, isCorrect)}
                            className={`flex items-center justify-between gap-2 px-4 py-3.5 rounded-xl border text-sm text-left transition-colors ${cls}`}
                          >
                            <span>{swapSides ? opt.front : opt.back}</span>
                            {quizChoice !== null && isCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                            {quizChoice !== null && isChosen && !isCorrect && (
                              <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={goNext}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Câu tiếp theo</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* MODE 3: LISTEN & TYPE RECALL (DICTATION) */}
            {mode === 'dictation' && (
              <form onSubmit={(e) => void handleDictationCheck(e)} className="space-y-5">
                <div className="py-5 text-center space-y-3 border-y border-[#F5E9EE] dark:border-[#262036]">
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    Nghe phát âm và nhìn nghĩa tiếng Việt để gõ lại từ chuẩn (+12 XP):
                  </p>
                  <p className="text-lg font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                    {current.back}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleSpeak(current.front)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60"
                  >
                    <Headphones className="w-4 h-4" />
                    <span>{speaking ? 'Đang phát âm...' : 'Nghe từ mục tiêu'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={dictInput}
                    onChange={(e) => {
                      setDictInput(e.target.value);
                      if (dictResult !== 'idle') setDictResult('idle');
                    }}
                    placeholder={`Gõ từ/cụm bằng ${activeLang.nameVi}...`}
                    className="w-full px-4 py-3 text-base rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                  />

                  {dictResult === 'correct' && (
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      Chính xác! Đáp án chuẩn: {current.front}
                    </p>
                  )}
                  {dictResult === 'wrong' && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      Chưa khớp rồi. Đáp án đúng là:{' '}
                      <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{current.front}</strong>
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    Kiểm tra đáp án
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] whitespace-nowrap shrink-0"
                  >
                    <span>Thẻ tiếp</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
