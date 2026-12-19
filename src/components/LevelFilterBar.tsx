import { useLearning } from '../context/LearningContext';
import {
  CEFR_BAND_META,
  CEFR_LEVELS,
  getLanguageFramework,
} from '../data/languages';
import type { CefrLevel, LanguageCode, LevelBand } from '../types/learning';

interface LevelFilterBarProps {
  band: LevelBand;
  exactLevel: CefrLevel | 'ALL';
  onBandChange: (band: LevelBand) => void;
  onExactLevelChange: (level: CefrLevel | 'ALL') => void;
  totalCount: number;
  language?: LanguageCode;
}

const BANDS: LevelBand[] = ['ALL', 'A', 'B', 'C'];

export function LevelFilterBar({
  band,
  exactLevel,
  onBandChange,
  onExactLevelChange,
  totalCount,
  language,
}: LevelFilterBarProps) {
  const { profile } = useLearning();
  const activeLang = language ?? profile.activeLanguage;
  const framework = getLanguageFramework(activeLang);

  const subLevels: CefrLevel[] =
    band === 'ALL' ? CEFR_LEVELS : CEFR_BAND_META[band].levels;

  const handleBand = (nextBand: LevelBand) => {
    onBandChange(nextBand);
    onExactLevelChange('ALL');
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-[#F0E1E7] dark:border-[#2E2740]">
      <div className="flex flex-wrap items-center gap-2">
        {/* Band segmented control adapted to active language framework */}
        <div
          className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#FDF6F9] dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740]"
          role="group"
          aria-label={`Chọn nhóm trình độ ${framework.name}`}
        >
          {BANDS.map((b) => {
            const active = band === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => handleBand(b)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#2C2540] text-rose-600 dark:text-rose-300 shadow-xs'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                {framework.bands[b].label}
              </button>
            );
          })}
        </div>

        {/* Exact sub-level buttons in the active language's framework */}
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label={`Chọn bậc ${framework.name}`}
        >
          <button
            type="button"
            onClick={() => onExactLevelChange('ALL')}
            className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              exactLevel === 'ALL'
                ? 'border-rose-500 text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-500/15 font-semibold'
                : 'border-transparent text-[#6E5866] dark:text-[#B5A4B5] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]'
            }`}
          >
            {framework.bands[band].range}
          </button>
          {subLevels.map((lvl) => {
            const active = exactLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onExactLevelChange(lvl)}
                className={`px-2.5 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-rose-500 text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-500/15 font-semibold'
                    : 'border-transparent text-[#6E5866] dark:text-[#B5A4B5] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]'
                }`}
              >
                {framework.levels[lvl]}
              </button>
            );
          })}
        </div>
      </div>

      <span className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums whitespace-nowrap shrink-0">
        {framework.name} · {totalCount} mục
      </span>
    </div>
  );
}
