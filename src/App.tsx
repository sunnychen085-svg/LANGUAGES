import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  BookText,
  FileEdit,
  Film,
  HardDriveDownload,
  Headphones,
  Languages,
  Layers,
  LayoutDashboard,
  Link2,
  ListChecks,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  Pencil,
  PenLine,
  ScanText,
  ShieldCheck,
  Sparkles,
  Sun,
  Wand2,
  X,
} from 'lucide-react';
import { AdminTextEngine } from './components/AdminTextEngine';
import { AiCheckerTab } from './components/AiCheckerTab';
import { AlphabetTab } from './components/AlphabetTab';
import { AnalyticsTab } from './components/AnalyticsTab';
import { CatBrandIcon, CatPawIcon } from './components/CatMotifs';
import { ClickPawOverlay } from './components/ClickPawOverlay';
import { CollocationTab } from './components/CollocationTab';
import { EbookStudioTab } from './components/EbookStudioTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FlashcardsTab } from './components/FlashcardsTab';
import { GrammarTab } from './components/GrammarTab';
import { IdiomsTab } from './components/IdiomsTab';
import { ListeningTab } from './components/ListeningTab';
import { OverviewTab } from './components/OverviewTab';
import { ProfileModal } from './components/ProfileModal';
import { SpeakingTab } from './components/SpeakingTab';
import { SrsReviewModal } from './components/SrsReviewModal';
import { VideoKaraokeTab } from './components/VideoKaraokeTab';
import { VocabularyTab } from './components/VocabularyTab';
import { WritingTab } from './components/WritingTab';
import { AdminTextProvider, useAdminText } from './context/AdminTextContext';
import { LearningProvider, useLearning } from './context/LearningContext';
import { DEFAULT_CAT_AVATAR_URL, LANGUAGES } from './data/languages';
import type { LanguageCode, NavTab } from './types/learning';

const ALL_NAV_ITEMS: Record<
  NavTab,
  { id: NavTab; defaultLabel: string; icon: React.ComponentType<{ className?: string }> }
> = {
  overview: { id: 'overview', defaultLabel: 'Tổng quan & Lịch', icon: LayoutDashboard },
  'ebook-studio': { id: 'ebook-studio', defaultLabel: 'Ebook AI Studio', icon: ScanText },
  alphabet: { id: 'alphabet', defaultLabel: 'Bảng chữ cái', icon: Languages },
  grammar: { id: 'grammar', defaultLabel: 'Grammar', icon: BookText },
  vocabulary: { id: 'vocabulary', defaultLabel: 'Vocabulary', icon: BookOpen },
  flashcards: { id: 'flashcards', defaultLabel: 'Flashcards', icon: Layers },
  collocation: { id: 'collocation', defaultLabel: 'Collocation', icon: Link2 },
  idioms: { id: 'idioms', defaultLabel: 'Idioms', icon: Sparkles },
  writing: { id: 'writing', defaultLabel: 'Writing', icon: PenLine },
  listening: { id: 'listening', defaultLabel: 'Listening', icon: Headphones },
  speaking: { id: 'speaking', defaultLabel: 'Speaking', icon: Mic },
  'video-karaoke': { id: 'video-karaoke', defaultLabel: 'Video Karaoke', icon: Film },
  'ai-checker': { id: 'ai-checker', defaultLabel: 'AI Sửa lỗi', icon: Wand2 },
  analytics: { id: 'analytics', defaultLabel: 'Thống kê', icon: BarChart3 },
};

