import type { LanguageCode } from '../types/learning';

export interface WorldVocabSource {
  id: string;
  name: string;
  organization: string;
  sizeLabel: string;
  descriptionVi: string;
  languages: LanguageCode[];
}

export const WORLD_VOCAB_SOURCES: WorldVocabSource[] = [
  {
    id: 'oxford_3000',
    name: 'Oxford 3000™',
    organization: 'Oxford University Press',
    sizeLabel: '3.000 từ cốt lõi (A1–B2)',
    descriptionVi: 'Danh sách 3.000 từ tiếng Anh quan trọng nhất được tuyển chọn bởi Đại học Oxford.',
    languages: ['en'],
  },
  {
    id: 'oxford_5000',
    name: 'Oxford 5000™',
    organization: 'Oxford University Press',
    sizeLabel: '5.000 từ nâng cao (B2–C1)',
    descriptionVi: 'Mở rộng 2.000 từ học thuật và chuyên sâu tiếp nối Oxford 3000 cho người học trung – cao cấp.',
    languages: ['en'],
  },
  {
    id: 'cambridge_evp',
    name: 'Cambridge EVP (CEFR)',
    organization: 'Cambridge University Press',
    sizeLabel: '15.000+ mục từ A1–C2',
    descriptionVi: 'English Vocabulary Profile ánh xạ chuẩn xác từng nghĩa từ vựng theo 6 bậc CEFR A1 đến C2.',
    languages: ['en'],
  },
  {
    id: 'coca_5000',
    name: 'COCA Top 5000 Corpus',
    organization: 'Corpus of Contemporary American English',
    sizeLabel: 'Ngữ liệu 1 tỷ từ · Top 5.000',
    descriptionVi: 'Kho ngữ liệu tiếng Anh Mỹ đương đại lớn nhất thế giới, lọc theo tần suất xuất hiện thực tế.',
    languages: ['en'],
  },
  {
    id: 'ielts_awl',
    name: 'Academic Word List (AWL / IELTS)',
    organization: 'Victoria University of Wellington',
    sizeLabel: '570 họ từ học thuật',
    descriptionVi: 'Kho từ vựng học thuật kinh điển xuất hiện dày đặc trong IELTS Academic và giáo trình đại học.',
    languages: ['en'],
  },
  {
    id: 'longman_3000',
    name: 'Longman Communication 3000',
    organization: 'Pearson Longman',
    sizeLabel: '3.000 từ phủ 86% giao tiếp',
    descriptionVi: '3.000 từ tần suất cao nhất trong tiếng Anh nói và viết hàng ngày theo Longman Corpus Network.',
    languages: ['en'],
  },
  {
    id: 'ngsl_core',
    name: 'New General Service List (NGSL)',
    organization: 'Browne, Culligan & Phillips',
    sizeLabel: '2.800 từ phủ 92% văn bản',
    descriptionVi: 'Danh sách từ nền tảng hiện đại bao phủ hơn 92% nội dung báo chí, sách và hội thoại phổ thông.',
    languages: ['en'],
  },
  // Chinese world lexicons
  {
    id: 'hsk_official',
    name: 'HSK 1–6 Official Standard',
    organization: 'Hanban / CLEC (Trung Quốc)',
    sizeLabel: '5.000+ từ chuẩn HSK 1–6',
    descriptionVi: 'Kho từ vựng tiếng Trung phổ thông tiêu chuẩn quốc tế tương ứng 6 cấp độ A1–C2.',
    languages: ['zh'],
  },
  {
    id: 'hsk_3_0',
    name: 'HSK 3.0 (Bậc 1–9 Mới nhất)',
    organization: 'Center for Language Education & Cooperation',
    sizeLabel: '11.092 từ chuẩn mới',
    descriptionVi: 'Khung tiêu chuẩn tiếng Trung quốc tế mới nhất bao quát giao tiếp, thương mại và học thuật.',
    languages: ['zh'],
  },
  {
    id: 'bcc_corpus_zh',
    name: 'BCC Chinese Frequency Corpus',
    organization: 'Beijing Language & Culture University',
    sizeLabel: 'Ngữ liệu 15 tỷ chữ Hán',
    descriptionVi: 'Kho ngữ liệu tiếng Trung hiện đại lớn nhất từ Đại học Ngôn ngữ Bắc Kinh.',
    languages: ['zh'],
  },
  // Russian world lexicons
  {
    id: 'torfl_trki',
    name: 'TORFL / ТРКИ Official Standard',
    organization: 'Đại học Tổng hợp Moskva (MSU) & SPbU',
    sizeLabel: '10.000+ từ chuẩn ТРКИ A1–C2',
    descriptionVi: 'Kho từ vựng chuẩn kỳ thi năng lực tiếng Nga quốc tế ТРКИ (A1 đến C2).',
    languages: ['ru'],
  },
  {
    id: 'rnc_frequency',
    name: 'Russian National Corpus (НКРЯ)',
    organization: 'Viện Ngôn ngữ Nga (Viện Hàn lâm Nga)',
    sizeLabel: 'Ngữ liệu 1,5 tỷ từ · Top 5.000',
    descriptionVi: 'Kho ngữ liệu quốc gia Nga lớn nhất thế giới, tuyển chọn từ tần suất thực tế cao nhất.',
    languages: ['ru'],
  },
  // Cantonese world lexicons
  {
    id: 'words_hk_yue',
    name: 'Words.hk (粵典 Open Cantonese)',
    organization: 'Hong Kong Cantonese Dictionary Project',
    sizeLabel: '50.000+ mục từ 粵語 + Jyutping',
    descriptionVi: 'Từ điển tiếng Quảng Đông mở lớn nhất Hồng Kông, đầy đủ chữ phồn thể, Jyutping 6 thanh và khẩu ngữ thực tế.',
    languages: ['yue'],
  },
  {
    id: 'cantodict_hkbu',
    name: 'CantoDict & HKBU Cantonese Corpus',
    organization: 'Hong Kong Baptist University / CantoDict',
    sizeLabel: 'Kho ngữ liệu Quảng Đông chuẩn A1–C2',
    descriptionVi: 'Tuyển chọn từ vựng và cách diễn đạt tiếng Quảng Đông tần suất cao kèm IPA và Jyutping chuẩn LSHK.',
    languages: ['yue'],
  },
  // German world lexicons
  {
    id: 'goethe_wortliste',
    name: 'Goethe-Institut Wortliste (A1–C2)',
    organization: 'Goethe-Institut (Đức)',
    sizeLabel: '8.000+ từ chuẩn Goethe A1–C2',
    descriptionVi: 'Danh mục từ vựng chính thức cho kỳ thi Goethe-Zertifikat, kèm giống danh từ (der/die/das) và IPA chuẩn.',
    languages: ['de'],
  },
  {
    id: 'dwds_core_de',
    name: 'DWDS Core German Corpus',
    organization: 'Berlin-Brandenburgische Akademie der Wissenschaften',
    sizeLabel: 'Ngữ liệu tiếng Đức đương đại · Top 5.000',
    descriptionVi: 'Từ điển số tiếng Đức của Viện Hàn lâm Berlin, lọc từ tần suất cao trong báo chí, đời sống và học thuật.',
    languages: ['de'],
  },
  // Other languages
  {
    id: 'jlpt_core',
    name: 'JLPT Official Core (N5–N1)',
    organization: 'Japan Foundation & JEES',
    sizeLabel: '10.000+ từ chuẩn JLPT',
    descriptionVi: 'Kho từ vựng tiêu chuẩn cho kỳ thi năng lực tiếng Nhật JLPT từ sơ cấp N5 đến cao cấp N1.',
    languages: ['ja'],
  },
  {
    id: 'delf_dalf',
    name: 'DELF / DALF Référentiel',
    organization: 'France Éducation international',
    sizeLabel: 'Chuẩn CEFR A1–C2 Pháp',
    descriptionVi: 'Kho từ vựng tiếng Pháp chuẩn khung tham chiếu châu Âu cho giao tiếp và học thuật.',
    languages: ['fr'],
  },
  {
    id: 'lexique3_fr',
    name: 'Lexique3 & Académie Française Core',
    organization: 'CNRS / Université Paris Descartes',
    sizeLabel: '140.000+ mục từ kèm phiên âm IPA Pháp',
    descriptionVi: 'Kho dữ liệu tần suất và phiên âm IPA tiếng Pháp đương đại được dùng rộng rãi trong ngôn ngữ học.',
    languages: ['fr'],
  },
  {
    id: 'topik_core',
    name: 'TOPIK & NIKL Core',
    organization: 'National Institute of Korean Language',
    sizeLabel: '6.000+ từ chuẩn TOPIK',
    descriptionVi: 'Kho từ vựng tiếng Hàn tiêu chuẩn từ Viện Ngôn ngữ Quốc gia Hàn Quốc cho cấp độ 1–6.',
    languages: ['ko'],
  },
  {
    id: 'cervantes_dele',
    name: 'Instituto Cervantes (DELE)',
    organization: 'Instituto Cervantes',
    sizeLabel: 'Chuẩn CEFR A1–C2 Tây Ban Nha',
    descriptionVi: 'Danh mục từ vựng chuẩn quốc tế của Viện Cervantes theo khung A1 đến C2.',
    languages: ['es'],
  },
];

export const VOCAB_TOPIC_OPTIONS = [
  'Tất cả chủ đề',
  'Giao tiếp hàng ngày',
  'Công việc & Sự nghiệp',
  'Học thuật & Nghiên cứu',
  'Công nghệ & Đổi mới',
  'Kinh tế & Tài chính',
  'Du lịch & Văn hóa',
  'Sức khỏe & Đời sống',
];

export function getSourcesForLanguage(language: LanguageCode): WorldVocabSource[] {
  return WORLD_VOCAB_SOURCES.filter((s) => s.languages.includes(language));
}
