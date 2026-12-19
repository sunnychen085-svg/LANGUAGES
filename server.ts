import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const LANGUAGE_META: Record<string, { name: string; bcp47: string; voice: string; phoneticGuide: string }> = {
  en: { name: 'English', bcp47: 'en-US', voice: 'Kore', phoneticGuide: 'British RP IPA (ipaUk) and General American IPA (ipaUs)' },
  zh: { name: 'Mandarin Chinese (Simplified)', bcp47: 'zh-CN', voice: 'Kore', phoneticGuide: 'Pinyin with tone marks (e.g. nǐ hǎo)' },
  yue: { name: 'Cantonese (Hong Kong Traditional Chinese / 廣東話)', bcp47: 'zh-HK', voice: 'Kore', phoneticGuide: 'LSHK Jyutping with tone numbers 1-6 (e.g. nei5 hou2) + IPA' },
  ru: { name: 'Russian', bcp47: 'ru-RU', voice: 'Zephyr', phoneticGuide: 'Russian stress marks + Latin transliteration / IPA' },
  ja: { name: 'Japanese', bcp47: 'ja-JP', voice: 'Kore', phoneticGuide: 'Romaji + Hiragana reading' },
  fr: { name: 'French', bcp47: 'fr-FR', voice: 'Zephyr', phoneticGuide: 'IPA (/.../)' },
  de: { name: 'German', bcp47: 'de-DE', voice: 'Zephyr', phoneticGuide: 'IPA (/.../)' },
  ko: { name: 'Korean', bcp47: 'ko-KR', voice: 'Kore', phoneticGuide: 'Revised Romanization (e.g. an-nyeong-ha-se-yo)' },
  es: { name: 'Spanish', bcp47: 'es-ES', voice: 'Puck', phoneticGuide: 'IPA (/.../)' },
};

function getNativeLangName(_code?: unknown): string {
  return 'Vietnamese';
}

