import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ExtractedEbookPage {
  pageNumber: number;
  text: string;
  imageBase64?: string;
  mimeType?: 'image/jpeg';
  isVisualFallback: boolean;
}

export interface ExtractedEbookBundle {
  fileName: string;
  suggestedTitle: string;
  totalPages: number;
  pages: ExtractedEbookPage[];
  answerKeyPages: number[];
  answerKeyMap: Map<number, string>;
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  hasEOL: boolean;
}

function cleanFileTitle(fileName: string): string {
  return fileName
    .replace(/\.(pdf|txt|md|markdown)$/i, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160) || 'Ebook chưa đặt tên';
}

function reconstructLinesFromItems(items: PositionedTextItem[]): string {
  if (items.length === 0) return '';
  // Sort top-to-bottom (higher PDF Y first), then left-to-right within same line tolerance
  const sorted = [...items].sort((a, b) => {
    const dy = b.y - a.y;
    if (Math.abs(dy) > 4.5) return dy;
    return a.x - b.x;
  });

  const lines: string[] = [];
  let currentLine = '';
  let lastY: number | null = null;

  for (const item of sorted) {
    const text = item.str;
    if (!text) continue;
    if (lastY !== null && Math.abs(item.y - lastY) > 4.5) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = text;
    } else {
      if (currentLine && !currentLine.endsWith(' ') && !text.startsWith(' ')) {
        currentLine += ' ';
      }
      currentLine += text;
    }
    lastY = item.y;
    if (item.hasEOL) {
      if (currentLine.trim()) lines.push(currentLine.trim());
      currentLine = '';
      lastY = null;
    }
  }
  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function renderPdfPageToJpegBase64(
  page: pdfjsLib.PDFPageProxy,
  maxWidth = 1100
): Promise<string | undefined> {
  if (typeof document === 'undefined') return undefined;
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(1.6, Math.max(0.85, maxWidth / Math.max(1, baseViewport.width)));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
  // Release canvas backing memory promptly for long PDFs
  canvas.width = 0;
  canvas.height = 0;
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : undefined;
}

const ANSWER_KEY_REGEX = /\b(answer\s*key|key\s+to\s+exercises|answers\s+to\s+exercises|đáp\s*án|lời\s*giải|corrigés|lösungen)\b|(参考答案|解答|정답)/i;

function detectAnswerKeys(pages: ExtractedEbookPage[]): {
  answerKeyPages: number[];
  answerKeyMap: Map<number, string>;
} {
  const total = pages.length;
  const startThreshold = Math.max(2, Math.floor(total * 0.58));
  const answerKeyPages: number[] = [];
  const answerKeyMap = new Map<number, string>();

  let insideKeySection = false;
  for (const p of pages) {
    if (p.pageNumber >= startThreshold) {
      const head = p.text.slice(0, 450);
      if (ANSWER_KEY_REGEX.test(head)) {
        insideKeySection = true;
      } else if (
        insideKeySection &&
        /\b(index|glossary|acknowledgements|credits)\b/i.test(head.slice(0, 140))
      ) {
        insideKeySection = false;
      }
      if (insideKeySection && p.text.trim().length > 20) {
        answerKeyPages.push(p.pageNumber);
        answerKeyMap.set(p.pageNumber, p.text);
      }
    }
  }

  return { answerKeyPages, answerKeyMap };
}

/**
 * Finds the most relevant Answer Key excerpt from the back of the book
 * matching unit numbers or exercise numbers mentioned in the current batch.
 */
export function buildAnswerKeyHintForBatch(
  batchPages: ExtractedEbookPage[],
  answerKeyMap: Map<number, string>
): string {
  if (answerKeyMap.size === 0) return '';
  const combined = batchPages.map((p) => p.text).join('\n');

  // Extract unit/exercise numbers like "Unit 12", "12.1", "Lesson 4", "Bài 3"
  const markers = new Set<string>();
  const unitMatches = combined.matchAll(/\b(?:unit|lesson|chapter|module|bài|chương)\s*(\d{1,3})\b/gi);
  for (const m of unitMatches) {
    if (m[1]) markers.add(m[1]);
  }
  const exMatches = combined.matchAll(/\b(\d{1,3}\.\d{1,2})\b/g);
  for (const m of exMatches) {
    if (m[1]) markers.add(m[1]);
  }

  if (markers.size === 0) return '';

  const allKeyText = Array.from(answerKeyMap.values()).join('\n\n');
  const snippets: string[] = [];
  const usedIndices: Array<[number, number]> = [];

  for (const marker of markers) {
    const escaped = marker.replace('.', '\\.');
    const pattern = marker.includes('.')
      ? new RegExp(`(?:^|\\n)\\s*${escaped}\\b`, 'g')
      : new RegExp(`(?:^|\\n)\\s*(?:Unit\\s+|Lesson\\s+|Bài\\s+)?${escaped}\\s*(?:\\n|:|\\.|\\b)`, 'gi');
    const match = pattern.exec(allKeyText);
    if (match && match.index !== undefined) {
      const start = Math.max(0, match.index - 40);
      const end = Math.min(allKeyText.length, match.index + 900);
      const overlaps = usedIndices.some(([s, e]) => start < e && end > s);
      if (!overlaps) {
        usedIndices.push([start, end]);
        snippets.push(allKeyText.slice(start, end).trim());
      }
    }
    if (snippets.join('\n').length >= 2600) break;
  }

  return snippets.join('\n---\n').slice(0, 3200);
}

