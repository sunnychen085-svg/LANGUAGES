import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  PenLine,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { playTextAudio } from '../lib/audio';
import type {
  CollocationEntry,
  CollocationErrorCorrectionExercise,
  CollocationExercise,
  CollocationFillBlankExercise,
  CollocationMatchingExercise,
  CollocationMcqExercise,
  CollocationUnit,
} from '../types/learning';

interface CollocationExerciseRunnerProps {
  unit: CollocationUnit;
  isUnitCompleted: boolean;
  hasNextUnit: boolean;
  onCompleteUnit: (unit: CollocationUnit, scorePct: number) => void;
  onNextUnit: () => void;
}

interface GeneratedClozeItem {
  id: string;
  entry: CollocationEntry;
  before: string;
  after: string;
  matchedInSentence: string;
  acceptedAnswers: string[];
  firstLetterHint: string;
}

interface GeneratedMeaningPair {
  id: string;
  phrase: string;
  meaningVi: string;
  example: string;
}

const IRREGULAR_VERB_FORMS: Record<string, string[]> = {
  be: ['is', 'are', 'was', 'were', 'been', 'being'],
  bear: ['bears', 'bore', 'borne', 'bearing'],
  become: ['becomes', 'became', 'becoming'],
  begin: ['begins', 'began', 'begun', 'beginning'],
  break: ['breaks', 'broke', 'broken', 'breaking'],
  bring: ['brings', 'brought', 'bringing'],
  build: ['builds', 'built', 'building'],
  buy: ['buys', 'bought', 'buying'],
  cast: ['casts', 'casting'],
  catch: ['catches', 'caught', 'catching'],
  choose: ['chooses', 'chose', 'chosen', 'choosing'],
  come: ['comes', 'came', 'coming'],
  cost: ['costs', 'costing'],
  cut: ['cuts', 'cutting'],
  deal: ['deals', 'dealt', 'dealing'],
  do: ['does', 'did', 'done', 'doing'],
  draw: ['draws', 'drew', 'drawn', 'drawing'],
  drive: ['drives', 'drove', 'driven', 'driving'],
  fall: ['falls', 'fell', 'fallen', 'falling'],
  feel: ['feels', 'felt', 'feeling'],
  fight: ['fights', 'fought', 'fighting'],
  find: ['finds', 'found', 'finding'],
  get: ['gets', 'got', 'gotten', 'getting'],
  give: ['gives', 'gave', 'given', 'giving'],
  go: ['goes', 'went', 'gone', 'going'],
  grow: ['grows', 'grew', 'grown', 'growing'],
  have: ['has', 'had', 'having'],
  hear: ['hears', 'heard', 'hearing'],
  hold: ['holds', 'held', 'holding'],
  keep: ['keeps', 'kept', 'keeping'],
  know: ['knows', 'knew', 'known', 'knowing'],
  lay: ['lays', 'laid', 'laying'],
  lead: ['leads', 'led', 'leading'],
  leave: ['leaves', 'left', 'leaving'],
  lend: ['lends', 'lent', 'lending'],
  let: ['lets', 'letting'],
  lose: ['loses', 'lost', 'losing'],
  make: ['makes', 'made', 'making'],
  meet: ['meets', 'met', 'meeting'],
  pay: ['pays', 'paid', 'paying'],
  put: ['puts', 'putting'],
  read: ['reads', 'reading'],
  rise: ['rises', 'rose', 'risen', 'rising'],
  run: ['runs', 'ran', 'running'],
  say: ['says', 'said', 'saying'],
  see: ['sees', 'saw', 'seen', 'seeing'],
  seek: ['seeks', 'sought', 'seeking'],
  sell: ['sells', 'sold', 'selling'],
  send: ['sends', 'sent', 'sending'],
  set: ['sets', 'setting'],
  shed: ['sheds', 'shedding'],
  show: ['shows', 'showed', 'shown', 'showing'],
  speak: ['speaks', 'spoke', 'spoken', 'speaking'],
  spend: ['spends', 'spent', 'spending'],
  stand: ['stands', 'stood', 'standing'],
  strike: ['strikes', 'struck', 'striking'],
  take: ['takes', 'took', 'taken', 'taking'],
  teach: ['teaches', 'taught', 'teaching'],
  tell: ['tells', 'told', 'telling'],
  think: ['thinks', 'thought', 'thinking'],
  throw: ['throws', 'threw', 'thrown', 'throwing'],
  understand: ['understands', 'understood', 'understanding'],
  wear: ['wears', 'wore', 'worn', 'wearing'],
  win: ['wins', 'won', 'winning'],
  write: ['writes', 'wrote', 'written', 'writing'],
};

function normalizeAnswer(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildFirstLetterHint(phrase: string): string {
  return phrase
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 1) return word;
      return `${word[0]}${'_'.repeat(Math.min(word.length - 1, 5))}`;
    })
    .join(' ');
}

