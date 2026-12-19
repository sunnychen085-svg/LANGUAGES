import type {
  CefrLevel,
  LanguageCode,
  LanguageConfig,
  LevelBand,
  NativeLanguageCode,
} from '../types/learning';

export interface NativeLanguageOption {
  code: NativeLanguageCode;
  nameVi: string;
  nativeName: string;
  shortCode: string;
  englishName: string;
}

export const NATIVE_LANGUAGES: NativeLanguageOption[] = [
  { code: 'vi', nameVi: 'Tiếng Việt', nativeName: 'Tiếng Việt', shortCode: 'VI', englishName: 'Vietnamese' },
  { code: 'en', nameVi: 'Tiếng Anh', nativeName: 'English', shortCode: 'EN', englishName: 'English' },
  { code: 'zh', nameVi: 'Tiếng Trung', nativeName: '中文', shortCode: 'ZH', englishName: 'Simplified Chinese' },
  { code: 'yue', nameVi: 'Tiếng Quảng Đông', nativeName: '廣東話', shortCode: 'YUE', englishName: 'Cantonese (Traditional Chinese)' },
  { code: 'ru', nameVi: 'Tiếng Nga', nativeName: 'Русский', shortCode: 'RU', englishName: 'Russian' },
  { code: 'ja', nameVi: 'Tiếng Nhật', nativeName: '日本語', shortCode: 'JA', englishName: 'Japanese' },
  { code: 'fr', nameVi: 'Tiếng Pháp', nativeName: 'Français', shortCode: 'FR', englishName: 'French' },
  { code: 'de', nameVi: 'Tiếng Đức', nativeName: 'Deutsch', shortCode: 'DE', englishName: 'German' },
  { code: 'ko', nameVi: 'Tiếng Hàn', nativeName: '한국어', shortCode: 'KO', englishName: 'Korean' },
  { code: 'es', nameVi: 'Tiếng Tây Ban Nha', nativeName: 'Español', shortCode: 'ES', englishName: 'Spanish' },
];

export interface CatAvatarOption {
  id: string;
  name: string;
  tagline: string;
  url: string;
}

export const CAT_AVATARS: CatAvatarOption[] = [
  {
    id: 'ginger_glasses',
    name: 'Mèo Cam Kính Tròn',
    tagline: 'Chăm đọc sách & thích ngữ pháp',
    url: '/src/assets/images/cat_avatar_ginger_glasses_1797402313050.jpg',
  },
  {
    id: 'calico_beret',
    name: 'Mèo Tam Thể Mũ Nồi',
    tagline: 'Nghệ sĩ lãng mạn mê từ vựng',
    url: '/src/assets/images/cat_avatar_calico_beret_1797402310854.jpg',
  },
  {
    id: 'tuxedo_book',
    name: 'Mèo Tuxedo Ghi Chép',
    tagline: 'Bậc thầy sổ tay & flashcard',
    url: '/src/assets/images/cat_avatar_tuxedo_book_1797402312632.jpg',
  },
  {
    id: 'white_ribbon',
    name: 'Mèo Trắng Nơ Hồng',
    tagline: 'Dịu dàng & kiên trì giữ chuỗi',
    url: '/src/assets/images/cat_avatar_white_ribbon_1797402316973.jpg',
  },
  {
    id: 'siamese_music',
    name: 'Mèo Xiêm Tai Nghe',
    tagline: 'Tín đồ karaoke & luyện nghe',
    url: '/src/assets/images/cat_avatar_siamese_music_1797402311847.jpg',
  },
  {
    id: 'matcha_tea',
    name: 'Mèo Mướp Trà Matcha',
    tagline: 'Thư thái học mỗi sáng sớm',
    url: '/src/assets/images/cat_avatar_matcha_tea_1797402313437.jpg',
  },
  {
    id: 'scholar_cat',
    name: 'Mèo Học Giả',
    tagline: 'Đồng hành sửa lỗi cùng AI',
    url: '/src/assets/images/cat_mascot_scholar_1797397957867.jpg',
  },
  {
    id: 'listening_cat',
    name: 'Mèo Đeo Tai Nghe',
    tagline: 'Chuyên gia luyện phát âm',
    url: '/src/assets/images/cat_mascot_listening_1797397964171.jpg',
  },
];

