export type LanguageCode = 'en' | 'zh' | 'yue' | 'ru' | 'ja' | 'fr' | 'de' | 'ko' | 'es';
export type NativeLanguageCode = 'vi' | 'en' | 'zh' | 'yue' | 'ru' | 'ja' | 'fr' | 'de' | 'ko' | 'es';
export type EnglishAccent = 'en-GB' | 'en-US';
export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type LevelBand = 'ALL' | 'A' | 'B' | 'C';
export type NavTab =
  | 'overview'
  | 'ebook-studio'
  | 'alphabet'
  | 'grammar'
  | 'vocabulary'
  | 'flashcards'
  | 'collocation'
  | 'idioms'
  | 'writing'
  | 'listening'
  | 'video-karaoke'
  | 'speaking'
  | 'ai-checker'
  | 'analytics';

export interface LanguageConfig {
  code: LanguageCode;
  nameVi: string;
  nativeName: string;
  shortCode: string;
  bcp47: string;
  status: 'active' | 'preview';
  summaryVi: string;
  modules: NavTab[];
  tabLabels?: Partial<Record<NavTab, string>>;
  oerLibraries: string[];
  writingUnit: 'words' | 'chars';
}

export interface GrammarRule {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  title: string;
  titleVi: string;
  formula: string;
  negativeFormula?: string;
  questionFormula?: string;
  usageVi: string;
  signalWords: string[];
  examples: { en: string; vi: string }[];
  commonMistake: { wrong: string; right: string; noteVi: string };
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  };
  sourceLibrary?: string;
}

export interface VocabularyItem {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  word: string;
  ipa: string;
  ipaUk?: string;
  ipaUs?: string;
  partOfSpeech: string;
  meaningVi: string;
  definitionEn: string;
  example: string;
  exampleVi: string;
  topic: string;
  synonyms: string[];
  source?: string;
}

export interface CollocationItem {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  phrase: string;
  pattern: 'Verb + Noun' | 'Adj + Noun' | 'Adv + Adj' | 'Verb + Prep' | 'Noun + Noun';
  meaningVi: string;
  avoidWrong: string;
  example: string;
  exampleVi: string;
  contextVi: string;
  quizPrompt: string;
  quizOptions: string[];
  quizAnswerIndex: number;
  sourceLibrary?: string;
}

export type CollocationBookId = 'intermediate' | 'advanced';

export type CollocationRegister =
  | 'neutral'
  | 'formal'
  | 'informal'
  | 'academic'
  | 'journalistic'
  | 'literary';

export interface CollocationEntry {
  id: string;
  phrase: string;
  meaningVi: string;
  example: string;
  exampleVi: string;
  avoidWrong?: string;
  noteVi?: string;
  register?: CollocationRegister;
  pattern?: CollocationItem['pattern'];
}

export interface CollocationLessonSection {
  code: string;
  heading: string;
  headingVi: string;
  explanationVi: string;
  entries: CollocationEntry[];
  tipVi?: string;
}

export interface CollocationMcqExercise {
  id: string;
  type: 'mcq';
  titleVi: string;
  instructionVi: string;
  questions: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  }[];
}

export interface CollocationErrorCorrectionExercise {
  id: string;
  type: 'error-correction';
  titleVi: string;
  instructionVi: string;
  items: {
    id: string;
    sentenceBefore: string;
    wrongPart: string;
    sentenceAfter: string;
    acceptedAnswers: string[];
    displayAnswer: string;
    hintVi: string;
    explanationVi: string;
  }[];
}

export interface CollocationFillBlankExercise {
  id: string;
  type: 'fill-blank';
  titleVi: string;
  instructionVi: string;
  wordBank: string[];
  items: {
    id: string;
    before: string;
    after: string;
    answer: string;
    acceptedAnswers?: string[];
    explanationVi: string;
  }[];
}

export interface CollocationMatchingExercise {
  id: string;
  type: 'matching';
  titleVi: string;
  instructionVi: string;
  pairs: {
    id: string;
    left: string;
    right: string;
    meaningVi: string;
  }[];
}

export type CollocationExercise =
  | CollocationMcqExercise
  | CollocationErrorCorrectionExercise
  | CollocationFillBlankExercise
  | CollocationMatchingExercise;

