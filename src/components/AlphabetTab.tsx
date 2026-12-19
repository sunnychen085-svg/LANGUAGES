import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Languages,
  RefreshCw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { ALPHABET_CURRICULA } from '../data/alphabetData';
import { playTextAudio } from '../lib/audio';
import { sanitizeId } from '../lib/dates';
import type { AlphabetCharacter, EnglishAccent } from '../types/learning';

export function AlphabetTab() {
  const { profile, srsCards, addSrsCard, recordActivity } = useLearning();
  const curriculum = ALPHABET_CURRICULA[profile.activeLanguage];
  const isEnglishIpa = curriculum?.language === 'en';

  const [activeSectionId, setActiveSectionId] = useState<string>('');
  const [selectedChar, setSelectedChar] = useState<AlphabetCharacter | null>(null);
  const [englishAccent, setEnglishAccent] = useState<EnglishAccent>('en-GB');
  const [quizMode, setQuizMode] = useState(false);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);

  const savedCardIds = useMemo(() => new Set(srsCards.map((c) => c.itemId)), [srsCards]);

  const activeSection = useMemo(() => {
    if (!curriculum?.sections.length) return null;
    return curriculum.sections.find((s) => s.id === activeSectionId) ?? curriculum.sections[0];
  }, [curriculum, activeSectionId]);

  useEffect(() => {
    if (curriculum?.sections.length) {
      setActiveSectionId(curriculum.sections[0].id);
      setSelectedChar(curriculum.sections[0].items[0] ?? null);
      setQuizMode(false);
      setQuizChoice(null);
      setQuizIndex(0);
    }
  }, [profile.activeLanguage, curriculum]);

  const activeItem = useMemo(() => {
    if (!activeSection?.items.length) return null;
    if (selectedChar && activeSection.items.some((i) => i.char === selectedChar.char)) {
      return selectedChar;
    }
    return activeSection.items[0];
  }, [activeSection, selectedChar]);

  // Quiz pool from current section
  const quizTarget = useMemo(() => {
    if (!activeSection?.items.length) return null;
    return activeSection.items[quizIndex % activeSection.items.length];
  }, [activeSection, quizIndex]);

  const quizOptions = useMemo(() => {
    if (!activeSection || !quizTarget) return [];
    const others = activeSection.items.filter((i) => i.char !== quizTarget.char);
    const step = Math.max(1, Math.floor(others.length / 3));
    const picks: AlphabetCharacter[] = [];
    for (let k = 0; k < others.length && picks.length < 3; k += step) {
      picks.push(others[(k + quizIndex) % others.length]);
    }
    const all = [quizTarget, ...picks];
    const rot = quizIndex % all.length;
    return [...all.slice(rot), ...all.slice(0, rot)];
  }, [activeSection, quizTarget, quizIndex]);

  if (!curriculum || !activeSection) {
    return (
      <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
        <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
          Ngôn ngữ này sử dụng bảng chữ cái Latin quen thuộc
        </p>
        <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
          Mục Ngữ âm & Chữ viết hỗ trợ riêng từng hệ thống: Tiếng Anh (44 âm IPA UK/US), Tiếng Trung (Pinyin & Bộ thủ), Tiếng Quảng Đông (Jyutping & 6 thanh), Tiếng Đức (Umlaut), Tiếng Pháp (Dấu phụ & Nối âm), Tiếng Nga (Cyrillic), Tiếng Nhật (Hiragana/Katakana) và Tiếng Hàn (Hangul).
        </p>
      </div>
    );
  }

  const handleSelectChar = (item: AlphabetCharacter) => {
    setSelectedChar(item);
    void playTextAudio(item.speakText || item.char, curriculum.language, {
      accent: isEnglishIpa ? englishAccent : undefined,
    });
  };

  const handleQuizAnswer = async (optIdx: number, correct: boolean) => {
    if (quizChoice !== null) return;
    setQuizChoice(optIdx);
    if (correct) {
      setQuizScore((s) => s + 1);
      await recordActivity({
        metric: 'vocabDone',
        minutes: 1,
        xp: 15,
        language: curriculum.language,
      });
    }
  };

  const nextQuizQuestion = () => {
    setQuizChoice(null);
    const nextIdx = (quizIndex + 5) % activeSection.items.length;
    setQuizIndex(nextIdx);
    const nextTarget = activeSection.items[nextIdx];
    if (nextTarget) {
      void playTextAudio(nextTarget.speakText || nextTarget.char, curriculum.language, {
        accent: isEnglishIpa ? englishAccent : undefined,
      });
    }
  };

  const gridColsClass =
    activeSection.columns === 4
      ? 'grid-cols-2 sm:grid-cols-4'
      : activeSection.columns === 5
      ? 'grid-cols-3 sm:grid-cols-5'
      : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6';

  const cardItemId = activeItem
    ? sanitizeId(`alpha_${curriculum.language}_${activeSection.id}_${activeItem.reading}`)
    : '';
  const isSaved = cardItemId ? savedCardIds.has(cardItemId) : false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            <Languages className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
            <span>{curriculum.sourceLibrary}</span>
            <span aria-hidden="true">·</span>
            <span>Bấm vào bất kỳ chữ nào để nghe phát âm</span>
          </div>
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            {curriculum.titleVi}
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            {curriculum.subtitleVi}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEnglishIpa && (
            <div
              className="inline-flex items-center p-1 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726]"
              role="group"
              aria-label="Chọn giọng phát âm tiếng Anh mặc định"
            >
              <button
                type="button"
                onClick={() => setEnglishAccent('en-GB')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  englishAccent === 'en-GB'
                    ? 'bg-rose-600 text-white'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                Anh-Anh (UK)
              </button>
              <button
                type="button"
                onClick={() => setEnglishAccent('en-US')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  englishAccent === 'en-US'
                    ? 'bg-rose-600 text-white'
                    : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                Anh-Mỹ (US)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const next = !quizMode;
              setQuizMode(next);
              setQuizChoice(null);
              if (next && activeSection.items[0]) {
                void playTextAudio(
                  activeSection.items[quizIndex % activeSection.items.length].speakText ||
                    activeSection.items[quizIndex % activeSection.items.length].char,
                  curriculum.language,
                  { accent: isEnglishIpa ? englishAccent : undefined }
                );
              }
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              quizMode
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-400'
            }`}
          >
            <span>{quizMode ? 'Quay lại bảng chữ cái' : 'Luyện nghe & nhận mặt (+15 XP)'}</span>
          </button>
        </div>
      </div>

      {/* Section tabs if multiple */}
      {curriculum.sections.length > 1 && (
        <div className="flex flex-wrap items-center gap-2" role="tablist">
          {curriculum.sections.map((sec) => {
            const active = sec.id === activeSection.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveSectionId(sec.id);
                  setSelectedChar(sec.items[0] ?? null);
                  setQuizChoice(null);
                  setQuizIndex(0);
                }}
                className={`px-3.5 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                }`}
              >
                {sec.label}
              </button>
            );
          })}
        </div>
      )}

      {quizMode && quizTarget ? (
        /* INTERACTIVE LISTENING RECOGNITION QUIZ */
        <div className="max-w-2xl mx-auto bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 sm:p-8 space-y-6 text-center">
          <div className="flex items-center justify-between text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            <span>Kiểm tra nhận mặt · {activeSection.label}</span>
            <span className="font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
              Đúng: {quizScore} câu
            </span>
          </div>

          <div className="py-5 space-y-3 border-y border-[#F5E9EE] dark:border-[#262036]">
            <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
              Nghe phát âm và chọn đúng ký tự ứng với âm đọc{' '}
              <strong className="font-mono text-[#2B2129] dark:text-[#F8F3F6]">
                /{quizTarget.reading}/
              </strong>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {isEnglishIpa ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void playTextAudio(quizTarget.speakText || quizTarget.char, 'en', {
                        accent: 'en-GB',
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Nghe Anh-Anh (UK)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void playTextAudio(quizTarget.speakText || quizTarget.char, 'en', {
                        accent: 'en-US',
                      })
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Nghe Anh-Mỹ (US)</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    void playTextAudio(quizTarget.speakText || quizTarget.char, curriculum.language)
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Nghe lại phát âm</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {quizOptions.map((opt, idx) => {
              const isCorrect = opt.char === quizTarget.char;
              const isChosen = quizChoice === idx;
              let cls =
                'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-400';
              if (quizChoice !== null) {
                if (isCorrect) {
                  cls =
                    'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200';
                } else if (isChosen) {
                  cls =
                    'border-red-500 bg-red-50/80 dark:bg-red-950/35 text-red-900 dark:text-red-200';
                }
              }
              return (
                <button
                  key={`${opt.char}_${idx}`}
                  type="button"
                  onClick={() => void handleQuizAnswer(idx, isCorrect)}
                  className={`py-5 px-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-colors ${cls}`}
                >
                  <span className="text-3xl font-display font-semibold">
                    {opt.upper ? `${opt.upper} ${opt.char}` : opt.char}
                  </span>
                  {quizChoice !== null && (
                    <span className="text-xs font-mono opacity-80 flex items-center gap-1">
                      {isCorrect && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      {isChosen && !isCorrect && <XCircle className="w-3.5 h-3.5 text-red-600" />}
                      {opt.reading}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={nextQuizQuestion}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#2B2129] dark:text-[#F8F3F6] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Chữ cái tiếp theo</span>
            </button>
          </div>
        </div>
      ) : (
        /* CHART + INSPECTOR LAYOUT */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Character Grid */}
          <div className="lg:col-span-8 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 space-y-4">
            <div className="space-y-0.5">
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                {activeSection.label}
              </h2>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                {activeSection.descriptionVi}
              </p>
            </div>

            <div className={`grid ${gridColsClass} gap-2.5`}>
              {activeSection.items.map((item) => {
                const selected = activeItem?.char === item.char;
                return (
                  <button
                    key={`${activeSection.id}_${item.char}`}
                    type="button"
                    onClick={() => handleSelectChar(item)}
                    className={`rounded-xl border px-2.5 py-3 text-center transition-colors flex flex-col items-center justify-center gap-0.5 ${
                      selected
                        ? 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/45 text-rose-700 dark:text-rose-200'
                        : 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-300 dark:hover:border-rose-700'
                    }`}
                  >
                    <span className="text-xl sm:text-2xl font-display font-semibold leading-tight">
                      {item.upper && item.upper !== '1' && item.upper !== '2' && item.upper !== '3' && item.upper !== '4'
                        ? `${item.upper} ${item.char}`
                        : item.char}
                    </span>
                    <span className="font-mono text-xs text-rose-600 dark:text-rose-300">
                      {item.reading}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Character Detail Card */}
          {activeItem && (
            <div className="lg:col-span-4 bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-6 space-y-5 lg:sticky lg:top-20">
              <div className="text-center space-y-2 pb-4 border-b border-[#F5E9EE] dark:border-[#262036]">
                <p className="text-5xl font-display font-bold text-[#2B2129] dark:text-[#F8F3F6] leading-none py-2">
                  {activeItem.upper && activeItem.upper.length === 1 && isNaN(Number(activeItem.upper))
                    ? `${activeItem.upper} ${activeItem.char}`
                    : activeItem.char}
                </p>
                <div className="flex items-center justify-center gap-2 text-sm font-mono text-rose-600 dark:text-rose-400">
                  <span>{activeItem.reading}</span>
                  <span aria-hidden="true" className="text-[#D8C2CC]">·</span>
                  <span>{activeItem.ipa}</span>
                </div>

                {isEnglishIpa ? (
                  <div className="pt-2 space-y-2.5">
                    {(activeItem.ipaUk || activeItem.ipaUs) && (
                      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-mono text-[#6E5866] dark:text-[#B5A4B5]">
                        {activeItem.ipaUk && (
                          <span>
                            <strong className="text-[#2B2129] dark:text-[#F8F3F6]">UK</strong>{' '}
                            {activeItem.ipaUk}
                          </span>
                        )}
                        {activeItem.ipaUs && (
                          <span>
                            <strong className="text-[#2B2129] dark:text-[#F8F3F6]">US</strong>{' '}
                            {activeItem.ipaUs}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void playTextAudio(activeItem.speakText || activeItem.example, 'en', {
                            accent: 'en-GB',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Anh-Anh (UK)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void playTextAudio(activeItem.speakText || activeItem.example, 'en', {
                            accent: 'en-US',
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Anh-Mỹ (US)</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void playTextAudio(activeItem.speakText || activeItem.char, curriculum.language)
                    }
                    className="mt-2 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Nghe phát âm chuẩn</span>
                  </button>
                )}
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">Mẹo phát âm / Ghi nhớ</p>
                  <p className="font-medium text-[#2B2129] dark:text-[#F8F3F6] mt-0.5">
                    {activeItem.hintVi}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F5E9EE] dark:border-[#262036] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">Từ ví dụ ứng dụng</p>
                    {isEnglishIpa ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            void playTextAudio(activeItem.example, 'en', { accent: 'en-GB' })
                          }
                          className="px-2 py-0.5 text-[11px] font-mono font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                          aria-label="Nghe ví dụ giọng Anh-Anh"
                        >
                          UK
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void playTextAudio(activeItem.example, 'en', { accent: 'en-US' })
                          }
                          className="px-2 py-0.5 text-[11px] font-mono font-medium rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300"
                          aria-label="Nghe ví dụ giọng Anh-Mỹ"
                        >
                          US
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void playTextAudio(activeItem.example, curriculum.language)}
                        className="p-1 text-[#6E5866] hover:text-rose-600 dark:hover:text-rose-400"
                        aria-label="Nghe từ ví dụ"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-lg font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    {activeItem.example}
                  </p>
                  <p className="font-mono text-xs text-rose-600 dark:text-rose-400">
                    {activeItem.exampleReading}
                  </p>
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    Nghĩa: {activeItem.exampleMeaningVi}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isSaved}
                onClick={() =>
                  void addSrsCard({
                    itemId: cardItemId,
                    language: curriculum.language,
                    category: 'vocabulary',
                    level: 'A1',
                    front: activeItem.upper
                      ? `${activeItem.upper} ${activeItem.char}`
                      : activeItem.char,
                    back: `Đọc: ${activeItem.reading} (${activeItem.ipa}) — ${activeItem.hintVi}`,
                    example: `${activeItem.example} (${activeItem.exampleReading}) = ${activeItem.exampleMeaningVi}`,
                  })
                }
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl border transition-colors ${
                  isSaved
                    ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 cursor-default'
                    : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                }`}
              >
                {isSaved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4" />
                    <span>Đã lưu vào Flashcard SRS</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4" />
                    <span>Lưu chữ này vào SRS</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