/**
 * Extracts EVERY page 1..N from a PDF, TXT, or Markdown ebook without skipping any page.
 * For PDF pages with little/no selectable text (scanned/image PDFs), automatically captures
 * a compact JPEG canvas image so Gemini multimodal OCR can read every word and exercise.
 */
export async function extractAllEbookPages(
  file: File,
  onProgress?: (current: number, total: number, stageLabel: string) => void
): Promise<ExtractedEbookBundle> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || lowerName.endsWith('.markdown')) {
    const rawText = await file.text();
    const normalized = rawText.replace(/\r\n/g, '\n').trim();
    if (!normalized) {
      throw new Error('Tệp văn bản trống, không có nội dung để quét.');
    }

    // Split cleanly by form-feed or ~2,200-char paragraph chunks
    const rawChunks = normalized.includes('\f')
      ? normalized.split('\f').map((c) => c.trim()).filter(Boolean)
      : (() => {
          const paragraphs = normalized.split(/\n{2,}/);
          const chunks: string[] = [];
          let buf = '';
          for (const para of paragraphs) {
            if (buf.length + para.length > 2200 && buf.trim().length > 0) {
              chunks.push(buf.trim());
              buf = para;
            } else {
              buf = buf ? `${buf}\n\n${para}` : para;
            }
          }
          if (buf.trim()) chunks.push(buf.trim());
          return chunks;
        })();

    const pages: ExtractedEbookPage[] = rawChunks.map((chunk, idx) => ({
      pageNumber: idx + 1,
      text: chunk,
      isVisualFallback: false,
    }));
    onProgress?.(pages.length, pages.length, `Đã tách đủ ${pages.length} trang văn bản`);
    const { answerKeyPages, answerKeyMap } = detectAnswerKeys(pages);
    return {
      fileName: file.name,
      suggestedTitle: cleanFileTitle(file.name),
      totalPages: pages.length,
      pages,
      answerKeyPages,
      answerKeyMap,
    };
  }

  if (!lowerName.endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Hiện hỗ trợ tệp định dạng .PDF, .TXT hoặc .MD.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });

  try {
    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    if (totalPages < 1) {
      throw new Error('Tệp PDF không chứa trang nào.');
    }
    if (totalPages > 3000) {
      throw new Error('Tệp PDF vượt quá giới hạn 3.000 trang.');
    }

    const pages: ExtractedEbookPage[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
      onProgress?.(pageNum, totalPages, `Đang đọc dữ liệu trang ${pageNum}/${totalPages}...`);
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      const positioned: PositionedTextItem[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string') {
          const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
          positioned.push({
            str: item.str,
            x: Number(transform[4]) || 0,
            y: Number(transform[5]) || 0,
            hasEOL: Boolean('hasEOL' in item && item.hasEOL),
          });
        }
      }

      const text = reconstructLinesFromItems(positioned);
      let imageBase64: string | undefined;
      let isVisualFallback = false;

      // If page appears scanned / image-based (very little selectable text), capture JPEG for AI OCR
      if (text.replace(/\s+/g, '').length < 50) {
        onProgress?.(
          pageNum,
          totalPages,
          `Trang ${pageNum}/${totalPages} dạng ảnh scan — đang chụp OCR...`
        );
        imageBase64 = await renderPdfPageToJpegBase64(page);
        isVisualFallback = Boolean(imageBase64);
      }

      pages.push({
        pageNumber: pageNum,
        text,
        imageBase64,
        mimeType: imageBase64 ? 'image/jpeg' : undefined,
        isVisualFallback,
      });

      page.cleanup();
    }

    await pdf.cleanup();
    const { answerKeyPages, answerKeyMap } = detectAnswerKeys(pages);

    return {
      fileName: file.name,
      suggestedTitle: cleanFileTitle(file.name),
      totalPages,
      pages,
      answerKeyPages,
      answerKeyMap,
    };
  } finally {
    await loadingTask.destroy();
  }
}