export interface CollocationUnit {
  id: string;
  book: CollocationBookId;
  unitNumber: number;
  level: CefrLevel;
  sectionId: string;
  sectionTitle: string;
  sectionTitleVi: string;
  title: string;
  titleVi: string;
  overviewVi: string;
  studyTipVi: string;
  pdfPageRef?: string;
  lessonSections: CollocationLessonSection[];
  exercises: CollocationExercise[];
}

export interface IdiomItem {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  expression: string;
  reading: string;
  literalVi: string;
  meaningVi: string;
  originVi: string;
  example: string;
  exampleVi: string;
  themeVi: string;
  sourceLibrary: string;
  quizPrompt: string;
  quizOptions: string[];
  quizAnswerIndex: number;
}

export interface WritingPromptItem {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  title: string;
  taskTypeVi: string;
  prompt: string;
  promptVi: string;
  minCount: number;
  maxCount: number;
  outlineVi: string[];
  targetExpressions: string[];
  modelAnswer: string;
  modelTranslationVi: string;
  sourceLibrary: string;
}

export interface ListeningExercise {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  title: string;
  topicVi: string;
  durationSec: number;
  voiceStyle: string;
  transcript: string;
  translationVi: string;
  keyVocab: string[];
  questions: {
    questionVi: string;
    options: string[];
    correctIndex: number;
    explanationVi: string;
  }[];
  sourceLibrary?: string;
}

export interface SpeakingPrompt {
  id: string;
  language: LanguageCode;
  level: CefrLevel;
  title: string;
  categoryVi: string;
  prompt: string;
  promptVi: string;
  targetCollocations: string[];
  targetGrammar: string;
  sampleAnswer: string;
  sourceLibrary?: string;
}

export interface SrsCard {
  id: string;
  userId: string;
  itemId: string;
  language: LanguageCode;
  category: 'vocabulary' | 'grammar' | 'collocation' | 'idiom' | 'custom';
  level: CefrLevel;
  front: string;
  back: string;
  example: string;
  easeFactor: number;
  interval: number;
  repetitions: number;
  status: 'new' | 'learning' | 'review' | 'mastered';
  nextReviewDate: string; // YYYY-MM-DD
  lastReviewedDate: string; // '' or YYYY-MM-DD
}

export interface DailyStudyLog {
  userId: string;
  date: string; // YYYY-MM-DD
  language: LanguageCode;
  minutesStudied: number;
  xpEarned: number;
  cardsReviewed: number;
  grammarDone: number;
  vocabDone: number;
  collocationDone: number;
  listeningDone: number;
  speakingDone: number;
  aiChecksDone: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  activeLanguage: LanguageCode;
  nativeLanguage: NativeLanguageCode;
  targetLevel: CefrLevel;
  dailyGoalMinutes: number;
  reminderEnabled: boolean;
  reminderTime: string;
  theme: 'light' | 'dark';
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
  totalXp: number;
  totalMinutes: number;
}

export interface AiMistake {
  original: string;
  correction: string;
  category: 'grammar' | 'vocabulary' | 'collocation' | 'spelling' | 'style';
  explanationVi: string;
}

export interface SuggestedSrsCard {
  front: string;
  back: string;
  example: string;
  category: 'vocabulary' | 'grammar' | 'collocation' | 'idiom';
  level: CefrLevel;
}

export interface AiErrorCheckResult {
  correctedText: string;
  naturalUpgrade: string;
  estimatedLevel: CefrLevel;
  overallScore: number;
  summaryVi: string;
  mistakes: AiMistake[];
  suggestedCards: SuggestedSrsCard[];
  transcript?: string;
  pronunciationTipsVi?: string[];
}

export interface WritingRubricScores {
  taskAchievement: number;
  coherence: number;
  lexicalResource: number;
  grammarAccuracy: number;
}

export interface WritingEvaluationResult extends AiErrorCheckResult {
  rubric: WritingRubricScores;
  strengthsVi: string[];
  nextStepVi: string;
}

export interface AiCorrectionHistoryItem {
  id: string;
  userId: string;
  language: LanguageCode;
  sourceType: 'writing' | 'speaking';
  originalText: string;
  correctedText: string;
  errorCount: number;
  estimatedLevel: CefrLevel;
  summary: string;
  createdAtMs?: number;
}

