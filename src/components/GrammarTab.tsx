import { useMemo, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, CheckCircle2, Search, Volume2, XCircle } from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { GRAMMAR_RULES } from '../data/englishCurriculum';
import {
  formatLevelLabel,
  getLanguageFramework,
  LANGUAGES,
  LEVEL_DESCRIPTIONS,
  matchesLevelFilter,
} from '../data/languages';
import { playTextAudio } from '../lib/audio';
import type { CefrLevel, LevelBand } from '../types/learning';
import { LevelFilterBar } from './LevelFilterBar';

export function GrammarTab() {
  const { profile, srsCards, addSrsCard, recordActivity } = useLearning();
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedRuleId, setSelectedRuleId] = useState<string>('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const framework = getLanguageFramework(activeLang.code);

  const rules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GRAMMAR_RULES.filter((r) => {
      if (r.language !== profile.activeLanguage) return false;
      if (!matchesLevelFilter(r.level, band, exactLevel)) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.titleVi.toLowerCase().includes(q) ||
        r.formula.toLowerCase().includes(q) ||
        r.usageVi.toLowerCase().includes(q)
      );
    });
  }, [profile.activeLanguage, band, exactLevel, search]);

  const activeRule = useMemo(() => {
    if (!rules.length) return null;
    return rules.find((r) => r.id === selectedRuleId) ?? rules[0];
  }, [rules, selectedRuleId]);

  const savedCardIds = useMemo(() => new Set(srsCards.map((c) => c.itemId)), [srsCards]);

  const handleSelectOption = async (ruleId: string, optionIdx: number, correctIdx: number) => {
    const alreadyAnswered = quizAnswers[ruleId] !== undefined;
    setQuizAnswers((prev) => ({ ...prev, [ruleId]: optionIdx }));
    if (!alreadyAnswered && optionIdx === correctIdx) {
      await recordActivity({
        metric: 'grammarDone',
        minutes: 3,
        xp: 20,
        language: profile.activeLanguage,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            Ngữ pháp & Công thức ({activeLang.nameVi})
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Hệ thống hóa cấu trúc câu theo chuẩn {framework.name} ({framework.rangeAll}), kèm lỗi sai thường gặp và bài tập kiểm tra nhanh.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm công thức, thì, cấu trúc..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] dark:placeholder:text-[#7D6D85] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
          />
        </div>
      </div>

      <LevelFilterBar
        band={band}
        exactLevel={exactLevel}
        onBandChange={setBand}
        onExactLevelChange={setExactLevel}
        totalCount={rules.length}
      />

      {rules.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
            Chưa có công thức ngữ pháp ở bộ lọc này
          </p>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Thử chọn "Tất cả" để xem trọn bộ công thức {framework.name} ({framework.rangeAll}) của {activeLang.nameVi}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left rail: Formula index list */}
          <div className="lg:col-span-4 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl divide-y divide-[#F0E1E7] dark:divide-[#2E2740] overflow-hidden">
            {rules.map((rule) => {
              const isSelected = activeRule?.id === rule.id;
              const isInSrs = savedCardIds.has(rule.id);
              const answeredCorrect = quizAnswers[rule.id] === rule.quiz.correctIndex;
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => setSelectedRuleId(rule.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    isSelected
                      ? 'bg-rose-50/80 dark:bg-rose-500/15'
                      : 'hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] mb-1">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(rule.language, rule.level)}
                    </span>
                    <div className="flex items-center gap-2">
                      {answeredCorrect && (
                        <span className="text-emerald-600 dark:text-emerald-400">Đã đạt</span>
                      )}
                      {isInSrs && <span>Trong SRS</span>}
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {rule.title}
                  </p>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5 truncate">
                    {rule.titleVi}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right main panel: Detailed Formula & Interactive Practice */}
          {activeRule && (
            <div className="lg:col-span-8 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 sm:p-7 space-y-6">
              {/* Top header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(activeRule.language, activeRule.level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{LEVEL_DESCRIPTIONS[activeRule.level]}</span>
                    {activeRule.sourceLibrary && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeRule.sourceLibrary}</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {activeRule.title}
                  </h2>
                  <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">{activeRule.titleVi}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void addSrsCard({
                      itemId: activeRule.id,
                      language: activeRule.language,
                      category: 'grammar',
                      level: activeRule.level,
                      front: `${activeRule.title}: ${activeRule.formula}`,
                      back: `${activeRule.titleVi} — ${activeRule.usageVi}`,
                      example: activeRule.examples[0]?.en || '',
                    })
                  }
                  disabled={savedCardIds.has(activeRule.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    savedCardIds.has(activeRule.id)
                      ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 cursor-default'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                  }`}
                >
                  {savedCardIds.has(activeRule.id) ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" />
                      <span>Đã lưu vào SRS</span>
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="w-4 h-4" />
                      <span>Thêm vào SRS</span>
                    </>
                  )}
                </button>
              </div>

              {/* Formula Block */}
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Công thức cấu trúc
                </p>
                <div className="rounded-xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] px-4 py-3.5 space-y-1.5">
                  <p className="font-mono text-sm sm:text-base font-medium text-[#2B2129] dark:text-rose-300">
                    {activeRule.formula}
                  </p>
                  {activeRule.negativeFormula && (
                    <p className="font-mono text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Phủ định: {activeRule.negativeFormula}
                    </p>
                  )}
                  {activeRule.questionFormula && (
                    <p className="font-mono text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Nghi vấn: {activeRule.questionFormula}
                    </p>
                  )}
                </div>
                <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                  {activeRule.usageVi}
                </p>
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Dấu hiệu nhận biết:{' '}
                  <span className="font-mono text-[#2B2129] dark:text-[#E5D7E5]">
                    {activeRule.signalWords.join(' · ')}
                  </span>
                </p>
              </div>

              {/* Examples */}
              <div className="space-y-3 pt-4 border-t border-[#F5E9EE] dark:border-[#262036]">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Ví dụ ứng dụng
                </p>
                <div className="space-y-3">
                  {activeRule.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-3 py-1"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                          {ex.en}
                        </p>
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{ex.vi}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void playTextAudio(ex.en, activeRule.language)}
                        className="p-2 rounded-xl text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-400 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors shrink-0"
                        aria-label="Nghe câu ví dụ"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Common mistake */}
              <div className="space-y-2 pt-4 border-t border-[#F5E9EE] dark:border-[#262036]">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Lỗi sai phổ biến cần tránh
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl bg-red-50/70 dark:bg-red-950/25 border border-red-200/80 dark:border-red-900/50 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-red-700 dark:text-red-400 block mb-0.5">
                      Chưa đúng
                    </span>
                    <span className="line-through text-[#4A3A44] dark:text-[#D9CBD9]">
                      {activeRule.commonMistake.wrong}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/50 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 block mb-0.5">
                      Cách viết đúng
                    </span>
                    <span className="font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                      {activeRule.commonMistake.right}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  {activeRule.commonMistake.noteVi}
                </p>
              </div>

              {/* Interactive Quick Check Quiz */}
              <div className="space-y-3 pt-4 border-t border-[#F0E1E7] dark:border-[#2E2740]">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Bài tập kiểm tra nhanh (+20 XP)
                </p>
                <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                  {activeRule.quiz.question}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeRule.quiz.options.map((opt, idx) => {
                    const chosen = quizAnswers[activeRule.id];
                    const isChosen = chosen === idx;
                    const isCorrect = idx === activeRule.quiz.correctIndex;
                    let cls =
                      'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#14101D] text-[#2B2129] dark:text-[#E5D7E5] hover:border-rose-400';
                    if (chosen !== undefined) {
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
                        key={opt}
                        type="button"
                        onClick={() =>
                          void handleSelectOption(activeRule.id, idx, activeRule.quiz.correctIndex)
                        }
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm text-left transition-colors ${cls}`}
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
                {quizAnswers[activeRule.id] !== undefined && (
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] pt-1">
                    {quizAnswers[activeRule.id] === activeRule.quiz.correctIndex
                      ? 'Chính xác! '
                      : 'Chưa chính xác. '}
                    {activeRule.quiz.explanationVi}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
