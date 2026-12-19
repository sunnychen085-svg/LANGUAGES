import { useState } from 'react';
import { RotateCw, Trash2, Volume2, X } from 'lucide-react';
import { formatLevelLabel } from '../data/languages';
import { playTextAudio } from '../lib/audio';
import { previewNextIntervalLabel, type SrsQuality } from '../lib/srs';
import type { SrsCard } from '../types/learning';
import { CatPawIcon } from './CatMotifs';

interface SrsReviewModalProps {
  cards: SrsCard[];
  onClose: () => void;
  onReview: (cardId: string, quality: SrsQuality) => Promise<void>;
  onDelete: (cardId: string) => Promise<void>;
}

const CATEGORY_LABELS: Record<SrsCard['category'], string> = {
  vocabulary: 'Từ vựng',
  grammar: 'Công thức Ngữ pháp',
  collocation: 'Collocation',
  idiom: 'Thành ngữ / Idiom',
  custom: 'Ghi chú AI',
};

export function SrsReviewModal({
  cards,
  onClose,
  onReview,
  onDelete,
}: SrsReviewModalProps) {
  const [queue] = useState<SrsCard[]>(cards);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);
  const [speaking, setSpeaking] = useState(false);

  const current = queue[index];

  const handleSpeak = async (text: string) => {
    if (!current) return;
    setSpeaking(true);
    await playTextAudio(text, current.language, {
      onEnded: () => setSpeaking(false),
    });
  };

  const handleRate = async (quality: SrsQuality) => {
    if (!current) return;
    await onReview(current.id, quality);
    setCompletedCount((c) => c + 1);
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  const handleRemove = async () => {
    if (!current) return;
    await onDelete(current.id);
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1320]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Phiên ôn tập Spaced Repetition"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-3xl overflow-hidden shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#F0E1E7] dark:border-[#2E2740]">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Ôn tập Spaced Repetition (SM-2)
            </span>
            <span aria-hidden="true" className="text-[#D8C2CC] dark:text-[#443B5C]">·</span>
            <span className="font-mono text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
              {Math.min(index + 1, queue.length)} / {queue.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#6E5866] hover:text-[#2B2129] dark:text-[#B5A4B5] dark:hover:text-[#F8F3F6] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress track */}
        <div className="h-1.5 bg-[#FDF6F9] dark:bg-[#231E31]">
          <div
            className="h-full bg-rose-500 transition-transform origin-left duration-200"
            style={{
              transform: `scaleX(${queue.length ? Math.min(1, index / queue.length) : 1})`,
            }}
          />
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {!current ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/30 flex items-center justify-center mx-auto">
                <CatPawIcon className="w-7 h-7 text-rose-500 dark:text-rose-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                  Hoàn thành phiên ôn tập hôm nay!
                </h3>
                <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                  Bạn đã ôn {completedCount} thẻ. Thuật toán SM-2 đã tự động lên lịch lần ôn tiếp theo cho từng mục.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 transition-colors"
              >
                Quay lại bảng điều khiển
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Quiet metadata line */}
              <div className="flex items-center justify-between gap-4 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                    {formatLevelLabel(current.language, current.level)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{CATEGORY_LABELS[current.category]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Đã ôn {current.repetitions} lần</span>
                </div>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex items-center gap-1 text-[#8A7280] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  title="Xóa thẻ này"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa thẻ</span>
                </button>
              </div>

              {/* Front prompt */}
              <div className="py-6 space-y-4 text-center border-y border-[#F5E9EE] dark:border-[#262036]">
                <p className="text-2xl sm:text-3xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6] leading-snug">
                  {current.front}
                </p>
                <button
                  type="button"
                  onClick={() => handleSpeak(current.front)}
                  disabled={speaking}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5 text-rose-500" />
                  <span>{speaking ? 'Đang phát...' : 'Nghe phát âm'}</span>
                </button>
              </div>

              {/* Back reveal */}
              {!revealed ? (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 transition-colors"
                  >
                    <RotateCw className="w-4 h-4" />
                    <span>Hiện đáp án & ví dụ</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-2.5 text-left">
                    <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                      {current.back}
                    </p>
                    {current.example && (
                      <div className="flex items-start justify-between gap-3 pt-2 border-t border-[#F5E9EE] dark:border-[#262036]">
                        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5] italic">
                          “{current.example}”
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSpeak(current.example)}
                          className="p-1.5 rounded-lg text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-400 shrink-0"
                          aria-label="Nghe câu ví dụ"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* SM-2 Rating Controls */}
                  <div className="space-y-2">
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Đánh giá mức độ ghi nhớ của bạn:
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
                          onClick={() => handleRate(btn.q)}
                          className={`flex flex-col items-center justify-center py-2.5 px-3 rounded-xl border transition-colors ${btn.tone}`}
                        >
                          <span className="text-sm font-semibold">{btn.label}</span>
                          <span className="text-xs font-mono opacity-80 tabular-nums">
                            {previewNextIntervalLabel(current, btn.q)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