const ERROR_CHECK_SCHEMA = {
  type: 'object',
  properties: {
    correctedText: {
      type: 'string',
      description: 'The full corrected version of the user text.',
    },
    naturalUpgrade: {
      type: 'string',
      description: 'A more natural, fluent native-level rewrite (B2-C1 quality) preserving meaning.',
    },
    estimatedLevel: {
      type: 'string',
      enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
      description: 'Estimated CEFR proficiency level of the learner text.',
    },
    overallScore: {
      type: 'number',
      description: 'Accuracy and naturalness score from 0 to 100.',
    },
    summaryVi: {
      type: 'string',
      description: 'Concise, encouraging 2-sentence Vietnamese summary of strengths and key areas to improve.',
    },
    mistakes: {
      type: 'array',
      description: 'List of all detected errors (empty array if no mistakes).',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string', description: 'Exact incorrect phrase from input.' },
          correction: { type: 'string', description: 'Corrected phrase.' },
          category: {
            type: 'string',
            enum: ['grammar', 'vocabulary', 'collocation', 'spelling', 'style'],
          },
          explanationVi: {
            type: 'string',
            description: 'Clear, concise Vietnamese explanation of why it was wrong and the rule.',
          },
        },
        required: ['original', 'correction', 'category', 'explanationVi'],
      },
    },
    suggestedCards: {
      type: 'array',
      description: 'Up to 3 useful flashcards (collocations, grammar patterns, or vocabulary) the learner should save to Spaced Repetition.',
      items: {
        type: 'object',
        properties: {
          front: { type: 'string', description: 'Target phrase, collocation, or grammar formula.' },
          back: { type: 'string', description: 'Vietnamese meaning and quick usage note.' },
          example: { type: 'string', description: 'Clean natural example sentence.' },
          category: { type: 'string', enum: ['vocabulary', 'grammar', 'collocation', 'idiom'] },
          level: { type: 'string', enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
        },
        required: ['front', 'back', 'example', 'category', 'level'],
      },
    },
  },
  required: [
    'correctedText',
    'naturalUpgrade',
    'estimatedLevel',
    'overallScore',
    'summaryVi',
    'mistakes',
    'suggestedCards',
  ],
};

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 503,
      message: 'Khóa Gemini API chưa hợp lệ hoặc thiếu quyền. Vui lòng kiểm tra trong mục Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Hệ thống AI đang tạm hết hạn mức (quota). Vui lòng thử lại sau ít phút.',
    };
  }
  return {
    status: 500,
    message: `Không thể xử lý yêu cầu AI lúc này: ${raw.slice(0, 180)}`,
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '40mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. AI Error Detection & Correction (Writing / Grammar / Collocation)
  app.post('/api/ai/check-errors', async (req, res) => {
    try {
      const {
        text,
        language = 'en',
        nativeLanguage = 'vi',
        focus = 'general',
        promptContext = '',
      } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 2) {
        return res.status(400).json({ error: 'Vui lòng nhập ít nhất 2 ký tự để AI kiểm tra.' });
      }
      if (text.length > 2000) {
        return res.status(400).json({ error: 'Văn bản tối đa 2.000 ký tự.' });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
        });
      }

      const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
      const nativeName = getNativeLangName(nativeLanguage);
      const systemInstruction = [
        `You are an expert ${langInfo.name} language coach for ${nativeName}-speaking learners.`,
        `Analyze the learner's input accurately for grammar, vocabulary, collocation, spelling, and naturalness errors.`,
        `Pay special attention to unnatural collocations (e.g., "do a mistake" -> "make a mistake") and grammar formula violations.`,
        `Write ALL explanations (explanationVi), summaries (summaryVi), and flashcard meanings (back) in clear, natural ${nativeName}.`,
        `If there are zero mistakes, return an empty mistakes array, affirm the sentence, and still provide a higher-level naturalUpgrade and helpful collocation/vocab cards.`,
      ].join(' ');

      const userPrompt = [
        `Target Language: ${langInfo.name}`,
        `Focus Area: ${focus}`,
        promptContext ? `Exercise Prompt: ${promptContext}` : '',
        `Learner Text:\n"""${text.trim()}"""`,
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ERROR_CHECK_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI không trả về dữ liệu. Vui lòng thử lại.' });
      }
      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 1b. AI Guided Writing Studio Grading (4-criteria rubric + natural upgrade + SRS suggestions)
  app.post('/api/ai/grade-writing', async (req, res) => {
    try {
      const {
        text,
        language = 'en',
        nativeLanguage = 'vi',
        level = 'B1',
        promptTitle = '',
        promptText = '',
        targetExpressions = [],
      } = req.body ?? {};

      if (typeof text !== 'string' || text.trim().length < 10) {
        return res.status(400).json({ error: 'Vui lòng viết ít nhất 10 ký tự trước khi gửi AI chấm bài.' });
      }
      if (text.length > 3500) {
        return res.status(400).json({ error: 'Bài viết tối đa 3.500 ký tự.' });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
        });
      }

      const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
      const nativeName = getNativeLangName(nativeLanguage);
      const writingGradeSchema = {
        type: 'object',
        properties: {
          ...ERROR_CHECK_SCHEMA.properties,
          rubric: {
            type: 'object',
            properties: {
              taskAchievement: {
                type: 'number',
                description: '0-100 score for how completely and relevantly the essay answers the prompt.',
              },
              coherence: {
                type: 'number',
                description: '0-100 score for organization, paragraph flow, and logical connectors.',
              },
              lexicalResource: {
                type: 'number',
                description: '0-100 score for vocabulary range, precision, and idiomatic/natural expressions.',
              },
              grammarAccuracy: {
                type: 'number',
                description: '0-100 score for grammatical accuracy and sentence variety.',
              },
            },
            required: ['taskAchievement', 'coherence', 'lexicalResource', 'grammarAccuracy'],
          },
          strengthsVi: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 specific strengths of the learner writing in Vietnamese.',
          },
          nextStepVi: {
            type: 'string',
            description: 'One concrete actionable next-step coaching tip in Vietnamese.',
          },
        },
        required: [...ERROR_CHECK_SCHEMA.required, 'rubric', 'strengthsVi', 'nextStepVi'],
      };

      const targetList = Array.isArray(targetExpressions)
        ? targetExpressions.filter((x): x is string => typeof x === 'string').slice(0, 8)
        : [];

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          `Target Language: ${langInfo.name}`,
          `Target CEFR Level: ${String(level).slice(0, 4)}`,
          promptTitle ? `Task Title: ${String(promptTitle).slice(0, 140)}` : '',
          promptText ? `Task Prompt: ${String(promptText).slice(0, 400)}` : '',
          targetList.length ? `Suggested Target Expressions: ${targetList.join(', ')}` : '',
          `Learner Writing Submission:\n"""${text.trim()}"""`,
        ]
          .filter(Boolean)
          .join('\n'),
        system_instruction: `You are an encouraging senior ${langInfo.name} writing examiner (CEFR/IELTS/HSK/TORFL/DELF/JLPT/TOPIK/DELE certified) coaching ${nativeName}-speaking learners. Grade the submission fairly on 4 criteria (taskAchievement, coherence, lexicalResource, grammarAccuracy from 0 to 100), detect exact mistakes with clear ${nativeName} explanations (explanationVi, summaryVi, strengthsVi, nextStepVi, and card back meanings all in ${nativeName}), provide a clean correctedText and an elevated naturalUpgrade preserving the learner's ideas, and suggest up to 3 high-value SRS flashcards.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: writingGradeSchema,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ error: 'AI không trả về dữ liệu chấm bài. Vui lòng thử lại.' });
      }
      return res.json(JSON.parse(rawText));
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Native Text-to-Speech via Gemini 3.8 Flash Lite TTS
  app.post('/api/ai/tts', async (req, res) => {
    try {
      const {
        text,
        language = 'en',
        accent,
        style = 'Clear, natural native tutor pace',
      } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ error: 'Thiếu nội dung cần phát âm.' });
      }
      if (text.length > 1500) {
        return res.status(400).json({ error: 'Đoạn văn bản phát âm tối đa 1.500 ký tự.' });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Chưa cấu hình GEMINI_API_KEY.' });
      }

      const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
      let targetBcp47 = langInfo.bcp47;
      let targetVoice = langInfo.voice;
      let effectiveStyle = String(style).slice(0, 120);

      if (language === 'en' && accent === 'en-GB') {
        targetBcp47 = 'en-GB';
        targetVoice = 'Zephyr';
        effectiveStyle = `Received Pronunciation British English (UK) accent; ${effectiveStyle}`.slice(0, 140);
      } else if (language === 'en' && accent === 'en-US') {
        targetBcp47 = 'en-US';
        targetVoice = 'Kore';
        effectiveStyle = `General American English (US) accent; ${effectiveStyle}`.slice(0, 140);
      }

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: text.trim(),
            annotations: [
              {
                type: 'speech_metadata',
                style: effectiveStyle,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: targetBcp47,
              voice: targetVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ error: 'Không tạo được tệp âm thanh từ AI.' });
      }

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Speaking Practice: Transcribe audio (optional) + AI Speaking Error & Fluency Evaluation
  app.post('/api/ai/speaking-feedback', async (req, res) => {
    try {
      const {
        audioBase64,
        mimeType = 'audio/webm',
        transcriptInput = '',
        targetPrompt = '',
        language = 'en',
        nativeLanguage = 'vi',
        level = 'B1',
      } = req.body ?? {};

      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Chưa cấu hình GEMINI_API_KEY.' });
      }

      const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
      const nativeName = getNativeLangName(nativeLanguage);
      let transcript = typeof transcriptInput === 'string' ? transcriptInput.trim() : '';

      if (typeof audioBase64 === 'string' && audioBase64.length > 50) {
        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: audioBase64,
              mime_type: mimeType,
            },
            {
              type: 'text',
              text: `Transcribe the speaker's ${langInfo.name} speech verbatim, including any grammar mistakes they actually made so a language teacher can correct them. Output only the transcript text.`,
            },
          ],
          store: false,
        });
        const transcribed = transcribeInteraction.output_text?.trim();
        if (transcribed) {
          transcript = transcribed;
        }
      }

      if (!transcript) {
        return res.status(400).json({
          error: 'Không nhận diện được giọng nói. Vui lòng nói rõ hơn hoặc nhập câu trả lời.',
        });
      }

      const speakingEvalSchema = {
        type: 'object',
        properties: {
          ...ERROR_CHECK_SCHEMA.properties,
          pronunciationTipsVi: {
            type: 'array',
            items: { type: 'string' },
            description: '2-3 practical Vietnamese tips on pronunciation, linking sounds, or word stress for this response.',
          },
        },
        required: [...ERROR_CHECK_SCHEMA.required, 'pronunciationTipsVi'],
      };

      const evalInteraction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          `Target Language: ${langInfo.name}`,
          `Target CEFR Level: ${level}`,
          targetPrompt ? `Speaking Question/Prompt: ${targetPrompt}` : '',
          `Learner Spoken Transcript:\n"""${transcript}"""`,
        ]
          .filter(Boolean)
          .join('\n'),
        system_instruction: `You are an encouraging ${langInfo.name} speaking examiner and coach for ${nativeName}-speaking learners. Detect grammar, vocabulary, and collocation mistakes in the spoken transcript, give natural spoken upgrades, and write ALL summaries (summaryVi), mistake explanations (explanationVi), pronunciation tips (pronunciationTipsVi), and card meanings in clear, natural ${nativeName}.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: speakingEvalSchema,
        },
        store: false,
      });

      const rawEval = evalInteraction.output_text?.trim();
      if (!rawEval) {
        return res.status(502).json({ error: 'Không nhận được phản hồi đánh giá nói từ AI.' });
      }

      const evaluation = JSON.parse(rawEval);
      return res.json({
        transcript,
        ...evaluation,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Import custom quantity of vocabulary words from world-standard lexicons
  app.post('/api/ai/import-vocabulary', async (req, res) => {
    try {
      const {
        language = 'en',
        nativeLanguage = 'vi',
        sourceName = 'Oxford 3000™',
        level = 'ALL',
        count = 10,
        topic = '',
        excludeWords = [],
      } = req.body ?? {};

      const parsedCount = Math.floor(Number(count));
      if (!Number.isFinite(parsedCount) || parsedCount < 1 || parsedCount > 50) {
        return res.status(400).json({
          error: 'Số lượng từ vựng nhập mỗi lần phải nằm trong khoảng từ 1 đến 50 từ.',
        });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
      }

      const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
      const nativeName = getNativeLangName(nativeLanguage);
      const validLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
      const targetLevel = validLevels.includes(String(level)) ? String(level) : 'ALL';
      const topicText =
        typeof topic === 'string' && topic.trim() && topic !== 'Tất cả chủ đề'
          ? topic.trim().slice(0, 80)
          : '';

      const vocabBatchSchema = {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                word: { type: 'string', description: 'Headword in the target language.' },
                ipa: { type: 'string', description: 'Primary IPA transcription or reading guide.' },
                ipaUk: { type: 'string', description: 'For English ONLY: British RP IPA transcription (e.g. /ˈwɔː.tər/). Leave empty string for non-English.' },
                ipaUs: { type: 'string', description: 'For English ONLY: General American IPA transcription (e.g. /ˈwɑː.t̬ɚ/). Leave empty string for non-English.' },
                partOfSpeech: { type: 'string', description: 'e.g. noun, verb, adjective, adverb.' },
                level: { type: 'string', enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
                meaningVi: { type: 'string', description: 'Accurate, concise Vietnamese meaning.' },
                definitionEn: { type: 'string', description: 'Concise learner definition in English.' },
                example: { type: 'string', description: 'Natural example sentence in the target language.' },
                exampleVi: { type: 'string', description: 'Natural Vietnamese translation of the example.' },
                topic: { type: 'string', description: 'Short Vietnamese topic label (2-4 words).' },
                synonyms: {
                  type: 'array',
                  items: { type: 'string' },
                  description: '2-3 near synonyms or related expressions.',
                },
              },
              required: [
                'word',
                'ipa',
                'partOfSpeech',
                'level',
                'meaningVi',
                'definitionEn',
                'example',
                'exampleVi',
                'topic',
                'synonyms',
              ],
            },
          },
        },
        required: ['items'],
      };

      const fetchBatch = async (batchCount: number, blockedWords: string[]) => {
        const excludeSnippet = blockedWords.slice(0, 120).join(', ');
        const promptLines = [
          `Select EXACTLY ${batchCount} high-value, authentic, non-duplicate ${langInfo.name} vocabulary entries strictly belonging to the "${String(sourceName).slice(0, 80)}" lexicon standard.`,
          targetLevel === 'ALL'
            ? `Distribute entries naturally across CEFR levels A1, A2, B1, B2, C1, and C2.`
            : `Every single word MUST match CEFR level ${targetLevel}.`,
          topicText ? `Focus on the topic: ${topicText}.` : `Cover practical, high-utility topics.`,
          language === 'en'
            ? `CRITICAL FOR ENGLISH: Provide accurate British RP IPA in ipaUk AND General American IPA in ipaUs (e.g. UK /ˈskedʒ.uːl/ vs US /ˈskedʒ.uːl/ or UK /təˈmɑː.təʊ/ vs US /təˈmeɪ.toʊ/), and put UK IPA in ipa as well.`
            : '',
          excludeSnippet
            ? `DO NOT include any of these already-loaded words: ${excludeSnippet}.`
            : '',
          `Keep every field crisp, accurate, and directly useful for ${nativeName}-speaking learners. Write meaningVi, exampleVi, and topic in natural ${nativeName}.`,
        ]
          .filter(Boolean)
          .join('\n');

        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: promptLines,
          system_instruction: `You are a lexicographer curating accurate entries from world-renowned language corpora (${String(sourceName).slice(0, 80)}). Return strictly valid JSON with exact count of unique headwords, accurate ${langInfo.phoneticGuide} pronunciation, natural ${nativeName} meanings (in meaningVi and exampleVi fields), and authentic example sentences.`,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: vocabBatchSchema,
          },
          store: false,
        });

        const raw = interaction.output_text?.trim();
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed?.items) ? parsed.items : [];
      };

      const initialExcluded = Array.isArray(excludeWords)
        ? excludeWords.filter((w): w is string => typeof w === 'string').map((w) => w.trim())
        : [];

      const collected: Array<Record<string, unknown>> = [];
      const seen = new Set(initialExcluded.map((w) => w.toLowerCase()));

      // Chunk requests > 25 into two reliable calls to guarantee exact count & fast latency
      const batchSizes =
        parsedCount > 25 ? [25, parsedCount - 25] : [parsedCount];

      for (const size of batchSizes) {
        const batchItems = await fetchBatch(size, Array.from(seen));
        for (const entry of batchItems) {
          const w = typeof entry?.word === 'string' ? entry.word.trim() : '';
          if (!w || seen.has(w.toLowerCase())) continue;
          seen.add(w.toLowerCase());
          const itemObj: Record<string, unknown> = {
            word: w.slice(0, 120),
            ipa: String(entry.ipa || entry.ipaUk || entry.ipaUs || '').slice(0, 80),
            partOfSpeech: String(entry.partOfSpeech || 'noun').slice(0, 40),
            level: validLevels.includes(String(entry.level)) ? String(entry.level) : targetLevel === 'ALL' ? 'B1' : targetLevel,
            meaningVi: String(entry.meaningVi || '').slice(0, 240),
            definitionEn: String(entry.definitionEn || '').slice(0, 260),
            example: String(entry.example || '').slice(0, 320),
            exampleVi: String(entry.exampleVi || '').slice(0, 320),
            topic: String(entry.topic || 'Từ vựng cốt lõi').slice(0, 60),
            synonyms: Array.isArray(entry.synonyms)
              ? entry.synonyms.filter((s: unknown): s is string => typeof s === 'string').slice(0, 4)
              : [],
            source: String(sourceName).slice(0, 80),
          };
          if (language === 'en') {
            if (typeof entry.ipaUk === 'string' && entry.ipaUk.trim()) {
              itemObj.ipaUk = entry.ipaUk.trim().slice(0, 80);
            }
            if (typeof entry.ipaUs === 'string' && entry.ipaUs.trim()) {
              itemObj.ipaUs = entry.ipaUs.trim().slice(0, 80);
            }
          }
          collected.push(itemObj);
          if (collected.length >= parsedCount) break;
        }
      }

      return res.json({
        items: collected,
        sourceName: String(sourceName).slice(0, 80),
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. AI Video / Audio Auto-Transcription + Karaoke Sync + Phonetics (Pinyin/IPA) + Translation
  app.post('/api/ai/transcribe-video', async (req, res) => {
    try {
      const {
        mediaBase64,
        mimeType = 'video/mp4',
        targetLanguage = 'en',
        nativeLanguage = 'vi',
        durationSec = 0,
      } = req.body ?? {};

      if (typeof mediaBase64 !== 'string' || mediaBase64.length < 100) {
        return res.status(400).json({ error: 'Vui lòng chọn một tệp video hoặc âm thanh hợp lệ.' });
      }
      if (mediaBase64.length > 34 * 1024 * 1024) {
        return res.status(413).json({
          error: 'Tệp quá lớn (tối đa ~22 MB). Hãy cắt ngắn clip khoảng 1–3 phút để AI chép lời nhanh và chuẩn nhất.',
        });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
      }

      const safeMime = typeof mimeType === 'string' && /^(video|audio)\/[a-zA-Z0-9.+-]+$/.test(mimeType)
        ? mimeType
        : 'video/mp4';
      const isAudio = safeMime.startsWith('audio/');
      const langInfo = LANGUAGE_META[targetLanguage] ?? LANGUAGE_META.en;
      const nativeName = getNativeLangName(nativeLanguage);

      const karaokeSchema = {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short catchy title summarizing the video/audio clip in the native language.',
          },
          detectedLanguage: {
            type: 'string',
            description: 'Name of the primary spoken language heard in the clip.',
          },
          phoneticSystem: {
            type: 'string',
            description: 'Phonetic notation used, e.g. "Pinyin", "IPA", "Furigana / Romaji", "Romanization", or "Trọng âm / IPA".',
          },
          summary: {
            type: 'string',
            description: `Concise 2-sentence summary of the clip written in ${nativeName}.`,
          },
          segments: {
            type: 'array',
            description: 'Chronological, non-overlapping karaoke lyric/subtitle segments with accurate startSec and endSec timestamps in seconds.',
            items: {
              type: 'object',
              properties: {
                startSec: { type: 'number', description: 'Start timestamp in seconds (e.g. 1.2).' },
                endSec: { type: 'number', description: 'End timestamp in seconds (strictly greater than startSec).' },
                text: { type: 'string', description: `Exact spoken line in ${langInfo.name} original script.` },
                phonetic: {
                  type: 'string',
                  description: `Accurate ${langInfo.phoneticGuide} reading for the entire spoken line.`,
                },
                translation: {
                  type: 'string',
                  description: `Natural, accurate translation of this line into ${nativeName}.`,
                },
                words: {
                  type: 'array',
                  description: 'Ordered list of key tokens/words/phrases from this line in exact spoken order for karaoke word breakdown.',
                  items: {
                    type: 'object',
                    properties: {
                      word: { type: 'string', description: 'Word or short phrase from the line.' },
                      phonetic: { type: 'string', description: 'Pinyin / IPA / reading of this word.' },
                      meaning: { type: 'string', description: `Concise contextual meaning in ${nativeName}.` },
                    },
                    required: ['word', 'phonetic', 'meaning'],
                  },
                },
              },
              required: ['startSec', 'endSec', 'text', 'phonetic', 'translation', 'words'],
            },
          },
          keyVocab: {
            type: 'array',
            description: '4 to 8 most valuable words or expressions from the clip for flashcards.',
            items: {
              type: 'object',
              properties: {
                word: { type: 'string' },
                phonetic: { type: 'string' },
                meaning: { type: 'string', description: `Meaning in ${nativeName}.` },
                example: { type: 'string', description: 'Line or short example from the clip.' },
              },
              required: ['word', 'phonetic', 'meaning', 'example'],
            },
          },
        },
        required: ['title', 'detectedLanguage', 'phoneticSystem', 'summary', 'segments', 'keyVocab'],
      };

      const promptText = [
        `Listen carefully to this ${isAudio ? 'audio' : 'video'} clip${durationSec > 0 ? ` (total duration ~${Math.round(durationSec)} seconds)` : ''}.`,
        `Transcribe EVERY spoken sentence/lyric in ${langInfo.name} into well-paced karaoke subtitle segments (ideally 2 to 6 seconds per line) with accurate startSec and endSec timestamps in seconds.`,
        `For each segment provide:`,
        `1. "text": exact spoken text in ${langInfo.name}.`,
        `2. "phonetic": accurate ${langInfo.phoneticGuide}.`,
        `3. "translation": natural translation into ${nativeName}.`,
        `4. "words": sequential word/token breakdown with each word's phonetic reading and brief ${nativeName} meaning.`,
        `Also extract 4–8 "keyVocab" entries with meanings in ${nativeName}.`,
        `Make sure startSec and endSec are accurate numbers matching the actual timing of speech in the media.`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: [
          {
            type: isAudio ? 'audio' : 'video',
            mime_type: safeMime,
            data: mediaBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        system_instruction: `You are an expert multilingual subtitle, karaoke lyric timer, and phonetics linguist. Produce accurate timestamps, faithful transcriptions, precise ${langInfo.phoneticGuide}, and natural ${nativeName} translations. Always return strictly valid JSON matching the schema.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: karaokeSchema,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        return res.status(502).json({ error: 'AI không trích xuất được lời thoại từ video này.' });
      }
      const parsed = JSON.parse(raw);
      const segments = Array.isArray(parsed.segments)
        ? parsed.segments.map((seg: Record<string, unknown>, idx: number) => {
            const start = Math.max(0, Number(seg.startSec) || 0);
            const rawEnd = Number(seg.endSec);
            const end = Number.isFinite(rawEnd) && rawEnd > start ? rawEnd : start + 3;
            return {
              id: `seg_${idx + 1}`,
              startSec: Number(start.toFixed(2)),
              endSec: Number(end.toFixed(2)),
              text: String(seg.text || '').trim(),
              phonetic: String(seg.phonetic || '').trim(),
              translation: String(seg.translation || '').trim(),
              words: Array.isArray(seg.words)
                ? seg.words
                    .filter((w: unknown): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
                    .map((w) => ({
                      word: String(w.word || '').trim(),
                      phonetic: String(w.phonetic || '').trim(),
                      meaning: String(w.meaning || '').trim(),
                    }))
                    .filter((w) => w.word.length > 0)
                : [],
            };
          }).filter((s: { text: string }) => s.text.length > 0)
        : [];

      return res.json({
        title: String(parsed.title || 'Bản chép lời Video Karaoke'),
        detectedLanguage: String(parsed.detectedLanguage || langInfo.name),
        phoneticSystem: String(parsed.phoneticSystem || langInfo.phoneticGuide),
        summary: String(parsed.summary || ''),
        segments,
        keyVocab: Array.isArray(parsed.keyVocab) ? parsed.keyVocab.slice(0, 10) : [],
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Ebook AI Studio — Full-Book Batch Page Scanner (Verbatim Lesson + AI Notes + Interactive Exercises)
  app.post('/api/ai/scan-ebook-batch', async (req, res) => {
    try {
      const {
        pages,
        language = 'en',
        nativeLanguage = 'vi',
        bookTitle = '',
        previousUnitTitle = '',
        answerKeyHint = '',
      } = req.body ?? {};

      if (!Array.isArray(pages) || pages.length === 0 || pages.length > 8) {
        return res.status(400).json({
          error: 'Mỗi lượt quét phải chứa từ 1 đến 8 trang ebook.',
        });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ.' });
      }

      interface IncomingPage {
        pageNumber: number;
        text: string;
        imageBase64?: string;
        mimeType?: string;
      }

      const validPages: IncomingPage[] = [];
      for (const rawPage of pages) {
        if (!rawPage || typeof rawPage !== 'object') continue;
        const pageNumber = Math.floor(Number((rawPage as Record<string, unknown>).pageNumber));
        if (!Number.isFinite(pageNumber) || pageNumber < 1 || pageNumber > 3000) {
          return res.status(400).json({ error: 'Số trang ebook không hợp lệ.' });
        }
        const rawText = typeof (rawPage as Record<string, unknown>).text === 'string'
          ? String((rawPage as Record<string, unknown>).text).slice(0, 14000)
          : '';
        const rawImg = typeof (rawPage as Record<string, unknown>).imageBase64 === 'string'
          ? String((rawPage as Record<string, unknown>).imageBase64)
          : undefined;
        const rawMime = typeof (rawPage as Record<string, unknown>).mimeType === 'string'
          ? String((rawPage as Record<string, unknown>).mimeType)
          : 'image/jpeg';

        if (rawImg && rawImg.length > 4 * 1024 * 1024) {
          return res.status(413).json({ error: `Ảnh trang ${pageNumber} vượt quá giới hạn 4MB.` });
        }
        const safeMime = rawMime === 'image/png' ? 'image/png' : 'image/jpeg';
        validPages.push({
          pageNumber,
          text: rawText,
          imageBase64: rawImg && rawImg.length > 100 ? rawImg : undefined,
          mimeType: safeMime,
        });
      }

      if (validPages.length === 0) {
        return res.status(400).json({ error: 'Không có trang hợp lệ nào trong lượt quét.' });
      }

      const langInfo = LANGUAGE_META[language] ?? LANGUAGE_META.en;
      const nativeName = getNativeLangName(nativeLanguage);
      const minPage = Math.min(...validPages.map((p) => p.pageNumber));
      const maxPage = Math.max(...validPages.map((p) => p.pageNumber));
      const safeBookTitle = typeof bookTitle === 'string' ? bookTitle.trim().slice(0, 160) : '';
      const safePrevUnit = typeof previousUnitTitle === 'string' ? previousUnitTitle.trim().slice(0, 160) : '';
      const safeAnswerHint = typeof answerKeyHint === 'string' ? answerKeyHint.trim().slice(0, 3500) : '';

      const ebookBatchSchema = {
        type: 'object',
        properties: {
          metaPagesNote: {
            type: 'string',
            description: `Short ${nativeName} note if some or all pages in this batch are front-matter, cover, copyright, table of contents, answer key, index, or blank pages (empty string if all pages are lesson/exercise pages).`,
          },
          bookSummaryHint: {
            type: 'string',
            description: `Optional brief ${nativeName} 1-2 sentence overview of the book if discoverable from cover/intro/TOC pages; otherwise empty string.`,
          },
          units: {
            type: 'array',
            description: 'Zero or more textbook units/lessons discovered on these pages. Return empty array ONLY if ALL pages in this batch are cover/TOC/copyright/index/answer-key/blank.',
            items: {
              type: 'object',
              properties: {
                pageStart: { type: 'number', description: 'First page number of this unit within this batch.' },
                pageEnd: { type: 'number', description: 'Last page number of this unit within this batch (>= pageStart).' },
                title: { type: 'string', description: 'Original unit/chapter heading from the ebook (e.g. "Unit 12: Making Decisions").' },
                titleVi: { type: 'string', description: `Natural ${nativeName} translation of the unit title.` },
                aiSummaryVi: { type: 'string', description: `Concise 2-sentence ${nativeName} overview of what this unit teaches.` },
                lessonSections: {
                  type: 'array',
                  description: 'Structured lecture/explanation sections copied faithfully from the ebook page plus brief AI explanations.',
                  items: {
                    type: 'object',
                    properties: {
                      heading: { type: 'string', description: 'Section heading from the ebook (e.g. "A. Common verb + noun collocations").' },
                      originalText: {
                        type: 'string',
                        description: 'FAITHFUL copy of the textbook lecture text, rules, tables, dialogues, and example sentences from the ebook page (exclude exercise questions since they go in exercises[]). Preserve paragraph line breaks clearly.',
                      },
                      aiExplanationVi: {
                        type: 'string',
                        description: `Helpful, concise ${nativeName} teacher explanation clarifying nuances, grammar tips, or memory tricks for this section.`,
                      },
                      keyPoints: {
                        type: 'array',
                        items: { type: 'string' },
                        description: `2 to 4 concise bullet takeaways in ${nativeName}.`,
                      },
                    },
                    required: ['heading', 'originalText', 'aiExplanationVi', 'keyPoints'],
                  },
                },
                keyVocab: {
                  type: 'array',
                  description: 'Up to 10 key vocabulary terms, collocations, or grammar phrases taught in this unit.',
                  items: {
                    type: 'object',
                    properties: {
                      term: { type: 'string', description: `Exact word/phrase in ${langInfo.name}.` },
                      phonetic: { type: 'string', description: `Accurate ${langInfo.phoneticGuide} reading.` },
                      meaningVi: { type: 'string', description: `Concise meaning in ${nativeName}.` },
                      example: { type: 'string', description: 'Short example sentence from the page or natural context.' },
                    },
                    required: ['term', 'phonetic', 'meaningVi', 'example'],
                  },
                },
                exercises: {
                  type: 'array',
                  description: 'Interactive exercises converted directly from EVERY printed exercise on these pages. Choose the most faithful format per exercise: mcq, fill-blank, matching, or rewrite.',
                  items: {
                    type: 'object',
                    properties: {
                      type: {
                        type: 'string',
                        enum: ['mcq', 'fill-blank', 'matching', 'rewrite'],
                      },
                      title: { type: 'string', description: 'Exercise numbering & heading from the ebook (e.g. "Exercise 12.1" or "Bài 2: Chọn đáp án đúng").' },
                      instructionVi: { type: 'string', description: `Clear ${nativeName} instruction for the learner.` },
                      sourcePage: { type: 'number', description: 'Exact page number where this exercise appears.' },
                      wordBank: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'For fill-blank exercises that provide a word box in the textbook, include all words from that box here. Empty array otherwise.',
                      },
                      mcqItems: {
                        type: 'array',
                        description: 'Populate when type == "mcq". Each item has prompt, 4 distinct options, correctIndex (0..3), and explanationVi.',
                        items: {
                          type: 'object',
                          properties: {
                            prompt: { type: 'string' },
                            options: { type: 'array', items: { type: 'string' } },
                            correctIndex: { type: 'number' },
                            explanationVi: { type: 'string' },
                          },
                          required: ['prompt', 'options', 'correctIndex', 'explanationVi'],
                        },
                      },
                      fillItems: {
                        type: 'array',
                        description: 'Populate when type == "fill-blank". Split the sentence cleanly into text before the blank and text after the blank.',
                        items: {
                          type: 'object',
                          properties: {
                            before: { type: 'string', description: 'Text strictly before the blank.' },
                            after: { type: 'string', description: 'Text strictly after the blank (may be empty if blank is at end).' },
                            answer: { type: 'string', description: 'Primary exact correct word/phrase for the blank.' },
                            acceptedAnswers: {
                              type: 'array',
                              items: { type: 'string' },
                              description: 'All acceptable exact/variant answers including primary answer.',
                            },
                            hintVi: { type: 'string', description: `Optional short hint in ${nativeName} (or base word in brackets from the book).` },
                            explanationVi: { type: 'string', description: `Concise ${nativeName} explanation of why this answer is right.` },
                          },
                          required: ['before', 'after', 'answer', 'acceptedAnswers', 'hintVi', 'explanationVi'],
                        },
                      },
                      matchingPairs: {
                        type: 'array',
                        description: 'Populate when type == "matching". List of exact left-to-right pairs from the matching exercise.',
                        items: {
                          type: 'object',
                          properties: {
                            left: { type: 'string', description: 'Left column prompt/half/word.' },
                            right: { type: 'string', description: 'Matching right column completion/definition.' },
                            noteVi: { type: 'string', description: `Brief ${nativeName} meaning or grammar note for the matched pair.` },
                          },
                          required: ['left', 'right', 'noteVi'],
                        },
                      },
                      rewriteItems: {
                        type: 'array',
                        description: 'Populate when type == "rewrite" (error correction, sentence rewrite, transformation, or translation).',
                        items: {
                          type: 'object',
                          properties: {
                            prompt: { type: 'string', description: 'Original sentence or task prompt from the ebook.' },
                            targetHintVi: { type: 'string', description: `Brief ${nativeName} instruction/cue (e.g. keyword to use or error type to fix).` },
                            sampleAnswer: { type: 'string', description: 'Model correct rewritten sentence.' },
                            acceptedAnswers: {
                              type: 'array',
                              items: { type: 'string' },
                              description: 'Acceptable valid rewrites including sampleAnswer.',
                            },
                            explanationVi: { type: 'string', description: `Concise ${nativeName} explanation of the correction/transformation.` },
                          },
                          required: ['prompt', 'targetHintVi', 'sampleAnswer', 'acceptedAnswers', 'explanationVi'],
                        },
                      },
                    },
                    required: ['type', 'title', 'instructionVi', 'sourcePage'],
                  },
                },
              },
              required: ['pageStart', 'pageEnd', 'title', 'titleVi', 'aiSummaryVi', 'lessonSections', 'keyVocab', 'exercises'],
            },
          },
        },
        required: ['metaPagesNote', 'bookSummaryHint', 'units'],
      };

      const systemInstruction = [
        `You are an elite textbook digitizer and ${langInfo.name} curriculum architect for ${nativeName}-speaking learners.`,
        `Your mission is to faithfully digitize EVERY textbook page in the batch into a split-screen interactive study unit:`,
        `1) LEFT SIDE (lessonSections): Copy the textbook's original lesson explanations, rules, examples, dialogues, and collocation notes faithfully into "originalText" (keep clean line breaks, do NOT duplicate exercise questions here), then add concise, clear teacher explanations in ${nativeName} inside "aiExplanationVi" and "keyPoints".`,
        `2) RIGHT SIDE (exercises): Convert EVERY printed exercise on these pages into interactive exercises using the EXACT matching format:`,
        `   - Multiple choice / circle the right word / choose A-B-C-D -> type "mcq" (2-4 options with accurate 0-based correctIndex).`,
        `   - Gap-fill / complete the sentences / use words from the box -> type "fill-blank" (populate "wordBank" if the book gives a word box; split every sentence cleanly into "before" + "after" with NO underscores left inside before/after).`,
        `   - Match column A to column B / match sentence halves / match words to definitions -> type "matching" (preserve all pairs faithfully).`,
        `   - Correct the mistake / rewrite using the word in brackets / translate / answer questions -> type "rewrite".`,
        `   - NEVER skip printed exercises or sub-questions on a page! If a lesson page has substantive instructional content and ZERO printed exercises in this batch, add 1 compact supplementary practice block (titled "Luyện tập nhanh (AI bổ sung)") with 3-4 questions testing the lesson text.`,
        `3) META PAGES: If a page is purely a cover, copyright notice, blank page, table of contents, index, or back-of-book Answer Key, DO NOT invent fake units for it — explain which pages were meta pages in "metaPagesNote".`,
        `4) ACCURACY: If an Answer Key excerpt is provided below, cross-check your exercise answers against it so every answer is 100% accurate.`,
        `5) Write ALL explanations (titleVi, aiSummaryVi, aiExplanationVi, keyPoints, meaningVi, instructionVi, hintVi, noteVi, explanationVi, metaPagesNote, bookSummaryHint) in natural ${nativeName}.`,
      ].join('\n');

      const inputParts: Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      > = [];

      const headerLines = [
        `Book Title: ${safeBookTitle || 'Uploaded Ebook'}`,
        `Target Language: ${langInfo.name} (Phonetics: ${langInfo.phoneticGuide})`,
        `Pages in this batch: ${minPage} to ${maxPage}`,
        safePrevUnit ? `Previous unit title (for continuity if this batch continues a unit): ${safePrevUnit}` : '',
        safeAnswerHint ? `Reference Answer Key excerpt from back of book:\n"""${safeAnswerHint}"""` : '',
        `Below are the exact contents of each page in this batch. Process ALL pages thoroughly without missing any exercise:`,
      ]
        .filter(Boolean)
        .join('\n');

      inputParts.push({ type: 'text', text: headerLines });

      for (const page of validPages) {
        if (page.imageBase64) {
          inputParts.push({
            type: 'text',
            text: `--- PAGE ${page.pageNumber} (Visual Scan + Extracted Text) ---\n${page.text ? `Extracted text:\n${page.text}` : '(Image-only page — read all text, tables, and exercises directly from the attached page image below)'}`,
          });
          inputParts.push({
            type: 'image',
            mime_type: page.mimeType || 'image/jpeg',
            data: page.imageBase64,
          });
        } else {
          inputParts.push({
            type: 'text',
            text: `--- PAGE ${page.pageNumber} ---\n${page.text || '(Empty page)'}`,
          });
        }
      }

      // Use high-quota, fast gemini-3.5-flash-lite primary for multi-page ebook scanning,
      // with automatic failover to gemini-4-hydrogen if flash-lite hits transient error/rate limit.
      const candidateModels = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;
      let rawText: string | undefined;
      let usedModel: string = candidateModels[0];
      let lastModelErr: unknown = null;

      for (const modelName of candidateModels) {
        try {
          const interaction = await ai.interactions.create({
            model: modelName,
            input: inputParts,
            system_instruction: systemInstruction,
            ...(modelName === 'gemini-4-hydrogen'
              ? { generation_config: { thinking_level: 'low' as const } }
              : {}),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: ebookBatchSchema,
            },
            store: false,
          });
          const candidateText = interaction.output_text?.trim();
          if (candidateText) {
            rawText = candidateText;
            usedModel = modelName;
            break;
          }
        } catch (err) {
          lastModelErr = err;
          // Continue to fallback model
        }
      }

      if (!rawText) {
        const rawErrMsg = lastModelErr instanceof Error ? lastModelErr.message : String(lastModelErr || '');
        const isQuota =
          rawErrMsg.includes('RESOURCE_EXHAUSTED') ||
          rawErrMsg.includes('429') ||
          /rate\s*limit/i.test(rawErrMsg);
        const isDailyLimit = /per\s*day|daily|rpd/i.test(rawErrMsg);
        if (isQuota) {
          return res.status(429).json({
            code: 'QUOTA_EXHAUSTED',
            isDailyLimit,
            error: isDailyLimit
              ? 'Khóa Gemini API hiện đã chạm hạn mức quét trong ngày (Free Tier). Bạn có thể chờ hồi quota hoặc nâng cấp khóa API rồi bấm "Quét tiếp" — toàn bộ các trang đã quét trước đó đều đã được lưu an toàn.'
              : 'Hệ thống AI tạm chạm giới hạn lượt/phút (429). Ứng dụng sẽ tự chờ vài giây rồi quét tiếp.',
          });
        }
        const formatted = formatApiError(lastModelErr || new Error('Empty AI response'));
        return res.status(formatted.status).json({ error: formatted.message });
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const rawUnits = Array.isArray(parsed.units) ? parsed.units : [];

      const clampStr = (val: unknown, max: number) =>
        typeof val === 'string' ? val.trim().slice(0, max) : '';

      const sanitizedUnits = rawUnits
        .filter((u): u is Record<string, unknown> => Boolean(u && typeof u === 'object'))
        .slice(0, 8)
        .map((u, uIdx) => {
          const pStartRaw = Math.floor(Number(u.pageStart));
          const pEndRaw = Math.floor(Number(u.pageEnd));
          const pageStart = Number.isFinite(pStartRaw) && pStartRaw >= minPage && pStartRaw <= maxPage ? pStartRaw : minPage;
          const pageEnd = Number.isFinite(pEndRaw) && pEndRaw >= pageStart && pEndRaw <= maxPage ? pEndRaw : maxPage;

          const lessonSections = (Array.isArray(u.lessonSections) ? u.lessonSections : [])
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .slice(0, 20)
            .map((s, sIdx) => ({
              id: `sec_${pageStart}_${uIdx + 1}_${sIdx + 1}`,
              heading: clampStr(s.heading, 180) || `Phần ${sIdx + 1}`,
              originalText: clampStr(s.originalText, 5000),
              aiExplanationVi: clampStr(s.aiExplanationVi, 1500),
              keyPoints: (Array.isArray(s.keyPoints) ? s.keyPoints : [])
                .filter((kp): kp is string => typeof kp === 'string' && kp.trim().length > 0)
                .slice(0, 6)
                .map((kp) => kp.trim().slice(0, 240)),
            }))
            .filter((s) => s.originalText.length > 0 || s.aiExplanationVi.length > 0);

          const keyVocab = (Array.isArray(u.keyVocab) ? u.keyVocab : [])
            .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
            .slice(0, 20)
            .map((v) => ({
              term: clampStr(v.term, 120),
              phonetic: clampStr(v.phonetic, 100),
              meaningVi: clampStr(v.meaningVi, 220),
              example: clampStr(v.example, 300),
            }))
            .filter((v) => v.term.length > 0);

          const exercises = (Array.isArray(u.exercises) ? u.exercises : [])
            .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
            .slice(0, 20)
            .map((ex, eIdx) => {
              const exType = ex.type === 'mcq' || ex.type === 'fill-blank' || ex.type === 'matching' || ex.type === 'rewrite'
                ? ex.type
                : 'mcq';
              const srcPageRaw = Math.floor(Number(ex.sourcePage));
              const sourcePage = Number.isFinite(srcPageRaw) && srcPageRaw >= minPage && srcPageRaw <= maxPage ? srcPageRaw : pageStart;
              const blockId = `ex_${pageStart}_${uIdx + 1}_${eIdx + 1}`;

              const block: Record<string, unknown> = {
                id: blockId,
                type: exType,
                title: clampStr(ex.title, 140) || `Bài tập ${eIdx + 1}`,
                instructionVi: clampStr(ex.instructionVi, 300),
                sourcePage,
              };

              if (Array.isArray(ex.wordBank) && ex.wordBank.length > 0) {
                block.wordBank = ex.wordBank
                  .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
                  .slice(0, 30)
                  .map((w) => w.trim().slice(0, 80));
              }

              if (exType === 'mcq') {
                const items = (Array.isArray(ex.mcqItems) ? ex.mcqItems : [])
                  .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
                  .slice(0, 20)
                  .map((it, iIdx) => {
                    const options = (Array.isArray(it.options) ? it.options : [])
                      .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
                      .slice(0, 6)
                      .map((o) => o.trim().slice(0, 200));
                    const rawIdx = Math.floor(Number(it.correctIndex));
                    const correctIndex = Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;
                    return {
                      id: `${blockId}_q${iIdx + 1}`,
                      prompt: clampStr(it.prompt, 400),
                      options,
                      correctIndex,
                      explanationVi: clampStr(it.explanationVi, 400),
                    };
                  })
                  .filter((it) => it.prompt.length > 0 && it.options.length >= 2);
                block.mcqItems = items;
                return items.length > 0 ? block : null;
              }

              if (exType === 'fill-blank') {
                const items = (Array.isArray(ex.fillItems) ? ex.fillItems : [])
                  .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
                  .slice(0, 25)
                  .map((it, iIdx) => {
                    const answer = clampStr(it.answer, 140);
                    const acc = (Array.isArray(it.acceptedAnswers) ? it.acceptedAnswers : [])
                      .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
                      .slice(0, 6)
                      .map((a) => a.trim().slice(0, 140));
                    if (answer && !acc.some((a) => a.toLowerCase() === answer.toLowerCase())) {
                      acc.unshift(answer);
                    }
                    return {
                      id: `${blockId}_f${iIdx + 1}`,
                      before: clampStr(it.before, 350),
                      after: clampStr(it.after, 350),
                      answer,
                      acceptedAnswers: acc,
                      hintVi: clampStr(it.hintVi, 160),
                      explanationVi: clampStr(it.explanationVi, 400),
                    };
                  })
                  .filter((it) => it.answer.length > 0 && (it.before.length > 0 || it.after.length > 0));
                block.fillItems = items;
                return items.length > 0 ? block : null;
              }

              if (exType === 'matching') {
                const pairs = (Array.isArray(ex.matchingPairs) ? ex.matchingPairs : [])
                  .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
                  .slice(0, 16)
                  .map((it, iIdx) => ({
                    id: `${blockId}_m${iIdx + 1}`,
                    left: clampStr(it.left, 240),
                    right: clampStr(it.right, 240),
                    noteVi: clampStr(it.noteVi, 260),
                  }))
                  .filter((it) => it.left.length > 0 && it.right.length > 0);
                block.matchingPairs = pairs;
                return pairs.length >= 2 ? block : null;
              }

              // rewrite
              const items = (Array.isArray(ex.rewriteItems) ? ex.rewriteItems : [])
                .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
                .slice(0, 20)
                .map((it, iIdx) => {
                  const sampleAnswer = clampStr(it.sampleAnswer, 400);
                  const acc = (Array.isArray(it.acceptedAnswers) ? it.acceptedAnswers : [])
                    .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
                    .slice(0, 6)
                    .map((a) => a.trim().slice(0, 400));
                  if (sampleAnswer && !acc.some((a) => a.toLowerCase() === sampleAnswer.toLowerCase())) {
                    acc.unshift(sampleAnswer);
                  }
                  return {
                    id: `${blockId}_r${iIdx + 1}`,
                    prompt: clampStr(it.prompt, 450),
                    targetHintVi: clampStr(it.targetHintVi, 200),
                    sampleAnswer,
                    acceptedAnswers: acc,
                    explanationVi: clampStr(it.explanationVi, 450),
                  };
                })
                .filter((it) => it.prompt.length > 0 && it.sampleAnswer.length > 0);
              block.rewriteItems = items;
              return items.length > 0 ? block : null;
            })
            .filter(Boolean);

          return {
            pageStart,
            pageEnd,
            title: clampStr(u.title, 195) || `Trang ${pageStart}${pageEnd > pageStart ? `–${pageEnd}` : ''}`,
            titleVi: clampStr(u.titleVi, 195),
            aiSummaryVi: clampStr(u.aiSummaryVi, 980),
            lessonSections,
            keyVocab,
            exercises,
          };
        })
        .filter((u) => u.lessonSections.length > 0 || u.exercises.length > 0);

      return res.json({
        model: usedModel,
        metaPagesNote: clampStr(parsed.metaPagesNote, 400),
        bookSummaryHint: clampStr(parsed.bookSummaryHint, 600),
        units: sanitizedUnits,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Translate an array of previously generated non-Vietnamese explanation strings into natural Vietnamese
  app.post('/api/ai/translate-strings-vi', async (req, res) => {
    try {
      const { texts, targetLanguage = 'en' } = req.body ?? {};
      if (!Array.isArray(texts) || texts.length === 0) {
        return res.status(400).json({ error: 'Danh sách nội dung cần dịch đang trống.' });
      }
      if (texts.length > 160) {
        return res.status(400).json({ error: 'Tối đa 160 đoạn mỗi lượt dịch.' });
      }

      const cleanTexts = texts.map((t) => (typeof t === 'string' ? t.trim().slice(0, 1500) : ''));
      const langInfo = LANGUAGE_META[targetLanguage] ?? LANGUAGE_META.en;
      const cjkRe = /[\u4e00-\u9fff]/;

      const translateSchema = {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'number', description: 'Exact numeric id from the input item.' },
                vi: {
                  type: 'string',
                  description:
                    'Natural Vietnamese translation with ZERO Chinese/Hanzi characters remaining.',
                },
              },
              required: ['id', 'vi'],
            },
          },
        },
        required: ['items'],
      };

      const runTranslatePass = async (
        entries: Array<{ id: number; text: string }>,
        models: readonly string[],
        strictRetry = false
      ): Promise<Map<number, string>> => {
        const systemInstruction = [
          `You are a professional Vietnamese language teacher translating grammar/exercise explanations for learners studying ${langInfo.name}.`,
          `Translate EVERY item in the provided JSON array into clear, natural, idiomatic Vietnamese.`,
          `CRITICAL RULES:`,
          `- Output MUST contain ZERO Chinese/Hanzi characters (no 汉字 anywhere, not even in parentheses or notes).`,
          `- Keep any quoted ${langInfo.name} example words/phrases/grammar terms intact where helpful (e.g. "am/is/are", "Present Simple"), while translating ALL Chinese or non-Vietnamese explanations into pure Vietnamese.`,
          `- Return one entry in "items" for EVERY input "id" (${entries.length} items total).`,
          strictRetry
            ? `- RETRY PASS: Previous output still contained Chinese characters. You MUST rewrite every single Chinese character/word into natural Vietnamese.`
            : '',
        ]
          .filter(Boolean)
          .join('\n');

        let rawText: string | undefined;
        let lastErr: unknown = null;

        for (const modelName of models) {
          try {
            const interaction = await ai.interactions.create({
              model: modelName,
              system_instruction: systemInstruction,
              input: `Translate all ${entries.length} items into 100% Vietnamese (zero Chinese characters):\n${JSON.stringify(entries)}`,
              ...(modelName === 'gemini-4-hydrogen'
                ? { generation_config: { thinking_level: 'low' as const } }
                : {}),
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: translateSchema,
              },
              store: false,
            });
            const candidateText = interaction.output_text?.trim();
            if (candidateText) {
              rawText = candidateText;
              break;
            }
          } catch (modelErr) {
            lastErr = modelErr;
          }
        }

        if (!rawText) {
          throw lastErr ?? new Error('Không thể kết nối mô hình AI để dịch.');
        }

        const parsed = JSON.parse(rawText) as { items?: unknown };
        const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
        const out = new Map<number, string>();
        for (const item of rawItems) {
          if (item && typeof item === 'object') {
            const rec = item as { id?: unknown; vi?: unknown };
            const idNum = Number(rec.id);
            if (Number.isInteger(idNum) && typeof rec.vi === 'string' && rec.vi.trim().length > 0) {
              out.set(idNum, rec.vi.trim());
            }
          }
        }
        return out;
      };

      const initialEntries = cleanTexts
        .map((text, id) => ({ id, text }))
        .filter((e) => e.text.length > 0);

      const merged = await runTranslatePass(
        initialEntries,
        ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
        false
      );

      // Verify zero leftover CJK or dropped ids; auto-retry stubborn items once with stronger model
      const remainingEntries = initialEntries
        .map((e) => {
          const translated = merged.get(e.id);
          if (!translated || cjkRe.test(translated)) {
            return { id: e.id, text: translated || e.text };
          }
          return null;
        })
        .filter((e): e is { id: number; text: string } => e !== null);

      if (remainingEntries.length > 0) {
        try {
          const retryMap = await runTranslatePass(
            remainingEntries,
            ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
            true
          );
          for (const [id, vi] of retryMap.entries()) {
            merged.set(id, vi);
          }
        } catch {
          // keep best-effort first pass if retry fails
        }
      }

      const translations = cleanTexts.map((orig, idx) => {
        const translated = merged.get(idx);
        return translated && translated.trim().length > 0 ? translated.trim() : orig;
      });

      return res.json({ translations });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Fluentis server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
