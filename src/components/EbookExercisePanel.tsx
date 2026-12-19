import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  HelpCircle,
  Link2,
  RotateCcw,
  Unlink,
  XCircle,
} from 'lucide-react';
import type {
  EbookExerciseBlock,
  EbookExerciseType,
  EbookFillBlankItem,
  EbookMatchingPair,
  EbookMcqItem,
  EbookRewriteItem,
  EbookUnitProgress,
} from '../types/learning';

interface EbookExercisePanelProps {
  unitId: string;
  exercises: EbookExerciseBlock[];
  progress: EbookUnitProgress;
  onSaveProgress: (nextProgress: EbookUnitProgress, newlyCorrectCount: number) => void;
}

const TYPE_LABELS: Record<EbookExerciseType, string> = {
  mcq: 'Trắc nghiệm ABCD',
  'fill-blank': 'Tự điền',
  matching: 'Tự nối cặp',
  rewrite: 'Viết lại / Sửa lỗi',
};

function normalizeAnswer(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[.,!?;:()[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isFillCorrect(item: EbookFillBlankItem, value: string): boolean {
  const norm = normalizeAnswer(value);
  if (!norm) return false;
  const accepted = item.acceptedAnswers?.length ? item.acceptedAnswers : [item.answer];
  return accepted.some((acc) => normalizeAnswer(acc) === norm);
}

function isRewriteCorrect(item: EbookRewriteItem, value: string): boolean {
  const norm = normalizeAnswer(value);
  if (!norm) return false;
  const accepted = item.acceptedAnswers?.length ? item.acceptedAnswers : [item.sampleAnswer];
  return accepted.some((acc) => normalizeAnswer(acc) === norm);
}

/** Deterministic shuffle so right column never jumps around while user is matching */
function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function computeUnitScore(
  exercises: EbookExerciseBlock[],
  draft: EbookUnitProgress
): { correctCount: number; totalCount: number } {
  let correctCount = 0;
  let totalCount = 0;

  for (const block of exercises) {
    const isChecked = Boolean(draft.checkedBlocks[block.id]);
    if (block.type === 'mcq' && block.mcqItems) {
      totalCount += block.mcqItems.length;
      if (isChecked) {
        for (const item of block.mcqItems) {
          if (draft.mcqAnswers[item.id] === item.correctIndex) correctCount += 1;
        }
      }
    } else if (block.type === 'fill-blank' && block.fillItems) {
      totalCount += block.fillItems.length;
      if (isChecked) {
        for (const item of block.fillItems) {
          if (isFillCorrect(item, draft.fillAnswers[item.id] || '')) correctCount += 1;
        }
      }
    } else if (block.type === 'matching' && block.matchingPairs) {
      totalCount += block.matchingPairs.length;
      if (isChecked) {
        for (const pair of block.matchingPairs) {
          if (draft.matchAnswers[pair.id] === pair.right) correctCount += 1;
        }
      }
    } else if (block.type === 'rewrite' && block.rewriteItems) {
      totalCount += block.rewriteItems.length;
      if (isChecked) {
        for (const item of block.rewriteItems) {
          if (isRewriteCorrect(item, draft.rewriteAnswers[item.id] || '')) correctCount += 1;
        }
      }
    }
  }

  return { correctCount, totalCount };
}

export function EbookExercisePanel({
  unitId,
  exercises,
  progress,
  onSaveProgress,
}: EbookExercisePanelProps) {
  const [draft, setDraft] = useState<EbookUnitProgress>(progress);
  const [trackedUnitId, setTrackedUnitId] = useState(unitId);
  const [activeFilter, setActiveFilter] = useState<EbookExerciseType | 'all'>('all');
  const [revealedBlocks, setRevealedBlocks] = useState<Record<string, boolean>>({});
  const [focusedFillId, setFocusedFillId] = useState<string | null>(null);
  const [selectedLeftByBlock, setSelectedLeftByBlock] = useState<Record<string, string | null>>({});

  // Sync local draft when switching units
  if (trackedUnitId !== unitId) {
    setTrackedUnitId(unitId);
    setDraft(progress);
    setActiveFilter('all');
    setRevealedBlocks({});
    setFocusedFillId(null);
    setSelectedLeftByBlock({});
  }

  const availableTypes = useMemo(() => {
    const set = new Set<EbookExerciseType>();
    exercises.forEach((b) => set.add(b.type));
    return Array.from(set);
  }, [exercises]);

  const filteredExercises = useMemo(() => {
    if (activeFilter === 'all') return exercises;
    return exercises.filter((b) => b.type === activeFilter);
  }, [exercises, activeFilter]);

  const liveScore = useMemo(() => computeUnitScore(exercises, draft), [exercises, draft]);

  const commitProgress = (nextDraft: EbookUnitProgress) => {
    const prevCorrect = progress.correctCount || 0;
    const { correctCount, totalCount } = computeUnitScore(exercises, nextDraft);
    const finalized: EbookUnitProgress = {
      ...nextDraft,
      correctCount,
      totalCount,
    };
    setDraft(finalized);
    onSaveProgress(finalized, Math.max(0, correctCount - prevCorrect));
  };

  const handleCheckBlock = (blockId: string) => {
    const next: EbookUnitProgress = {
      ...draft,
      checkedBlocks: { ...draft.checkedBlocks, [blockId]: true },
    };
    commitProgress(next);
  };

  const handleCheckAll = () => {
    const checkedBlocks: Record<string, boolean> = { ...draft.checkedBlocks };
    exercises.forEach((b) => {
      checkedBlocks[b.id] = true;
    });
    commitProgress({ ...draft, checkedBlocks });
  };

  const handleResetBlock = (block: EbookExerciseBlock) => {
    const next: EbookUnitProgress = {
      mcqAnswers: { ...draft.mcqAnswers },
      fillAnswers: { ...draft.fillAnswers },
      matchAnswers: { ...draft.matchAnswers },
      rewriteAnswers: { ...draft.rewriteAnswers },
      checkedBlocks: { ...draft.checkedBlocks },
      correctCount: draft.correctCount,
      totalCount: draft.totalCount,
    };
    delete next.checkedBlocks[block.id];
    block.mcqItems?.forEach((it) => delete next.mcqAnswers[it.id]);
    block.fillItems?.forEach((it) => delete next.fillAnswers[it.id]);
    block.matchingPairs?.forEach((it) => delete next.matchAnswers[it.id]);
    block.rewriteItems?.forEach((it) => delete next.rewriteAnswers[it.id]);
    setRevealedBlocks((prev) => ({ ...prev, [block.id]: false }));
    setSelectedLeftByBlock((prev) => ({ ...prev, [block.id]: null }));
    commitProgress(next);
  };

  const handleResetAll = () => {
    setRevealedBlocks({});
    setSelectedLeftByBlock({});
    commitProgress({
      mcqAnswers: {},
      fillAnswers: {},
      matchAnswers: {},
      rewriteAnswers: {},
      checkedBlocks: {},
      correctCount: 0,
      totalCount: liveScore.totalCount,
    });
  };

  const handleWordBankClick = (block: EbookExerciseBlock, word: string) => {
    if (!block.fillItems?.length) return;
    // Put into currently focused blank in this block, or first empty blank in this block
    const targetItem =
      block.fillItems.find((it) => it.id === focusedFillId) ||
      block.fillItems.find((it) => !(draft.fillAnswers[it.id] || '').trim()) ||
      block.fillItems[0];
    if (!targetItem) return;
    setDraft((prev) => ({
      ...prev,
      fillAnswers: { ...prev.fillAnswers, [targetItem.id]: word },
    }));
    // Advance focus to next empty blank
    const nextEmpty = block.fillItems.find(
      (it) => it.id !== targetItem.id && !(draft.fillAnswers[it.id] || '').trim()
    );
    if (nextEmpty) setFocusedFillId(nextEmpty.id);
  };

  if (exercises.length === 0) {
    return (
      <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-8 text-center">
        <HelpCircle className="w-8 h-8 text-rose-400 mx-auto mb-2.5" />
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
          Các trang trong bài này chỉ có nội dung bài giảng, không có bài tập in kèm.
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Chuyển sang bài tiếp theo để thực hành bài tập từ trang kế tiếp của ebook.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sticky Summary & Filter Header */}
      <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Bài tập thực hành
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
              {exercises.length} dạng bài · Đã đúng{' '}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {liveScore.correctCount}
              </span>
              /{liveScore.totalCount} câu
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCheckAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Kiểm tra tất cả
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] hover:bg-rose-50 dark:hover:bg-[#241F33] text-slate-700 dark:text-slate-200 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Làm lại
            </button>
          </div>
        </div>

        {availableTypes.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-[#F0E1E7] dark:border-[#2E2740]">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#FDF8FA] dark:bg-[#13101A] text-slate-600 dark:text-slate-300 hover:text-rose-600'
              }`}
            >
              Tất cả ({exercises.length})
            </button>
            {availableTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setActiveFilter(type)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === type
                    ? 'bg-rose-600 text-white'
                    : 'bg-[#FDF8FA] dark:bg-[#13101A] text-slate-600 dark:text-slate-300 hover:text-rose-600'
                }`}
              >
                {TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Exercise Blocks */}
      {filteredExercises.map((block, bIdx) => {
        const isChecked = Boolean(draft.checkedBlocks[block.id]);
        const isRevealed = Boolean(revealedBlocks[block.id]);

        return (
          <div
            key={block.id}
            className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-5 space-y-4"
          >
            {/* Block Header */}
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#F0E1E7] dark:border-[#2E2740]">
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  Bài {bIdx + 1} · {TYPE_LABELS[block.type]} · Trang {block.sourcePage}
                </div>
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                  {block.title}
                </h4>
                {block.instructionVi && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    {block.instructionVi}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCheckBlock(block.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Kiểm tra
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRevealedBlocks((prev) => ({ ...prev, [block.id]: !prev[block.id] }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] hover:bg-rose-50 dark:hover:bg-[#241F33] text-slate-700 dark:text-slate-200 px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {isRevealed ? 'Ẩn đáp án' : 'Đáp án'}
                </button>
                <button
                  type="button"
                  onClick={() => handleResetBlock(block)}
                  title="Làm lại bài này"
                  className="inline-flex items-center justify-center rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] hover:bg-rose-50 dark:hover:bg-[#241F33] text-slate-500 dark:text-slate-300 p-1.5 transition-colors shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 1. MCQ FORMAT */}
            {block.type === 'mcq' && block.mcqItems && (
              <div className="space-y-4">
                {block.mcqItems.map((item: EbookMcqItem, qIdx: number) => {
                  const chosen = draft.mcqAnswers[item.id];
                  const isCorrect = chosen === item.correctIndex;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] p-4 space-y-2.5"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                        <span className="text-rose-600 dark:text-rose-400 font-semibold mr-1.5 tabular-nums">
                          {qIdx + 1}.
                        </span>
                        {item.prompt}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.options.map((opt, oIdx) => {
                          const letter = String.fromCharCode(65 + oIdx);
                          const isSelected = chosen === oIdx;
                          const isRightOpt = oIdx === item.correctIndex;

                          let btnStyle =
                            'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-slate-700 dark:text-slate-200 hover:border-rose-400';
                          if ((isChecked || isRevealed) && isRightOpt) {
                            btnStyle =
                              'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                          } else if (isChecked && isSelected && !isRightOpt) {
                            btnStyle =
                              'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                          } else if (isSelected) {
                            btnStyle =
                              'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200';
                          }

                          return (
                            <button
                              key={`${item.id}_opt_${oIdx}`}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  mcqAnswers: { ...prev.mcqAnswers, [item.id]: oIdx },
                                }))
                              }
                              className={`flex items-start gap-2.5 text-left rounded-xl border px-3 py-2.5 text-sm transition-colors cursor-pointer ${btnStyle}`}
                            >
                              <span className="font-semibold shrink-0 tabular-nums">{letter}.</span>
                              <span className="leading-snug">{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                      {(isChecked || isRevealed) && (
                        <div className="flex items-start gap-2 pt-1 text-xs leading-relaxed">
                          {isChecked && chosen !== undefined ? (
                            isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                            )
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          )}
                          <p className="text-slate-600 dark:text-slate-300">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              Đáp án {String.fromCharCode(65 + item.correctIndex)}:
                            </span>{' '}
                            {item.explanationVi || item.options[item.correctIndex]}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* 2. FILL-IN-THE-BLANK FORMAT */}
            {block.type === 'fill-blank' && block.fillItems && (
              <div className="space-y-4">
                {block.wordBank && block.wordBank.length > 0 && (
                  <div className="rounded-xl border border-dashed border-rose-300 dark:border-rose-800/70 bg-rose-50/50 dark:bg-rose-950/20 p-3">
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 mb-2">
                      Kho từ gợi ý trong sách (bấm để điền vào ô trống đang chọn):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {block.wordBank.map((word, wIdx) => {
                        const usedInBlock = block.fillItems?.some(
                          (it) => normalizeAnswer(draft.fillAnswers[it.id] || '') === normalizeAnswer(word)
                        );
                        return (
                          <button
                            key={`${block.id}_wb_${wIdx}`}
                            type="button"
                            onClick={() => handleWordBankClick(block, word)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              usedInBlock
                                ? 'border-slate-200 dark:border-[#2E2740] bg-slate-100 dark:bg-[#13101A] text-slate-400 line-through'
                                : 'border-rose-200 dark:border-rose-800 bg-white dark:bg-[#1B1726] text-slate-800 dark:text-slate-100 hover:border-rose-500 hover:text-rose-600'
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {block.fillItems.map((item, fIdx) => {
                    const val = draft.fillAnswers[item.id] || '';
                    const correct = isFillCorrect(item, val);
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] p-3.5 space-y-2"
                      >
                        <div className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed flex flex-wrap items-center gap-x-1.5 gap-y-2">
                          <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                            {fIdx + 1}.
                          </span>
                          {item.before && <span>{item.before}</span>}
                          <input
                            type="text"
                            value={val}
                            onFocus={() => setFocusedFillId(item.id)}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                fillAnswers: { ...prev.fillAnswers, [item.id]: e.target.value },
                              }))
                            }
                            placeholder={item.hintVi ? `(${item.hintVi})` : 'Điền đáp án...'}
                            className={`min-w-[140px] max-w-[260px] flex-1 sm:flex-none rounded-lg border px-2.5 py-1 text-sm font-medium outline-none transition-colors ${
                              isChecked
                                ? correct
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                                  : 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                                : focusedFillId === item.id
                                  ? 'border-rose-500 bg-white dark:bg-[#1B1726] text-slate-900 dark:text-slate-100'
                                  : 'border-[#E6D1DA] dark:border-[#393050] bg-white dark:bg-[#1B1726] text-slate-900 dark:text-slate-100'
                            }`}
                          />
                          {item.after && <span>{item.after}</span>}
                        </div>

                        {item.hintVi && !isChecked && !isRevealed && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Gợi ý: {item.hintVi}
                          </p>
                        )}

                        {(isChecked || isRevealed) && (
                          <div className="flex items-start gap-2 text-xs leading-relaxed">
                            {isChecked ? (
                              correct ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                              )
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            )}
                            <p className="text-slate-600 dark:text-slate-300">
                              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                {item.answer}
                              </span>
                              {item.explanationVi ? ` — ${item.explanationVi}` : ''}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. MATCHING FORMAT (Interactive Click-to-Pair) */}
            {block.type === 'matching' && block.matchingPairs && (
              <MatchingBlockView
                blockId={block.id}
                pairs={block.matchingPairs}
                matchAnswers={draft.matchAnswers}
                selectedLeftId={selectedLeftByBlock[block.id] || null}
                isChecked={isChecked}
                isRevealed={isRevealed}
                onSelectLeft={(pairId) =>
                  setSelectedLeftByBlock((prev) => ({
                    ...prev,
                    [block.id]: prev[block.id] === pairId ? null : pairId,
                  }))
                }
                onPairWithRight={(leftPairId, rightText) => {
                  setDraft((prev) => {
                    const nextMap = { ...prev.matchAnswers };
                    // Ensure 1-to-1: remove rightText if already assigned to another left item
                    for (const [k, v] of Object.entries(nextMap)) {
                      if (v === rightText) delete nextMap[k];
                    }
                    nextMap[leftPairId] = rightText;
                    return { ...prev, matchAnswers: nextMap };
                  });
                  setSelectedLeftByBlock((prev) => ({ ...prev, [block.id]: null }));
                }}
                onUnpairLeft={(leftPairId) => {
                  setDraft((prev) => {
                    const nextMap = { ...prev.matchAnswers };
                    delete nextMap[leftPairId];
                    return { ...prev, matchAnswers: nextMap };
                  });
                }}
              />
            )}

            {/* 4. REWRITE / ERROR CORRECTION / TRANSLATION FORMAT */}
            {block.type === 'rewrite' && block.rewriteItems && (
              <div className="space-y-3.5">
                {block.rewriteItems.map((item, rIdx) => {
                  const val = draft.rewriteAnswers[item.id] || '';
                  const exactMatch = isRewriteCorrect(item, val);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] p-4 space-y-2.5"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                          <span className="text-rose-600 dark:text-rose-400 font-semibold mr-1.5 tabular-nums">
                            {rIdx + 1}.
                          </span>
                          {item.prompt}
                        </p>
                        {item.targetHintVi && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Yêu cầu: {item.targetHintVi}
                          </p>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={val}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            rewriteAnswers: { ...prev.rewriteAnswers, [item.id]: e.target.value },
                          }))
                        }
                        placeholder="Nhập câu viết lại / câu đã sửa lỗi của bạn..."
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none transition-colors resize-y ${
                          isChecked
                            ? exactMatch
                              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100'
                              : 'border-amber-400 bg-white dark:bg-[#1B1726] text-slate-900 dark:text-slate-100'
                            : 'border-[#E6D1DA] dark:border-[#393050] bg-white dark:bg-[#1B1726] text-slate-900 dark:text-slate-100 focus:border-rose-500'
                        }`}
                      />
                      {(isChecked || isRevealed) && (
                        <div className="rounded-lg bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-3 space-y-1 text-xs">
                          <div className="flex items-start gap-2">
                            {isChecked && exactMatch ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                            )}
                            <div className="space-y-1">
                              <p className="text-slate-800 dark:text-slate-100 font-medium">
                                Đáp án mẫu:{' '}
                                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                                  {item.sampleAnswer}
                                </span>
                              </p>
                              {item.explanationVi && (
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {item.explanationVi}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function MatchingBlockView({
  blockId,
  pairs,
  matchAnswers,
  selectedLeftId,
  isChecked,
  isRevealed,
  onSelectLeft,
  onPairWithRight,
  onUnpairLeft,
}: {
  blockId: string;
  pairs: EbookMatchingPair[];
  matchAnswers: Record<string, string>;
  selectedLeftId: string | null;
  isChecked: boolean;
  isRevealed: boolean;
  onSelectLeft: (pairId: string) => void;
  onPairWithRight: (leftPairId: string, rightText: string) => void;
  onUnpairLeft: (leftPairId: string) => void;
}) {
  const shuffledRights = useMemo(
    () => deterministicShuffle(pairs.map((p) => p.right), blockId),
    [pairs, blockId]
  );

  // Build pair index lookup (1-based) so user sees matching numbers between Left and Right
  const rightToPairNumber = useMemo(() => {
    const map = new Map<string, { num: number; leftPair: EbookMatchingPair }>();
    pairs.forEach((pair, idx) => {
      const assigned = matchAnswers[pair.id];
      if (assigned) {
        map.set(assigned, { num: idx + 1, leftPair: pair });
      }
    });
    return map;
  }, [pairs, matchAnswers]);

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Bấm chọn một mục ở <span className="font-semibold text-slate-700 dark:text-slate-200">Cột trái</span>, sau đó bấm mục tương ứng ở <span className="font-semibold text-slate-700 dark:text-slate-200">Cột phải</span> để nối cặp.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Left Column */}
        <div className="space-y-2">
          {pairs.map((pair, idx) => {
            const assignedRight = matchAnswers[pair.id];
            const isSelected = selectedLeftId === pair.id;
            const isCorrect = assignedRight === pair.right;

            let cardStyle =
              'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] hover:border-rose-400';
            if (isChecked && assignedRight) {
              cardStyle = isCorrect
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30';
            } else if (isSelected) {
              cardStyle = 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 ring-1 ring-rose-500';
            } else if (assignedRight) {
              cardStyle = 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/25';
            }

            return (
              <div
                key={pair.id}
                className={`rounded-xl border p-3 transition-colors ${cardStyle}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectLeft(pair.id)}
                    className="flex-1 text-left text-sm text-slate-900 dark:text-slate-100 leading-snug cursor-pointer"
                  >
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-rose-600 text-white text-xs font-bold mr-2 tabular-nums">
                      {idx + 1}
                    </span>
                    {pair.left}
                  </button>
                  {assignedRight && (
                    <button
                      type="button"
                      onClick={() => onUnpairLeft(pair.id)}
                      title="Hủy nối cặp này"
                      className="text-slate-400 hover:text-rose-600 p-1 shrink-0 cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {assignedRight && (
                  <p className="mt-1.5 pl-7 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <Link2 className="w-3 h-3 text-indigo-500 shrink-0" />
                    <span className="truncate">{assignedRight}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Right Column */}
        <div className="space-y-2">
          {shuffledRights.map((rightText, rIdx) => {
            const linked = rightToPairNumber.get(rightText);
            const isCorrectLink = linked ? linked.leftPair.right === rightText : false;

            let cardStyle =
              'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] hover:border-rose-400';
            if (isChecked && linked) {
              cardStyle = isCorrectLink
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30';
            } else if (selectedLeftId) {
              cardStyle =
                'border-rose-300 dark:border-rose-700 bg-white dark:bg-[#1B1726] hover:bg-rose-50 dark:hover:bg-rose-950/30';
            } else if (linked) {
              cardStyle = 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/20';
            }

            return (
              <button
                key={`${blockId}_r_${rIdx}`}
                type="button"
                onClick={() => {
                  if (selectedLeftId) {
                    onPairWithRight(selectedLeftId, rightText);
                  }
                }}
                className={`w-full text-left rounded-xl border p-3 text-sm text-slate-800 dark:text-slate-100 leading-snug transition-colors flex items-start gap-2 ${
                  selectedLeftId ? 'cursor-pointer' : 'cursor-default'
                } ${cardStyle}`}
              >
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-slate-100 dark:bg-[#2A243B] text-slate-600 dark:text-slate-300 text-xs font-semibold shrink-0 tabular-nums">
                  {linked ? linked.num : String.fromCharCode(65 + rIdx)}
                </span>
                <span>{rightText}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Answer Key Breakdown when checked or revealed */}
      {(isChecked || isRevealed) && (
        <div className="rounded-xl bg-[#FDF8FA] dark:bg-[#13101A] border border-[#F0E1E7] dark:border-[#2E2740] p-3.5 space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Đáp án nối cặp chuẩn:
          </p>
          {pairs.map((pair, idx) => {
            const matched = matchAnswers[pair.id] === pair.right;
            return (
              <div key={`${pair.id}_key`} className="text-xs flex items-start gap-2 leading-relaxed">
                {isChecked ? (
                  matched ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  )
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                )}
                <p className="text-slate-700 dark:text-slate-200">
                  <span className="font-semibold tabular-nums">{idx + 1}.</span> {pair.left}{' '}
                  <span className="text-rose-500 font-semibold">→</span>{' '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {pair.right}
                  </span>
                  {pair.noteVi ? (
                    <span className="text-slate-500 dark:text-slate-400"> ({pair.noteVi})</span>
                  ) : null}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