function expandFirstWordPattern(word: string): string {
  const lower = word.toLowerCase();
  const forms = new Set<string>([lower]);
  if (IRREGULAR_VERB_FORMS[lower]) {
    IRREGULAR_VERB_FORMS[lower].forEach((f) => forms.add(f));
  }
  // Regular verb inflections
  if (lower.length >= 3 && /^[a-z]+$/.test(lower)) {
    forms.add(`${lower}s`);
    forms.add(`${lower}es`);
    forms.add(`${lower}ed`);
    forms.add(`${lower}ing`);
    if (lower.endsWith('e')) {
      forms.add(`${lower}d`);
      forms.add(`${lower.slice(0, -1)}ing`);
    }
    if (lower.endsWith('y') && !/[aeiou]y$/.test(lower)) {
      forms.add(`${lower.slice(0, -1)}ies`);
      forms.add(`${lower.slice(0, -1)}ied`);
    }
  }
  return `(?:${Array.from(forms).map(escapeRegExp).join('|')})`;
}

function buildCandidatePhrases(rawPhrase: string): string[] {
  // Split slash variants, strip optional parentheses or placeholder tokens like sth / sb
  const parts = rawPhrase
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);
  const candidates: string[] = [];
  for (const part of parts) {
    const cleaned = part
      .replace(/\([^)]*\)/g, ' ')
      .replace(/\b(sb's|sth|sb|someone's|something|someone)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 3) {
      candidates.push(cleaned);
    }
    const withoutOptionalParen = part.replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
    if (withoutOptionalParen.length >= 3 && withoutOptionalParen !== cleaned) {
      candidates.push(withoutOptionalParen);
    }
  }
  return Array.from(new Set(candidates));
}

function buildClozeFromEntry(entry: CollocationEntry): GeneratedClozeItem | null {
  const example = entry.example.trim();
  if (!example) return null;

  const candidates = buildCandidatePhrases(entry.phrase);

  for (const cand of candidates) {
    const words = cand.split(/\s+/).filter(Boolean);
    if (words.length < 2) continue;

    // 1. Exact/inflected first word + exact remaining words (allowing optional article/possessive between verb & noun)
    const firstWordRegex = expandFirstWordPattern(words[0]);
    const restPattern = words
      .slice(1)
      .map((w) => escapeRegExp(w))
      .join('\\s+');
    const flexiblePattern = new RegExp(
      `\\b${firstWordRegex}(?:\\s+(?:a|an|the|my|your|his|her|its|our|their))?\\s+${restPattern}\\b`,
      'i'
    );

    const match = flexiblePattern.exec(example);
    if (match && match[0].length < example.length * 0.72) {
      const start = match.index;
      const end = start + match[0].length;
      const matchedInSentence = match[0];
      const accepted = Array.from(
        new Set([matchedInSentence, ...candidates])
      );
      return {
        id: `auto-cloze-${entry.id}`,
        entry,
        before: example.slice(0, start),
        after: example.slice(end),
        matchedInSentence,
        acceptedAnswers: accepted,
        firstLetterHint: buildFirstLetterHint(matchedInSentence),
      };
    }
  }

  return null;
}

function entryMatchesText(entry: CollocationEntry, text: string): boolean {
  const normText = normalizeAnswer(text);
  if (!normText) return false;
  const candidates = buildCandidatePhrases(entry.phrase);
  for (const cand of candidates) {
    const words = cand.split(/\s+/).filter(Boolean);
    if (words.length < 2) {
      if (normText.includes(normalizeAnswer(cand))) return true;
      continue;
    }
    const firstWordRegex = expandFirstWordPattern(words[0]);
    const restPattern = words
      .slice(1)
      .map((w) => escapeRegExp(w))
      .join('\\s+');
    const regex = new RegExp(
      `\\b${firstWordRegex}(?:\\s+(?:a|an|the|my|your|his|her|its|our|their))?\\s+${restPattern}\\b`,
      'i'
    );
    if (regex.test(text)) return true;
  }
  return false;
}

