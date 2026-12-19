import { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  PenLine,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { WRITING_PROMPTS } from '../data/englishCurriculum';
import {
  formatLevelLabel,
  getLanguageFramework,
  LANGUAGES,
  matchesLevelFilter,
} from '../data/languages';
import { playTextAudio } from '../lib/audio';
import { sanitizeId } from '../lib/dates';
import type {
  CefrLevel,
  LevelBand,
  WritingEvaluationResult,
  WritingPromptItem,
} from '../types/learning';
import { LevelFilterBar } from './LevelFilterBar';

function countUnits(text: string, unit: 'words' | 'chars'): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  if (unit === 'chars') {
    return trimmed.replace(/\s+/g, '').length;
  }
  return trimmed.split(/\s+/).filter(Boolean).length;
}

const RUBRIC_LABELS: {
  key: keyof WritingEvaluationResult['rubric'];
  label: string;
}[] = [
  { key: 'taskAchievement', label: 'Đáp ứng đề bài' },
  { key: 'coherence', label: 'Mạch lạc & Liên kết' },
  { key: 'lexicalResource', label: 'Vốn từ & Tự nhiên' },
  { key: 'grammarAccuracy', label: 'Ngữ pháp chuẩn xác' },
];

export function WritingTab() {
  const { profile, addSrsCard, recordActivity, saveAiCorrection, notify } = useLearning();
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [showModel, setShowModel] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultByPrompt, setResultByPrompt] = useState<Record<string, WritingEvaluationResult>>({});

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const framework = getLanguageFramework(activeLang.code);
  const sectionLabel = activeLang.tabLabels?.writing || 'Luyện Viết (Writing Studio)';
  const unitLabel = activeLang.writingUnit === 'chars' ? 'ký tự' : 'từ';

  const prompts = useMemo(() => {
    return WRITING_PROMPTS.filter(
      (p) => p.language === profile.activeLanguage && matchesLevelFilter(p.level, band, exactLevel)
    );
  }, [profile.activeLanguage, band, exactLevel]);

  const activePrompt: WritingPromptItem | null = useMemo(() => {
    if (!prompts.length) return null;
    return prompts.find((p) => p.id === selectedId) ?? prompts[0];
  }, [prompts, selectedId]);

  const draft = activePrompt ? drafts[activePrompt.id] ?? '' : '';
  const result = activePrompt ? resultByPrompt[activePrompt.id] ?? null : null;
  const currentCount = countUnits(draft, activeLang.writingUnit);

  const countStatus = activePrompt
    ? currentCount === 0
      ? 'text-[#7A6873] dark:text-[#A99CB4]'
      : currentCount < activePrompt.minCount
      ? 'text-amber-600 dark:text-amber-400'
      : currentCount <= activePrompt.maxCount
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-rose-600 dark:text-rose-400'
    : '';

  const handleInsertExpression = (expr: string) => {
    if (!activePrompt) return;
    const prev = drafts[activePrompt.id] ?? '';
    const separator = prev.length > 0 && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : '';
    setDrafts((all) => ({ ...all, [activePrompt.id]: `${prev}${separator}${expr}` }));
  };

  const handleGradeWriting = async () => {
    if (!activePrompt) return;
    const cleaned = draft.trim();
    if (cleaned.length < 10) {
      setErrorMsg('Hãy viết ít nhất 10 ký tự trước khi gửi AI chấm điểm nhé.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/grade-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleaned,
          language: activePrompt.language,
          nativeLanguage: 'vi',
          level: activePrompt.level,
          promptTitle: activePrompt.title,
          promptText: activePrompt.prompt,
          targetExpressions: activePrompt.targetExpressions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể chấm bài viết lúc này.');
      }
      const evaluation = data as WritingEvaluationResult;
      setResultByPrompt((prev) => ({ ...prev, [activePrompt.id]: evaluation }));

      await recordActivity({
        metric: 'aiChecksDone',
        minutes: 5,
        xp: 30,
        language: activePrompt.language,
      });

      await saveAiCorrection({
        language: activePrompt.language,
        sourceType: 'writing',
        originalText: cleaned,
        correctedText: evaluation.correctedText,
        errorCount: evaluation.mistakes.length,
        estimatedLevel: evaluation.estimatedLevel,
        summary: `[${activePrompt.title}] ${evaluation.summaryVi}`,
      });

      notify('AI đã chấm xong bài viết của bạn (+30 XP)!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Có lỗi xảy ra khi chấm bài.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
          <PenLine className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
          <span>{activeLang.nameVi}</span>
          <span aria-hidden="true">·</span>
          <span>Giáo trình viết chuẩn {framework.name} ({framework.rangeAll}) + Chấm AI 4 tiêu chí</span>
        </div>
        <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          {sectionLabel}
        </h1>
        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
          Chọn đề viết có dàn ý gợi ý, chèn cụm từ mục tiêu, so sánh bài mẫu song ngữ và nhận điểm chấm AI chi tiết.
        </p>
      </div>

      <LevelFilterBar
        band={band}
        exactLevel={exactLevel}
        onBandChange={setBand}
        onExactLevelChange={setExactLevel}
        totalCount={prompts.length}
      />

      {prompts.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
            Chưa có đề viết ở bộ lọc cấp độ này
          </p>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Thử chọn "Tất cả" để xem toàn bộ bài tập viết của {activeLang.nameVi}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left rail: Prompt list */}
          <div className="lg:col-span-4 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl divide-y divide-[#F0E1E7] dark:divide-[#2E2740] overflow-hidden">
            {prompts.map((item) => {
              const isSelected = activePrompt?.id === item.id;
              const graded = resultByPrompt[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setShowModel(false);
                    setErrorMsg(null);
                  }}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    isSelected
                      ? 'bg-rose-50/80 dark:bg-rose-500/15'
                      : 'hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] mb-1">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(item.language, item.level)}
                    </span>
                    <span className="tabular-nums">
                      {graded ? `${graded.overallScore}/100` : `${item.minCount}–${item.maxCount} ${unitLabel}`}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5 truncate">
                    {item.taskTypeVi}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Studio Editor & AI Feedback */}
          {activePrompt && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-5">
                {/* Prompt Header */}
                <div className="space-y-2 pb-4 border-b border-[#F5E9EE] dark:border-[#262036]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(activePrompt.language, activePrompt.level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activePrompt.taskTypeVi}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePrompt.sourceLibrary}</span>
                  </div>
                  <h2 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {activePrompt.title}
                  </h2>
                  <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                    {activePrompt.prompt}
                  </p>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    {activePrompt.promptVi}
                  </p>
                </div>

                {/* Guided Outline + Clickable Target Expressions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                      Dàn ý gợi ý
                    </p>
                    <ul className="space-y-1 text-xs text-[#4A3A44] dark:text-[#D9CBD9] list-disc pl-4">
                      {activePrompt.outlineVi.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                      Cụm từ mục tiêu (bấm để chèn nhanh)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activePrompt.targetExpressions.map((expr) => {
                        const used = draft.toLowerCase().includes(expr.toLowerCase());
                        return (
                          <button
                            key={expr}
                            type="button"
                            onClick={() => handleInsertExpression(expr)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                              used
                                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                                : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#4A3A44] dark:text-[#D9CBD9] hover:border-rose-400'
                            }`}
                          >
                            {used && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                            <span>{expr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Writing Textarea */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="writing-studio-editor"
                      className="font-medium text-[#6E5866] dark:text-[#B5A4B5]"
                    >
                      Bài viết của bạn ({activeLang.nativeName})
                    </label>
                    <span className={`font-mono font-medium tabular-nums ${countStatus}`}>
                      {currentCount} / {activePrompt.minCount}–{activePrompt.maxCount} {unitLabel}
                    </span>
                  </div>
                  <textarea
                    id="writing-studio-editor"
                    rows={8}
                    value={draft}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [activePrompt.id]: e.target.value }))
                    }
                    placeholder={`Bắt đầu viết bài bằng ${activeLang.nameVi} tại đây...`}
                    className="w-full rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] p-4 text-sm leading-relaxed text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] dark:placeholder:text-[#7D6D85] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                  />

                  {errorMsg && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
                  )}

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleGradeWriting()}
                        disabled={loading || draft.trim().length < 10}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-200 dark:disabled:bg-[#2A2338] disabled:text-[#9A8592] transition-colors whitespace-nowrap shrink-0"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        <span>{loading ? 'AI đang chấm bài...' : 'Chấm bài viết bằng AI'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowModel((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors whitespace-nowrap shrink-0"
                      >
                        {showModel ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{showModel ? 'Ẩn bài mẫu' : 'Xem bài mẫu song ngữ'}</span>
                      </button>
                    </div>

                    {draft.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => ({ ...prev, [activePrompt.id]: '' }))
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#7A6873] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Viết lại</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Expandable Model Answer */}
                {showModel && (
                  <div className="pt-4 border-t border-[#F5E9EE] dark:border-[#262036] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        Bài mẫu tham khảo ({formatLevelLabel(activePrompt.language, activePrompt.level)})
                      </p>
                      <button
                        type="button"
                        onClick={() => void playTextAudio(activePrompt.modelAnswer, activePrompt.language)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-400"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Nghe đọc bài mẫu</span>
                      </button>
                    </div>
                    <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] whitespace-pre-line leading-relaxed">
                      {activePrompt.modelAnswer}
                    </p>
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] whitespace-pre-line leading-relaxed">
                      {activePrompt.modelTranslationVi}
                    </p>
                  </div>
                )}
              </div>

              {/* AI 4-Criteria Rubric Feedback */}
              {result && (
                <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F5E9EE] dark:border-[#262036]">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                        <span>Đánh giá bài viết AI</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                          Ước lượng {result.estimatedLevel}
                        </span>
                      </div>
                      <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                        {result.summaryVi}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-3xl font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                        {result.overallScore}
                        <span className="text-sm text-[#7A6873] dark:text-[#A99CB4]">/100</span>
                      </p>
                    </div>
                  </div>

                  {/* 4 Rubric Bars */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {RUBRIC_LABELS.map((item) => {
                      const val = Math.max(0, Math.min(100, Math.round(result.rubric[item.key] || 0)));
                      return (
                        <div key={item.key} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="text-[#4A3A44] dark:text-[#D9CBD9] font-medium">
                              {item.label}
                            </span>
                            <span className="font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                              {val}/100
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-rose-100/70 dark:bg-[#2A2338] overflow-hidden">
                            <div
                              className="h-full bg-rose-500 dark:bg-rose-400 rounded-full transition-transform origin-left duration-300"
                              style={{ transform: `scaleX(${val / 100})` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Strengths & Next Step */}
                  {(result.strengthsVi?.length > 0 || result.nextStepVi) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#F5E9EE] dark:border-[#262036] text-xs">
                      {result.strengthsVi?.length > 0 && (
                        <div className="space-y-1">
                          <p className="font-medium text-emerald-700 dark:text-emerald-400">
                            Điểm mạnh nổi bật
                          </p>
                          <ul className="space-y-1 text-[#4A3A44] dark:text-[#D9CBD9] list-disc pl-4">
                            {result.strengthsVi.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {result.nextStepVi && (
                        <div className="space-y-1">
                          <p className="font-medium text-rose-600 dark:text-rose-400">
                            Gợi ý cải thiện tiếp theo
                          </p>
                          <p className="text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                            {result.nextStepVi}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Corrected vs Natural Upgrade */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Bản đã sửa lỗi ngữ pháp
                      </p>
                      <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed whitespace-pre-line">
                        {result.correctedText}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          Bản nâng cấp tự nhiên chuẩn bản xứ
                        </p>
                        <button
                          type="button"
                          onClick={() => void playTextAudio(result.naturalUpgrade, activePrompt.language)}
                          className="p-1 text-[#6E5866] hover:text-rose-600 dark:hover:text-rose-400"
                          aria-label="Nghe bản nâng cấp"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed whitespace-pre-line">
                        {result.naturalUpgrade}
                      </p>
                    </div>
                  </div>

                  {/* Mistakes list */}
                  {result.mistakes.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                      <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Lỗi cần sửa ({result.mistakes.length})
                      </p>
                      <div className="divide-y divide-[#F5E9EE] dark:divide-[#262036]">
                        {result.mistakes.map((m, idx) => (
                          <div key={idx} className="py-2.5 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="line-through text-red-600 dark:text-red-400">
                                {m.original}
                              </span>
                              <span aria-hidden="true" className="text-[#9E8895]">→</span>
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                {m.correction}
                              </span>
                            </div>
                            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                              {m.explanationVi}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Suggested SRS cards */}
                  {result.suggestedCards.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                      <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Gợi ý lưu vào Flashcard SRS
                      </p>
                      <div className="divide-y divide-[#F5E9EE] dark:divide-[#262036]">
                        {result.suggestedCards.map((c, idx) => (
                          <div
                            key={idx}
                            className="py-2.5 flex items-start justify-between gap-3"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                                {c.front}
                              </p>
                              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                                {c.back}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void addSrsCard({
                                  itemId: sanitizeId(`wr_${activePrompt.language}_${c.front.slice(0, 28)}_${idx}`),
                                  language: activePrompt.language,
                                  category: c.category,
                                  level: c.level,
                                  front: c.front,
                                  back: c.back,
                                  example: c.example,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] whitespace-nowrap shrink-0"
                            >
                              <BookmarkPlus className="w-3.5 h-3.5" />
                              <span>Lưu thẻ</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
