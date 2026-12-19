import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { IDIOM_ITEMS } from '../data/englishCurriculum';
import { formatLevelLabel, LANGUAGES, matchesLevelFilter } from '../data/languages';
import { playTextAudio } from '../lib/audio';
import type { CefrLevel, IdiomItem, LevelBand } from '../types/learning';
import { LevelFilterBar } from './LevelFilterBar';

type IdiomsMode = 'study' | 'practice';

function normalizeText(v: string): string {
  return v
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:"“”()]+/g, '')
    .replace(/\s+/g, ' ');
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function maskExpressionInSentence(sentence: string, expression: string): string {
  const cleanExpr = expression.replace(/\(.*?\)/g, '').trim();
  if (!cleanExpr) return `${sentence} (_____)`;
  const escaped = cleanExpr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const directRe = new RegExp(escaped, 'i');
  if (directRe.test(sentence)) {
    return sentence.replace(directRe, '________');
  }
  // Fallback: mask matching multi-word core (drop leading "to " / "a " / "be ")
  const core = cleanExpr.replace(/^(to|be|a|an|the)\s+/i, '').trim();
  if (core.length >= 4) {
    const coreRe = new RegExp(core.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (coreRe.test(sentence)) {
      return sentence.replace(coreRe, '________');
    }
  }
  return `________  (${sentence.slice(0, 0)}Hoàn thành câu đúng ngữ cảnh)`;
}

function buildFirstLetterHint(expr: string): string {
  const words = expr.trim().split(/\s+/);
  if (words.length === 1) {
    return `${expr.slice(0, 1)}${'_'.repeat(Math.max(2, expr.length - 1))}`;
  }
  return words.map((w) => `${w[0]}${'_'.repeat(Math.max(1, Math.min(4, w.length - 1)))}`).join(' ');
}

export function IdiomsTab() {
  const { profile, srsCards, addSrsCard, recordActivity, notify } = useLearning();
  const [mode, setMode] = useState<IdiomsMode>('study');
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [search, setSearch] = useState('');

  // Practice Arena state (completely separate from study cards — ZERO spoilers!)
  const [roundSeed, setRoundSeed] = useState(1);
  const [mcqChoice, setMcqChoice] = useState<Record<string, number>>({});
  const [sitChoice, setSitChoice] = useState<Record<string, number>>({});
  const [clozeInputs, setClozeInputs] = useState<Record<string, string>>({});
  const [clozeChecked, setClozeChecked] = useState<Record<string, boolean>>({});
  const [clozeHints, setClozeHints] = useState<Record<string, boolean>>({});
  const [matchSelectedLeft, setMatchSelectedLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchError, setMatchError] = useState('');
  const [claimedRoundXp, setClaimedRoundXp] = useState(false);

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const savedCardIds = useMemo(() => new Set(srsCards.map((c) => c.itemId)), [srsCards]);
  const sectionLabel = activeLang.tabLabels?.idioms || 'Thành ngữ & Diễn đạt bản xứ';

  const langIdioms = useMemo(
    () => IDIOM_ITEMS.filter((item) => item.language === profile.activeLanguage),
    [profile.activeLanguage]
  );

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return langIdioms.filter((item) => {
      if (!matchesLevelFilter(item.level, band, exactLevel)) return false;
      if (!q) return true;
      return (
        item.expression.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.meaningVi.toLowerCase().includes(q) ||
        item.literalVi.toLowerCase().includes(q) ||
        item.themeVi.toLowerCase().includes(q)
      );
    });
  }, [langIdioms, band, exactLevel, search]);

  // Build rich blind 4-part practice set from filtered items (or full language pool if small)
  const practicePool = useMemo(() => {
    const base = items.length >= 4 ? items : langIdioms;
    return seededShuffle(base, roundSeed * 97 + profile.activeLanguage.charCodeAt(0));
  }, [items, langIdioms, roundSeed, profile.activeLanguage]);

  // Part 1: Context MCQ (4 questions using real idioms as distractors, NO answer visible above!)
  const part1Mcq = useMemo(() => {
    const selected = practicePool.slice(0, Math.min(4, practicePool.length));
    return selected.map((item, idx) => {
      // Prefer real other idioms as distractors instead of trivial options
      const others = seededShuffle(
        langIdioms.filter((other) => other.id !== item.id),
        roundSeed * 31 + idx * 17
      ).slice(0, 3);

      const useDynamicOptions = others.length >= 3;
      const rawOptions = useDynamicOptions
        ? seededShuffle([item, ...others], roundSeed * 13 + idx * 29)
        : null;

      if (rawOptions) {
        const maskedPrompt = maskExpressionInSentence(item.example, item.expression);
        const prompt = maskedPrompt.includes('________')
          ? maskedPrompt
          : item.quizPrompt;
        return {
          id: `p1_${item.id}`,
          item,
          prompt,
          contextVi: item.exampleVi,
          options: rawOptions.map((o) => o.expression),
          correctIndex: rawOptions.findIndex((o) => o.id === item.id),
        };
      }

      return {
        id: `p1_${item.id}`,
        item,
        prompt: item.quizPrompt,
        contextVi: item.exampleVi,
        options: item.quizOptions,
        correctIndex: item.quizAnswerIndex,
      };
    });
  }, [practicePool, langIdioms, roundSeed]);

  // Part 2: Matching (up to 4 idioms matched with their Vietnamese figurative meanings)
  const part2Match = useMemo(() => {
    const start = practicePool.length >= 8 ? 4 : 0;
    const picked = practicePool.slice(start, start + Math.min(4, practicePool.length));
    const shuffledRight = seededShuffle(picked, roundSeed * 53 + 7);
    return { left: picked, right: shuffledRight };
  }, [practicePool, roundSeed]);

  // Part 3: Situation → Idiom Judgment (choose the right idiom for a real Vietnamese scenario)
  const part3Situations = useMemo(() => {
    const rotated = seededShuffle(practicePool, roundSeed * 71 + 11);
    const picked = rotated.slice(0, Math.min(3, rotated.length));
    return picked.map((item, idx) => {
      const distractors = seededShuffle(
        langIdioms.filter((o) => o.id !== item.id),
        roundSeed * 41 + idx * 19
      ).slice(0, 3);
      const opts = seededShuffle([item, ...distractors], roundSeed * 67 + idx * 5);
      return {
        id: `p3_${item.id}`,
        item,
        situationVi: `Bạn muốn diễn đạt ý: “${item.meaningVi}” (chủ đề: ${item.themeVi}). Thành ngữ nào phù hợp nhất?`,
        options: opts.map((o) => o.expression),
        correctIndex: opts.findIndex((o) => o.id === item.id),
      };
    });
  }, [practicePool, langIdioms, roundSeed]);

  // Part 4: Active Recall Typing (mask idiom in example + show Vietnamese meaning cue)
  const part4Cloze = useMemo(() => {
    const rotated = seededShuffle(practicePool, roundSeed * 101 + 3);
    return rotated.slice(0, Math.min(3, rotated.length)).map((item) => ({
      id: `p4_${item.id}`,
      item,
      maskedExample: maskExpressionInSentence(item.example, item.expression),
      hint: buildFirstLetterHint(item.expression),
    }));
  }, [practicePool, roundSeed]);

  const practiceStats = useMemo(() => {
    let total = 0;
    let correct = 0;

    for (const q of part1Mcq) {
      total += 1;
      if (mcqChoice[q.id] === q.correctIndex) correct += 1;
    }
    total += part2Match.left.length;
    correct += matchedIds.length;

    for (const s of part3Situations) {
      total += 1;
      if (sitChoice[s.id] === s.correctIndex) correct += 1;
    }

    for (const c of part4Cloze) {
      total += 1;
      if (clozeChecked[c.id]) {
        const userNorm = normalizeText(clozeInputs[c.id] || '');
        const targetNorm = normalizeText(c.item.expression);
        if (userNorm === targetNorm || (userNorm.length >= 4 && targetNorm.includes(userNorm))) {
          correct += 1;
        }
      }
    }

    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, pct };
  }, [part1Mcq, mcqChoice, part2Match.left.length, matchedIds.length, part3Situations, sitChoice, part4Cloze, clozeChecked, clozeInputs]);

  const handleResetPractice = (newSet: boolean) => {
    setMcqChoice({});
    setSitChoice({});
    setClozeInputs({});
    setClozeChecked({});
    setClozeHints({});
    setMatchSelectedLeft(null);
    setMatchedIds([]);
    setMatchError('');
    setClaimedRoundXp(false);
    if (newSet) setRoundSeed((s) => s + 1);
  };

  const handleMatchRightClick = (rightItem: IdiomItem) => {
    if (!matchSelectedLeft || matchedIds.includes(rightItem.id)) return;
    if (matchSelectedLeft === rightItem.id) {
      setMatchedIds((prev) => [...prev, rightItem.id]);
      setMatchSelectedLeft(null);
      setMatchError('');
    } else {
      setMatchError('Chưa khớp nghĩa bóng — thử ghép lại cặp khác nhé!');
    }
  };

  const handleClaimPracticeXp = async () => {
    const xp = practiceStats.pct >= 70 ? 30 : 15;
    setClaimedRoundXp(true);
    await recordActivity({
      metric: 'vocabDone',
      minutes: 5,
      xp,
      language: profile.activeLanguage,
    });
    notify(`Đã lưu kết quả luyện tập thành ngữ (${practiceStats.pct}%) · +${xp} XP!`);
  };

  return (
    <div className="space-y-6">
      {/* Header & Study / Blind Practice Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            <Sparkles className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>{activeLang.nameVi}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{langIdioms.length} thành ngữ</span>
          </div>
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            {sectionLabel}
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            {mode === 'study'
              ? 'Học kỹ nghĩa đen, nghĩa bóng, nguồn gốc văn hóa và ví dụ bản xứ. Khi thuộc rồi, chuyển sang chế độ Luyện tập để tự kiểm tra không lộ đáp án.'
              : 'Bài tập kiểm tra tách biệt hoàn toàn khỏi thẻ học (4 dạng bài: Ngữ cảnh, Ghép nghĩa, Tình huống thực tế & Tự gõ ghi nhớ).'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF2F5] dark:bg-[#231E31] border border-[#F0E1E7] dark:border-[#2E2740] self-start lg:self-auto shrink-0"
          role="tablist"
          aria-label="Chế độ học Thành ngữ"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'study'}
            onClick={() => setMode('study')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mode === 'study'
                ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Kho thành ngữ</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'practice'}
            onClick={() => setMode('practice')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              mode === 'practice'
                ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Luyện tập (Ẩn đáp án)</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODE 1: CLEAN STUDY LIBRARY (ZERO SPOILER INLINE QUIZZES)           */}
      {/* =================================================================== */}
      {mode === 'study' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <LevelFilterBar
              band={band}
              exactLevel={exactLevel}
              onBandChange={setBand}
              onExactLevelChange={setExactLevel}
              totalCount={items.length}
            />

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm thành ngữ, nghĩa, chủ đề..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
              />
            </div>
          </div>

          {items.length === 0 ? (
            <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
              <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                Chưa có thành ngữ ở cấp độ này
              </p>
              <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                Hãy chọn “Tất cả” để xem toàn bộ kho thành ngữ của {activeLang.nameVi}.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const isSaved = savedCardIds.has(item.id);
                return (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors"
                  >
                    {/* Top Row */}
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                            {formatLevelLabel(item.language, item.level)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.themeVi}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.sourceLibrary}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                            {item.expression}
                          </h2>
                          <span className="font-mono text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                            {item.reading}
                          </span>
                          {item.language === 'en' ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.expression, 'en', { accent: 'en-GB' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label={`Phát âm Anh-Anh ${item.expression}`}
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>UK</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.expression, 'en', { accent: 'en-US' })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label={`Phát âm Anh-Mỹ ${item.expression}`}
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>US</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void playTextAudio(item.expression, item.language)}
                              className="p-1.5 rounded-lg text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-400 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
                              aria-label={`Phát âm ${item.expression}`}
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                          {item.meaningVi}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void addSrsCard({
                            itemId: item.id,
                            language: item.language,
                            category: 'idiom',
                            level: item.level,
                            front: `${item.expression} (${item.reading})`,
                            back: `${item.meaningVi} · Nghĩa đen: ${item.literalVi}`,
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

                    {/* Literal / Origin & Example */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                      <div className="space-y-1.5">
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          Nghĩa đen:{' '}
                          <span className="font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                            “{item.literalVi}”
                          </span>
                        </p>
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] leading-relaxed">
                          {item.originVi}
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
                                aria-label="Nghe ví dụ giọng Anh-Anh"
                              >
                                UK
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void playTextAudio(item.example, 'en', { accent: 'en-US' })
                                }
                                className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300"
                                aria-label="Nghe ví dụ giọng Anh-Mỹ"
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
          )}

          {langIdioms.length >= 2 && (
            <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                  Đã đọc qua thành ngữ rồi?
                </p>
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Làm bộ bài tập 4 dạng (ẩn hoàn toàn thẻ học) để kiểm tra trí nhớ thực sự.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMode('practice');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Bắt đầu bài tập (4 dạng)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODE 2: BLIND 4-PART DETAILED IDIOM PRACTICE ARENA                  */}
      {/* =================================================================== */}
      {mode === 'practice' && (
        <div className="space-y-6">
          {/* Score & Round Controls */}
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
              <span className="font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Bộ đề luyện tập #{roundSeed} ({activeLang.nameVi})
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                Đúng {practiceStats.correct}/{practiceStats.total} câu ({practiceStats.pct}%)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleResetPractice(false)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Làm lại đề này</span>
              </button>
              <button
                type="button"
                onClick={() => handleResetPractice(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Đổi đề mới</span>
              </button>
            </div>
          </div>

          {/* PART 1: Context Cloze MCQ (Zero Spoilers) */}
          <section className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Phần 1. Chọn thành ngữ điền vào câu ngữ cảnh
              </h2>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Đọc kỹ ngữ cảnh câu văn rồi chọn thành ngữ phù hợp nhất trong 4 lựa chọn thật (đáp án đã được ẩn hoàn toàn).
              </p>
            </div>

            <div className="space-y-4">
              {part1Mcq.map((q, idx) => {
                const chosen = mcqChoice[q.id];
                const isRight = chosen === q.correctIndex;
                return (
                  <div
                    key={q.id}
                    className="rounded-xl bg-[#FDF8FA]/80 dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-3"
                  >
                    <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                      <span className="font-mono text-xs text-rose-600 dark:text-rose-400 mr-2 tabular-nums">
                        {idx + 1}.
                      </span>
                      {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isChosen = chosen === optIdx;
                        const isCorrect = optIdx === q.correctIndex;
                        let cls =
                          'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#E5D7E5] hover:border-rose-400';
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
                            onClick={() => setMcqChoice((prev) => ({ ...prev, [q.id]: optIdx }))}
                            className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm rounded-xl border text-left transition-colors ${cls}`}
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
                      <div className="pt-2 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-1 text-xs">
                        <p className="text-[#2B2129] dark:text-[#F8F3F6]">
                          <strong
                            className={
                              isRight
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }
                          >
                            {isRight ? 'Chính xác! ' : `Đáp án đúng: ${q.item.expression}. `}
                          </strong>
                          <span>Nghĩa bóng: {q.item.meaningVi}.</span>
                        </p>
                        <p className="text-[#6E5866] dark:text-[#B5A4B5]">
                          Câu đầy đủ: “{q.item.example}” — {q.item.exampleVi}
                        </p>
                        <p className="text-[#6E5866] dark:text-[#B5A4B5]">
                          Nghĩa đen: “{q.item.literalVi}” · {q.item.originVi}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* PART 2: Idiom <-> Figurative Meaning Matching */}
          {part2Match.left.length >= 2 && (
            <section className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    Phần 2. Ghép thành ngữ với nghĩa bóng chuẩn
                  </h2>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    Chọn một thành ngữ bên trái rồi bấm nghĩa tiếng Việt tương ứng bên phải.
                  </p>
                </div>
                <span className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  Đã ghép: {matchedIds.length}/{part2Match.left.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">Thành ngữ</p>
                  {part2Match.left.map((item) => {
                    const isDone = matchedIds.includes(item.id);
                    const isSel = matchSelectedLeft === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isDone}
                        onClick={() => {
                          setMatchSelectedLeft(item.id);
                          setMatchError('');
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium rounded-xl border text-left transition-colors ${
                          isDone
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 cursor-default'
                            : isSel
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200'
                            : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-400'
                        }`}
                      >
                        <span>{item.expression}</span>
                        {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                    Nghĩa bóng (bấm để ghép)
                  </p>
                  {part2Match.right.map((item) => {
                    const isDone = matchedIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isDone || !matchSelectedLeft}
                        onClick={() => handleMatchRightClick(item)}
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border text-left transition-colors ${
                          isDone
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 cursor-default'
                            : matchSelectedLeft
                            ? 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-500'
                            : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/50 dark:bg-[#14101D]/60 text-[#8B7682] cursor-not-allowed'
                        }`}
                      >
                        <span>{item.meaningVi}</span>
                        {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {matchError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{matchError}</p>
              )}
            </section>
          )}

          {/* PART 3: Real-Life Situation -> Choose Natural Idiom */}
          <section className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Phần 3. Phản xạ tình huống thực tế (Việt → {activeLang.shortCode})
              </h2>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Từ tình huống giao tiếp bằng tiếng Việt, chọn thành ngữ diễn đạt tự nhiên nhất.
              </p>
            </div>

            <div className="space-y-4">
              {part3Situations.map((s, idx) => {
                const chosen = sitChoice[s.id];
                const isRight = chosen === s.correctIndex;
                return (
                  <div
                    key={s.id}
                    className="rounded-xl bg-[#FDF8FA]/80 dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-3"
                  >
                    <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                      <span className="font-mono text-xs text-rose-600 dark:text-rose-400 mr-2 tabular-nums">
                        {idx + 1}.
                      </span>
                      {s.situationVi}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {s.options.map((opt, oi) => {
                        const isChosen = chosen === oi;
                        const isCorrect = oi === s.correctIndex;
                        let cls =
                          'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#E5D7E5] hover:border-rose-400';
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
                            onClick={() => setSitChoice((prev) => ({ ...prev, [s.id]: oi }))}
                            className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm rounded-xl border text-left transition-colors ${cls}`}
                          >
                            <span>{opt}</span>
                            {chosen !== undefined && isCorrect && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            )}
                            {chosen !== undefined && isChosen && !isCorrect && (
                              <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {chosen !== undefined && (
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                        <strong
                          className={
                            isRight
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-700 dark:text-red-400'
                          }
                        >
                          {isRight ? 'Rất chính xác! ' : `Thành ngữ đúng: ${s.item.expression}. `}
                        </strong>
                        Ví dụ: “{s.item.example}” ({s.item.exampleVi})
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* PART 4: Active Recall Typing (No Multiple Choice!) */}
          <section className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Phần 4. Tự nhớ & gõ thành ngữ (Active Recall)
              </h2>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Dựa vào nghĩa tiếng Việt và câu ngữ cảnh, tự gõ lại đúng thành ngữ mà không nhìn bảng trắc nghiệm.
              </p>
            </div>

            <div className="space-y-3.5">
              {part4Cloze.map((c, idx) => {
                const val = clozeInputs[c.id] || '';
                const checked = !!clozeChecked[c.id];
                const userNorm = normalizeText(val);
                const targetNorm = normalizeText(c.item.expression);
                const isCorrect =
                  checked &&
                  (userNorm === targetNorm || (userNorm.length >= 4 && targetNorm.includes(userNorm)));
                const showHint = !!clozeHints[c.id];

                return (
                  <div
                    key={c.id}
                    className="rounded-xl bg-[#FDF8FA]/80 dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-2.5"
                  >
                    <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                      <span className="font-mono mr-1.5">{idx + 1}.</span>
                      Nghĩa cần diễn đạt: {c.item.meaningVi} (Nghĩa đen: “{c.item.literalVi}”)
                    </p>
                    <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6]">
                      {c.maskedExample}
                    </p>
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Dịch câu: {c.item.exampleVi}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => {
                          setClozeInputs((prev) => ({ ...prev, [c.id]: e.target.value }));
                          if (checked) {
                            setClozeChecked((prev) => ({ ...prev, [c.id]: false }));
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && val.trim()) {
                            setClozeChecked((prev) => ({ ...prev, [c.id]: true }));
                          }
                        }}
                        placeholder="Tự gõ thành ngữ đúng..."
                        className="flex-1 min-w-[210px] px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                      />
                      <button
                        type="button"
                        disabled={!val.trim()}
                        onClick={() => setClozeChecked((prev) => ({ ...prev, [c.id]: true }))}
                        className="px-4 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        Kiểm tra
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setClozeHints((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] whitespace-nowrap shrink-0"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>Gợi ý chữ cái</span>
                      </button>
                    </div>

                    {showHint && !checked && (
                      <p className="text-xs font-mono text-rose-700 dark:text-rose-300">
                        Gợi ý khung chữ: {c.hint}
                      </p>
                    )}

                    {checked && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-start justify-between gap-3 ${
                          isCorrect
                            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                            : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold">
                            {isCorrect ? 'Chính xác!' : `Đáp án chuẩn: ${c.item.expression}`}
                          </p>
                          <p className="opacity-90">
                            “{c.item.example}” — {c.item.originVi}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void playTextAudio(c.item.expression, c.item.language)}
                          className="p-1.5 rounded-lg hover:bg-black/5 shrink-0"
                          aria-label={`Nghe phát âm ${c.item.expression}`}
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Finish & Claim XP Footer */}
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Tổng kết phiên luyện tập Thành ngữ
              </p>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
                Đúng {practiceStats.correct}/{practiceStats.total} câu ({practiceStats.pct}%). Lưu kết quả để tích lũy XP và đóng dấu mèo hôm nay.
              </p>
            </div>
            <button
              type="button"
              disabled={claimedRoundXp}
              onClick={() => void handleClaimPracticeXp()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Award className="w-4 h-4" />
              <span>{claimedRoundXp ? 'Đã lưu kết quả (+XP)' : 'Lưu kết quả luyện tập'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
