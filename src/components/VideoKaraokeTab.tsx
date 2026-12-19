import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Cloud,
  Film,
  FolderOpen,
  History,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import {
  getLanguageFramework,
  LANGUAGES,
} from '../data/languages';
import { playTextAudio } from '../lib/audio';
import { sanitizeId } from '../lib/dates';
import type {
  LanguageCode,
  SavedVideoTranscript,
  VideoKaraokeResult,
  VideoKaraokeSegment,
} from '../types/learning';

const MAX_FILE_SIZE_BYTES = 22 * 1024 * 1024; // ~22 MB raw (~30 MB base64)
const PLAYBACK_RATES = [0.75, 1, 1.25] as const;

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function formatSavedDate(ms: number): string {
  try {
    const d = new Date(ms);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  } catch {
    return '';
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp media từ thiết bị.'));
    reader.readAsDataURL(file);
  });
}

export function VideoKaraokeTab() {
  const {
    user,
    profile,
    srsCards,
    videoTranscripts,
    addSrsCard,
    recordActivity,
    saveVideoTranscript,
    deleteVideoTranscript,
    notify,
  } = useLearning();

  const [videoLang, setVideoLang] = useState<LanguageCode>(profile.activeLanguage);

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaDuration, setMediaDuration] = useState<number>(0);
  const [isAudioOnly, setIsAudioOnly] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<VideoKaraokeResult | null>(null);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [activeSavedFileName, setActiveSavedFileName] = useState<string>('');
  const [selectedLineIndex, setSelectedLineIndex] = useState<number>(0);

  // Player & Karaoke sync state
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loopSegmentId, setLoopSegmentId] = useState<string | null>(null);
  const [showPhonetic, setShowPhonetic] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);

  useEffect(() => {
    if (!activeSavedId) {
      setVideoLang(profile.activeLanguage);
    }
  }, [profile.activeLanguage, activeSavedId]);

  // Cleanup object URL on unmount / replacement
  useEffect(() => {
    return () => {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl]);

  const savedIds = useMemo(() => new Set(srsCards.map((c) => c.itemId)), [srsCards]);

  const activeSegIndex = useMemo(() => {
    if (!result?.segments.length) return -1;
    // When viewing a saved transcript without a video file attached, follow user's selected line
    if (!mediaUrl) {
      return Math.max(0, Math.min(result.segments.length - 1, selectedLineIndex));
    }
    const exact = result.segments.findIndex(
      (s) => currentTime >= s.startSec - 0.08 && currentTime <= s.endSec + 0.08
    );
    if (exact >= 0) return exact;
    let last = -1;
    for (let i = 0; i < result.segments.length; i++) {
      if (result.segments[i].startSec <= currentTime) last = i;
    }
    return last >= 0 ? last : 0;
  }, [result, mediaUrl, currentTime, selectedLineIndex]);

  const activeSegment: VideoKaraokeSegment | null =
    result && activeSegIndex >= 0 ? result.segments[activeSegIndex] : null;

  // Smooth 60fps karaoke progress tracking while playing + loop-line support
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const el = mediaRef.current;
      if (el) {
        const t = el.currentTime;
        if (loopSegmentId && result) {
          const looped = result.segments.find((s) => s.id === loopSegmentId);
          if (looped && t >= looped.endSec) {
            el.currentTime = looped.startSec;
            setCurrentTime(looped.startSec);
          } else {
            setCurrentTime(t);
          }
        } else {
          setCurrentTime(t);
        }
      }
      if (isPlaying) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    if (isPlaying) {
      rafId = window.requestAnimationFrame(tick);
    }
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, loopSegmentId, result]);

  useEffect(() => {
    if (mediaRef.current) {
      mediaRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, mediaUrl]);

  useEffect(() => {
    if (mediaUrl && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeSegIndex, mediaUrl]);

  const attachMediaFile = useCallback((file: File | null, preserveTranscript: boolean) => {
    if (!file) return;
    setErrorMsg(null);

    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
    const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|aac)$/i.test(file.name);
    if (!isVideo && !isAudio) {
      setErrorMsg('Định dạng chưa hỗ trợ. Vui lòng chọn video (MP4, WebM, MOV) hoặc âm thanh (MP3, WAV, M4A).');
      return;
    }
    if (!preserveTranscript && file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg(
        `Tệp hiện nặng ${(file.size / (1024 * 1024)).toFixed(1)} MB (giới hạn 22 MB khi gửi AI chép lời). Hãy chọn clip ngắn hơn (khoảng 30 giây – 3 phút) nhé!`
      );
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    setMediaFile(file);
    setMediaUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setIsAudioOnly(isAudio && !isVideo);
    setCurrentTime(0);
    setIsPlaying(false);
    setLoopSegmentId(null);

    if (!preserveTranscript) {
      setResult(null);
      setActiveSavedId(null);
      setActiveSavedFileName(file.name);
      setSelectedLineIndex(0);
    } else {
      notify('Đã gắn lại tệp gốc — bấm Phát để chạy Karaoke đồng bộ ngay!');
    }
  }, [notify]);

  const handleOpenSavedTranscript = (item: SavedVideoTranscript) => {
    setErrorMsg(null);
    setResult({
      title: item.title,
      detectedLanguage: item.detectedLanguage,
      phoneticSystem: item.phoneticSystem,
      summary: item.summary,
      segments: item.segments,
      keyVocab: item.keyVocab,
    });
    setVideoLang(item.targetLanguage);
    setActiveSavedId(item.id);
    setActiveSavedFileName(item.fileName);
    setSelectedLineIndex(0);
    setLoopSegmentId(null);
    setIsPlaying(false);
    setCurrentTime(0);
    // Clear previous unrelated media preview so user knows they can read/TTS or re-attach the original video
    setMediaFile(null);
    setMediaUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setMediaDuration(item.durationSec);
    setIsAudioOnly(item.mediaKind === 'audio');
  };

  const handleDeleteSaved = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteVideoTranscript(id);
    if (activeSavedId === id) {
      setActiveSavedId(null);
      setResult(null);
      setActiveSavedFileName('');
    }
  };

  const handleTranscribe = async () => {
    if (!mediaFile) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const base64 = await fileToBase64(mediaFile);
      const inferredMime =
        mediaFile.type ||
        (isAudioOnly ? 'audio/mpeg' : 'video/mp4');

      const res = await fetch('/api/ai/transcribe-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mediaBase64: base64,
          mimeType: inferredMime,
          targetLanguage: videoLang,
          nativeLanguage: 'vi',
          durationSec: mediaDuration,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Không thể chép lời video lúc này.');
        return;
      }
      const typed = json as VideoKaraokeResult;
      if (!typed.segments || typed.segments.length === 0) {
        setErrorMsg('AI không phát hiện lời thoại rõ ràng trong tệp này. Thử một clip có giọng nói hoặc lời hát rõ hơn nhé!');
        return;
      }
      setResult(typed);
      setSelectedLineIndex(0);

      // Auto-save transcript into Cloud (Firestore) or Local Guest Library
      const savedDoc = await saveVideoTranscript({
        fileName: mediaFile.name,
        mediaKind: isAudioOnly ? 'audio' : 'video',
        durationSec: mediaDuration,
        targetLanguage: videoLang,
        nativeLanguage: 'vi',
        result: typed,
      });
      setActiveSavedId(savedDoc.id);
      setActiveSavedFileName(savedDoc.fileName);

      await recordActivity({
        metric: 'listeningDone',
        minutes: Math.max(3, Math.round((mediaDuration || 60) / 30)),
        xp: 35,
        language: videoLang,
      });
      notify(
        user
          ? `Đã chép lời ${typed.segments.length} câu & tự động lưu vào đám mây (+35 XP)!`
          : `Đã chép lời ${typed.segments.length} câu & lưu vào thư viện máy (+35 XP)!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết nối khi phân tích video.');
    } finally {
      setLoading(false);
    }
  };

  const seekToSegment = (seg: VideoKaraokeSegment, idx: number, autoPlay = true) => {
    setSelectedLineIndex(idx);
    const el = mediaRef.current;
    if (el && mediaUrl) {
      el.currentTime = seg.startSec;
      setCurrentTime(seg.startSec);
      if (autoPlay) {
        void el.play();
      }
    } else if (autoPlay) {
      // Saved transcript without local video attached: read line aloud via AI TTS
      void playTextAudio(seg.text, videoLang);
    }
  };

  const togglePlay = () => {
    const el = mediaRef.current;
    if (el && mediaUrl) {
      if (el.paused) {
        void el.play();
      } else {
        el.pause();
      }
    } else if (activeSegment) {
      void playTextAudio(activeSegment.text, videoLang);
    }
  };

  const jumpRelativeSegment = (delta: number) => {
    if (!result?.segments.length) return;
    const nextIdx = Math.max(
      0,
      Math.min(result.segments.length - 1, (activeSegIndex < 0 ? 0 : activeSegIndex) + delta)
    );
    seekToSegment(result.segments[nextIdx], nextIdx, true);
  };

  const handleSaveVocab = async (word: string, phonetic: string, meaning: string, example: string) => {
    await addSrsCard({
      itemId: sanitizeId(`vid_${videoLang}_${word}`),
      language: videoLang,
      category: 'vocabulary',
      level: profile.targetLevel,
      front: phonetic ? `${word} · ${phonetic}` : word,
      back: meaning,
      example,
    });
  };

  const segmentProgress = useMemo(() => {
    if (!activeSegment) return 0;
    if (!mediaUrl) return 1; // Fully illuminated when reading saved script without video
    const dur = Math.max(0.25, activeSegment.endSec - activeSegment.startSec);
    return Math.max(0, Math.min(1, (currentTime - activeSegment.startSec) / dur));
  }, [activeSegment, currentTime, mediaUrl]);

  const targetLangObj = LANGUAGES.find((l) => l.code === videoLang) ?? LANGUAGES[0];

  const karaokeTokens = useMemo(() => {
    if (!activeSegment) return [];
    if (activeSegment.words && activeSegment.words.length > 0) {
      return activeSegment.words.map((w) => w.word);
    }
    const spaced = activeSegment.text.split(/\s+/).filter(Boolean);
    if (spaced.length > 1) return spaced;
    return Array.from(activeSegment.text);
  }, [activeSegment]);

  const showWorkspace = Boolean(mediaUrl || result);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
          <Film className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
          <span>{targetLangObj.nameVi}</span>
          <ArrowRight className="w-3 h-3" />
          <span>Dịch sang Tiếng Việt</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Cloud className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>
              {user
                ? 'Tự động lưu bản chép lời lên đám mây'
                : 'Tự động lưu trên máy (đăng nhập Google để đồng bộ đám mây)'}
            </span>
          </span>
        </div>
        <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          Video Karaoke & AI Chép Lời Song Ngữ
        </h1>
        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
          Tải lên video hoặc audio bất kỳ — AI tự động chép lời karaoke kèm {getLanguageFramework(videoLang).phoneticLabel} và nghĩa, đồng thời lưu sẵn bản chép lời & từ vựng vào thư viện để bạn mở học lại bất cứ lúc nào.
        </p>
      </div>

      {/* Upload & Language Pair Setup */}
      <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="max-w-md space-y-1.5">
          <label
            htmlFor="video-target-lang"
            className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] block"
          >
            Ngôn ngữ nói / hát trong video
          </label>
          <select
            id="video-target-lang"
            value={videoLang}
            onChange={(e) => setVideoLang(e.target.value as LanguageCode)}
            className="w-full px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.code.toUpperCase()} — {l.nameVi} ({l.nativeName})
              </option>
            ))}
          </select>
        </div>

        {/* Dropzone */}
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0] ?? null;
            attachMediaFile(dropped, false);
          }}
          className={`flex flex-col items-center justify-center gap-2.5 px-6 py-7 rounded-2xl border-2 border-dashed cursor-pointer transition-colors text-center ${
            dragActive
              ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-500/15'
              : 'border-[#E9D5DE] dark:border-[#362E4A] bg-[#FDF8FA] dark:bg-[#14101D] hover:border-rose-400'
          }`}
        >
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp4,.webm,.mov,.mp3,.wav,.m4a"
            onChange={(e) => attachMediaFile(e.target.files?.[0] ?? null, false)}
            className="sr-only"
          />
          <div className="w-11 h-11 rounded-2xl bg-rose-100/80 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 flex items-center justify-center">
            {isAudioOnly ? <Music2 className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
          </div>
          {mediaFile ? (
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                {mediaFile.name}
              </p>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] tabular-nums">
                {(mediaFile.size / (1024 * 1024)).toFixed(2)} MB
                {mediaDuration > 0 ? ` · Thời lượng ${formatTime(mediaDuration)}` : ''} · Bấm để chọn tệp khác
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                Kéo thả video / audio mới vào đây hoặc bấm để chọn tệp
              </p>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Hỗ trợ MP4, WebM, MOV, MP3, WAV, M4A (tối đa 22 MB · bản chép lời sẽ tự động lưu vào thư viện bên dưới)
              </p>
            </div>
          )}
        </label>

        {errorMsg && (
          <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
        )}

        {mediaFile && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
              Cặp ngôn ngữ:{' '}
              <strong className="text-[#2B2129] dark:text-[#F8F3F6]">
                {targetLangObj.code.toUpperCase()} → VI
              </strong>
              . Bản chép lời, phiên âm & từ vựng sẽ được tự động lưu lại.
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleTranscribe()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI đang nghe & lưu bản chép lời...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{result ? 'Chép lời lại với AI' : 'Tự động chép lời & Lưu Karaoke'}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Interactive Player + Karaoke Stage (works both with video AND when opening a saved transcript!) */}
      {showWorkspace && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Video / Audio Player (or Saved-Transcript Re-attach Banner) + Live Karaoke Display */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl overflow-hidden">
              {mediaUrl ? (
                isAudioOnly ? (
                  <div className="p-6 bg-[#FDF6F9] dark:bg-[#14101D] flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                      <Music2 className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6] truncate max-w-full">
                      {mediaFile?.name || activeSavedFileName}
                    </p>
                    <audio
                      ref={(el) => {
                        mediaRef.current = el;
                      }}
                      src={mediaUrl}
                      controls
                      onLoadedMetadata={(e) => setMediaDuration(e.currentTarget.duration || 0)}
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      className="w-full"
                    />
                  </div>
                ) : (
                  <div className="bg-black">
                    <video
                      ref={(el) => {
                        mediaRef.current = el;
                      }}
                      src={mediaUrl}
                      controls
                      playsInline
                      onLoadedMetadata={(e) => setMediaDuration(e.currentTarget.duration || 0)}
                      onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => setIsPlaying(false)}
                      className="w-full max-h-[380px] object-contain mx-auto"
                    />
                  </div>
                )
              ) : (
                /* Saved Transcript Mode: Re-attach local video optionally, or study immediately with AI TTS */
                <div className="p-5 bg-[#FDF6F9] dark:bg-[#14101D] flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-400 font-medium">
                      <Cloud className="w-3.5 h-3.5 shrink-0" />
                      <span>Đang mở bản chép lời đã lưu</span>
                    </div>
                    <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                      {result?.title}
                    </p>
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Tệp gốc: {activeSavedFileName || 'Clip đã lưu'} · Bấm từng câu để nghe giọng đọc AI, hoặc gắn lại tệp gốc từ máy để phát Karaoke đồng bộ mà không cần AI chép lại.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-rose-300 dark:border-rose-500/40 bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer whitespace-nowrap shrink-0 transition-colors">
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Gắn lại video gốc</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,audio/mpeg,audio/wav,audio/mp4,audio/ogg,.mp4,.webm,.mov,.mp3,.wav,.m4a"
                      onChange={(e) => attachMediaFile(e.target.files?.[0] ?? null, true)}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              {/* Live Karaoke Subtitle Stage */}
              <div className="p-5 sm:p-6 space-y-4 border-t border-[#F0E1E7] dark:border-[#2E2740]">
                {result && activeSegment ? (
                  <div className="space-y-3 text-center">
                    <div className="flex items-center justify-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] font-mono tabular-nums">
                      <span>
                        {formatTime(activeSegment.startSec)} – {formatTime(activeSegment.endSec)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Câu {activeSegIndex + 1}/{result.segments.length}
                      </span>
                      {loopSegmentId === activeSegment.id && mediaUrl && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-600 dark:text-rose-400 font-sans font-medium">
                            Đang lặp câu này
                          </span>
                        </>
                      )}
                    </div>

                    {/* Karaoke Illuminated Text Line */}
                    <div className="text-xl sm:text-2xl font-display font-semibold leading-relaxed tracking-tight flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                      {karaokeTokens.map((tok, i) => {
                        const ratio = (i + 0.5) / Math.max(1, karaokeTokens.length);
                        const isLit = !mediaUrl || segmentProgress >= ratio - 0.08;
                        return (
                          <span
                            key={`${activeSegment.id}_tok_${i}`}
                            className={`transition-colors duration-150 ${
                              isLit
                                ? 'text-rose-600 dark:text-rose-300'
                                : 'text-[#2B2129]/45 dark:text-[#F8F3F6]/40'
                            }`}
                          >
                            {tok}
                          </span>
                        );
                      })}
                    </div>

                    {/* Smooth karaoke bar when video is attached */}
                    {mediaUrl && (
                      <div className="max-w-md mx-auto h-1.5 rounded-full bg-[#F5E9EE] dark:bg-[#262036] overflow-hidden">
                        <div
                          className="h-full bg-rose-500 dark:bg-rose-400 rounded-full origin-left"
                          style={{ transform: `scaleX(${segmentProgress})` }}
                        />
                      </div>
                    )}

                    {/* Phonetic (Pinyin / IPA / Romaji) */}
                    {showPhonetic && activeSegment.phonetic && (
                      <p className="font-mono text-sm text-rose-600/90 dark:text-rose-300/90">
                        {activeSegment.phonetic}
                      </p>
                    )}

                    {/* Translation */}
                    {showTranslation && activeSegment.translation && (
                      <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                        {activeSegment.translation}
                      </p>
                    )}

                    {/* Active line word breakdown chips */}
                    {activeSegment.words.length > 0 && (
                      <div className="pt-3 border-t border-[#F5E9EE] dark:border-[#262036] flex flex-wrap items-center justify-center gap-2">
                        {activeSegment.words.map((w, idx) => (
                          <button
                            key={`${activeSegment.id}_w_${idx}`}
                            type="button"
                            onClick={() => void playTextAudio(w.word, videoLang)}
                            title="Bấm để nghe phát âm chuẩn"
                            className="inline-flex flex-col items-start px-2.5 py-1.5 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] hover:border-rose-400 text-left transition-colors"
                          >
                            <span className="text-xs font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                              {w.word}
                              {w.phonetic ? (
                                <span className="font-mono font-normal text-rose-600 dark:text-rose-400 ml-1">
                                  {w.phonetic}
                                </span>
                              ) : null}
                            </span>
                            <span className="text-[11px] text-[#6E5866] dark:text-[#B5A4B5]">
                              {w.meaning}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-6 text-center space-y-1">
                    <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                      Bấm "Tự động chép lời & Lưu Karaoke" ở trên để AI tạo phụ đề đồng bộ
                    </p>
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      Chữ sẽ tự động sáng theo từng nhịp nói kèm {getLanguageFramework(videoLang).phoneticLabel}, bản dịch và lưu sẵn vào thư viện.
                    </p>
                  </div>
                )}

                {/* Playback & Display Controls */}
                <div className="pt-4 border-t border-[#F5E9EE] dark:border-[#262036] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => jumpRelativeSegment(-1)}
                      disabled={!result}
                      className="p-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] disabled:opacity-40"
                      aria-label="Câu trước"
                    >
                      <SkipBack className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500 text-white hover:bg-rose-600 text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      {mediaUrl ? (
                        isPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Tạm dừng</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Phát</span>
                          </>
                        )
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Đọc câu này</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpRelativeSegment(1)}
                      disabled={!result}
                      className="p-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] disabled:opacity-40"
                      aria-label="Câu tiếp theo"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    {mediaUrl && (
                      <button
                        type="button"
                        disabled={!activeSegment}
                        onClick={() =>
                          setLoopSegmentId((prev) =>
                            activeSegment && prev === activeSegment.id
                              ? null
                              : activeSegment?.id ?? null
                          )
                        }
                        className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                          loopSegmentId && activeSegment && loopSegmentId === activeSegment.id
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200'
                            : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                        }`}
                        title="Lặp lại câu hiện tại để luyện nhại (Shadowing)"
                      >
                        <Repeat className="w-3.5 h-3.5" />
                        <span>Lặp câu</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {mediaUrl && (
                      <div className="inline-flex items-center p-0.5 rounded-xl bg-[#FDF6F9] dark:bg-[#231E31] border border-[#F0E1E7] dark:border-[#2E2740]">
                        {PLAYBACK_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => setPlaybackRate(rate)}
                            className={`px-2 py-1 text-xs font-mono rounded-lg transition-colors tabular-nums ${
                              playbackRate === rate
                                ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                                : 'text-[#6E5866] dark:text-[#B5A4B5]'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowPhonetic((v) => !v)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                        showPhonetic
                          ? 'border-rose-300 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5]'
                      }`}
                    >
                      Phiên âm
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowTranslation((v) => !v)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                        showTranslation
                          ? 'border-rose-300 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5]'
                      }`}
                    >
                      Dịch nghĩa
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Key Vocab extracted from Video */}
            {result && result.keyVocab.length > 0 && (
              <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    Từ vựng hay trích xuất từ video ({result.keyVocab.length})
                  </h2>
                  <span className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    {result.phoneticSystem}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.keyVocab.map((v, idx) => {
                    const cardId = sanitizeId(`vid_${videoLang}_${v.word}`);
                    const saved = savedIds.has(cardId);
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                              {v.word}
                            </p>
                            <button
                              type="button"
                              onClick={() => void playTextAudio(v.word, videoLang)}
                              className="p-0.5 text-[#8A7280] hover:text-rose-600 dark:hover:text-rose-400"
                              aria-label={`Nghe ${v.word}`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {v.phonetic && (
                            <p className="font-mono text-xs text-rose-600 dark:text-rose-400">
                              {v.phonetic}
                            </p>
                          )}
                          <p className="text-xs text-[#4A3A44] dark:text-[#D9CBD9]">{v.meaning}</p>
                        </div>
                        <button
                          type="button"
                          disabled={saved}
                          onClick={() => void handleSaveVocab(v.word, v.phonetic, v.meaning, v.example)}
                          className={`p-2 rounded-xl border shrink-0 transition-colors ${
                            saved
                              ? 'border-emerald-200 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30'
                              : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-400'
                          }`}
                          title={saved ? 'Đã lưu vào SRS' : 'Lưu vào Flashcard SRS'}
                        >
                          {saved ? (
                            <BookmarkCheck className="w-4 h-4" />
                          ) : (
                            <BookmarkPlus className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Synced Interactive Transcript Rail */}
          <div className="lg:col-span-5 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl overflow-hidden flex flex-col max-h-[680px]">
            <div className="px-5 py-4 border-b border-[#F0E1E7] dark:border-[#2E2740] space-y-1 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                  {result ? result.title : 'Bảng lời thoại đồng bộ'}
                </h2>
                {loopSegmentId && (
                  <button
                    type="button"
                    onClick={() => setLoopSegmentId(null)}
                    className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Tắt lặp</span>
                  </button>
                )}
              </div>
              {result ? (
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] leading-relaxed">
                  {result.summary}
                </p>
              ) : (
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Bấm vào từng câu sau khi AI chép lời để tua video tới đúng thời điểm đó.
                </p>
              )}
            </div>

            {result ? (
              <div className="overflow-y-auto divide-y divide-[#F5E9EE] dark:divide-[#262036]">
                {result.segments.map((seg, idx) => {
                  const isActive = idx === activeSegIndex;
                  return (
                    <button
                      key={seg.id}
                      ref={isActive ? activeLineRef : null}
                      type="button"
                      onClick={() => seekToSegment(seg, idx, true)}
                      className={`w-full text-left px-5 py-3.5 transition-colors space-y-1 ${
                        isActive
                          ? 'bg-rose-50/90 dark:bg-rose-500/15'
                          : 'hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#8A7280] dark:text-[#93829A]">
                        <span className={isActive ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''}>
                          {formatTime(seg.startSec)} – {formatTime(seg.endSec)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {!mediaUrl && <Volume2 className="w-3 h-3" />}
                          <span>#{idx + 1}</span>
                        </span>
                      </div>
                      <p
                        className={`text-sm leading-snug ${
                          isActive
                            ? 'font-semibold text-rose-700 dark:text-rose-200'
                            : 'font-medium text-[#2B2129] dark:text-[#F8F3F6]'
                        }`}
                      >
                        {seg.text}
                      </p>
                      {showPhonetic && seg.phonetic && (
                        <p className="font-mono text-xs text-rose-600/80 dark:text-rose-300/80">
                          {seg.phonetic}
                        </p>
                      )}
                      {showTranslation && seg.translation && (
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          {seg.translation}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-[#8A7280] dark:text-[#93829A]">
                Chưa có bản chép lời nào. Hãy bấm nút "Tự động chép lời & Lưu Karaoke" ở phía trên nhé!
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved Karaoke Transcripts Library (Cloud / Local History) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Thư viện bản chép lời đã lưu ({videoTranscripts.length})
            </h2>
          </div>
          <span className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            {user
              ? 'Đồng bộ đám mây trên tài khoản Google của bạn'
              : 'Lưu trên trình duyệt hiện tại'}
          </span>
        </div>

        {videoTranscripts.length === 0 ? (
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Chưa có bản chép lời nào được lưu. Khi bạn tải video/audio và bấm chép lời bằng AI, toàn bộ lời thoại, phiên âm, bản dịch và từ vựng sẽ tự động lưu lại tại đây để bạn mở học lại bất cứ lúc nào.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {videoTranscripts.map((item) => {
              const isCurrent = activeSavedId === item.id;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenSavedTranscript(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenSavedTranscript(item);
                    }
                  }}
                  className={`text-left bg-white dark:bg-[#1B1726] border rounded-2xl p-4 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                    isCurrent
                      ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-500/10'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] hover:border-rose-300 dark:hover:border-rose-500/40'
                  }`}
                >
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                        {item.targetLanguage.toUpperCase()} → VI
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.segments.length} câu</span>
                      {item.durationSec > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{formatTime(item.durationSec)}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatSavedDate(item.createdAtMs)}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] line-clamp-2">
                      {item.summary || item.fileName}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => void handleDeleteSaved(e, item.id)}
                    className="p-1.5 rounded-lg text-[#9E8895] hover:text-red-600 dark:hover:text-red-400 shrink-0"
                    aria-label={`Xóa ${item.title}`}
                    title="Xóa bản chép lời này"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