export type ActivityMetricKey =
  | 'grammarDone'
  | 'vocabDone'
  | 'collocationDone'
  | 'listeningDone'
  | 'speakingDone'
  | 'aiChecksDone'
  | 'cardsReviewed';

export interface AlphabetCharacter {
  char: string;
  upper?: string;
  reading: string;
  ipa: string;
  ipaUk?: string;
  ipaUs?: string;
  hintVi: string;
  example: string;
  exampleReading: string;
  exampleMeaningVi: string;
  speakText?: string;
}

export interface AlphabetSection {
  id: string;
  label: string;
  descriptionVi: string;
  columns?: number;
  items: AlphabetCharacter[];
}

export interface AlphabetCurriculum {
  language: LanguageCode;
  titleVi: string;
  subtitleVi: string;
  sourceLibrary: string;
  sections: AlphabetSection[];
}

export interface VideoKaraokeWord {
  word: string;
  phonetic: string;
  meaning: string;
}

export interface VideoKaraokeKeyVocab {
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
}

export interface VideoKaraokeSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  phonetic: string;
  translation: string;
  words: VideoKaraokeWord[];
}

export interface VideoKaraokeResult {
  title: string;
  detectedLanguage: string;
  phoneticSystem: string;
  summary: string;
  segments: VideoKaraokeSegment[];
  keyVocab: VideoKaraokeKeyVocab[];
}

export interface SavedVideoTranscript extends VideoKaraokeResult {
  id: string;
  userId: string;
  fileName: string;
  mediaKind: 'video' | 'audio';
  durationSec: number;
  targetLanguage: LanguageCode;
  nativeLanguage: NativeLanguageCode;
  createdAtMs: number;
}

// ============================================================================
// EBOOK AI STUDIO — Full-Book Scanner, Verbatim Lesson + Interactive Exercises
// ============================================================================

export type EbookExerciseType = 'mcq' | 'fill-blank' | 'matching' | 'rewrite';

export interface EbookLessonSection {
  id: string;
  heading: string;
  originalText: string;
  aiExplanationVi: string;
  keyPoints: string[];
}

export interface EbookKeyVocab {
  term: string;
  phonetic: string;
  meaningVi: string;
  example: string;
}

export interface EbookMcqItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
}

export interface EbookFillBlankItem {
  id: string;
  before: string;
  after: string;
  answer: string;
  acceptedAnswers: string[];
  hintVi: string;
  explanationVi: string;
}

export interface EbookMatchingPair {
  id: string;
  left: string;
  right: string;
  noteVi: string;
}

export interface EbookRewriteItem {
  id: string;
  prompt: string;
  targetHintVi: string;
  sampleAnswer: string;
  acceptedAnswers: string[];
  explanationVi: string;
}

export interface EbookExerciseBlock {
  id: string;
  type: EbookExerciseType;
  title: string;
  instructionVi: string;
  sourcePage: number;
  wordBank?: string[];
  mcqItems?: EbookMcqItem[];
  fillItems?: EbookFillBlankItem[];
  matchingPairs?: EbookMatchingPair[];
  rewriteItems?: EbookRewriteItem[];
}

export interface EbookUnitProgress {
  mcqAnswers: Record<string, number>;
  fillAnswers: Record<string, string>;
  matchAnswers: Record<string, string>; // pairId -> chosen right text
  rewriteAnswers: Record<string, string>;
  checkedBlocks: Record<string, boolean>;
  correctCount: number;
  totalCount: number;
}

export interface EbookUnitDoc {
  id: string;
  userId: string;
  ebookId: string;
  orderIndex: number;
  pageStart: number;
  pageEnd: number;
  title: string;
  titleVi: string;
  aiSummaryVi: string;
  lessonSections: EbookLessonSection[];
  keyVocab: EbookKeyVocab[];
  exercises: EbookExerciseBlock[];
  progress: EbookUnitProgress;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type EbookScanStatus = 'scanning' | 'paused' | 'completed' | 'error';

export interface EbookDocument {
  id: string;
  userId: string;
  title: string;
  fileName: string;
  language: LanguageCode;
  nativeLanguage: NativeLanguageCode;
  totalPages: number;
  scannedPages: number;
  lastScannedPage: number;
  unitCount: number;
  exerciseCount: number;
  completedExercises: number;
  status: EbookScanStatus;
  summary: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