export const DEFAULT_CAT_AVATAR_URL = CAT_AVATARS[0].url;

export const LANGUAGES: LanguageConfig[] = [
  {
    code: 'en',
    nameVi: 'Tiếng Anh',
    nativeName: 'English (UK & US)',
    shortCode: 'EN',
    bcp47: 'en-US',
    status: 'active',
    summaryVi: 'Giáo trình mở A1–C2: Bảng 44 âm IPA (Anh-Anh & Anh-Mỹ), Ngữ pháp, Từ vựng Oxford/NGSL có IPA UK/US, Flashcard, Collocations in Use, Idioms, Viết & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'collocation',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Bảng IPA (UK / US)',
      collocation: 'Collocations in Use',
      idioms: 'Idioms & Phrasal',
      writing: 'Writing Studio',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: [
      'Cambridge English Collocations in Use (Intermediate & Advanced)',
      'Cambridge / Oxford IPA (RP UK & GenAm US)',
      'British Council LearnEnglish',
      'NGSL / NAWL',
      'Oxford 3000/5000',
    ],
    writingUnit: 'words',
  },
  {
    code: 'zh',
    nameVi: 'Tiếng Trung',
    nativeName: '中文 (普通话)',
    shortCode: 'ZH',
    bcp47: 'zh-CN',
    status: 'active',
    summaryVi: 'Giáo trình HSK 1–6: Pinyin & Bộ thủ, Ngữ pháp HSK, Từ vựng CC-CEDICT, Flashcard, Thành ngữ (成语), Viết, Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Pinyin & Bộ thủ',
      grammar: 'Ngữ pháp HSK',
      vocabulary: 'Từ vựng & Hán tự',
      idioms: 'Thành ngữ (成语)',
      writing: 'Luyện Viết (写作)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ['Chinese Grammar Wiki', 'CC-CEDICT', 'HSK 3.0 Open Syllabus', 'Open Chengyu DB', 'Tatoeba'],
    writingUnit: 'chars',
  },
  {
    code: 'yue',
    nameVi: 'Tiếng Quảng Đông',
    nativeName: '廣東話 (粵語)',
    shortCode: 'YUE',
    bcp47: 'zh-HK',
    status: 'active',
    summaryVi: 'Giáo trình Việt ngữ Quảng Đông (Hồng Kông / Quảng Châu): Hệ thống Jyutping & 6 thanh điệu, Ngữ pháp khẩu ngữ 粵語, Từ vựng phồn thể Words.hk, Thành ngữ tục ngữ & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Jyutping & 6 Thanh',
      grammar: 'Ngữ pháp Quảng Đông',
      vocabulary: 'Từ vựng 粵語',
      idioms: 'Tục ngữ (粵語俗語)',
      writing: 'Luyện Viết (粵文)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ['Words.hk (粵典 Open Cantonese)', 'CantoDict', 'LSHK Jyutping Standard', 'HKBU Cantonese Corpus'],
    writingUnit: 'chars',
  },
  {
    code: 'de',
    nameVi: 'Tiếng Đức',
    nativeName: 'Deutsch',
    shortCode: 'DE',
    bcp47: 'de-DE',
    status: 'active',
    summaryVi: 'Giáo trình chuẩn Goethe-Zertifikat A1–C2: Bảng chữ & Umlaut (ä, ö, ü, ß), Ngữ pháp 4 Cách & Giống (der/die/das), Từ vựng DWDS có IPA, Nomen-Verb Collocations, Redewendungen & Luyện viết.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'collocation',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Bảng chữ & Umlaut',
      grammar: 'Ngữ pháp Goethe',
      vocabulary: 'Từ vựng Deutsch (IPA)',
      collocation: 'Nomen-Verb Collo',
      idioms: 'Redewendungen',
      writing: 'Schreiben (Viết)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ['Goethe-Institut Wortliste A1–C2', 'DWDS Core German Corpus', 'Deutsche Welle Nicos Weg', 'Tatoeba'],
    writingUnit: 'words',
  },
  {
    code: 'fr',
    nameVi: 'Tiếng Pháp',
    nativeName: 'Français',
    shortCode: 'FR',
    bcp47: 'fr-FR',
    status: 'active',
    summaryVi: 'Giáo trình DELF/DALF & COERLL: Phát âm, Dấu phụ & Nối âm (Liaison), Ngữ pháp Tex’s French, Từ vựng IPA Lexique3, Flashcard, Collocation, Expressions, Rédaction & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'collocation',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Phát âm & Dấu phụ',
      grammar: 'Ngữ pháp DELF/DALF',
      collocation: 'Collocations FR',
      idioms: 'Expressions FR',
      writing: 'Rédaction (Viết)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ["COERLL Tex's French Grammar", 'Français Interactif OER', 'DELF/DALF Open Syllabus', 'Lexique3 / Tatoeba'],
    writingUnit: 'words',
  },
  {
    code: 'ru',
    nameVi: 'Tiếng Nga',
    nativeName: 'Русский',
    shortCode: 'RU',
    bcp47: 'ru-RU',
    status: 'active',
    summaryVi: 'Giáo trình TORFL/Mezhdu Nami: 33 chữ cái Cyrillic, Ngữ pháp 6 Cách, Từ vựng, Flashcard, Thành ngữ Nga, Viết & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Bảng chữ Cyrillic',
      grammar: 'Ngữ pháp 6 Cách',
      vocabulary: 'Từ vựng TORFL',
      idioms: 'Thành ngữ (Фразеол.)',
      writing: 'Luyện Viết (Письмо)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ['Mezhdu Nami OER', 'OpenRussian', 'TORFL / ТРКИ Syllabus', 'Russian National Corpus'],
    writingUnit: 'words',
  },
  {
    code: 'ja',
    nameVi: 'Tiếng Nhật',
    nativeName: '日本語',
    shortCode: 'JA',
    bcp47: 'ja-JP',
    status: 'active',
    summaryVi: 'Giáo trình JLPT N5–N1: Hiragana & Katakana, Ngữ pháp Tae Kim, Từ vựng JMdict, Flashcard, Quán dụng ngữ, Viết & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Hiragana & Katakana',
      grammar: 'Ngữ pháp JLPT',
      idioms: 'Quán dụng ngữ (慣用句)',
      writing: 'Luyện Viết (作文)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ["Tae Kim's Grammar Guide", 'JMdict / EDICT', 'JLPT Open Wordlist', 'Tatoeba'],
    writingUnit: 'chars',
  },
  {
    code: 'ko',
    nameVi: 'Tiếng Hàn',
    nativeName: '한국어',
    shortCode: 'KO',
    bcp47: 'ko-KR',
    status: 'active',
    summaryVi: 'Giáo trình TOPIK: Bảng chữ Hangul, Ngữ pháp, Từ vựng TOPIK, Flashcard, Quán dụng ngữ, Viết & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'alphabet',
      'grammar',
      'vocabulary',
      'flashcards',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      alphabet: 'Bảng chữ Hangul',
      grammar: 'Ngữ pháp TOPIK',
      idioms: 'Thành ngữ (관용표현)',
      writing: 'Luyện Viết (쓰기)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ['Open Korean Grammar', 'TOPIK Public Wordlist', 'K-Dictionary OER', 'Tatoeba'],
    writingUnit: 'chars',
  },
  {
    code: 'es',
    nameVi: 'Tiếng Tây Ban Nha',
    nativeName: 'Español',
    shortCode: 'ES',
    bcp47: 'es-ES',
    status: 'active',
    summaryVi: 'Giáo trình DELE/OpenStax: Ngữ pháp, Từ vựng, Flashcard, Collocation, Modismos, Viết & Video Karaoke AI.',
    modules: [
      'overview',
      'ebook-studio',
      'grammar',
      'vocabulary',
      'flashcards',
      'collocation',
      'idioms',
      'writing',
      'listening',
      'video-karaoke',
      'speaking',
      'ai-checker',
      'analytics',
    ],
    tabLabels: {
      idioms: 'Modismos ES',
      writing: 'Escritura (Viết)',
      'video-karaoke': 'Video Karaoke AI',
    },
    oerLibraries: ['Open Textbook Library (Spanish OER)', 'Instituto Cervantes DELE', 'Tatoeba'],
    writingUnit: 'words',
  },
];

