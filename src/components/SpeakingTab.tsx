import { useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Loader2,
  Mic,
  Send,
  Square,
  Volume2,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { SPEAKING_PROMPTS } from '../data/englishCurriculum';
import {
  formatLevelLabel,
  LANGUAGES,
  LEVEL_DESCRIPTIONS,
  matchesLevelFilter,
} from '../data/languages';
import { playTextAudio } from '../lib/audio';
import { sanitizeId } from '../lib/dates';
import type { AiErrorCheckResult, CefrLevel, LevelBand } from '../types/learning';
import { LevelFilterBar } from './LevelFilterBar';

const CATEGORY_VI: Record<string, string> = {
  grammar: 'Ngữ pháp',
  vocabulary: 'Từ vựng',
  collocation: 'Collocation',
  spelling: 'Chính tả',
  style: 'Diễn đạt',
};

export function SpeakingTab() {
  const { profile, addSrsCard, recordActivity, saveAiCorrection } = useLearning();
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState('');
  const [showSample, setShowSample] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [manualText, setManualText] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiErrorCheckResult | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];

  const prompts = useMemo(
    () =>
      SPEAKING_PROMPTS.filter(
        (p) =>
          p.language === profile.activeLanguage &&
          matchesLevelFilter(p.level, band, exactLevel)
      ),
    [profile.activeLanguage, band, exactLevel]
  );

  const activePrompt = useMemo(() => {
    if (!prompts.length) return null;
    return prompts.find((p) => p.id === selectedId) ?? prompts[0];
  }, [prompts, selectedId]);

  const submitForEvaluation = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    transcriptInput?: string;
  }) => {
    if (!activePrompt) return;
    setEvaluating(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/speaking-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          targetPrompt: activePrompt.prompt,
          language: activePrompt.language,
          nativeLanguage: 'vi',
          level: activePrompt.level,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Không thể đánh giá bài nói lúc này.');
        return;
      }
      setResult(json as AiErrorCheckResult);
      if (json.transcript) {
        setManualText(json.transcript);
      }
      await recordActivity({
        metric: 'speakingDone',
        minutes: 4,
        xp: 30,
        language: activePrompt.language,
      });
      await saveAiCorrection({
        language: activePrompt.language,
        sourceType: 'speaking',
        originalText: json.transcript || payload.transcriptInput || '',
        correctedText: json.correctedText || '',
        errorCount: Array.isArray(json.mistakes) ? json.mistakes.length : 0,
        estimatedLevel: json.estimatedLevel || activePrompt.level,
        summary: json.summaryVi || '',
      });
    } catch {
      setErrorMsg('Lỗi kết nối tới máy chủ AI. Vui lòng thử lại.');
    } finally {
      setEvaluating(false);
    }
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Trình duyệt không hỗ trợ ghi âm micro. Bạn có thể gõ câu trả lời bên dưới để AI sửa lỗi.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : 'audio/wav';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) window.clearInterval(timerRef.current);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          if (base64) {
            void submitForEvaluation({ audioBase64: base64, mimeType });
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('Không thể truy cập micro. Hãy cấp quyền micro hoặc nhập trực tiếp câu nói vào ô bên dưới.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          Luyện Nói & AI Chấm Phát âm ({activeLang.nameVi})
        </h1>
        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
          Ghi âm giọng nói trực tiếp để AI phiên âm, phát hiện lỗi ngữ pháp/collocation và gợi ý cách diễn đạt tự nhiên hơn.
        </p>
      </div>

      <LevelFilterBar
        band={band}
        exactLevel={exactLevel}
        onBandChange={setBand}
        onExactLevelChange={setExactLevel}
        totalCount={prompts.length}
      />

      {prompts.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
            Chưa có chủ đề luyện nói cho bộ lọc này
          </p>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Chọn Tiếng Anh, Tiếng Trung, Tiếng Nga hoặc dùng tab AI Sửa lỗi để luyện câu tự do với mọi ngôn ngữ.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Prompt list */}
          <div className="lg:col-span-4 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl divide-y divide-[#F0E1E7] dark:divide-[#2E2740] overflow-hidden">
            {prompts.map((p) => {
              const isSelected = activePrompt?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setResult(null);
                    setErrorMsg(null);
                    setShowSample(false);
                  }}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    isSelected
                      ? 'bg-rose-50/80 dark:bg-rose-500/15'
                      : 'hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] mb-1">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(p.language, p.level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{p.categoryVi}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {p.title}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Speaking Studio */}
          {activePrompt && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 space-y-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(activePrompt.language, activePrompt.level)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{LEVEL_DESCRIPTIONS[activePrompt.level]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activePrompt.categoryVi}</span>
                  </div>
                  <h2 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {activePrompt.prompt}
                  </h2>
                  <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                    {activePrompt.promptVi}
                  </p>
                </div>

                {/* Target Goals */}
                <div className="pt-3 border-t border-[#F5E9EE] dark:border-[#262036] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[#6E5866] dark:text-[#B5A4B5] block mb-1">
                      Gợi ý Collocation nên dùng:
                    </span>
                    <p className="font-mono text-[#2B2129] dark:text-[#E5D7E5]">
                      {activePrompt.targetCollocations.join(' · ')}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#6E5866] dark:text-[#B5A4B5] block mb-1">
                      Ngữ pháp mục tiêu:
                    </span>
                    <p className="text-[#2B2129] dark:text-[#E5D7E5]">{activePrompt.targetGrammar}</p>
                  </div>
                </div>

                {/* Record + Text Input Controls */}
                <div className="pt-4 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {!isRecording ? (
                        <button
                          type="button"
                          onClick={() => void startRecording()}
                          disabled={evaluating}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Mic className="w-4 h-4" />
                          <span>Bắt đầu ghi âm</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={stopRecording}
                          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Square className="w-4 h-4 fill-current" />
                          <span className="tabular-nums">Dừng & Chấm điểm ({recordingSeconds}s)</span>
                        </button>
                      )}
                      {evaluating && (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                          AI đang phiên âm và phân tích lỗi...
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowSample((v) => !v)}
                      className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0"
                    >
                      {showSample ? 'Ẩn bài mẫu' : 'Xem & nghe bài mẫu'}
                    </button>
                  </div>

                  {showSample && (
                    <div className="rounded-xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                          Câu trả lời mẫu ({formatLevelLabel(activePrompt.language, activePrompt.level)})
                        </span>
                        <button
                          type="button"
                          onClick={() => void playTextAudio(activePrompt.sampleAnswer, activePrompt.language)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Nghe giọng mẫu</span>
                        </button>
                      </div>
                      <p className="text-sm text-[#2B2129] dark:text-[#E5D7E5] leading-relaxed">
                        {activePrompt.sampleAnswer}
                      </p>
                    </div>
                  )}

                  {/* Text fallback / editable transcript */}
                  <div className="space-y-2">
                    <label
                      htmlFor="speaking-transcript-input"
                      className="text-xs text-[#6E5866] dark:text-[#B5A4B5] block"
                    >
                      Hoặc nhập / chỉnh sửa câu trả lời nói của bạn rồi gửi AI đánh giá:
                    </label>
                    <textarea
                      id="speaking-transcript-input"
                      rows={3}
                      maxLength={2000}
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder={`Nhập câu trả lời nói bằng ${activeLang.nameVi} tại đây...`}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] dark:placeholder:text-[#7D6D85] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={evaluating || manualText.trim().length < 3}
                        onClick={() => void submitForEvaluation({ transcriptInput: manualText })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#2B2129] dark:bg-rose-500 text-white hover:bg-[#3F313C] dark:hover:bg-rose-400 disabled:opacity-50 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Phân tích bài nói bằng AI</span>
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
                  )}
                </div>
              </div>

              {/* AI Speaking Evaluation Result */}
              {result && (
                <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                    <div>
                      <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                        Phản hồi Luyện Nói từ AI
                      </h3>
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5">
                        Ước lượng trình độ:{' '}
                        <strong className="font-mono text-rose-600 dark:text-rose-400">{result.estimatedLevel}</strong> · Điểm độ chuẩn xác:{' '}
                        <strong className="font-mono tabular-nums text-[#2B2129] dark:text-[#F8F3F6]">{result.overallScore}/100</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void playTextAudio(result.naturalUpgrade, activePrompt.language)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Nghe phiên bản tự nhiên</span>
                    </button>
                  </div>

                  <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                    {result.summaryVi}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-1">
                      <span className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Phiên bản đã sửa lỗi
                      </span>
                      <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                        {result.correctedText}
                      </p>
                    </div>
                    <div className="rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/50 p-4 space-y-1">
                      <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                        Nâng cấp tự nhiên như người bản xứ
                      </span>
                      <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                        {result.naturalUpgrade}
                      </p>
                    </div>
                  </div>

                  {result.mistakes.length > 0 && (
                    <div className="space-y-2.5 pt-2">
                      <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Chi tiết lỗi phát hiện ({result.mistakes.length})
                      </p>
                      <div className="divide-y divide-[#F0E1E7] dark:divide-[#2E2740] border border-[#F0E1E7] dark:border-[#2E2740] rounded-xl">
                        {result.mistakes.map((m, idx) => (
                          <div key={idx} className="p-3.5 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="text-xs font-mono text-[#6E5866] dark:text-[#B5A4B5]">
                                {CATEGORY_VI[m.category] || m.category}
                              </span>
                              <span aria-hidden="true" className="text-[#D8C2CC] dark:text-[#443B5C]">·</span>
                              <span className="line-through text-red-600 dark:text-red-400">
                                {m.original}
                              </span>
                              <span aria-hidden="true" className="text-[#8A7280]">→</span>
                              <span className="font-medium text-emerald-700 dark:text-emerald-400">
                                {m.correction}
                              </span>
                            </div>
                            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                              {m.explanationVi}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.pronunciationTipsVi && result.pronunciationTipsVi.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#F5E9EE] dark:border-[#262036]">
                      <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Gợi ý phát âm & ngữ điệu
                      </p>
                      <ul className="space-y-1 text-sm text-[#4A3A44] dark:text-[#D9CBD9] list-disc pl-5">
                        {result.pronunciationTipsVi.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.suggestedCards.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                      <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                        Lưu cụm từ hay từ bài nói vào Spaced Repetition
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {result.suggestedCards.map((card, i) => (
                          <div
                            key={i}
                            className="flex items-start justify-between gap-2 p-3 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740]"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6] truncate">
                                {card.front}
                              </p>
                              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] line-clamp-2">
                                {card.back}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void addSrsCard({
                                  itemId: sanitizeId(`spk_${activePrompt.language}_${card.front}`),
                                  language: activePrompt.language,
                                  category: card.category,
                                  level: card.level,
                                  front: card.front,
                                  back: card.back,
                                  example: card.example,
                                })
                              }
                              className="p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                              title="Lưu vào SRS"
                            >
                              <BookmarkPlus className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
