import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  Flame,
  Globe2,
  Layers,
  Pencil,
  Sparkles,
  Target,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import {
  CEFR_LEVELS,
  DEFAULT_CAT_AVATAR_URL,
  formatLevelLabel,
  getLanguageFramework,
  LANGUAGES,
} from '../data/languages';
import type { CefrLevel, NavTab } from '../types/learning';
import { CatPawIcon } from './CatMotifs';
import { StreakCalendar } from './StreakCalendar';

interface OverviewTabProps {
  onStartSrsReview: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenProfile: () => void;
}

const GOAL_OPTIONS = [10, 15, 20, 30, 45, 60];
const CAT_STUDY_BANNER = '/src/assets/images/cat_banner_study_1797397962323.jpg';

export function OverviewTab({ onStartSrsReview, onNavigate, onOpenProfile }: OverviewTabProps) {
  const {
    profile,
    srsCards,
    dueCards,
    dailyLogs,
    todayLog,
    updatePreferences,
    notify,
  } = useLearning();

  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [bannerError, setBannerError] = useState(false);

  const activeLangCards = useMemo(
    () => srsCards.filter((c) => c.language === profile.activeLanguage),
    [srsCards, profile.activeLanguage]
  );

  const srsBreakdown = useMemo(() => {
    const counts = { new: 0, learning: 0, review: 0, mastered: 0 };
    activeLangCards.forEach((c) => {
      counts[c.status] = (counts[c.status] || 0) + 1;
    });
    return counts;
  }, [activeLangCards]);

  const goalPct = Math.min(
    100,
    Math.round((todayLog.minutesStudied / Math.max(1, profile.dailyGoalMinutes)) * 100)
  );

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const framework = getLanguageFramework(activeLang.code);
  const avatarSrc = profile.photoURL || DEFAULT_CAT_AVATAR_URL;

  const catMoodMessage =
    goalPct >= 100
      ? 'Tuyệt vời! Bạn đã đạt mục tiêu hôm nay, các bé mèo đang thưởng trà chúc mừng bạn.'
      : todayLog.minutesStudied > 0
      ? `Cố lên nhé! Chỉ còn ${Math.max(1, profile.dailyGoalMinutes - todayLog.minutesStudied)} phút nữa là hoàn thành mục tiêu hôm nay.`
      : 'Bàn học đã sẵn sàng cùng trà sữa ấm và thẻ từ vựng. Hãy bắt đầu phiên học đầu tiên trong ngày nhé!';

  const handleRequestBrowserNotif = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      notify('Trình duyệt hiện tại không hỗ trợ thông báo hệ thống.');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotifStatus(permission);
    if (permission === 'granted') {
      new Notification('Fluentis — Đã bật nhắc nhở học tập!', {
        body: `Mèo trợ lý sẽ nhắc bạn học lúc ${profile.reminderTime} mỗi ngày.`,
      });
      notify('Đã kích hoạt thông báo nhắc học trên trình duyệt.');
    } else {
      notify('Bạn đã từ chối quyền thông báo trình duyệt; ứng dụng vẫn nhắc ngay trong giao diện.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 2-Column Hero Study Desk with Cozy Cat Illustration */}
      <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A6873] dark:text-[#A99CB4]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-rose-600 dark:text-rose-300">
                  {activeLang.shortCode} · {activeLang.nameVi}
                </span>
                <span aria-hidden="true">·</span>
                <span>Mục tiêu {formatLevelLabel(activeLang.code, profile.targetLevel)}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Hôm nay: {todayLog.minutesStudied}/{profile.dailyGoalMinutes} phút
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenProfile}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-300 hover:underline whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3 h-3" />
                <span>Đổi mèo & Nickname</span>
              </button>
            </div>

            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={onOpenProfile}
                className="w-12 h-12 rounded-2xl overflow-hidden border border-[#F0E1E7] dark:border-[#2E2740] hover:border-rose-400 transition-colors shrink-0"
                title="Đổi avatar mèo"
              >
                <img
                  src={avatarSrc}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
              <h1 className="text-2xl sm:text-[26px] font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6] leading-snug">
                Chào {profile.displayName}, cùng học nhé!
              </h1>
            </div>

            <p className="text-sm text-[#6D5B67] dark:text-[#A99CB4] leading-relaxed">
              {catMoodMessage}
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
                <span>Tiến độ mục tiêu ngày</span>
                <span className="font-mono font-semibold text-rose-600 dark:text-rose-300">
                  {goalPct}%
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-rose-100/70 dark:bg-[#2A2338] overflow-hidden">
                <div
                  className="h-full bg-rose-500 dark:bg-rose-400 transition-transform origin-left duration-200 rounded-full"
                  style={{ transform: `scaleX(${goalPct / 100})` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartSrsReview}
                disabled={dueCards.length === 0}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-100 dark:disabled:bg-[#2A2338] disabled:text-[#9A8592] transition-colors whitespace-nowrap shrink-0"
              >
                <Layers className="w-4 h-4" />
                <span className="tabular-nums">
                  {dueCards.length > 0
                    ? `Ôn tập SRS ngay (${dueCards.length} thẻ)`
                    : 'Đã ôn hết thẻ hôm nay'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ebook-studio')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Mở Ebook AI Studio</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('vocabulary')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#2B2129] dark:text-[#F8F3F6] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Khám phá Kho từ vựng</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Cozy Cat Desk Illustration */}
        <div className="lg:col-span-5 bg-rose-50/70 dark:bg-[#241E33] min-h-[200px] lg:min-h-0 relative">
          {!bannerError ? (
            <img
              src={CAT_STUDY_BANNER}
              alt="Góc bàn học ấm cúng cùng ba chú mèo đọc sách và ôn thẻ từ vựng"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-rose-500">
              <CatPawIcon className="w-10 h-10" />
              <span className="text-xs font-medium">Góc học tập Fluentis</span>
            </div>
          )}
        </div>
      </div>

      {/* 4-column KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#7A6873] dark:text-[#A99CB4]">
            <span>Chuỗi hiện tại</span>
            <Flame className="w-4 h-4 text-rose-500 dark:text-rose-400" />
          </div>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {profile.currentStreak} ngày
          </p>
          <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
            Kỷ lục: {profile.longestStreak} ngày
          </p>
        </div>

        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#7A6873] dark:text-[#A99CB4]">
            <span>Thẻ SRS đến hạn</span>
            <CatPawIcon className="w-4 h-4 text-rose-500 dark:text-rose-400" />
          </div>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {dueCards.length}
          </p>
          <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
            Tổng {activeLangCards.length} thẻ · {srsBreakdown.mastered} đã thuộc
          </p>
        </div>

        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#7A6873] dark:text-[#A99CB4]">
            <span>Tiến độ hôm nay</span>
            <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {goalPct}%
          </p>
          <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
            {todayLog.minutesStudied} / {profile.dailyGoalMinutes} phút mục tiêu
          </p>
        </div>

        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#7A6873] dark:text-[#A99CB4]">
            <span>Tổng điểm tích lũy</span>
            <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
            {profile.totalXp.toLocaleString('vi-VN')} XP
          </p>
          <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
            Tổng {profile.totalMinutes} phút luyện tập
          </p>
        </div>
      </div>

      {/* Main 2-column grid: Streak Calendar + Daily Reminder & Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <StreakCalendar
            dailyLogs={dailyLogs}
            currentStreak={profile.currentStreak}
            longestStreak={profile.longestStreak}
            dailyGoalMinutes={profile.dailyGoalMinutes}
          />
        </div>

        <div className="lg:col-span-5 space-y-6">
          {/* Daily Reminder Config */}
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                  Nhắc nhở học tập hàng ngày
                </h2>
                <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] mt-0.5">
                  Tự động nhắc khi bạn chưa hoàn thành mục tiêu ngày.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void updatePreferences({ reminderEnabled: !profile.reminderEnabled })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  profile.reminderEnabled
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400'
                    : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#7A6873] dark:text-[#A99CB4]'
                }`}
              >
                {profile.reminderEnabled ? (
                  <>
                    <Bell className="w-3.5 h-3.5" />
                    <span>Đang bật</span>
                  </>
                ) : (
                  <>
                    <BellOff className="w-3.5 h-3.5" />
                    <span>Đang tắt</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="reminder-time"
                  className="text-xs font-medium text-[#6D5B67] dark:text-[#A99CB4] block"
                >
                  Giờ nhắc mỗi ngày
                </label>
                <input
                  id="reminder-time"
                  type="time"
                  value={profile.reminderTime}
                  onChange={(e) => void updatePreferences({ reminderTime: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="daily-goal"
                  className="text-xs font-medium text-[#6D5B67] dark:text-[#A99CB4] block"
                >
                  Mục tiêu mỗi ngày
                </label>
                <select
                  id="daily-goal"
                  value={profile.dailyGoalMinutes}
                  onChange={(e) =>
                    void updatePreferences({ dailyGoalMinutes: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
                >
                  {GOAL_OPTIONS.map((mins) => (
                    <option key={mins} value={mins}>
                      {mins} phút / ngày
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="target-cefr"
                className="text-xs font-medium text-[#6D5B67] dark:text-[#A99CB4] block"
              >
                Mục tiêu trình độ {framework.name}
              </label>
              <select
                id="target-cefr"
                value={profile.targetLevel}
                onChange={(e) =>
                  void updatePreferences({ targetLevel: e.target.value as CefrLevel })
                }
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
              >
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {formatLevelLabel(activeLang.code, lvl)} ({lvl})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2 border-t border-[#F0E1E7] dark:border-[#2E2740] flex items-center justify-between gap-3">
              <span className="text-xs text-[#7A6873] dark:text-[#A99CB4]">
                Thông báo trình duyệt:{' '}
                <strong className="text-[#2B2129] dark:text-[#F8F3F6]">
                  {notifStatus === 'granted'
                    ? 'Đã cấp quyền'
                    : notifStatus === 'denied'
                    ? 'Đã chặn'
                    : 'Chưa bật'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => void handleRequestBrowserNotif()}
                className="text-xs font-medium text-rose-600 dark:text-rose-300 hover:underline whitespace-nowrap shrink-0"
              >
                {notifStatus === 'granted' ? 'Gửi thử thông báo' : 'Bật thông báo'}
              </button>
            </div>
          </div>

          {/* Quick skill launcher — adapted per language */}
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Lối tắt giáo trình ({activeLang.shortCode})
              </h2>
              <span className="text-xs text-[#7A6873] dark:text-[#A99CB4]">
                Theo đặc thù ngôn ngữ
              </span>
            </div>
            <div className="divide-y divide-[#F5EAEF] dark:divide-[#2A2338]">
              {(
                [
                  {
                    tab: 'alphabet' as NavTab,
                    title: activeLang.tabLabels?.alphabet || 'Bảng chữ cái & Chữ viết',
                    sub: 'Nghe phát âm từng chữ cái, thanh điệu & trắc nghiệm nhanh',
                  },
                  {
                    tab: 'ebook-studio' as NavTab,
                    title: 'Ebook AI Studio (Quét 100% trang)',
                    sub: 'Tải PDF/TXT → Bài giảng gốc + Giải thích AI bên trái & Bài tập ABCD / Điền từ / Nối cặp bên phải',
                  },
                  {
                    tab: 'grammar' as NavTab,
                    title: activeLang.tabLabels?.grammar || 'Ngữ pháp & Công thức',
                    sub: `Phân loại ${framework.name} (${framework.rangeAll}) từ kho giáo trình mở`,
                  },
                  {
                    tab: 'vocabulary' as NavTab,
                    title: activeLang.tabLabels?.vocabulary || 'Từ vựng & Kho quốc tế',
                    sub: activeLang.oerLibraries.slice(0, 3).join(' · '),
                  },
                  {
                    tab: 'flashcards' as NavTab,
                    title: 'Flashcard Studio',
                    sub: 'Lật thẻ, trắc nghiệm 4 đáp án & nghe gõ',
                  },
                  {
                    tab: 'collocation' as NavTab,
                    title: activeLang.tabLabels?.collocation || 'Collocation tự nhiên',
                    sub: `Kết hợp từ chuẩn bản xứ theo ${framework.name}`,
                  },
                  {
                    tab: 'idioms' as NavTab,
                    title: activeLang.tabLabels?.idioms || 'Thành ngữ & Idioms',
                    sub: 'Nghĩa đen, nghĩa bóng & nguồn gốc văn hóa',
                  },
                  {
                    tab: 'writing' as NavTab,
                    title: activeLang.tabLabels?.writing || 'Luyện Viết (Writing)',
                    sub: 'Dàn ý gợi ý, bài mẫu song ngữ & chấm AI 4 tiêu chí',
                  },
                  {
                    tab: 'video-karaoke' as NavTab,
                    title: 'Video Karaoke AI',
                    sub: `Tải video lên → AI tự chép lời, chạy karaoke, ${framework.phoneticLabel} & nghĩa`,
                  },
                  {
                    tab: 'listening' as NavTab,
                    title: 'Luyện Nghe',
                    sub: 'Giọng đọc AI & transcript song ngữ',
                  },
                  {
                    tab: 'speaking' as NavTab,
                    title: 'Luyện Nói & Chấm AI',
                    sub: 'Ghi âm micro & phản hồi phát âm tức thì',
                  },
                ] as const
              )
                .filter((row) => activeLang.modules.includes(row.tab))
                .map((row) => (
                  <button
                    key={row.tab}
                    type="button"
                    onClick={() => onNavigate(row.tab)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left transition-colors group"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6] group-hover:text-rose-600 dark:group-hover:text-rose-300">
                        {row.title}
                      </p>
                      <p className="text-xs text-[#7A6873] dark:text-[#A99CB4]">{row.sub}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#B5A3AE] group-hover:text-rose-600 dark:group-hover:text-rose-300 shrink-0" />
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Multi-language Extensible Hub (EN, ZH, RU, JA, FR, KO, ES) */}
      <section className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe2 className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Hệ sinh thái Đa ngôn ngữ (Anh · Trung · Nga & hơn thế nữa)
            </h2>
          </div>
          <span className="text-xs text-[#7A6873] dark:text-[#A99CB4]">
            Chuyển đổi tức thì — Dữ liệu tách biệt theo từng ngôn ngữ
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {LANGUAGES.map((lang) => {
            const isSelected = lang.code === profile.activeLanguage;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => void updatePreferences({ activeLanguage: lang.code })}
                className={`text-left p-3.5 rounded-xl border transition-colors space-y-1.5 ${
                  isSelected
                    ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40'
                    : 'border-[#F0E1E7] dark:border-[#2E2740] hover:border-rose-300 dark:hover:border-rose-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {lang.shortCode}
                  </span>
                  <span
                    className={
                      lang.status === 'active'
                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                        : 'text-[#9A8592] dark:text-[#7F7090]'
                    }
                  >
                    {lang.status === 'active' ? 'Đầy đủ' : 'Mở rộng'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                  {lang.nameVi}
                </p>
                <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] truncate">
                  {lang.nativeName}
                </p>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] pt-2 border-t border-[#F5EAEF] dark:border-[#2A2338]">
          Kho thư viện mở miễn phí tích hợp cho <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{activeLang.nameVi}</strong>:{' '}
          {activeLang.oerLibraries.join(' · ')}
        </p>
      </section>

      {/* SRS Deck Quick Table */}
      <section className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Bộ thẻ Spaced Repetition ({activeLangCards.length} thẻ)
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
            <span>Mới: {srsBreakdown.new}</span>
            <span aria-hidden="true">·</span>
            <span>Đang học: {srsBreakdown.learning}</span>
            <span aria-hidden="true">·</span>
            <span>Ôn định kỳ: {srsBreakdown.review}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
              Đã thuộc: {srsBreakdown.mastered}
            </span>
          </div>
        </div>

        {activeLangCards.length === 0 ? (
          <p className="text-sm text-[#7A6873] dark:text-[#A99CB4] py-4">
            Chưa có thẻ SRS nào cho {activeLang.nameVi}. Hãy nhấn "Thêm vào SRS" ở tab Từ vựng, Ngữ pháp, Collocation hoặc AI Sửa lỗi.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#F0E1E7] dark:border-[#2E2740] text-xs text-[#7A6873] dark:text-[#A99CB4]">
                  <th className="py-2.5 pr-4 font-medium">Mặt trước</th>
                  <th className="py-2.5 pr-4 font-medium">Cấp độ</th>
                  <th className="py-2.5 pr-4 font-medium">Trạng thái</th>
                  <th className="py-2.5 text-right font-medium">Lần ôn tới</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EAEF] dark:divide-[#2A2338] text-sm">
                {activeLangCards.slice(0, 6).map((card) => (
                  <tr key={card.id}>
                    <td className="py-2.5 pr-4 font-medium text-[#2B2129] dark:text-[#F8F3F6] max-w-xs truncate">
                      {card.front}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-rose-600 dark:text-rose-300">
                      {formatLevelLabel(card.language, card.level)}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#6D5B67] dark:text-[#A99CB4]">
                      {card.status === 'mastered'
                        ? 'Đã thuộc'
                        : card.status === 'review'
                        ? 'Ôn định kỳ'
                        : card.status === 'learning'
                        ? 'Đang học'
                        : 'Thẻ mới'}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
                      {card.nextReviewDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
