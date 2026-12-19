import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { LISTENING_EXERCISES } from '../data/englishCurriculum';
import {
  formatLevelLabel,
  LANGUAGES,
  LEVEL_DESCRIPTIONS,
  matchesLevelFilter,
} from '../data/languages';
import { playTextAudio, stopAudioPlayback } from '../lib/audio';
import type { CefrLevel, EnglishAccent, LevelBand } from '../types/learning';
import { CatBrandIcon } from './CatMotifs';
import { LevelFilterBar } from './LevelFilterBar';

const SPEEDS = [0.75, 1, 1.25];

export function ListeningTab() {
  const { profile, recordActivity } = useLearning();
  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [selectedId, setSelectedId] = useState('');
  const [speed, setSpeed] = useState(1);
  const [englishAccent, setEnglishAccent] = useState<EnglishAccent>('en-GB');
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [showTranscript, setShowTranscript] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [completedExercises, setCompletedExercises] = useState<Set<string>>(new Set());
  const [catImgFailed, setCatImgFailed] = useState(false);

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];

  const exercises = useMemo(
    () =>
      LISTENING_EXERCISES.filter(
        (ex) =>
          ex.language === profile.activeLanguage &&
          matchesLevelFilter(ex.level, band, exactLevel)
      ),
    [profile.activeLanguage, band, exactLevel]
  );

  const active = useMemo(() => {
    if (!exercises.length) return null;
    return exercises.find((e) => e.id === selectedId) ?? exercises[0];
  }, [exercises, selectedId]);

  useEffect(() => {
    return () => stopAudioPlayback();
  }, []);

  const handleTogglePlay = async () => {
    if (!active) return;
    if (audioState === 'playing' || audioState === 'loading') {
      stopAudioPlayback();
      setAudioState('idle');
      return;
    }
    setAudioState('loading');
    const result = await playTextAudio(active.transcript, active.language, {
      rate: speed,
      style: active.voiceStyle,
      accent: active.language === 'en' ? englishAccent : undefined,
      onEnded: () => setAudioState('idle'),
    });
    if (result.error) {
      setAudioState('idle');
    } else {
      setAudioState('playing');
    }
  };

  const handleSelectExercise = (id: string) => {
    stopAudioPlayback();
    setAudioState('idle');
    setSelectedId(id);
    setShowTranscript(false);
    setShowTranslation(false);
  };

  const handleChooseAnswer = async (qIdx: number, optIdx: number) => {
    if (!active) return;
    const key = `${active.id}_${qIdx}`;
    const nextAnswers = { ...answers, [key]: optIdx };
    setAnswers(nextAnswers);

    const allAnswered = active.questions.every((_, idx) => nextAnswers[`${active.id}_${idx}`] !== undefined);
    if (allAnswered && !completedExercises.has(active.id)) {
      setCompletedExercises((prev) => new Set(prev).add(active.id));
      await recordActivity({
        metric: 'listeningDone',
        minutes: 4,
        xp: 25,
        language: active.language,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          Luyện Nghe ({activeLang.nameVi})
        </h1>
        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
          Nghe giọng đọc bản xứ qua AI, điều chỉnh tốc độ, kiểm tra hiểu bài và đối chiếu transcript song ngữ.
        </p>
      </div>

      <LevelFilterBar
        band={band}
        exactLevel={exactLevel}
        onBandChange={setBand}
        onExactLevelChange={setExactLevel}
        totalCount={exercises.length}
      />

      {exercises.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
            Chưa có bài luyện nghe cho lựa chọn này
          </p>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Chọn Tiếng Anh, Tiếng Trung, Tiếng Nga hoặc nhấn "Tất cả" để nghe các đoạn hội thoại chuẩn bản xứ.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Exercise list */}
          <div className="lg:col-span-4 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl divide-y divide-[#F0E1E7] dark:divide-[#2E2740] overflow-hidden">
            {exercises.map((ex) => {
              const isSelected = active?.id === ex.id;
              const done = completedExercises.has(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleSelectExercise(ex.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    isSelected
                      ? 'bg-rose-50/80 dark:bg-rose-500/15'
                      : 'hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] mb-1">
                    <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                      {formatLevelLabel(ex.language, ex.level)}
                    </span>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span>~{ex.durationSec}s</span>
                      {done && <span className="text-emerald-600 dark:text-emerald-400">Hoàn thành</span>}
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {ex.title}
                  </p>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5 truncate">
                    {ex.topicVi}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active audio player + quiz */}
          {active && (
            <div className="lg:col-span-8 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 sm:p-7 space-y-6">
              <div className="space-y-1 pb-4 border-b border-[#F0E1E7] dark:border-[#2E2740]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                    {formatLevelLabel(active.language, active.level)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{LEVEL_DESCRIPTIONS[active.level]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{active.topicVi}</span>
                </div>
                <h2 className="text-xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                  {active.title}
                </h2>
              </div>

              {/* Audio Player Control Bar with Listening Cat Mascot */}
              <div className="rounded-2xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#231E31] shrink-0 flex items-center justify-center">
                    {!catImgFailed ? (
                      <img
                        src="/src/assets/images/cat_mascot_listening_1797397964171.jpg"
                        alt="Mèo tai cụp đeo tai nghe hồng luyện nghe"
                        referrerPolicy="no-referrer"
                        onError={() => setCatImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <CatBrandIcon className="w-8 h-8 text-rose-500 dark:text-rose-400" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleTogglePlay()}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 transition-colors whitespace-nowrap shrink-0"
                    >
                      {audioState === 'loading' ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Đang tạo giọng đọc...</span>
                        </>
                      ) : audioState === 'playing' ? (
                        <>
                          <Square className="w-4 h-4 fill-current" />
                          <span>Dừng phát</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span>Nghe đoạn hội thoại</span>
                        </>
                      )}
                    </button>
                    <div className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                      <span className="inline-flex items-center gap-1.5 text-[#2B2129] dark:text-[#F8F3F6] font-medium">
                        <Volume2 className="w-3.5 h-3.5 text-rose-500" />
                        Giọng đọc bản xứ AI
                      </span>
                      <p className="mt-0.5 tabular-nums">Thời lượng khoảng {active.durationSec} giây</p>
                    </div>
                  </div>
                </div>

                {/* Accent (EN) + Speed Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  {active.language === 'en' && (
                    <div
                      className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740]"
                      role="group"
                      aria-label="Chọn giọng tiếng Anh"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          stopAudioPlayback();
                          setAudioState('idle');
                          setEnglishAccent('en-GB');
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          englishAccent === 'en-GB'
                            ? 'bg-rose-500 text-white'
                            : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                        }`}
                      >
                        Anh-Anh (UK)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          stopAudioPlayback();
                          setAudioState('idle');
                          setEnglishAccent('en-US');
                        }}
                        className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          englishAccent === 'en-US'
                            ? 'bg-rose-500 text-white'
                            : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                        }`}
                      >
                        Anh-Mỹ (US)
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740]">
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={`px-2.5 py-1 text-xs font-mono font-medium rounded-lg transition-colors ${
                          speed === s
                            ? 'bg-rose-500 text-white'
                            : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                        }`}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Transcript / Translation toggles */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
                  >
                    {showTranscript ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showTranscript ? 'Ẩn transcript' : 'Hiện transcript'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTranslation((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors"
                  >
                    {showTranslation ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showTranslation ? 'Ẩn bản dịch' : 'Hiện bản dịch tiếng Việt'}</span>
                  </button>
                </div>

                {showTranscript && (
                  <div className="rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/60 dark:bg-[#14101D]/60 p-4 space-y-2">
                    <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                      Transcript gốc
                    </p>
                    <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                      {active.transcript}
                    </p>
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] pt-1">
                      Cụm từ trọng tâm:{' '}
                      <span className="font-mono text-[#2B2129] dark:text-[#E5D7E5]">
                        {active.keyVocab.join(' · ')}
                      </span>
                    </p>
                  </div>
                )}

                {showTranslation && (
                  <div className="rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-1.5">
                    <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                      Bản dịch tham khảo
                    </p>
                    <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                      {active.translationVi}
                    </p>
                  </div>
                )}
              </div>

              {/* Comprehension Questions */}
              <div className="space-y-5 pt-4 border-t border-[#F0E1E7] dark:border-[#2E2740]">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Câu hỏi kiểm tra nghe hiểu (+25 XP khi hoàn thành)
                </p>
                {active.questions.map((q, qIdx) => {
                  const chosen = answers[`${active.id}_${qIdx}`];
                  return (
                    <div key={qIdx} className="space-y-2.5">
                      <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                        {qIdx + 1}. {q.questionVi}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, optIdx) => {
                          const isChosen = chosen === optIdx;
                          const isCorrect = optIdx === q.correctIndex;
                          let cls =
                            'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#14101D] text-[#2B2129] dark:text-[#E5D7E5] hover:border-rose-400';
                          if (chosen !== undefined) {
                            if (isCorrect) {
                              cls =
                                'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200';
                            } else if (isChosen) {
                              cls =
                                'border-red-500 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200';
                            }
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => void handleChooseAnswer(qIdx, optIdx)}
                              className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-sm text-left transition-colors ${cls}`}
                            >
                              <span>{opt}</span>
                              {chosen !== undefined && isCorrect && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                              {chosen !== undefined && isChosen && !isCorrect && (
                                <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {chosen !== undefined && (
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                          {q.explanationVi}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
