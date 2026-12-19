import type { EnglishAccent, LanguageCode } from '../types/learning';

const audioCache = new Map<string, string>();
let currentAudio: HTMLAudioElement | null = null;

const BCP47_MAP: Record<LanguageCode, string> = {
  en: 'en-US',
  zh: 'zh-CN',
  yue: 'zh-HK',
  ru: 'ru-RU',
  ja: 'ja-JP',
  fr: 'fr-FR',
  de: 'de-DE',
  ko: 'ko-KR',
  es: 'es-ES',
};

export function stopAudioPlayback() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function playTextAudio(
  text: string,
  language: LanguageCode = 'en',
  options?: {
    rate?: number;
    style?: string;
    accent?: EnglishAccent;
    preferAiTts?: boolean;
    onEnded?: () => void;
  }
): Promise<{ source: 'gemini-tts' | 'browser-speech'; error?: string }> {
  stopAudioPlayback();
  const rate = options?.rate ?? 1;
  const accent = language === 'en' ? options?.accent : undefined;
  const effectiveLang = accent || BCP47_MAP[language] || 'en-US';
  const cacheKey = `${language}::${accent ?? ''}::${options?.style ?? ''}::${text}`;

  if (options?.preferAiTts !== false) {
    try {
      let dataUrl = audioCache.get(cacheKey);
      if (!dataUrl) {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            language,
            accent,
            style: options?.style ?? 'Clear, natural native tutor voice',
          }),
        });
        if (!res.ok) {
          throw new Error('TTS endpoint unavailable');
        }
        const json = await res.json();
        if (!json.audioBase64) {
          throw new Error('Missing audio payload');
        }
        dataUrl = `data:${json.mimeType || 'audio/wav'};base64,${json.audioBase64}`;
        audioCache.set(cacheKey, dataUrl);
      }

      const audio = new Audio(dataUrl);
      audio.playbackRate = rate;
      currentAudio = audio;
      audio.onended = () => {
        if (currentAudio === audio) currentAudio = null;
        options?.onEnded?.();
      };
      await audio.play();
      return { source: 'gemini-tts' };
    } catch {
      // Fall back smoothly to browser Web Speech API
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = effectiveLang;
      utterance.rate = rate;

      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const normalizedTarget = effectiveLang.toLowerCase();
        const exactVoice =
          voices.find((v) => v.lang.toLowerCase().replace('_', '-') === normalizedTarget) ??
          voices.find((v) =>
            v.lang.toLowerCase().replace('_', '-').startsWith(normalizedTarget.split('-')[0])
          );
        if (exactVoice) {
          utterance.voice = exactVoice;
        }
      }

      utterance.onend = () => {
        options?.onEnded?.();
      };
      window.speechSynthesis.speak(utterance);
      resolve({ source: 'browser-speech' });
    });
  }

  options?.onEnded?.();
  return {
    source: 'browser-speech',
    error: 'Trình duyệt không hỗ trợ phát âm thanh.',
  };
}
