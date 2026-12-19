import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLearning } from '../context/LearningContext';
import {
  CEFR_LEVELS,
  formatLevelLabel,
  getLanguageFramework,
  LANGUAGES,
} from '../data/languages';
import { addDays, getTodayKey } from '../lib/dates';

export function AnalyticsTab() {
  const { profile, dailyLogs, srsCards, aiHistory } = useLearning();
  const isDark = profile.theme === 'dark';
  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const framework = getLanguageFramework(activeLang.code);

  // Last 14 days activity series
  const last14DaysData = useMemo(() => {
    const today = getTodayKey();
    const rows = [];
    for (let offset = -13; offset <= 0; offset++) {
      const dateKey = addDays(today, offset);
      const log = dailyLogs[dateKey];
      const [, mm, dd] = dateKey.split('-');
      rows.push({
        label: `${dd}/${mm}`,
        minutes: log?.minutesStudied || 0,
        xp: log?.xpEarned || 0,
        cards: log?.cardsReviewed || 0,
      });
    }
    return rows;
  }, [dailyLogs]);

  // Skill totals across recorded logs
  const skillData = useMemo(() => {
    const sums = {
      grammar: 0,
      vocab: 0,
      collocation: 0,
      listening: 0,
      speaking: 0,
      ai: 0,
      srs: 0,
    };
    Object.values(dailyLogs).forEach((l) => {
      sums.grammar += l.grammarDone || 0;
      sums.vocab += l.vocabDone || 0;
      sums.collocation += l.collocationDone || 0;
      sums.listening += l.listeningDone || 0;
      sums.speaking += l.speakingDone || 0;
      sums.ai += l.aiChecksDone || 0;
      sums.srs += l.cardsReviewed || 0;
    });
    return [
      { skill: 'Grammar', count: sums.grammar },
      { skill: 'Vocab', count: sums.vocab },
      { skill: 'Collocation', count: sums.collocation },
      { skill: 'Listening', count: sums.listening },
      { skill: 'Speaking', count: sums.speaking },
      { skill: 'AI Check', count: sums.ai },
      { skill: 'SRS', count: sums.srs },
    ];
  }, [dailyLogs]);

  // CEFR A1-C2 distribution from user's SRS deck
  const cefrStats = useMemo(() => {
    const langCards = srsCards.filter((c) => c.language === profile.activeLanguage);
    return CEFR_LEVELS.map((lvl) => {
      const total = langCards.filter((c) => c.level === lvl).length;
      const mastered = langCards.filter((c) => c.level === lvl && c.status === 'mastered').length;
      return { level: lvl, total, mastered };
    });
  }, [srsCards, profile.activeLanguage]);

  // SRS status breakdown
  const srsTotals = useMemo(() => {
    const langCards = srsCards.filter((c) => c.language === profile.activeLanguage);
    const total = langCards.length;
    const mastered = langCards.filter((c) => c.status === 'mastered').length;
    const review = langCards.filter((c) => c.status === 'review').length;
    const learning = langCards.filter((c) => c.status === 'learning').length;
    const fresh = langCards.filter((c) => c.status === 'new').length;
    return { total, mastered, review, learning, fresh };
  }, [srsCards, profile.activeLanguage]);

  const weeklyMinutes = useMemo(
    () => last14DaysData.slice(-7).reduce((acc, r) => acc + r.minutes, 0),
    [last14DaysData]
  );

  const totalErrorsCaught = useMemo(
    () => aiHistory.reduce((acc, item) => acc + item.errorCount, 0),
    [aiHistory]
  );

  const axisColor = isDark ? '#B5A4B5' : '#6E5866';
  const gridColor = isDark ? '#2E2740' : '#F0E1E7';
  const accentStroke = isDark ? '#FB7185' : '#E11D48';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1B1726' : '#FFFFFF',
    borderColor: isDark ? '#2E2740' : '#F0E1E7',
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F8F3F6' : '#2B2129',
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          Thống kê & Phân tích Tiến độ ({activeLang.nameVi})
        </h1>
        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
          Theo dõi thời lượng luyện tập, tần suất thực hành từng kỹ năng, mật độ thẻ SRS và tiến trình chinh phục chuẩn {framework.name} ({framework.rangeAll}).
        </p>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">7 ngày gần nhất</p>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {weeklyMinutes} phút
          </p>
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
            Trung bình {Math.round(weeklyMinutes / 7)} phút / ngày
          </p>
        </div>

        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">Tỷ lệ thuộc thẻ SRS</p>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {srsTotals.total > 0 ? Math.round((srsTotals.mastered / srsTotals.total) * 100) : 0}%
          </p>
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
            {srsTotals.mastered} / {srsTotals.total} thẻ đã thuộc
          </p>
        </div>

        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">Lỗi AI đã phát hiện & sửa</p>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {totalErrorsCaught}
          </p>
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
            Qua {aiHistory.length} lần kiểm tra bài viết & nói
          </p>
        </div>

        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">Chuỗi kỷ lục</p>
          <p className="text-2xl font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            {profile.longestStreak} ngày
          </p>
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
            Tổng {profile.totalXp.toLocaleString('vi-VN')} XP
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 14-day study time */}
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Thời lượng học 14 ngày gần nhất
              </h2>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Đường nét đứt là mục tiêu {profile.dailyGoalMinutes} phút mỗi ngày
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last14DaysData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="minutesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={accentStroke} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={accentStroke} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine
                  y={profile.dailyGoalMinutes}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  name="Phút học"
                  stroke={accentStroke}
                  strokeWidth={2}
                  fill="url(#minutesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Skill Breakdown */}
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Phân bổ hoạt động theo kỹ năng
            </h2>
            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
              Tổng số bài hoàn thành và lượt ôn tập theo từng mảng
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="skill" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Số lượt" fill={accentStroke} radius={[8, 8, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: CEFR Level Distribution + SRS Memory Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CEFR A1-C2 */}
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Phân bổ thẻ học theo chuẩn {framework.name} ({framework.rangeAll})
            </h2>
            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
              Số thẻ đã lưu vào SRS và tỷ lệ thuộc sâu theo từng bậc {framework.name}
            </p>
          </div>

          <div className="space-y-3">
            {cefrStats.map((row) => {
              const pct = row.total > 0 ? Math.round((row.mastered / row.total) * 100) : 0;
              return (
                <div key={row.level} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-mono font-semibold text-[#2B2129] dark:text-[#E5D7E5]">
                      {formatLevelLabel(activeLang.code, row.level)}
                    </span>
                    <span className="text-[#6E5866] dark:text-[#B5A4B5]">
                      {row.mastered} thuộc / {row.total} thẻ ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FDF6F9] dark:bg-[#231E31] overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-transform origin-left duration-200"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SRS Memory Curve Breakdown */}
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Phân tầng trí nhớ Spaced Repetition
            </h2>
            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
              Trạng thái ghi nhớ hiện tại trong hệ thống SM-2
            </p>
          </div>

          <div className="divide-y divide-[#F5E9EE] dark:divide-[#262036]">
            {[
              { label: 'Thẻ mới (Chưa ôn lần đầu)', value: srsTotals.fresh, color: 'text-[#4A3A44] dark:text-[#D9CBD9]' },
              { label: 'Đang học (Khoảng cách ngắn 1–5 ngày)', value: srsTotals.learning, color: 'text-amber-700 dark:text-amber-400' },
              { label: 'Ôn định kỳ (Khoảng cách 6–20 ngày)', value: srsTotals.review, color: 'text-rose-600 dark:text-rose-400' },
              { label: 'Đã thuộc bền vững (≥ 21 ngày)', value: srsTotals.mastered, color: 'text-emerald-700 dark:text-emerald-400' },
            ].map((stage) => {
              const pct = srsTotals.total > 0 ? Math.round((stage.value / srsTotals.total) * 100) : 0;
              return (
                <div key={stage.label} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <span className="text-[#4A3A44] dark:text-[#D9CBD9]">{stage.label}</span>
                  <span className={`font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 ${stage.color}`}>
                    {stage.value} thẻ ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