export const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const CEFR_BAND_META: Record<
  LevelBand,
  { label: string; range: string; levels: CefrLevel[] }
> = {
  ALL: { label: 'Tất cả', range: 'A1–C2', levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
  A: { label: 'Cấp độ A', range: 'A1–A2 · Sơ cấp', levels: ['A1', 'A2'] },
  B: { label: 'Cấp độ B', range: 'B1–B2 · Trung cấp', levels: ['B1', 'B2'] },
  C: { label: 'Cấp độ C', range: 'C1–C2 · Cao cấp', levels: ['C1', 'C2'] },
};

export const LEVEL_DESCRIPTIONS: Record<CefrLevel, string> = {
  A1: 'Sơ cấp 1 · Nền tảng',
  A2: 'Sơ cấp 2 · Giao tiếp cơ bản',
  B1: 'Trung cấp 1 · Độc lập',
  B2: 'Trung cấp 2 · Lưu loát công việc',
  C1: 'Cao cấp 1 · Chuyên sâu học thuật',
  C2: 'Cao cấp 2 · Thành thạo bản xứ',
};

export interface LanguageFrameworkMeta {
  name: string;
  rangeAll: string;
  phoneticLabel: string;
  bands: Record<LevelBand, { label: string; range: string }>;
  levels: Record<CefrLevel, string>;
}

export const LANGUAGE_FRAMEWORKS: Record<LanguageCode, LanguageFrameworkMeta> = {
  en: {
    name: 'CEFR',
    rangeAll: 'A1–C2',
    phoneticLabel: 'IPA (UK / US)',
    bands: {
      ALL: { label: 'Tất cả', range: 'A1–C2' },
      A: { label: 'Sơ cấp A', range: 'A1–A2' },
      B: { label: 'Trung cấp B', range: 'B1–B2' },
      C: { label: 'Cao cấp C', range: 'C1–C2' },
    },
    levels: { A1: 'A1', A2: 'A2', B1: 'B1', B2: 'B2', C1: 'C1', C2: 'C2' },
  },
  zh: {
    name: 'HSK',
    rangeAll: 'HSK 1–6',
    phoneticLabel: 'Pinyin',
    bands: {
      ALL: { label: 'Tất cả', range: 'HSK 1–6' },
      A: { label: 'HSK 1–2', range: 'HSK 1–2' },
      B: { label: 'HSK 3–4', range: 'HSK 3–4' },
      C: { label: 'HSK 5–6', range: 'HSK 5–6' },
    },
    levels: { A1: 'HSK 1', A2: 'HSK 2', B1: 'HSK 3', B2: 'HSK 4', C1: 'HSK 5', C2: 'HSK 6' },
  },
  yue: {
    name: '粵語 / LSHK',
    rangeAll: 'Cấp 1–6',
    phoneticLabel: 'Jyutping',
    bands: {
      ALL: { label: 'Tất cả', range: 'Cấp 1–6' },
      A: { label: 'Sơ cấp (1–2)', range: 'Cấp 1–2' },
      B: { label: 'Trung cấp (3–4)', range: 'Cấp 3–4' },
      C: { label: 'Cao cấp (5–6)', range: 'Cấp 5–6' },
    },
    levels: { A1: 'Cấp 1', A2: 'Cấp 2', B1: 'Cấp 3', B2: 'Cấp 4', C1: 'Cấp 5', C2: 'Cấp 6' },
  },
  de: {
    name: 'Goethe / CEFR',
    rangeAll: 'A1–C2',
    phoneticLabel: 'IPA',
    bands: {
      ALL: { label: 'Tất cả', range: 'A1–C2' },
      A: { label: 'Goethe A', range: 'A1–A2' },
      B: { label: 'Goethe B', range: 'B1–B2' },
      C: { label: 'Goethe C', range: 'C1–C2' },
    },
    levels: { A1: 'A1', A2: 'A2', B1: 'B1', B2: 'B2', C1: 'C1', C2: 'C2' },
  },
  fr: {
    name: 'DELF / DALF',
    rangeAll: 'DELF A1–DALF C2',
    phoneticLabel: 'IPA',
    bands: {
      ALL: { label: 'Tất cả', range: 'DELF–DALF' },
      A: { label: 'DELF A', range: 'A1–A2' },
      B: { label: 'DELF B', range: 'B1–B2' },
      C: { label: 'DALF C', range: 'C1–C2' },
    },
    levels: {
      A1: 'DELF A1',
      A2: 'DELF A2',
      B1: 'DELF B1',
      B2: 'DELF B2',
      C1: 'DALF C1',
      C2: 'DALF C2',
    },
  },
  ru: {
    name: 'ТРКИ / TORFL',
    rangeAll: 'ТЭУ–ТРКИ 4',
    phoneticLabel: 'Trọng âm / IPA',
    bands: {
      ALL: { label: 'Tất cả', range: 'ТЭУ–ТРКИ 4' },
      A: { label: 'ТЭУ–ТБУ', range: 'ТЭУ–ТБУ' },
      B: { label: 'ТРКИ 1–2', range: 'ТРКИ 1–2' },
      C: { label: 'ТРКИ 3–4', range: 'ТРКИ 3–4' },
    },
    levels: { A1: 'ТЭУ', A2: 'ТБУ', B1: 'ТРКИ-1', B2: 'ТРКИ-2', C1: 'ТРКИ-3', C2: 'ТРКИ-4' },
  },
  ja: {
    name: 'JLPT',
    rangeAll: 'N5–N1',
    phoneticLabel: 'Furigana / Romaji',
    bands: {
      ALL: { label: 'Tất cả', range: 'N5–N1+' },
      A: { label: 'JLPT N5–N4', range: 'N5–N4' },
      B: { label: 'JLPT N3–N2', range: 'N3–N2' },
      C: { label: 'JLPT N1', range: 'N1–N1+' },
    },
    levels: { A1: 'N5', A2: 'N4', B1: 'N3', B2: 'N2', C1: 'N1', C2: 'N1+' },
  },
  ko: {
    name: 'TOPIK',
    rangeAll: 'TOPIK 1–6',
    phoneticLabel: 'Hangul / Romaja',
    bands: {
      ALL: { label: 'Tất cả', range: 'TOPIK 1–6' },
      A: { label: 'TOPIK I (1–2)', range: 'TOPIK 1–2' },
      B: { label: 'TOPIK II (3–4)', range: 'TOPIK 3–4' },
      C: { label: 'TOPIK II (5–6)', range: 'TOPIK 5–6' },
    },
    levels: {
      A1: 'TOPIK 1',
      A2: 'TOPIK 2',
      B1: 'TOPIK 3',
      B2: 'TOPIK 4',
      C1: 'TOPIK 5',
      C2: 'TOPIK 6',
    },
  },
  es: {
    name: 'DELE',
    rangeAll: 'DELE A1–C2',
    phoneticLabel: 'IPA',
    bands: {
      ALL: { label: 'Tất cả', range: 'DELE A1–C2' },
      A: { label: 'DELE A', range: 'A1–A2' },
      B: { label: 'DELE B', range: 'B1–B2' },
      C: { label: 'DELE C', range: 'C1–C2' },
    },
    levels: {
      A1: 'DELE A1',
      A2: 'DELE A2',
      B1: 'DELE B1',
      B2: 'DELE B2',
      C1: 'DELE C1',
      C2: 'DELE C2',
    },
  },
};

export function getLanguageFramework(lang: LanguageCode): LanguageFrameworkMeta {
  return LANGUAGE_FRAMEWORKS[lang] ?? LANGUAGE_FRAMEWORKS.en;
}

export function formatLevelLabel(lang: LanguageCode, level: CefrLevel): string {
  return getLanguageFramework(lang).levels[level] ?? level;
}

export function matchesLevelFilter(
  itemLevel: CefrLevel,
  band: LevelBand,
  exactLevel: CefrLevel | 'ALL'
): boolean {
  if (exactLevel !== 'ALL') {
    return itemLevel === exactLevel;
  }
  if (band === 'ALL') return true;
  return itemLevel.startsWith(band);
}