export function CollocationExerciseRunner({
  unit,
  isUnitCompleted,
  hasNextUnit,
  onCompleteUnit,
  onNextUnit,
}: CollocationExerciseRunnerProps) {
  // Authored MCQ answers: key = `${exId}:${qId}` -> selected option index
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});

  // Authored Error correction state: key = `${exId}:${itemId}`
  const [errInputs, setErrInputs] = useState<Record<string, string>>({});
  const [errChecked, setErrChecked] = useState<Record<string, boolean>>({});
  const [errHints, setErrHints] = useState<Record<string, boolean>>({});

  // Authored Fill-in-the-blank state: key = `${exId}:${itemId}`
  const [fillInputs, setFillInputs] = useState<Record<string, string>>({});
  const [fillActiveSlot, setFillActiveSlot] = useState<Record<string, string>>({});
  const [fillSubmitted, setFillSubmitted] = useState<Record<string, boolean>>({});

  // Authored Matching state: per exercise id
  const [matchSelectedLeft, setMatchSelectedLeft] = useState<Record<string, string | null>>({});
  const [matchedPairIds, setMatchedPairIds] = useState<Record<string, string[]>>({});
  const [matchWrongFlash, setMatchWrongFlash] = useState<Record<string, string>>({});

  // Auto-generated Active Recall Cloze state
  const [clozeInputs, setClozeInputs] = useState<Record<string, string>>({});
  const [clozeChecked, setClozeChecked] = useState<Record<string, boolean>>({});
  const [clozeHintLevel, setClozeHintLevel] = useState<Record<string, number>>({});

  // Auto-generated Meaning Matching state
  const [meaningSelLeft, setMeaningSelLeft] = useState<string | null>(null);
  const [meaningMatchedIds, setMeaningMatchedIds] = useState<string[]>([]);
  const [meaningWrongMsg, setMeaningWrongMsg] = useState('');

  // Auto-generated Active Production Writing state
  const [writingDraft, setWritingDraft] = useState('');

  const allEntries = useMemo(
    () => unit.lessonSections.flatMap((sec) => sec.entries),
    [unit.lessonSections]
  );

  // Auto-build up to 5 non-spoiler Active Recall Cloze drills from real unit examples
  const generatedClozeItems = useMemo(() => {
    const built: GeneratedClozeItem[] = [];
    const shuffled = deterministicShuffle(allEntries, `${unit.id}_cloze`);
    for (const entry of shuffled) {
      const item = buildClozeFromEntry(entry);
      if (item) {
        built.push(item);
        if (built.length >= 5) break;
      }
    }
    return built;
  }, [allEntries, unit.id]);

  // Auto-build Collocation <-> Vietnamese Meaning Matching (5 pairs) for deep semantic mastery
  const generatedMeaningPairs = useMemo<GeneratedMeaningPair[]>(() => {
    if (allEntries.length < 4) return [];
    const shuffled = deterministicShuffle(allEntries, `${unit.id}_meaning_match`);
    return shuffled.slice(0, 5).map((e) => ({
      id: `mm-${e.id}`,
      phrase: e.phrase,
      meaningVi: e.meaningVi,
      example: e.example,
    }));
  }, [allEntries, unit.id]);

  const shuffledMeaningRight = useMemo(
    () => deterministicShuffle(generatedMeaningPairs, `${unit.id}_meaning_right`),
    [generatedMeaningPairs, unit.id]
  );

  // Active Production target phrases (4 key collocations)
  const productionTargets = useMemo(() => {
    return deterministicShuffle(allEntries, `${unit.id}_prod`).slice(0, 4);
  }, [allEntries, unit.id]);

  const usedProductionIds = useMemo(() => {
    const matched = new Set<string>();
    if (!writingDraft.trim()) return matched;
    for (const entry of productionTargets) {
      if (entryMatchesText(entry, writingDraft)) {
        matched.add(entry.id);
      }
    }
    return matched;
  }, [productionTargets, writingDraft]);

  // Progress tally across authored + auto-generated exercises in this unit
  const stats = useMemo(() => {
    let total = 0;
    let correct = 0;
    let answered = 0;

    for (const ex of unit.exercises) {
      if (ex.type === 'mcq') {
        for (const q of ex.questions) {
          total += 1;
          const k = `${ex.id}:${q.id}`;
          if (mcqAnswers[k] !== undefined) {
            answered += 1;
            if (mcqAnswers[k] === q.correctIndex) correct += 1;
          }
        }
      } else if (ex.type === 'error-correction') {
        for (const item of ex.items) {
          total += 1;
          const k = `${ex.id}:${item.id}`;
          if (errChecked[k]) {
            answered += 1;
            const userNorm = normalizeAnswer(errInputs[k] || '');
            const ok = item.acceptedAnswers.some((a) => normalizeAnswer(a) === userNorm);
            if (ok) correct += 1;
          }
        }
      } else if (ex.type === 'fill-blank') {
        for (const item of ex.items) {
          total += 1;
          const k = `${ex.id}:${item.id}`;
          if (fillSubmitted[ex.id]) {
            answered += 1;
            const userNorm = normalizeAnswer(fillInputs[k] || '');
            const validList = item.acceptedAnswers ?? [item.answer];
            if (validList.some((a) => normalizeAnswer(a) === userNorm)) {
              correct += 1;
            }
          }
        }
      } else if (ex.type === 'matching') {
        total += ex.pairs.length;
        const doneCount = (matchedPairIds[ex.id] || []).length;
        answered += doneCount;
        correct += doneCount;
      }
    }

    // Add generated Active Recall Cloze items
    for (const item of generatedClozeItems) {
      total += 1;
      if (clozeChecked[item.id]) {
        answered += 1;
        const userNorm = normalizeAnswer(clozeInputs[item.id] || '');
        if (item.acceptedAnswers.some((a) => normalizeAnswer(a) === userNorm)) {
          correct += 1;
        }
      }
    }

    // Add generated Meaning Matching pairs
    if (generatedMeaningPairs.length > 0) {
      total += generatedMeaningPairs.length;
      answered += meaningMatchedIds.length;
      correct += meaningMatchedIds.length;
    }

    const scorePct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, answered, scorePct };
  }, [
    unit.exercises,
    mcqAnswers,
    errChecked,
    errInputs,
    fillSubmitted,
    fillInputs,
    matchedPairIds,
    generatedClozeItems,
    clozeChecked,
    clozeInputs,
    generatedMeaningPairs.length,
    meaningMatchedIds.length,
  ]);

  const handleResetAll = () => {
    setMcqAnswers({});
    setErrInputs({});
    setErrChecked({});
    setErrHints({});
    setFillInputs({});
    setFillActiveSlot({});
    setFillSubmitted({});
    setMatchSelectedLeft({});
    setMatchedPairIds({});
    setMatchWrongFlash({});
    setClozeInputs({});
    setClozeChecked({});
    setClozeHintLevel({});
    setMeaningSelLeft(null);
    setMeaningMatchedIds([]);
    setMeaningWrongMsg('');
    setWritingDraft('');
  };

  const renderMcq = (ex: CollocationMcqExercise) => (
    <section
      key={ex.id}
      className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4"
    >
      <div className="space-y-1">
        <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          {ex.titleVi}
        </h3>
        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{ex.instructionVi}</p>
      </div>

      <div className="space-y-4">
        {ex.questions.map((q, qIdx) => {
          const key = `${ex.id}:${q.id}`;
          const chosen = mcqAnswers[key];
          const correctText = q.options[q.correctIndex] ?? '';
          return (
            <div
              key={q.id}
              className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-3"
            >
              <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6]">
                <span className="font-mono text-xs text-rose-600 dark:text-rose-400 mr-2 tabular-nums">
                  {qIdx + 1}.
                </span>
                {q.prompt}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const isChosen = chosen === optIdx;
                  const isCorrect = optIdx === q.correctIndex;
                  let cls =
                    'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#E5D7E5] hover:border-rose-400';
                  if (chosen !== undefined) {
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
                      key={opt}
                      type="button"
                      onClick={() => setMcqAnswers((prev) => ({ ...prev, [key]: optIdx }))}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm rounded-xl border text-left transition-colors ${cls}`}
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
                <div className="flex flex-wrap items-start justify-between gap-2 pt-1">
                  <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] flex-1">
                    <strong
                      className={
                        chosen === q.correctIndex
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }
                    >
                      {chosen === q.correctIndex ? 'Chính xác! ' : 'Chưa đúng. '}
                    </strong>
                    {q.explanationVi}
                  </p>
                  {correctText && (
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void playTextAudio(correctText, 'en', { accent: 'en-GB' })}
                        className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-mono rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 hover:border-rose-400"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>UK</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void playTextAudio(correctText, 'en', { accent: 'en-US' })}
                        className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-mono rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 hover:border-rose-400"
                      >
                        <Volume2 className="w-3 h-3" />
                        <span>US</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  const renderErrorCorrection = (ex: CollocationErrorCorrectionExercise) => (
    <section
      key={ex.id}
      className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4"
    >
      <div className="space-y-1">
        <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
          {ex.titleVi}
        </h3>
        <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{ex.instructionVi}</p>
      </div>

      <div className="space-y-3.5">
        {ex.items.map((item, idx) => {
          const key = `${ex.id}:${item.id}`;
          const val = errInputs[key] || '';
          const checked = !!errChecked[key];
          const isCorrect =
            checked &&
            item.acceptedAnswers.some((a) => normalizeAnswer(a) === normalizeAnswer(val));
          const showHint = !!errHints[key];
          const fixedSentence = `${item.sentenceBefore}${item.displayAnswer}${item.sentenceAfter}`;

          return (
            <div
              key={item.id}
              className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-3"
            >
              <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                <span className="font-mono text-xs text-rose-600 dark:text-rose-400 mr-2 tabular-nums">
                  {idx + 1}.
                </span>
                {item.sentenceBefore}
                <span className="line-through text-red-600 dark:text-red-400 font-medium px-1 rounded bg-red-50 dark:bg-red-950/40">
                  {item.wrongPart}
                </span>
                {item.sentenceAfter}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={val}
                  onChange={(e) => {
                    setErrInputs((prev) => ({ ...prev, [key]: e.target.value }));
                    if (checked) {
                      setErrChecked((prev) => ({ ...prev, [key]: false }));
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && val.trim()) {
                      setErrChecked((prev) => ({ ...prev, [key]: true }));
                    }
                  }}
                  placeholder="Nhập cụm collocation đúng..."
                  className="flex-1 min-w-[200px] px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
                <button
                  type="button"
                  onClick={() => setErrChecked((prev) => ({ ...prev, [key]: true }))}
                  disabled={!val.trim()}
                  className="px-4 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  Kiểm tra
                </button>
                <button
                  type="button"
                  onClick={() => setErrHints((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] transition-colors whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Gợi ý</span>
                </button>
              </div>

              {showHint && !checked && (
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Gợi ý: {item.hintVi}
                </p>
              )}

              {checked && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-start justify-between gap-3 ${
                    isCorrect
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5">
                      <p className="font-semibold">
                        {isCorrect ? 'Chính xác!' : `Đáp án chuẩn: ${item.displayAnswer}`}
                      </p>
                      <p className="opacity-90">{item.explanationVi}</p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void playTextAudio(fixedSentence, 'en', { accent: 'en-GB' })}
                      className="px-1.5 py-0.5 text-[11px] font-mono rounded-md bg-white/80 dark:bg-[#1B1726]/80 border border-current/20"
                    >
                      UK
                    </button>
                    <button
                      type="button"
                      onClick={() => void playTextAudio(fixedSentence, 'en', { accent: 'en-US' })}
                      className="px-1.5 py-0.5 text-[11px] font-mono rounded-md bg-white/80 dark:bg-[#1B1726]/80 border border-current/20"
                    >
                      US
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  const renderFillBlank = (ex: CollocationFillBlankExercise) => {
    const submitted = !!fillSubmitted[ex.id];
    const activeItemId =
      fillActiveSlot[ex.id] ||
      ex.items.find((it) => !(fillInputs[`${ex.id}:${it.id}`] || '').trim())?.id ||
      ex.items[0]?.id;

    const usedWords = new Set(
      ex.items
        .map((it) => normalizeAnswer(fillInputs[`${ex.id}:${it.id}`] || ''))
        .filter(Boolean)
    );

    const handlePickWord = (word: string) => {
      if (!activeItemId) return;
      const key = `${ex.id}:${activeItemId}`;
      setFillInputs((prev) => ({ ...prev, [key]: word }));
      if (submitted) {
        setFillSubmitted((prev) => ({ ...prev, [ex.id]: false }));
      }
      const curIdx = ex.items.findIndex((i) => i.id === activeItemId);
      const nextEmpty = ex.items.find(
        (i, iIdx) => iIdx > curIdx && !(fillInputs[`${ex.id}:${i.id}`] || '').trim()
      );
      if (nextEmpty) {
        setFillActiveSlot((prev) => ({ ...prev, [ex.id]: nextEmpty.id }));
      }
    };

    return (
      <section
        key={ex.id}
        className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4"
      >
        <div className="space-y-1">
          <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            {ex.titleVi}
          </h3>
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            {ex.instructionVi} Bấm vào một ô trống rồi chọn từ trong hộp gợi ý hoặc gõ trực tiếp.
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-3.5 space-y-2">
          <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
            Hộp từ gợi ý (Word Bank)
          </p>
          <div className="flex flex-wrap gap-2">
            {ex.wordBank.map((word) => {
              const isUsed = usedWords.has(normalizeAnswer(word));
              return (
                <button
                  key={word}
                  type="button"
                  onClick={() => handlePickWord(word)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                    isUsed
                      ? 'border-[#F0E1E7] dark:border-[#2E2740] bg-[#FAF2F5] dark:bg-[#231E31] text-[#9E8895] dark:text-[#7D6D85] line-through'
                      : 'border-rose-200 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20'
                  }`}
                >
                  {word}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          {ex.items.map((item, idx) => {
            const key = `${ex.id}:${item.id}`;
            const val = fillInputs[key] || '';
            const isActive = activeItemId === item.id;
            const validList = item.acceptedAnswers ?? [item.answer];
            const isCorrect =
              submitted && validList.some((a) => normalizeAnswer(a) === normalizeAnswer(val));
            const fullSentence = `${item.before} ${item.answer} ${item.after}`.replace(/\s+/g, ' ');

            return (
              <div
                key={item.id}
                className={`rounded-xl bg-white dark:bg-[#1B1726] border p-4 space-y-2 transition-colors ${
                  isActive
                    ? 'border-rose-400 dark:border-rose-500'
                    : 'border-[#F0E1E7] dark:border-[#2E2740]'
                }`}
              >
                <div className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-xs text-rose-600 dark:text-rose-400 mr-1 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span>{item.before}</span>
                  <input
                    type="text"
                    value={val}
                    onFocus={() => setFillActiveSlot((prev) => ({ ...prev, [ex.id]: item.id }))}
                    onChange={(e) => {
                      setFillInputs((prev) => ({ ...prev, [key]: e.target.value }));
                      if (submitted) {
                        setFillSubmitted((prev) => ({ ...prev, [ex.id]: false }));
                      }
                    }}
                    placeholder="......"
                    aria-label={`Ô điền từ câu ${idx + 1}`}
                    className={`w-40 px-2.5 py-1 text-sm font-medium rounded-lg border focus:outline-none focus:ring-2 focus:ring-rose-500/30 ${
                      submitted
                        ? isCorrect
                          ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                          : 'border-red-500 bg-red-50/70 dark:bg-red-950/30 text-red-800 dark:text-red-200'
                        : 'border-[#E6CFD9] dark:border-[#3A3152] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6]'
                    }`}
                  />
                  <span>{item.after}</span>
                </div>

                {submitted && (
                  <div className="flex flex-wrap items-start justify-between gap-2 pt-0.5">
                    <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5] flex-1">
                      <strong
                        className={
                          isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }
                      >
                        {isCorrect ? 'Chính xác! ' : `Đáp án đúng: ${item.answer}. `}
                      </strong>
                      {item.explanationVi}
                    </p>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void playTextAudio(fullSentence, 'en', { accent: 'en-GB' })}
                        className="px-1.5 py-0.5 text-[11px] font-mono rounded-md border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600"
                      >
                        UK
                      </button>
                      <button
                        type="button"
                        onClick={() => void playTextAudio(fullSentence, 'en', { accent: 'en-US' })}
                        className="px-1.5 py-0.5 text-[11px] font-mono rounded-md border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600"
                      >
                        US
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFillSubmitted((prev) => ({ ...prev, [ex.id]: true }))}
            className="px-4 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            Chấm bài điền từ
          </button>
          <button
            type="button"
            onClick={() => {
              setFillSubmitted((prev) => ({ ...prev, [ex.id]: false }));
              setFillInputs((prev) => {
                const next = { ...prev };
                ex.items.forEach((it) => {
                  delete next[`${ex.id}:${it.id}`];
                });
                return next;
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Xóa làm lại</span>
          </button>
        </div>
      </section>
    );
  };

  const renderMatching = (ex: CollocationMatchingExercise) => {
    const matched = new Set(matchedPairIds[ex.id] || []);
    const selectedLeft = matchSelectedLeft[ex.id] || null;
    const shuffledRight = deterministicShuffle(ex.pairs, `${unit.id}_${ex.id}`);
    const wrongMsg = matchWrongFlash[ex.id];

    const handleClickRight = (rightPairId: string) => {
      if (!selectedLeft || matched.has(rightPairId)) return;
      if (selectedLeft === rightPairId) {
        setMatchedPairIds((prev) => ({
          ...prev,
          [ex.id]: [...(prev[ex.id] || []), rightPairId],
        }));
        setMatchSelectedLeft((prev) => ({ ...prev, [ex.id]: null }));
        setMatchWrongFlash((prev) => ({ ...prev, [ex.id]: '' }));
      } else {
        setMatchWrongFlash((prev) => ({
          ...prev,
          [ex.id]: 'Chưa khớp cặp collocation tự nhiên — thử chọn vế phải khác nhé!',
        }));
      }
    };

    return (
      <section
        key={ex.id}
        className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
              {ex.titleVi}
            </h3>
            <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">{ex.instructionVi}</p>
          </div>
          <span className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
            Đã ghép: {matched.size}/{ex.pairs.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">Vế trái</p>
            {ex.pairs.map((p) => {
              const isDone = matched.has(p.id);
              const isSel = selectedLeft === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isDone}
                  onClick={() => {
                    setMatchSelectedLeft((prev) => ({ ...prev, [ex.id]: p.id }));
                    setMatchWrongFlash((prev) => ({ ...prev, [ex.id]: '' }));
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium rounded-xl border text-left transition-colors ${
                    isDone
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 cursor-default'
                      : isSel
                      ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-400'
                  }`}
                >
                  <span>{p.left}</span>
                  {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
              Vế phải (bấm để nối)
            </p>
            {shuffledRight.map((p) => {
              const isDone = matched.has(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isDone || !selectedLeft}
                  onClick={() => handleClickRight(p.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium rounded-xl border text-left transition-colors ${
                    isDone
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 cursor-default'
                      : selectedLeft
                      ? 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-500 hover:bg-rose-50/40 dark:hover:bg-rose-500/10'
                      : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white/70 dark:bg-[#1B1726]/70 text-[#7A6873] dark:text-[#8E7F9B] cursor-not-allowed'
                  }`}
                >
                  <span>{p.right}</span>
                  {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        {wrongMsg && (
          <p className="text-xs text-red-600 dark:text-red-400 font-medium">{wrongMsg}</p>
        )}

        {matched.size > 0 && (
          <div className="pt-2 border-t border-[#F0E1E7] dark:border-[#2E2740] space-y-1.5">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Các cặp đã hoàn thành:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ex.pairs
                .filter((p) => matched.has(p.id))
                .map((p) => {
                  const fullPhrase = `${p.left} ${p.right}`;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#1B1726] border border-emerald-200/80 dark:border-emerald-900/60 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                          {fullPhrase}
                        </span>
                        <span className="text-[#6E5866] dark:text-[#B5A4B5]"> — {p.meaningVi}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void playTextAudio(fullPhrase, 'en')}
                        className="p-1 text-[#6E5866] hover:text-rose-600 dark:text-[#B5A4B5] shrink-0"
                        aria-label={`Phát âm ${fullPhrase}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </section>
    );
  };

  const handleMeaningMatchRight = (pairId: string) => {
    if (!meaningSelLeft || meaningMatchedIds.includes(pairId)) return;
    if (meaningSelLeft === pairId) {
      setMeaningMatchedIds((prev) => [...prev, pairId]);
      setMeaningSelLeft(null);
      setMeaningWrongMsg('');
    } else {
      setMeaningWrongMsg('Nghĩa tiếng Việt chưa khớp với cụm collocation này — thử lại nhé!');
    }
  };

  const extraPartStartNum = unit.exercises.length + 1;

  return (
    <div className="space-y-5">
      {/* Live Exercise Progress Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FDF6F9] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E5866] dark:text-[#B5A4B5]">
          <span className="font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            Tiến độ bài tập Unit {unit.unitNumber}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Đúng {stats.correct}/{stats.total} câu ({stats.scorePct}%)
          </span>
          {isUnitCompleted && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                Đã hoàn thành Unit
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={handleResetAll}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5] hover:text-rose-600 dark:hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Làm lại toàn bộ</span>
        </button>
      </div>

      {/* Render Authored Cambridge Exercises */}
      <div className="space-y-5">
        {unit.exercises.map((ex: CollocationExercise) => {
          if (ex.type === 'mcq') return renderMcq(ex);
          if (ex.type === 'error-correction') return renderErrorCorrection(ex);
          if (ex.type === 'fill-blank') return renderFillBlank(ex);
          return renderMatching(ex);
        })}

        {/* Auto-Generated Deep Practice 1: Active Recall Context Cloze (Zero Spoilers) */}
        {generatedClozeItems.length > 0 && (
          <section className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                Bài {unit.unitNumber}.{extraPartStartNum} — Điền cụm Collocation theo ngữ cảnh (Gợi nhớ chủ động)
              </h3>
              <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                Đọc câu ngữ cảnh và nghĩa tiếng Việt, sau đó tự gõ cụm collocation phù hợp vào chỗ trống mà không nhìn bảng từ.
              </p>
            </div>

            <div className="space-y-3.5">
              {generatedClozeItems.map((item, idx) => {
                const val = clozeInputs[item.id] || '';
                const checked = !!clozeChecked[item.id];
                const isCorrect =
                  checked &&
                  item.acceptedAnswers.some((a) => normalizeAnswer(a) === normalizeAnswer(val));
                const hintLvl = clozeHintLevel[item.id] || 0;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] p-4 space-y-3"
                  >
                    <div className="space-y-1.5">
                      <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] leading-relaxed">
                        <span className="font-mono text-xs text-rose-600 dark:text-rose-400 mr-2 tabular-nums">
                          {idx + 1}.
                        </span>
                        {item.before}
                        <span className="inline-block px-2 py-0.5 mx-1 rounded-md border border-dashed border-rose-400 dark:border-rose-500/60 bg-rose-50/60 dark:bg-rose-500/10 font-mono text-xs text-rose-700 dark:text-rose-300">
                          {checked ? item.matchedInSentence : '________'}
                        </span>
                        {item.after}
                      </p>
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                        Dịch câu: <span className="italic">{item.entry.exampleVi}</span>
                      </p>
                      <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                        Nghĩa cụm cần điền:{' '}
                        <strong className="text-[#2B2129] dark:text-[#E5D7E5]">
                          {item.entry.meaningVi}
                        </strong>
                        {item.entry.pattern && (
                          <span className="ml-1.5 font-mono text-[11px] text-[#7A6873] dark:text-[#A99CB4]">
                            ({item.entry.pattern})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={val}
                        onChange={(e) => {
                          setClozeInputs((prev) => ({ ...prev, [item.id]: e.target.value }));
                          if (checked) {
                            setClozeChecked((prev) => ({ ...prev, [item.id]: false }));
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && val.trim()) {
                            setClozeChecked((prev) => ({ ...prev, [item.id]: true }));
                          }
                        }}
                        placeholder="Gõ cụm collocation tiếng Anh..."
                        className="flex-1 min-w-[200px] px-3 py-2 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                      />
                      <button
                        type="button"
                        onClick={() => setClozeChecked((prev) => ({ ...prev, [item.id]: true }))}
                        disabled={!val.trim()}
                        className="px-4 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                      >
                        Kiểm tra
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setClozeHintLevel((prev) => ({
                            ...prev,
                            [item.id]: ((prev[item.id] || 0) + 1) % 2,
                          }))
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] transition-colors whitespace-nowrap shrink-0"
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>{hintLvl > 0 ? 'Ẩn gợi ý' : 'Gợi ý chữ cái'}</span>
                      </button>
                    </div>

                    {hintLvl > 0 && !checked && (
                      <p className="text-xs font-mono text-rose-700 dark:text-rose-300">
                        Gợi ý chữ cái đầu: {item.firstLetterHint}
                      </p>
                    )}

                    {checked && (
                      <div
                        className={`rounded-xl px-3.5 py-2.5 text-xs border flex items-start justify-between gap-3 ${
                          isCorrect
                            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                            : 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                        }`}
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          {isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          )}
                          <div className="space-y-1">
                            <p className="font-semibold">
                              {isCorrect
                                ? `Chính xác! (${item.entry.phrase})`
                                : `Đáp án đúng: ${item.matchedInSentence} (Gốc: ${item.entry.phrase})`}
                            </p>
                            {item.entry.avoidWrong && (
                              <p>
                                Lưu ý tránh lỗi:{' '}
                                <span className="line-through font-medium">
                                  {item.entry.avoidWrong}
                                </span>
                              </p>
                            )}
                            {item.entry.noteVi && <p className="opacity-90">{item.entry.noteVi}</p>}
                          </div>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void playTextAudio(item.entry.example, 'en', { accent: 'en-GB' })
                            }
                            className="px-1.5 py-0.5 text-[11px] font-mono rounded-md bg-white/80 dark:bg-[#1B1726]/80 border border-current/20"
                          >
                            UK
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void playTextAudio(item.entry.example, 'en', { accent: 'en-US' })
                            }
                            className="px-1.5 py-0.5 text-[11px] font-mono rounded-md bg-white/80 dark:bg-[#1B1726]/80 border border-current/20"
                          >
                            US
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Auto-Generated Deep Practice 2: Collocation <-> Vietnamese Meaning Matching */}
        {generatedMeaningPairs.length > 0 && (
          <section className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                  Bài {unit.unitNumber}.
                  {extraPartStartNum + (generatedClozeItems.length > 0 ? 1 : 0)} — Ghép Collocation với nghĩa tiếng Việt chính xác
                </h3>
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Chọn một cụm collocation bên trái rồi nối với nghĩa tiếng Việt tương ứng bên phải để kiểm tra độ hiểu sâu sắc thái.
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                Đã ghép: {meaningMatchedIds.length}/{generatedMeaningPairs.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Cụm Collocation
                </p>
                {generatedMeaningPairs.map((pair) => {
                  const isDone = meaningMatchedIds.includes(pair.id);
                  const isSel = meaningSelLeft === pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={isDone}
                      onClick={() => {
                        setMeaningSelLeft(pair.id);
                        setMeaningWrongMsg('');
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium rounded-xl border text-left transition-colors ${
                        isDone
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 cursor-default'
                          : isSel
                          ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-400'
                      }`}
                    >
                      <span>{pair.phrase}</span>
                      {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Nghĩa tiếng Việt (bấm để nối)
                </p>
                {shuffledMeaningRight.map((pair) => {
                  const isDone = meaningMatchedIds.includes(pair.id);
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={isDone || !meaningSelLeft}
                      onClick={() => handleMeaningMatchRight(pair.id)}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border text-left transition-colors ${
                        isDone
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 cursor-default'
                          : meaningSelLeft
                          ? 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] hover:border-rose-500 hover:bg-rose-50/40 dark:hover:bg-rose-500/10'
                          : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white/70 dark:bg-[#1B1726]/70 text-[#7A6873] dark:text-[#8E7F9B] cursor-not-allowed'
                      }`}
                    >
                      <span>{pair.meaningVi}</span>
                      {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {meaningWrongMsg && (
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">{meaningWrongMsg}</p>
            )}
          </section>
        )}

        {/* Auto-Generated Deep Practice 3: Active Sentence Production */}
        {productionTargets.length > 0 && (
          <section className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA]/70 dark:bg-[#14101D] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-rose-500 shrink-0" />
                  <h3 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    Thực hành viết câu chủ động (Active Production)
                  </h3>
                </div>
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Tự đặt 1–2 câu tiếng Anh của riêng bạn có chứa ít nhất 2 cụm collocation bên dưới (chấp nhận cả dạng chia thì).
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                Đã dùng: {usedProductionIds.size}/{productionTargets.length} cụm
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {productionTargets.map((entry) => {
                const used = usedProductionIds.has(entry.id);
                return (
                  <div
                    key={entry.id}
                    className={`flex items-start justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition-colors ${
                      used
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                        : 'border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{entry.phrase}</p>
                      <p className="text-[11px] opacity-80">{entry.meaningVi}</p>
                    </div>
                    {used && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    )}
                  </div>
                );
              })}
            </div>

            <textarea
              rows={3}
              value={writingDraft}
              onChange={(e) => setWritingDraft(e.target.value)}
              placeholder="Ví dụ: Write 1-2 natural English sentences using at least two collocations above..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
            />

            {usedProductionIds.size >= 2 && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Tuyệt vời! Bạn đã vận dụng tự nhiên {usedProductionIds.size} cụm collocation vào câu viết của mình.
                </span>
              </p>
            )}
          </section>
        )}
      </div>

      {/* Completion & XP Claim Footer */}
      <div className="rounded-2xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
            {isUnitCompleted
              ? `Bạn đã hoàn thành Unit ${unit.unitNumber}!`
              : stats.scorePct >= 60
              ? `Tuyệt vời! Bạn đạt ${stats.scorePct}% bài tập Unit ${unit.unitNumber}.`
              : `Hoàn thành các bài tập trên rồi bấm lưu tiến độ để nhận +25 XP và đóng dấu mèo hôm nay.`}
          </p>
          <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
            Điểm hiện tại: <strong className="tabular-nums">{stats.correct}/{stats.total}</strong> câu chính xác.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCompleteUnit(unit, stats.scorePct)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Award className="w-4 h-4" />
            <span>{isUnitCompleted ? 'Lưu lại kết quả' : 'Hoàn thành Unit (+25 XP)'}</span>
          </button>
          {hasNextUnit && (
            <button
              type="button"
              onClick={onNextUnit}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#2B2129] dark:text-[#F8F3F6] hover:bg-[#FDF6F9] dark:hover:bg-[#231E31] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Unit tiếp theo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
