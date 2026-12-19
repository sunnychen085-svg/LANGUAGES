import { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Loader2,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { formatLevelLabel, LANGUAGES } from '../data/languages';
import { playTextAudio } from '../lib/audio';
import { sanitizeId } from '../lib/dates';
import type { AiErrorCheckResult } from '../types/learning';
import { CatBrandIcon } from './CatMotifs';

type FocusOption = 'general' | 'grammar' | 'collocation' | 'professional';

const FOCUS_OPTIONS: { value: FocusOption; label: string }[] = [
  { value: 'general', label: 'Toàn diện' },
  { value: 'grammar', label: 'Ngữ pháp' },
  { value: 'collocation', label: 'Collocation' },
  { value: 'professional', label: 'Văn phong công việc' },
];

const CATEGORY_VI: Record<string, string> = {
  grammar: 'Ngữ pháp',
  vocabulary: 'Từ vựng',
  collocation: 'Collocation',
  spelling: 'Chính tả',
  style: 'Tự nhiên hơn',
};

const SAMPLE_SENTENCES: Record<string, string> = {
  en: 'Yesterday I did a big mistake when I was discuss with my manager. Although I have worked here since three years, I still feel nervous to catch tight deadlines.',
  zh: '昨天我和朋友吃了一杯咖啡，然后我们去了看电影。我学中文从两年了，可是有时候还做很多错误。',
  yue: '尋日我唔有時間去飲茶，因為我正做緊報告。雖然我學廣東話學得好耐，但係有時仲係好怕講錯聲調。',
  de: 'Gestern ich habe nach Berlin gefahren, weil ich wollte meine Freundin treffen. Ich habe eine wichtige Entscheidung gemacht.',
  ru: 'Вчера я сделал большая ошибка когда разговаривал с мой начальник. Я работаю здесь с три года, но всё ещё боюсь говорить по-русски.',
  ja: 'きのう わたしは ともだちと コーヒーを たべました。とても おいしかったです。',
  fr: 'Je suis un étudiant et je fais beaucoup des erreurs quand je parle français.',
  ko: '어제 저는 친구하고 영화를 읽었어요. 아주 재미있었어요.',
  es: 'Yo soy muy cansado hoy porque trabajé mucho tiempo ayer.',
};

export function AiCheckerTab() {
  const {
    profile,
    aiHistory,
    addSrsCard,
    recordActivity,
    saveAiCorrection,
    deleteAiCorrection,
    notify,
  } = useLearning();

  const [inputText, setInputText] = useState('');
  const [focus, setFocus] = useState<FocusOption>('general');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AiErrorCheckResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mascotFailed, setMascotFailed] = useState(false);

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];

  const handleAnalyze = async () => {
    const trimmed = inputText.trim();
    if (trimmed.length < 2) {
      setErrorMsg('Vui lòng nhập câu hoặc đoạn văn để AI kiểm tra.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/check-errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          language: profile.activeLanguage,
          nativeLanguage: 'vi',
          focus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Không thể phân tích lúc này.');
        return;
      }
      const typed = json as AiErrorCheckResult;
      setResult(typed);

      await recordActivity({
        metric: 'aiChecksDone',
        minutes: 3,
        xp: 20,
        language: profile.activeLanguage,
      });

      await saveAiCorrection({
        language: profile.activeLanguage,
        sourceType: 'writing',
        originalText: trimmed,
        correctedText: typed.correctedText,
        errorCount: typed.mistakes.length,
        estimatedLevel: typed.estimatedLevel,
        summary: typed.summaryVi,
      });
    } catch {
      setErrorMsg('Không thể kết nối máy chủ AI. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify('Đã sao chép văn bản.');
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      notify('Không thể sao chép tự động.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Scholar Cat Mascot */}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF6F9] dark:bg-[#231E31] shrink-0 flex items-center justify-center">
          {!mascotFailed ? (
            <img
              src="/src/assets/images/cat_mascot_scholar_1797397957867.jpg"
              alt="Mèo gia sư đeo kính cầm sổ tay kiểm tra lỗi ngữ pháp"
              referrerPolicy="no-referrer"
              onError={() => setMascotFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <CatBrandIcon className="w-10 h-10 text-rose-500 dark:text-rose-400" />
          )}
        </div>
        <div className="space-y-1 min-w-0">
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            AI Phát hiện & Sửa lỗi ({activeLang.nameVi})
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Kiểm tra câu viết, phát hiện lỗi ngữ pháp, từ vựng và collocation chưa tự nhiên, giải thích rõ bằng tiếng Việt và tạo thẻ SRS tức thì.
          </p>
        </div>
      </div>

      {/* Main Editor Panel */}
      <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex flex-wrap items-center p-1 rounded-xl bg-[#FDF6F9] dark:bg-[#231E31] border border-[#F0E1E7] dark:border-[#2E2740]"
            role="group"
            aria-label="Trọng tâm kiểm tra"
          >
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFocus(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  focus === opt.value
                    ? 'bg-white dark:bg-[#1B1726] text-rose-600 dark:text-rose-300 shadow-xs'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setInputText(SAMPLE_SENTENCES[profile.activeLanguage] || SAMPLE_SENTENCES.en)
            }
            className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0"
          >
            Dùng câu mẫu có lỗi để thử
          </button>
        </div>

        <textarea
          rows={5}
          maxLength={2000}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={`Nhập câu hoặc đoạn văn ${activeLang.nameVi} của bạn tại đây để AI phát hiện và sửa lỗi...`}
          className="w-full px-4 py-3 text-sm sm:text-base rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] dark:placeholder:text-[#7D6D85] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 leading-relaxed"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono text-[#8A7280] dark:text-[#93829A] tabular-nums">
            {inputText.length} / 2000 ký tự
          </span>
          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={loading || inputText.trim().length < 2}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang kiểm tra lỗi...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Kiểm tra & Sửa lỗi bằng AI</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <p className="text-sm text-red-600 dark:text-red-400 pt-1">{errorMsg}</p>
        )}
      </div>

      {/* Analysis Result */}
      {result && (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 space-y-6">
          {/* Summary header */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F0E1E7] dark:border-[#2E2740]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                <span>
                  Trình độ ước tính:{' '}
                  <strong className="font-mono text-rose-600 dark:text-rose-400">
                    {result.estimatedLevel}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Số lỗi phát hiện:{' '}
                  <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{result.mistakes.length}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Điểm chính xác:{' '}
                  <strong className="text-[#2B2129] dark:text-[#F8F3F6]">{result.overallScore}/100</strong>
                </span>
              </div>
              <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                {result.summaryVi}
              </p>
            </div>
          </div>

          {/* Corrected vs Natural Upgrade */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Bản đã sửa đúng ngữ pháp
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void playTextAudio(result.correctedText, profile.activeLanguage)}
                    className="p-1.5 rounded-lg text-[#6E5866] hover:text-emerald-700 dark:text-[#B5A4B5] dark:hover:text-emerald-400"
                    aria-label="Nghe bản đã sửa"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy('corrected', result.correctedText)}
                    className="p-1.5 rounded-lg text-[#6E5866] hover:text-emerald-700 dark:text-[#B5A4B5] dark:hover:text-emerald-400"
                    aria-label="Sao chép bản đã sửa"
                  >
                    {copiedKey === 'corrected' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                {result.correctedText}
              </p>
            </div>

            <div className="rounded-xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Diễn đạt tự nhiên chuẩn bản xứ
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void playTextAudio(result.naturalUpgrade, profile.activeLanguage)}
                    className="p-1.5 rounded-lg text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-300"
                    aria-label="Nghe bản nâng cấp"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy('natural', result.naturalUpgrade)}
                    className="p-1.5 rounded-lg text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] dark:hover:text-rose-300"
                    aria-label="Sao chép bản nâng cấp"
                  >
                    {copiedKey === 'natural' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                {result.naturalUpgrade}
              </p>
            </div>
          </div>

          {/* Mistake breakdown */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              Phân tích chi tiết lỗi sai
            </h3>
            {result.mistakes.length === 0 ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-400">
                Tuyệt vời! AI không phát hiện lỗi ngữ pháp hay chính tả nào trong câu của bạn.
              </p>
            ) : (
              <div className="divide-y divide-[#F0E1E7] dark:divide-[#2E2740] border border-[#F0E1E7] dark:border-[#2E2740] rounded-xl">
                {result.mistakes.map((m, idx) => (
                  <div key={idx} className="p-4 space-y-1.5">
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
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] leading-relaxed">
                      {m.explanationVi}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Suggested SRS cards */}
          {result.suggestedCards.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#F5E9EE] dark:border-[#262036]">
              <h3 className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Gợi ý thẻ ôn tập Spaced Repetition từ bài sửa này
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {result.suggestedCards.map((card, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="text-xs text-[#6E5866] dark:text-[#B5A4B5] flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                          {formatLevelLabel(profile.activeLanguage, card.level)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_VI[card.category] || card.category}</span>
                      </div>
                      <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                        {card.front}
                      </p>
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{card.back}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void addSrsCard({
                          itemId: sanitizeId(`ai_${profile.activeLanguage}_${card.front}`),
                          language: profile.activeLanguage,
                          category: card.category,
                          level: card.level,
                          front: card.front,
                          back: card.back,
                          example: card.example,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Lưu vào SRS</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent Saved History */}
      <section className="space-y-3">
        <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          Lịch sử sửa lỗi gần đây ({aiHistory.length})
        </h2>
        {aiHistory.length === 0 ? (
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Chưa có bài kiểm tra nào được lưu. Khi bạn kiểm tra câu viết hoặc bài nói, lịch sử sẽ tự động đồng bộ tại đây.
          </div>
        ) : (
          <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl divide-y divide-[#F0E1E7] dark:divide-[#2E2740]">
            {aiHistory.slice(0, 8).map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {item.estimatedLevel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.sourceType === 'speaking' ? 'Luyện nói' : 'Luyện viết'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.errorCount} lỗi</span>
                  </div>
                  <p className="text-xs text-[#8A7280] dark:text-[#93829A] line-through truncate">
                    {item.originalText}
                  </p>
                  <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6]">
                    {item.correctedText}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteAiCorrection(item.id)}
                  className="p-1.5 rounded-lg text-[#9E8895] hover:text-red-600 dark:hover:text-red-400 shrink-0"
                  aria-label="Xóa bản ghi"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