function AppWorkspaceShell({
  activeTab,
  setActiveTab,
}: {
  activeTab: NavTab;
  setActiveTab: React.Dispatch<React.SetStateAction<NavTab>>;
}) {
  const {
    user,
    authReady,
    loadingData,
    authError,
    profile,
    dueCards,
    todayLog,
    toastMessage,
    showReminderBanner,
    dismissReminderBanner,
    signInWithGoogle,
    signOutUser,
    toggleTheme,
    updatePreferences,
    reviewSrsCard,
    removeSrsCard,
  } = useLearning();

  const { isAdmin, editMode, toggleEditMode, setManagerOpen, overrideList } = useAdminText();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [srsModalOpen, setSrsModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<'profile' | 'backup'>('profile');

  const openProfileModal = (tab: 'profile' | 'backup' = 'profile') => {
    setProfileModalTab(tab);
    setProfileModalOpen(true);
  };
  const [pawClickEnabled, setPawClickEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('fluentis_paw_click_enabled');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const togglePawClick = () => {
    setPawClickEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fluentis_paw_click_enabled', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const avatarSrc = profile.photoURL || DEFAULT_CAT_AVATAR_URL;

  const activeLang = useMemo(
    () => LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0],
    [profile.activeLanguage]
  );

  const visibleNavItems = useMemo(
    () =>
      activeLang.modules.map((modId) => {
        const meta = ALL_NAV_ITEMS[modId];
        return {
          id: meta.id,
          label: activeLang.tabLabels?.[modId] || meta.defaultLabel,
          icon: meta.icon,
        };
      }),
    [activeLang]
  );

  useEffect(() => {
    if (!activeLang.modules.includes(activeTab)) {
      setActiveTab('overview');
    }
  }, [activeLang, activeTab]);

  const handleNav = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] transition-colors">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#F0E1E7] dark:border-[#2E2740]">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-[#2B2129] dark:text-[#F8F3F6] whitespace-nowrap shrink-0"
          >
            <CatBrandIcon className="w-6 h-6 text-rose-500 dark:text-rose-400 shrink-0" />
            <span>Fluentis</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Điều hướng chính">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                    : 'text-[#6D5B67] dark:text-[#A99CB4] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {(item.id === 'overview' || item.id === 'flashcards') && dueCards.length > 0 && (
                  <span className="font-mono text-xs text-rose-600 dark:text-rose-300 tabular-nums shrink-0">
                    {dueCards.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Account & Personalization Panel */}
        <div className="p-4 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => openProfileModal('profile')}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left group rounded-xl p-1 -m-1 hover:bg-[#FAF2F5] dark:hover:bg-[#241E33] transition-colors"
              title="Đổi nickname và avatar mèo"
            >
              <img
                src={avatarSrc}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover shrink-0 border border-[#F0E1E7] dark:border-[#2E2740]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate group-hover:text-rose-600 dark:group-hover:text-rose-300">
                  {profile.displayName}
                </p>
                <p className="text-[11px] text-[#7A6873] dark:text-[#A99CB4] truncate inline-flex items-center gap-1">
                  <Pencil className="w-2.5 h-2.5 shrink-0" />
                  <span>{user ? 'Đổi mèo / Hồ sơ' : 'Đổi nickname & mèo'}</span>
                </p>
              </div>
            </button>
            {user && (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="p-1.5 rounded-lg text-[#7A6873] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33] shrink-0"
                title="Đăng xuất"
                aria-label="Đăng xuất"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => openProfileModal('backup')}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#5E4C58] dark:text-[#C4B5CE] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer"
            title="Xuất hoặc nhập toàn bộ sách, tiến độ và thông số để chuyển sang tài khoản khác"
          >
            <HardDriveDownload className="w-3.5 h-3.5 shrink-0" />
            <span>Sao lưu &amp; Chuyển acc</span>
          </button>

          {isAdmin && (
            <div
              data-admin-ui="true"
              className="flex items-center gap-1.5 pt-2 border-t border-[#F0E1E7] dark:border-[#2E2740]"
            >
              <button
                type="button"
                onClick={toggleEditMode}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                  editMode
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/25'
                }`}
                title="Bật/tắt chế độ quản trị sửa mọi văn bản (Alt+E)"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{editMode ? 'Đang sửa Text' : 'Admin Sửa Text'}</span>
              </button>
              <button
                type="button"
                onClick={() => setManagerOpen(true)}
                className="p-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6D5B67] dark:text-[#A99CB4] hover:text-rose-600 hover:border-rose-400 transition-colors shrink-0"
                title={`Trình quản lý toàn bộ Text (${overrideList.length} đã sửa)`}
                aria-label="Mở trình quản lý toàn bộ Text"
              >
                <ListChecks className="w-4 h-4" />
              </button>
            </div>
          )}

          {!user && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={!authReady}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Đăng nhập Google để lưu</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#13101A]/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white dark:bg-[#1B1726] h-full flex flex-col border-r border-[#F0E1E7] dark:border-[#2E2740] z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#F0E1E7] dark:border-[#2E2740]">
              <span className="inline-flex items-center gap-2 text-lg font-display font-bold text-[#2B2129] dark:text-[#F8F3F6]">
                <CatBrandIcon className="w-5 h-5 text-rose-500 dark:text-rose-400" />
                <span>Fluentis</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#7A6873] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]"
                aria-label="Đóng menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300'
                        : 'text-[#6D5B67] dark:text-[#A99CB4] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openProfileModal('profile');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33] text-left"
              >
                <img
                  src={avatarSrc}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-[11px] text-[#7A6873] dark:text-[#A99CB4]">
                    Đổi nickname & avatar mèo
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openProfileModal('backup');
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#5E4C58] dark:text-[#C4B5CE]"
              >
                <HardDriveDownload className="w-3.5 h-3.5" />
                <span>Sao lưu &amp; Chuyển acc</span>
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#2B2129] dark:text-[#F8F3F6]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Đăng xuất</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Đăng nhập Google</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 lg:px-8 border-b border-[#F0E1E7] dark:border-[#2E2740] bg-white/95 dark:bg-[#1B1726]/95 backdrop-blur-xs flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#6D5B67] dark:text-[#A99CB4] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="lg:hidden inline-flex items-center gap-1.5 text-base font-display font-bold text-[#2B2129] dark:text-[#F8F3F6] whitespace-nowrap shrink-0">
              <CatBrandIcon className="w-5 h-5 text-rose-500 dark:text-rose-400" />
              <span>Fluentis</span>
            </span>
            <span className="hidden lg:inline text-sm font-medium text-[#7A6873] dark:text-[#A99CB4] whitespace-nowrap shrink-0">
              {visibleNavItems.find((i) => i.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Target Language selector */}
            <select
              value={profile.activeLanguage}
              onChange={(e) =>
                void updatePreferences({ activeLanguage: e.target.value as LanguageCode })
              }
              aria-label="Chọn ngôn ngữ đang học"
              title="Ngôn ngữ đang học"
              className="px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  Học: {l.shortCode} · {l.nameVi}
                </option>
              ))}
            </select>

            {/* Global Click-Paw Effect Toggle */}
            <button
              type="button"
              onClick={togglePawClick}
              className={`p-2 rounded-xl border transition-colors ${
                pawClickEnabled
                  ? 'border-rose-300 dark:border-rose-500/50 bg-rose-50/70 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#9A8592] dark:text-[#7F7090] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]'
              }`}
              aria-label={pawClickEnabled ? 'Tắt dấu chân mèo khi click' : 'Bật dấu chân mèo khi click'}
              title={pawClickEnabled ? 'Dấu chân mèo khi click: Đang bật' : 'Dấu chân mèo khi click: Đang tắt'}
            >
              <CatPawIcon className="w-4 h-4" />
            </button>

            {/* Dark mode switch */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6D5B67] dark:text-[#A99CB4] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33] transition-colors"
              aria-label={profile.theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              title={profile.theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
            >
              {profile.theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Compact Cat Avatar Profile Button */}
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="rounded-full p-0.5 border border-[#F0E1E7] dark:border-[#2E2740] hover:border-rose-400 transition-colors shrink-0"
              title={`Hồ sơ: ${profile.displayName} (Bấm để đổi nickname & avatar mèo)`}
              aria-label="Mở cài đặt hồ sơ cá nhân"
            >
              <img
                src={avatarSrc}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover"
              />
            </button>

            {/* Admin Live Text Edit Toggle (Only visible to verified admin) */}
            {isAdmin && (
              <div data-admin-ui="true" className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleEditMode}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    editMode
                      ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700'
                      : 'border-rose-200 dark:border-rose-500/40 bg-rose-50/80 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/25'
                  }`}
                  title="Chế độ Quản trị: Click vào bất kỳ văn bản nào để chỉnh sửa (Alt+E)"
                >
                  <FileEdit className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">
                    {editMode ? 'Đang sửa Text' : 'Sửa Text'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setManagerOpen(true)}
                  className="p-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6D5B67] dark:text-[#A99CB4] hover:text-rose-600 dark:hover:text-rose-300 hover:bg-[#FAF2F5] dark:hover:bg-[#241E33] transition-colors shrink-0"
                  title={`Quản lý tất cả văn bản (${overrideList.length} mục đã sửa)`}
                  aria-label="Mở trình quản lý văn bản Admin"
                >
                  <ListChecks className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Primary Auth Action */}
            {!user && (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={!authReady}
                className="hidden md:inline-flex px-3.5 py-1.5 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
              >
                Đăng nhập
              </button>
            )}
          </div>
        </header>

        {/* Daily Reminder Banner */}
        {showReminderBanner && (
          <div className="px-4 sm:px-6 lg:px-8 py-2.5 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-rose-900 dark:text-rose-200">
              <Bell className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                Mèo nhắc học ({profile.reminderTime}): Bạn đã học{' '}
                <strong className="tabular-nums">{todayLog.minutesStudied}</strong>/{profile.dailyGoalMinutes} phút hôm nay. Ôn vài thẻ SRS để giữ chuỗi streak nhé!
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {dueCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSrsModalOpen(true)}
                  className="font-semibold text-rose-700 dark:text-rose-300 hover:underline"
                >
                  Ôn ngay
                </button>
              )}
              <button
                type="button"
                onClick={dismissReminderBanner}
                className="text-[#7A6873] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]"
              >
                Để sau
              </button>
            </div>
          </div>
        )}

        {/* Auth Error notice */}
        {authError && (
          <div className="px-4 sm:px-6 lg:px-8 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
            {authError}
          </div>
        )}

        {/* Main Viewport */}
        <main
          className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${
            activeTab === 'ebook-studio' ? 'max-w-[1440px]' : 'max-w-6xl'
          }`}
        >
          {loadingData ? (
            <div className="space-y-4">
              <div className="h-36 rounded-2xl bg-rose-100/50 dark:bg-[#241E33] animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-2xl bg-rose-100/50 dark:bg-[#241E33] animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab
                  onStartSrsReview={() => setSrsModalOpen(true)}
                  onNavigate={handleNav}
                  onOpenProfile={() => openProfileModal('profile')}
                />
              )}
              {activeTab === 'ebook-studio' && <EbookStudioTab />}
              {activeTab === 'alphabet' && activeLang.modules.includes('alphabet') && (
                <AlphabetTab />
              )}
              {activeTab === 'grammar' && <GrammarTab />}
              {activeTab === 'vocabulary' && <VocabularyTab />}
              {activeTab === 'flashcards' && <FlashcardsTab />}
              {activeTab === 'collocation' && activeLang.modules.includes('collocation') && (
                <CollocationTab />
              )}
              {activeTab === 'idioms' && activeLang.modules.includes('idioms') && <IdiomsTab />}
              {activeTab === 'writing' && activeLang.modules.includes('writing') && <WritingTab />}
              {activeTab === 'listening' && <ListeningTab />}
              {activeTab === 'speaking' && <SpeakingTab />}
              {activeTab === 'video-karaoke' && <VideoKaraokeTab />}
              {activeTab === 'ai-checker' && <AiCheckerTab />}
              {activeTab === 'analytics' && <AnalyticsTab />}
            </>
          )}
        </main>
      </div>

      {/* Global Click Cat-Paw Effect Everywhere on Screen */}
      <ClickPawOverlay enabled={pawClickEnabled} />

      {/* Personalization & Backup Migration Modal */}
      {profileModalOpen && (
        <ProfileModal
          initialTab={profileModalTab}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {/* SRS Flashcard Review Modal */}
      {srsModalOpen && (
        <SrsReviewModal
          cards={dueCards}
          onClose={() => setSrsModalOpen(false)}
          onReview={reviewSrsCard}
          onDelete={removeSrsCard}
        />
      )}

      {/* Universal Admin Live Text Engine & Manager */}
      <AdminTextEngine />

      {/* Subtle Toast */}
      {toastMessage && (
        <div
          data-admin-ui="true"
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-2.5 rounded-xl bg-[#2B2129] dark:bg-[#F8F3F6] text-white dark:text-[#1B1726] text-xs font-medium shadow-lg inline-flex items-center gap-2"
        >
          <CatPawIcon className="w-3.5 h-3.5 text-rose-400 dark:text-rose-500 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

function AppWorkspace() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');

  return (
    <AdminTextProvider activeScope={activeTab}>
      <AppWorkspaceShell activeTab={activeTab} setActiveTab={setActiveTab} />
    </AdminTextProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LearningProvider>
        <AppWorkspace />
      </LearningProvider>
    </ErrorBoundary>
  );
}
