import type { SrsCard } from '../types/learning';
import { addDays, getTodayKey } from './dates';

/**
 * SM-2 Spaced Repetition rating scale:
 * 1 = Again (Quên)
 * 2 = Hard (Khó)
 * 3 = Good (Tốt)
 * 4 = Easy (Dễ)
 */
export type SrsQuality = 1 | 2 | 3 | 4;

export function calculateSm2Update(
  card: Pick<SrsCard, 'easeFactor' | 'interval' | 'repetitions'>,
  quality: SrsQuality,
  todayKey: string = getTodayKey()
): Pick<
  SrsCard,
  'easeFactor' | 'interval' | 'repetitions' | 'status' | 'nextReviewDate' | 'lastReviewedDate'
> {
  // Map 1..4 button choice to SM-2 quality 0..5
  const qMap: Record<SrsQuality, number> = {
    1: 1,
    2: 3,
    3: 4,
    4: 5,
  };
  const q = qMap[quality];

  let easeFactor = card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  easeFactor = Math.max(1.3, Math.min(5.0, Number(easeFactor.toFixed(2))));

  let repetitions = card.repetitions;
  let interval = card.interval;

  if (quality === 1) {
    repetitions = 0;
    interval = 1;
  } else {
    repetitions = Math.min(1000, repetitions + 1);
    if (repetitions === 1) {
      interval = quality === 4 ? 3 : 1;
    } else if (repetitions === 2) {
      interval = quality === 2 ? 3 : quality === 4 ? 7 : 6;
    } else {
      const multiplier = quality === 2 ? 1.2 : quality === 4 ? easeFactor * 1.3 : easeFactor;
      interval = Math.max(1, Math.min(3650, Math.round(interval * multiplier)));
    }
  }

  let status: SrsCard['status'] = 'learning';
  if (quality === 1) {
    status = 'learning';
  } else if (interval >= 21 && repetitions >= 4) {
    status = 'mastered';
  } else if (repetitions >= 2) {
    status = 'review';
  } else {
    status = 'learning';
  }

  return {
    easeFactor,
    interval,
    repetitions,
    status,
    nextReviewDate: addDays(todayKey, interval),
    lastReviewedDate: todayKey,
  };
}

export function isCardDue(card: SrsCard, todayKey: string = getTodayKey()): boolean {
  return card.nextReviewDate <= todayKey;
}

export function previewNextIntervalLabel(
  card: Pick<SrsCard, 'easeFactor' | 'interval' | 'repetitions'>,
  quality: SrsQuality
): string {
  const result = calculateSm2Update(card, quality);
  if (result.interval === 1) return '1 ngày';
  if (result.interval < 30) return `${result.interval} ngày`;
  const months = Math.round(result.interval / 30);
  return `${months} tháng`;
}
