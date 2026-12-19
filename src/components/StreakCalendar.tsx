import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatDateKey, formatViDate, getTodayKey } from '../lib/dates';
import type { DailyStudyLog } from '../types/learning';
import { CatPawIcon } from './CatMotifs';
import {
  CatCalendarStamp,
  describeCatStamp,
  type CatStampMode,
} from './CatStamps';

interface StreakCalendarProps {
  dailyLogs: Record<string, DailyStudyLog>;
  currentStreak: number;
  longestStreak: number;
  dailyGoalMinutes: number;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const MONTH_NAMES = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];

const STAMP_MODE_OPTIONS: { value: CatStampMode; label: string }[] = [
  { value: 'paw', label: 'Chân mèo' },
  { value: 'face', label: 'Mặt mèo' },
];

const STAMP_MODE_KEY = 'fluentis_calendar_stamp_mode_v1';

export function StreakCalendar({
  dailyLogs,
  currentStreak,
  longestStreak,
  dailyGoalMinutes,
}: StreakCalendarProps) {
  const todayKey = getTodayKey();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [stampMode, setStampMode] = useState<CatStampMode>(() => {
    try {
      const saved = localStorage.getItem(STAMP_MODE_KEY);
      if (saved === 'paw' || saved === 'face') return saved;
    } catch {
      // ignore storage errors
    }
    return 'paw';
  });

  const handleChangeStampMode = (next: CatStampMode) => {
    setStampMode(next);
    try {
      localStorage.setItem(STAMP_MODE_KEY, next);
    } catch {
      // ignore
    }
  };

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: ({ dateKey: string; day: number } | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        dateKey: formatDateKey(new Date(viewYear, viewMonth, d)),
        day: d,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const activeDaysThisMonth = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    return Object.values(dailyLogs).filter(
      (log) => log.date.startsWith(prefix) && (log.minutesStudied > 0 || log.xpEarned > 0)
    ).length;
  }, [dailyLogs, viewYear, viewMonth]);

  const selectedLog = dailyLogs[selectedDate];
  const selectedStudied = Boolean(
    selectedLog && (selectedLog.minutesStudied > 0 || selectedLog.xpEarned > 0)
  );
  const selectedStampInfo = useMemo(
    () => describeCatStamp(selectedDate, stampMode),
    [selectedDate, stampMode]
  );

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const getCellStyle = (studied: boolean, goalMet: boolean, isSelected: boolean, isToday: boolean) => {
    const ring = isSelected
      ? 'ring-2 ring-rose-500 dark:ring-rose-400 ring-offset-1 dark:ring-offset-[#1B1726]'
      : '';
    if (!studied) {
      return `bg-[#FDF8FA] dark:bg-[#15111E] text-[#7A6873] dark:text-[#A99CB4] ${
        isToday
          ? 'border-rose-300 dark:border-rose-500/50'
          : 'border-[#F0E1E7] dark:border-[#2E2740]'
      } ${ring}`;
    }
    if (goalMet) {
      return `bg-rose-50/90 dark:bg-rose-950/45 text-rose-900 dark:text-rose-100 border-rose-300 dark:border-rose-600/70 ${ring}`;
    }
    return `bg-[#FFF5F7] dark:bg-[#22192E] text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800/60 ${ring}`;
  };

  return (
    <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            Lịch đóng dấu mèo học tập (Streak Calendar)
          </h2>
          <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] mt-0.5 tabular-nums">
            Chuỗi hiện tại: <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{currentStreak} ngày</strong>
            <span aria-hidden="true"> · </span>
            Kỷ lục: <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{longestStreak} ngày</strong>
            <span aria-hidden="true"> · </span>
            Tháng này: <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{activeDaysThisMonth} dấu mèo</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Stamp style switcher */}
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-[#FDF6F9] dark:bg-[#231E31] border border-[#F0E1E7] dark:border-[#2E2740]"
            role="group"
            aria-label="Kiểu dấu mèo trên lịch"
          >
            {STAMP_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleChangeStampMode(opt.value)}
                className={`px-2 py-1 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  stampMode === opt.value
                    ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#7A6873] dark:text-[#A99CB4] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]"
              aria-label="Tháng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="min-w-[104px] text-center text-xs font-medium text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
              {MONTH_NAMES[viewMonth]}, {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#7A6873] dark:text-[#A99CB4] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]"
              aria-label="Tháng sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Weekday Header & Stamp Grid */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="text-xs font-medium text-[#9A8592] dark:text-[#7F7090] py-1"
          >
            {wd}
          </div>
        ))}
        {calendarCells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty_${idx}`} className="h-14" />;
          }
          const log = dailyLogs[cell.dateKey];
          const mins = log?.minutesStudied || 0;
          const xp = log?.xpEarned || 0;
          const studied = mins > 0 || xp > 0;
          const goalMet = mins >= dailyGoalMinutes;
          const isToday = cell.dateKey === todayKey;
          const isSelected = cell.dateKey === selectedDate;
          const stampMeta = studied ? describeCatStamp(cell.dateKey, stampMode) : null;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => setSelectedDate(cell.dateKey)}
              title={
                studied && stampMeta
                  ? `${formatViDate(cell.dateKey)}: ${mins} phút · Dấu #${stampMeta.stampNumber}`
                  : `${formatViDate(cell.dateKey)}: Chưa học`
              }
              className={`h-14 rounded-xl border text-xs font-mono tabular-nums flex flex-col items-center justify-center transition-colors relative overflow-hidden ${getCellStyle(
                studied,
                goalMet,
                isSelected,
                isToday
              )}`}
            >
              <span
                className={
                  studied
                    ? 'absolute top-1 left-1.5 text-[10px] leading-none font-semibold opacity-75'
                    : 'text-xs leading-none'
                }
              >
                {cell.day}
              </span>

              {studied ? (
                <CatCalendarStamp
                  seed={cell.dateKey}
                  mode={stampMode}
                  isGoalMet={goalMet}
                  className="w-8 h-8 mt-2 transition-transform hover:scale-110"
                />
              ) : isToday ? (
                <span className="text-[9px] leading-none font-sans text-rose-500 dark:text-rose-400 mt-1">
                  Hôm nay
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F5EAEF] dark:border-[#2A2338] text-xs text-[#7A6873] dark:text-[#A99CB4]">
        <span>
          Mỗi ngày bạn học sẽ tự động đóng 1 con dấu mèo ngẫu nhiên theo chế độ đã chọn (Chân mèo hoặc Mặt mèo).
        </span>
      </div>

      {/* Selected Day Detail with Large Collectible Stamp Preview */}
      <div className="rounded-xl bg-[#FDF8FA] dark:bg-[#15111E] border border-[#F0E1E7] dark:border-[#2E2740] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 min-w-0">
          {selectedStudied ? (
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#1B1726] border border-rose-200 dark:border-rose-800/60 flex items-center justify-center shrink-0">
              <CatCalendarStamp
                seed={selectedDate}
                mode={stampMode}
                isGoalMet={(selectedLog?.minutesStudied || 0) >= dailyGoalMinutes}
                className="w-9 h-9"
              />
            </div>
          ) : (
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] flex items-center justify-center shrink-0">
              <CatPawIcon className="w-5 h-5 text-[#C7B4BE] dark:text-[#4E4463]" />
            </div>
          )}

          <div className="min-w-0">
            <p className="font-medium text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
              Ngày {formatViDate(selectedDate)}
              {selectedStudied && (
                <span className="font-mono text-rose-600 dark:text-rose-400 ml-1.5">
                  · Dấu #{selectedStampInfo.stampNumber}
                </span>
              )}
            </p>
            <p className="text-[11px] text-[#7A6873] dark:text-[#A99CB4] truncate">
              {selectedStudied
                ? selectedStampInfo.labelVi
                : 'Học ít nhất 1 bài trong ngày để sưu tầm dấu mèo độc bản.'}
            </p>
          </div>
        </div>

        {selectedStudied && selectedLog && (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#6D5B67] dark:text-[#A99CB4] tabular-nums">
            <span className="font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              {selectedLog.minutesStudied} phút
            </span>
            <span aria-hidden="true">·</span>
            <span>+{selectedLog.xpEarned} XP</span>
            <span aria-hidden="true">·</span>
            <span>{selectedLog.cardsReviewed} thẻ SRS</span>
            <span aria-hidden="true">·</span>
            <span>
              {selectedLog.grammarDone +
                selectedLog.vocabDone +
                selectedLog.collocationDone +
                selectedLog.listeningDone +
                selectedLog.speakingDone +
                selectedLog.aiChecksDone}{' '}
              bài
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
