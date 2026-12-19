import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  HardDriveDownload,
  Loader2,
  Sparkles,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAdminText } from '../context/AdminTextContext';
import { useLearning } from '../context/LearningContext';
import { CAT_AVATARS } from '../data/languages';
import {
  exportFullBackup,
  parseBackupFileText,
  restoreFullBackup,
  type RestoreBackupResult,
} from '../lib/backupMigration';
import { listEbooks } from '../lib/ebookStorage';

interface ProfileModalProps {
  onClose: () => void;
  initialTab?: 'profile' | 'backup';
}

export function ProfileModal({ onClose, initialTab = 'profile' }: ProfileModalProps) {
  const {
    user,
    profile,
    srsCards,
    dailyLogs,
    aiHistory,
    videoTranscripts,
    importedVocab,
    updatePreferences,
    applyRestoredState,
    notify,
  } = useLearning();
  const { isAdmin, overrideList, importOverrides } = useAdminText();

  const [activeTab, setActiveTab] = useState<'profile' | 'backup'>(initialTab);
  const [nickname, setNickname] = useState(profile.displayName);
  const [selectedAvatar, setSelectedAvatar] = useState(
    profile.photoURL || CAT_AVATARS[0].url
  );
  const [saving, setSaving] = useState(false);

  // Backup & Migration state
  const [ebookSummary, setEbookSummary] = useState<{ count: number; units: number } | null>(null);
  const [busyAction, setBusyAction] = useState<'export' | 'import' | null>(null);
  const [progressText, setProgressText] = useState<string>('');
  const [backupError, setBackupError] = useState<string | null>(null);
  const [lastRestoreResult, setLastRestoreResult] = useState<RestoreBackupResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeTab !== 'backup') return;
    let cancelled = false;
    listEbooks(user?.uid ?? null)
      .then((books) => {
        if (cancelled) return;
        const units = books.reduce((sum, b) => sum + (b.unitCount || 0), 0);
        setEbookSummary({ count: books.length, units });
      })
      .catch(() => {
        if (!cancelled) setEbookSummary({ count: 0, units: 0 });
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, user?.uid, lastRestoreResult]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nickname.trim();
    if (!cleanName) {
      notify('Vui lòng nhập nickname ít nhất 1 ký tự nhé!');
      return;
    }
    setSaving(true);
    try {
      await updatePreferences({
        displayName: cleanName,
        photoURL: selectedAvatar,
        nativeLanguage: 'vi',
      });
      notify('Đã cập nhật hồ sơ mèo của bạn!');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleExportAll = async () => {
    if (busyAction) return;
    setBusyAction('export');
    setBackupError(null);
    setProgressText('Đang chuẩn bị gói sao lưu toàn bộ dữ liệu...');
    try {
      const { backup, totalUnits, fileName } = await exportFullBackup({
        uid: user?.uid ?? null,
        profile,
        srsCards,
        dailyLogs,
        aiHistory,
        videoTranscripts,
        importedVocab,
        textOverrides: overrideList.map((o) => ({
          originalText: o.originalText,
          customText: o.customText,
          scope: o.scope,
        })),
        onProgress: setProgressText,
      });
      notify(
        `Đã tải xuống ${fileName} (${backup.ebooks.length} sách · ${totalUnits} bài học · ${backup.srsCards.length} thẻ SRS)!`
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Không thể xuất tệp sao lưu.');
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busyAction) return;

    setBusyAction('import');
    setBackupError(null);
    setLastRestoreResult(null);
    setProgressText('Đang đọc tệp sao lưu...');

    try {
      const rawText = await file.text();
      const backup = parseBackupFileText(rawText);
      const res = await restoreFullBackup({
        backup,
        uid: user?.uid ?? null,
        email: user?.email || '',
        currentProfile: profile,
        isAdmin,
        importOverrides,
        onProgress: setProgressText,
      });
      applyRestoredState(res.restored);
      setNickname(res.restored.profile.displayName);
      setSelectedAvatar(res.restored.profile.photoURL || CAT_AVATARS[0].url);
      setLastRestoreResult(res);
      notify(
        `Khôi phục thành công ${res.counts.ebooks} sách (${res.counts.ebookUnits} bài học), ${res.counts.srsCards} thẻ SRS và toàn bộ chỉ số!`
      );
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'Không thể khôi phục tệp sao lưu này.'
      );
    } finally {
      setBusyAction(null);
      setProgressText('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1320]/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hồ sơ cá nhân & Sao lưu di chuyển tài khoản"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-3xl shadow-2xl">
        {/* Header */}
        <div className="px-6 pt-4 pb-3 border-b border-[#F0E1E7] dark:border-[#2E2740] sticky top-0 bg-white dark:bg-[#1B1726] z-10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                {activeTab === 'profile'
                  ? 'Cá nhân hóa hồ sơ · Nickname & Avatar Mèo'
                  : 'Sao lưu & Di chuyển trọn vẹn sang tài khoản khác'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(busyAction)}
              className="p-2 rounded-xl text-[#6E5866] hover:text-[#2B2129] dark:text-[#B5A4B5] dark:hover:text-[#F8F3F6] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] disabled:opacity-50"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 2-Tab Switcher */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#FAF2F5] dark:bg-[#241E33] text-[#6D5B67] dark:text-[#C4B5CE] hover:text-[#2B2129] dark:hover:text-white'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Hồ sơ & Avatar Mèo</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('backup')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'backup'
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#FAF2F5] dark:bg-[#241E33] text-[#6D5B67] dark:text-[#C4B5CE] hover:text-[#2B2129] dark:hover:text-white'
              }`}
            >
              <HardDriveDownload className="w-3.5 h-3.5" />
              <span>Sao lưu & Chuyển tài khoản</span>
            </button>
          </div>
        </div>

        {activeTab === 'profile' ? (
          <form onSubmit={(e) => void handleSave(e)} className="p-6 space-y-6">
            {/* Live Preview + Nickname */}
            <div className="flex flex-col sm:flex-row items-center gap-5 pb-5 border-b border-[#F5E9EE] dark:border-[#262036]">
              <img
                src={selectedAvatar}
                alt="Ảnh đại diện đang chọn"
                referrerPolicy="no-referrer"
                className="w-20 h-20 rounded-2xl object-cover border-2 border-rose-400 dark:border-rose-500 shrink-0 bg-rose-50 dark:bg-[#241E33]"
              />
              <div className="flex-1 w-full space-y-2">
                <label
                  htmlFor="profile-nickname"
                  className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] block"
                >
                  Nickname của bạn
                </label>
                <input
                  id="profile-nickname"
                  type="text"
                  maxLength={40}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Nhập nickname thật dễ thương..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#13101A] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
                <p className="text-xs text-[#7A6873] dark:text-[#A99CB4]">
                  Hiển thị trên góc bàn học, thanh điều hướng và đồng bộ khi đăng nhập Google.
                </p>
              </div>
            </div>

            {/* Built-in Cat Avatar Gallery */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Bộ sưu tập Avatar Mèo của Fluentis ({CAT_AVATARS.length} bé mèo)
                </p>
                {user?.photoURL && (
                  <button
                    type="button"
                    onClick={() => setSelectedAvatar(user.photoURL!)}
                    className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    Dùng ảnh Google gốc
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {CAT_AVATARS.map((cat) => {
                  const active = selectedAvatar === cat.url;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedAvatar(cat.url)}
                      className={`group relative rounded-2xl border p-2.5 text-left transition-colors space-y-2 ${
                        active
                          ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/40'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] hover:border-rose-300 dark:hover:border-rose-700'
                      }`}
                    >
                      <div className="relative aspect-square rounded-xl overflow-hidden bg-white dark:bg-[#1B1726]">
                        <img
                          src={cat.url}
                          alt={cat.name}
                          className="w-full h-full object-cover"
                        />
                        {active && (
                          <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                          {cat.name}
                        </p>
                        <p className="text-[11px] text-[#7A6873] dark:text-[#A99CB4] line-clamp-1">
                          {cat.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors"
              >
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5">
            {/* Current Data Inventory */}
            <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] p-4 space-y-3">
              <p className="text-xs font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Dữ liệu hiện có sẵn sàng đóng gói mang sang tài khoản mới
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-2.5">
                  <p className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                    {ebookSummary ? ebookSummary.count : '...'}
                  </p>
                  <p className="text-[11px] text-[#6E5866] dark:text-[#A99CB4]">
                    Ebook ({ebookSummary ? ebookSummary.units : '...'} bài)
                  </p>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-2.5">
                  <p className="text-base font-bold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
                    {profile.totalXp} XP
                  </p>
                  <p className="text-[11px] text-[#6E5866] dark:text-[#A99CB4]">
                    Streak {profile.currentStreak} ngày
                  </p>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-2.5">
                  <p className="text-base font-bold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
                    {srsCards.length}
                  </p>
                  <p className="text-[11px] text-[#6E5866] dark:text-[#A99CB4]">
                    Thẻ SRS & {Object.keys(dailyLogs).length} ngày học
                  </p>
                </div>
                <div className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-2.5">
                  <p className="text-base font-bold text-[#2B2129] dark:text-[#F8F3F6] tabular-nums">
                    {videoTranscripts.length + overrideList.length}
                  </p>
                  <p className="text-[11px] text-[#6E5866] dark:text-[#A99CB4]">
                    {videoTranscripts.length} Video · {overrideList.length} Text sửa
                  </p>
                </div>
              </div>
            </div>

            {/* Export & Import Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void handleExportAll()}
                disabled={Boolean(busyAction)}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {busyAction === 'export' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>Xuất toàn bộ dữ liệu (.json)</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={Boolean(busyAction)}
                className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 disabled:opacity-60 text-rose-700 dark:text-rose-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                {busyAction === 'import' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>Nhập file sao lưu (.json)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportFile(e)}
                className="sr-only"
              />
            </div>

            {progressText && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/60 dark:bg-rose-950/30 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{progressText}</span>
              </div>
            )}

            {backupError && (
              <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-3 flex items-start gap-2 text-xs text-red-700 dark:text-red-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{backupError}</span>
              </div>
            )}

            {lastRestoreResult && (
              <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 space-y-1.5 text-xs text-emerald-900 dark:text-emerald-200">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Đã khôi phục trọn vẹn toàn bộ dữ liệu!</span>
                </div>
                <p className="leading-relaxed">
                  Ebook: <strong>{lastRestoreResult.counts.ebooks}</strong> cuốn (
                  <strong>{lastRestoreResult.counts.ebookUnits}</strong> bài học) · Thẻ SRS:{' '}
                  <strong>{lastRestoreResult.counts.srsCards}</strong> · Lịch sử học:{' '}
                  <strong>{lastRestoreResult.counts.dailyLogs}</strong> ngày · Video:{' '}
                  <strong>{lastRestoreResult.counts.videoTranscripts}</strong> · Tùy chỉnh chữ:{' '}
                  <strong>{lastRestoreResult.counts.textOverrides}</strong>.
                </p>
                {lastRestoreResult.warnings.length > 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Lưu ý nhỏ: {lastRestoreResult.warnings[0]}
                  </p>
                )}
              </div>
            )}

            {/* Concise 3-Step Migration Guide */}
            <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#161220] p-4 space-y-2 text-xs text-[#5E4C58] dark:text-[#C4B5CE]">
              <p className="font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Cách chuyển y đúc sang tài khoản AI Studio khác để Publish:
              </p>
              <ol className="list-decimal pl-4 space-y-1.5 leading-relaxed">
                <li>
                  Bấm <strong>Xuất toàn bộ dữ liệu (.json)</strong> ở trên để lưu trọn bộ sách đã quét, bài tập, tiến độ và thông số về máy.
                </li>
                <li>
                  Ở thanh công cụ AI Studio (góc trên bên phải), tải toàn bộ mã nguồn về dạng ZIP (hoặc đẩy lên GitHub), rồi mở tài khoản AI Studio kia và nhập mã nguồn đó vào (nếu AI Studio hỏi tạo lại Firebase trên acc mới, cứ đồng ý).
                </li>
                <li>
                  Mở web ở tài khoản mới (hoặc sau khi Publish xong), đăng nhập Google, vào mục <strong>Sao lưu &amp; Chuyển tài khoản</strong> này rồi bấm <strong>Nhập file sao lưu (.json)</strong> — mọi sách, bài giảng tiếng Việt và thông số sẽ tự động nạp lại y hệt.
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
