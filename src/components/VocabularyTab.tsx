import { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  Download,
  Globe2,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useLearning } from '../context/LearningContext';
import { VOCABULARY_ITEMS } from '../data/englishCurriculum';
import {
  CEFR_LEVELS,
  formatLevelLabel,
  getLanguageFramework,
  LANGUAGES,
  matchesLevelFilter,
} from '../data/languages';
import { getSourcesForLanguage, VOCAB_TOPIC_OPTIONS } from '../data/vocabSources';
import { getEnglishDualIpa } from '../data/yueDeFrCurriculum';
import { playTextAudio } from '../lib/audio';
import { sanitizeId } from '../lib/dates';
import type { CefrLevel, EnglishAccent, LevelBand, VocabularyItem } from '../types/learning';
import { LevelFilterBar } from './LevelFilterBar';

const QUICK_COUNTS = [5, 10, 20, 30, 50];

export function VocabularyTab() {
  const {
    profile,
    srsCards,
    importedVocab,
    addSrsCard,
    addSrsCardsBatch,
    addImportedVocab,
    clearImportedVocab,
    recordActivity,
    notify,
  } = useLearning();

  const [band, setBand] = useState<LevelBand>('ALL');
  const [exactLevel, setExactLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [showImporter, setShowImporter] = useState(false);

  // World Lexicon Importer State
  const availableSources = useMemo(
    () => getSourcesForLanguage(profile.activeLanguage),
    [profile.activeLanguage]
  );
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    availableSources[0]?.id || 'oxford_3000'
  );
  const [importCountInput, setImportCountInput] = useState<string>('10');
  const [importLevel, setImportLevel] = useState<CefrLevel | 'ALL'>('ALL');
  const [importTopic, setImportTopic] = useState<string>(VOCAB_TOPIC_OPTIONS[0]);
  const [autoAddSrs, setAutoAddSrs] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [lastBatchIds, setLastBatchIds] = useState<string[]>([]);

  // Single custom word form
  const [customWord, setCustomWord] = useState('');
  const [customMeaning, setCustomMeaning] = useState('');
  const [customExample, setCustomExample] = useState('');
  const [customLevel, setCustomLevel] = useState<CefrLevel>(profile.targetLevel);

  useEffect(() => {
    if (availableSources.length > 0 && !availableSources.some((s) => s.id === selectedSourceId)) {
      setSelectedSourceId(availableSources[0].id);
    }
    setSourceFilter('ALL');
    setLastBatchIds([]);
  }, [availableSources, selectedSourceId, profile.activeLanguage]);

  const activeLang = LANGUAGES.find((l) => l.code === profile.activeLanguage) ?? LANGUAGES[0];
  const framework = getLanguageFramework(activeLang.code);
  const selectedSource =
    availableSources.find((s) => s.id === selectedSourceId) ?? availableSources[0];

  const savedCardMap = useMemo(() => {
    const map = new Map<string, string>();
    srsCards.forEach((c) => map.set(c.itemId, c.status));
    return map;
  }, [srsCards]);

  // Combine imported world-lexicon words + built-in preloaded world bank
  const allLangItems = useMemo(() => {
    const importedForLang = importedVocab.filter((v) => v.language === profile.activeLanguage);
    const builtInForLang = VOCABULARY_ITEMS.filter((v) => v.language === profile.activeLanguage);
    const seen = new Set<string>();
    const combined: VocabularyItem[] = [];
    for (const item of [...importedForLang, ...builtInForLang]) {
      const key = item.word.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
    return combined;
  }, [importedVocab, profile.activeLanguage]);

  const importedCountForLang = useMemo(
    () => importedVocab.filter((v) => v.language === profile.activeLanguage).length,
    [importedVocab, profile.activeLanguage]
  );

  const distinctSources = useMemo(() => {
    const set = new Set<string>();
    allLangItems.forEach((item) => {
      if (item.source) set.add(item.source);
    });
    return Array.from(set);
  }, [allLangItems]);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLangItems.filter((v) => {
      if (!matchesLevelFilter(v.level, band, exactLevel)) return false;
      if (sourceFilter === 'BUILTIN' && v.source) return false;
      if (sourceFilter !== 'ALL' && sourceFilter !== 'BUILTIN' && v.source !== sourceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.word.toLowerCase().includes(q) ||
        v.meaningVi.toLowerCase().includes(q) ||
        v.topic.toLowerCase().includes(q) ||
        v.example.toLowerCase().includes(q) ||
        (v.ipa && v.ipa.toLowerCase().includes(q)) ||
        (v.source && v.source.toLowerCase().includes(q))
      );
    });
  }, [allLangItems, band, exactLevel, sourceFilter, search]);

  const parsedCount = Math.max(1, Math.min(50, Math.floor(Number(importCountInput) || 0)));

  const handleImportFromWorldBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSource) return;

    const rawNum = Math.floor(Number(importCountInput));
    if (!Number.isFinite(rawNum) || rawNum < 1 || rawNum > 50) {
      setImportError('Vui lòng nhập số lượng từ hợp lệ từ 1 đến 50.');
      return;
    }

    setImporting(true);
    setImportError(null);

    try {
      const excludeWords = allLangItems.map((v) => v.word);
      const res = await fetch('/api/ai/import-vocabulary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: profile.activeLanguage,
          nativeLanguage: 'vi',
          sourceId: selectedSource.id,
          sourceName: selectedSource.name,
          level: importLevel,
          count: rawNum,
          topic: importTopic,
          excludeWords,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setImportError(json.error || 'Không thể tải từ vựng lúc này.');
        return;
      }

      const rawItems = Array.isArray(json.items) ? json.items : [];
      if (rawItems.length === 0) {
        setImportError('Không nhận được từ mới phù hợp. Vui lòng thử lại hoặc đổi chủ đề.');
        return;
      }

      const formatted: VocabularyItem[] = rawItems.map(
        (entry: Record<string, unknown>, idx: number) => {
          const wordStr = String(entry.word || '').trim();
          const lvl = (CEFR_LEVELS.includes(entry.level as CefrLevel)
            ? entry.level
            : importLevel === 'ALL'
            ? 'B1'
            : importLevel) as CefrLevel;
          return {
            id: sanitizeId(`imp_${profile.activeLanguage}_${selectedSource.id}_${wordStr}_${idx}`),
            language: profile.activeLanguage,
            level: lvl,
            word: wordStr,
            ipa: String(entry.ipa || entry.ipaUk || entry.ipaUs || ''),
            ...(typeof entry.ipaUk === 'string' && entry.ipaUk.trim()
              ? { ipaUk: entry.ipaUk.trim() }
              : {}),
            ...(typeof entry.ipaUs === 'string' && entry.ipaUs.trim()
              ? { ipaUs: entry.ipaUs.trim() }
              : {}),
            partOfSpeech: String(entry.partOfSpeech || 'noun'),
            meaningVi: String(entry.meaningVi || ''),
            definitionEn: String(entry.definitionEn || ''),
            example: String(entry.example || ''),
            exampleVi: String(entry.exampleVi || ''),
            topic: String(entry.topic || 'Từ vựng cốt lõi'),
            synonyms: Array.isArray(entry.synonyms)
              ? entry.synonyms.map((s) => String(s)).slice(0, 4)
              : [],
            source: selectedSource.name,
          };
        }
      );

      addImportedVocab(formatted);
      setLastBatchIds(formatted.map((f) => f.id));

      if (autoAddSrs) {
        await addSrsCardsBatch(
          formatted.map((item) => ({
            itemId: item.id,
            language: item.language,
            category: 'vocabulary',
            level: item.level,
            front: item.ipa ? `${item.word} ${item.ipa}` : item.word,
            back: `(${item.partOfSpeech}) ${item.meaningVi}${item.definitionEn ? ` — ${item.definitionEn}` : ''}`,
            example: item.example,
          }))
        );
      } else {
        notify(`Đã nhập ${formatted.length} từ vựng chuẩn từ ${selectedSource.name}.`);
      }

      await recordActivity({
        metric: 'vocabDone',
        minutes: Math.min(10, Math.max(2, Math.round(formatted.length / 5))),
        xp: Math.min(80, formatted.length * 3),
        language: profile.activeLanguage,
      });

      setSourceFilter(selectedSource.name);
      if (importLevel !== 'ALL') {
        setBand(importLevel.charAt(0) as LevelBand);
        setExactLevel(importLevel);
      } else {
        setBand('ALL');
        setExactLevel('ALL');
      }
    } catch {
      setImportError('Lỗi kết nối tới máy chủ khi tải kho từ vựng. Vui lòng thử lại.');
    } finally {
      setImporting(false);
    }
  };

  const handleSaveVisibleToSrs = async () => {
    const unsaved = items.filter((item) => !savedCardMap.has(item.id)).slice(0, 50);
    if (unsaved.length === 0) {
      notify('Tất cả từ đang hiển thị đã có trong Spaced Repetition.');
      return;
    }
    await addSrsCardsBatch(
      unsaved.map((item) => ({
        itemId: item.id,
        language: item.language,
        category: 'vocabulary',
        level: item.level,
        front: item.ipa ? `${item.word} ${item.ipa}` : item.word,
        back: `(${item.partOfSpeech}) ${item.meaningVi}${item.definitionEn ? ` — ${item.definitionEn}` : ''}`,
        example: item.example,
      }))
    );
  };

  const handlePlay = async (id: string, text: string, accent?: EnglishAccent) => {
    setPlayingId(id);
    await playTextAudio(text, profile.activeLanguage, {
      accent,
      onEnded: () => setPlayingId(null),
    });
  };

  const handleAddVocabToSrs = async (item: VocabularyItem) => {
    const added = await addSrsCard({
      itemId: item.id,
      language: item.language,
      category: 'vocabulary',
      level: item.level,
      front: item.ipa ? `${item.word} ${item.ipa}` : item.word,
      back: `(${item.partOfSpeech}) ${item.meaningVi}${item.definitionEn ? ` — ${item.definitionEn}` : ''}`,
      example: item.example,
    });
    if (added) {
      await recordActivity({
        metric: 'vocabDone',
        minutes: 1,
        xp: 10,
        language: item.language,
      });
    }
  };

  const handleCreateCustomWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customWord.trim() || !customMeaning.trim()) return;
    const itemId = sanitizeId(`custom_voc_${profile.activeLanguage}_${customWord}_${Date.now()}`);
    const newItem: VocabularyItem = {
      id: itemId,
      language: profile.activeLanguage,
      level: customLevel,
      word: customWord.trim(),
      ipa: '',
      partOfSpeech: 'custom',
      meaningVi: customMeaning.trim(),
      definitionEn: '',
      example: customExample.trim(),
      exampleVi: '',
      topic: 'Từ tự thêm',
      synonyms: [],
      source: 'Từ cá nhân',
    };
    addImportedVocab([newItem]);
    const added = await addSrsCard({
      itemId,
      language: profile.activeLanguage,
      category: 'vocabulary',
      level: customLevel,
      front: customWord.trim(),
      back: customMeaning.trim(),
      example: customExample.trim(),
    });
    if (added) {
      await recordActivity({
        metric: 'vocabDone',
        minutes: 1,
        xp: 10,
        language: profile.activeLanguage,
      });
      setCustomWord('');
      setCustomMeaning('');
      setCustomExample('');
      setShowCustomForm(false);
    }
  };

  const statusLabel = (status?: string) => {
    if (status === 'mastered') return 'Đã thuộc';
    if (status === 'review') return 'Đang ôn định kỳ';
    if (status === 'learning' || status === 'new') return 'Trong SRS';
    return null;
  };

  const unsavedVisibleCount = useMemo(
    () => items.filter((item) => !savedCardMap.has(item.id)).length,
    [items, savedCardMap]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            Kho Từ vựng ({activeLang.nameVi})
          </h1>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Tích hợp sẵn từ vựng chuẩn {framework.name} ({framework.rangeAll}) kèm {framework.phoneticLabel} từ {activeLang.oerLibraries.slice(0, 3).join(', ')} — bạn cũng có thể tải thêm 1–50 từ mới bất cứ lúc nào.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              showImporter
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200'
                : 'border-rose-500 bg-rose-500 text-white hover:bg-rose-600'
            }`}
          >
            <Globe2 className="w-4 h-4" />
            <span>{showImporter ? 'Thu gọn bộ tải từ' : 'Tải thêm từ kho quốc tế (1–50 từ)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors whitespace-nowrap shrink-0"
          >
            {showCustomForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>Tự thêm 1 từ</span>
          </button>
        </div>
      </div>

      {/* World Lexicon Bulk Importer Studio */}
      {showImporter && selectedSource && (
        <form
          onSubmit={handleImportFromWorldBank}
          className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#F5E9EE] dark:border-[#262036]">
            <div className="space-y-1">
              <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Tải thêm từ vựng từ các kho chuẩn quốc tế
              </h2>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                {selectedSource.organization} · {selectedSource.sizeLabel} — {selectedSource.descriptionVi}
              </p>
            </div>
            {importedCountForLang > 0 && (
              <button
                type="button"
                onClick={() => clearImportedVocab(profile.activeLanguage)}
                className="inline-flex items-center gap-1 text-xs text-[#8A7280] hover:text-red-600 dark:hover:text-red-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="tabular-nums">Xóa {importedCountForLang} từ vừa tải thêm</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            {/* Source Lexicon */}
            <div className="lg:col-span-4 space-y-1.5">
              <label
                htmlFor="vocab-source-select"
                className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] block"
              >
                Kho từ vựng chuẩn thế giới
              </label>
              <select
                id="vocab-source-select"
                value={selectedSource.id}
                onChange={(e) => setSelectedSourceId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
              >
                {availableSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.name} — {src.sizeLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Custom Word Quantity Input */}
            <div className="lg:col-span-3 space-y-1.5">
              <label
                htmlFor="vocab-import-count"
                className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] block"
              >
                Số lượng từ muốn tải (1–50)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="vocab-import-count"
                  type="number"
                  min={1}
                  max={50}
                  step={1}
                  value={importCountInput}
                  onChange={(e) => setImportCountInput(e.target.value)}
                  className="w-24 px-3 py-2 text-sm font-mono font-semibold tabular-nums rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
                />
                <div className="flex items-center gap-1 flex-wrap">
                  {QUICK_COUNTS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setImportCountInput(String(n))}
                      className={`px-2 py-1 text-xs font-mono rounded-lg border transition-colors tabular-nums ${
                        Number(importCountInput) === n
                          ? 'border-rose-500 bg-rose-500 text-white'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:border-rose-300 dark:hover:border-rose-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Language Framework Level */}
            <div className="lg:col-span-2 space-y-1.5">
              <label
                htmlFor="vocab-import-level"
                className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] block"
              >
                Cấp độ {framework.name}
              </label>
              <select
                id="vocab-import-level"
                value={importLevel}
                onChange={(e) => setImportLevel(e.target.value as CefrLevel | 'ALL')}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
              >
                <option value="ALL">Tất cả ({framework.rangeAll})</option>
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {formatLevelLabel(activeLang.code, lvl)}
                  </option>
                ))}
              </select>
            </div>

            {/* Topic */}
            <div className="lg:col-span-3 space-y-1.5">
              <label
                htmlFor="vocab-import-topic"
                className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] block"
              >
                Chủ đề ưu tiên
              </label>
              <select
                id="vocab-import-topic"
                value={importTopic}
                onChange={(e) => setImportTopic(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
              >
                {VOCAB_TOPIC_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoAddSrs}
                onChange={(e) => setAutoAddSrs(e.target.checked)}
                className="rounded border-[#E4CBD5] dark:border-[#3E3554] text-rose-500 focus:ring-rose-500"
              />
              <span>Tự động đưa toàn bộ từ vừa tải vào hàng đợi Spaced Repetition (SRS)</span>
            </label>

            <button
              type="submit"
              disabled={importing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {importing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="tabular-nums">Đang tải {parsedCount} từ từ {selectedSource.name}...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span className="tabular-nums">Tải {parsedCount} từ từ {selectedSource.name}</span>
                </>
              )}
            </button>
          </div>

          {importError && (
            <p className="text-xs text-red-600 dark:text-red-400">{importError}</p>
          )}
        </form>
      )}

      {/* Custom Single Vocabulary Add Drawer */}
      {showCustomForm && (
        <form
          onSubmit={handleCreateCustomWord}
          className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            Lưu 1 từ vựng cá nhân vào Spaced Repetition ({activeLang.nameVi})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={120}
              value={customWord}
              onChange={(e) => setCustomWord(e.target.value)}
              placeholder="Từ vựng / cụm từ..."
              className="px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
            />
            <input
              type="text"
              required
              maxLength={240}
              value={customMeaning}
              onChange={(e) => setCustomMeaning(e.target.value)}
              placeholder="Nghĩa tiếng Việt..."
              className="px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
            />
            <select
              value={customLevel}
              onChange={(e) => setCustomLevel(e.target.value as CefrLevel)}
              aria-label={`Chọn cấp độ ${framework.name}`}
              className="px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
            >
              {CEFR_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {formatLevelLabel(activeLang.code, lvl)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              maxLength={300}
              value={customExample}
              onChange={(e) => setCustomExample(e.target.value)}
              placeholder="Câu ví dụ (không bắt buộc)..."
              className="flex-1 px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:border-rose-500"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium rounded-xl bg-rose-500 text-white hover:bg-rose-600 transition-colors whitespace-nowrap shrink-0"
            >
              Lưu vào thẻ SRS
            </button>
          </div>
        </form>
      )}

      {/* Search + Source Filter + Batch SRS Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm từ, phiên âm, nghĩa, kho nguồn..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] dark:placeholder:text-[#7D6D85] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
            />
          </div>

          {distinctSources.length > 0 && (
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="Lọc theo kho từ vựng"
              className="px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#4A3A44] dark:text-[#E5D7E5] focus:outline-none focus:border-rose-500"
            >
              <option value="ALL">Tất cả kho ({allLangItems.length} từ)</option>
              <option value="BUILTIN">Giáo trình cốt lõi</option>
              {distinctSources.map((src) => (
                <option key={src} value={src}>
                  Kho: {src}
                </option>
              ))}
            </select>
          )}
        </div>

        {unsavedVisibleCount > 0 && (
          <button
            type="button"
            onClick={() => void handleSaveVisibleToSrs()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/15 text-rose-700 dark:text-rose-200 hover:bg-rose-100/70 dark:hover:bg-rose-500/25 transition-colors whitespace-nowrap shrink-0"
          >
            <Layers className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              Thêm tất cả ({Math.min(50, unsavedVisibleCount)} từ) vào SRS
            </span>
          </button>
        )}
      </div>

      <LevelFilterBar
        band={band}
        exactLevel={exactLevel}
        onBandChange={setBand}
        onExactLevelChange={setExactLevel}
        totalCount={items.length}
      />

      {items.length === 0 ? (
        <div className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-medium text-[#2B2129] dark:text-[#F8F3F6]">
            Không tìm thấy từ vựng phù hợp
          </p>
          <p className="text-sm text-[#6E5866] dark:text-[#B5A4B5]">
            Bạn có thể đổi bộ lọc cấp độ hoặc nhấn "Tải thêm từ kho quốc tế" để nhập thêm từ mới cho {activeLang.nameVi}.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const srsStatus = savedCardMap.get(item.id);
            const label = statusLabel(srsStatus);
            const isFreshImport = lastBatchIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-rose-300 dark:hover:border-rose-500/40 transition-colors"
              >
                <div className="space-y-3">
                  {/* Quiet metadata row */}
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                        {formatLevelLabel(item.language, item.level)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.partOfSpeech}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.source || item.topic}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isFreshImport && !label && (
                        <span className="text-rose-600 dark:text-rose-400 font-medium whitespace-nowrap">
                          Mới tải
                        </span>
                      )}
                      {label && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium whitespace-nowrap">
                          {label}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Word + IPA/Pinyin + Audio */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                        {item.word}
                      </h3>
                      {item.language === 'en' ? (
                        (() => {
                          const dual = getEnglishDualIpa(item);
                          return (
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                              {dual.uk && (
                                <span>
                                  <strong className="text-rose-600 dark:text-rose-400 font-semibold">
                                    UK
                                  </strong>{' '}
                                  {dual.uk}
                                </span>
                              )}
                              {dual.us && (
                                <span>
                                  <strong className="text-[#4A3A44] dark:text-[#E5D7E5] font-semibold">
                                    US
                                  </strong>{' '}
                                  {dual.us}
                                </span>
                              )}
                            </div>
                          );
                        })()
                      ) : (
                        item.ipa && (
                          <p className="font-mono text-xs text-[#6E5866] dark:text-[#B5A4B5] mt-0.5">
                            {item.ipa}
                          </p>
                        )
                      )}
                    </div>

                    {item.language === 'en' ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handlePlay(`${item.id}_uk`, item.word, 'en-GB')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                            playingId === `${item.id}_uk`
                              ? 'border-rose-500 text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/20'
                              : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                          }`}
                          aria-label={`Phát âm Anh-Anh (UK) ${item.word}`}
                          title="Nghe giọng Anh-Anh (UK · RP)"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>UK</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePlay(`${item.id}_us`, item.word, 'en-US')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                            playingId === `${item.id}_us`
                              ? 'border-rose-500 text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/20'
                              : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                          }`}
                          aria-label={`Phát âm Anh-Mỹ (US) ${item.word}`}
                          title="Nghe giọng Anh-Mỹ (US · GenAm)"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>US</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handlePlay(item.id, item.word)}
                        className={`p-2 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] transition-colors shrink-0 ${
                          playingId === item.id
                            ? 'text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/20'
                            : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                        }`}
                        aria-label={`Phát âm ${item.word}`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Meaning & Definition */}
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                      {item.meaningVi}
                    </p>
                    {item.definitionEn && (
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                        {item.definitionEn}
                      </p>
                    )}
                  </div>

                  {/* Example */}
                  {item.example && (
                    <div className="pt-3 border-t border-[#F5E9EE] dark:border-[#262036] space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm text-[#4A3A44] dark:text-[#D9CBD9] leading-relaxed">
                          {item.example}
                        </p>
                        {item.language === 'en' ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handlePlay(`${item.id}_ex_uk`, item.example, 'en-GB')}
                              className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]"
                              aria-label="Nghe câu ví dụ giọng Anh-Anh"
                            >
                              UK
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePlay(`${item.id}_ex_us`, item.example, 'en-US')}
                              className="px-1.5 py-0.5 text-[11px] font-mono rounded-md text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300 hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]"
                              aria-label="Nghe câu ví dụ giọng Anh-Mỹ"
                            >
                              US
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handlePlay(`${item.id}_ex`, item.example)}
                            className="p-1 text-[#9E8895] hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                            aria-label="Nghe câu ví dụ"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {item.exampleVi && (
                        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{item.exampleVi}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer action */}
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#F5E9EE] dark:border-[#262036]">
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] truncate">
                    {item.synonyms.length > 0
                      ? `Đồng nghĩa: ${item.synonyms.join(', ')}`
                      : item.topic}
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleAddVocabToSrs(item)}
                    disabled={Boolean(srsStatus)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                      srsStatus
                        ? 'border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 cursor-default'
                        : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31]'
                    }`}
                  >
                    {srsStatus ? (
                      <>
                        <BookmarkCheck className="w-3.5 h-3.5" />
                        <span>Đã thêm SRS</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Thêm vào SRS</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
