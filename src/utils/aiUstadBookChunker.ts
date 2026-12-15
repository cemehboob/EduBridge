/**
 * EduBridge – AI Ustad Browser-Side Book / Chapter Extractor & Formula-Safe Smart Chunker
 *
 * Zero server CPU/RAM load on Hostinger:
 * - Extracts text page-by-page from digital PDFs using already-installed `pdfjs-dist` (or .txt/.md).
 * - Automatically detects & flags scanned/image-only PDF pages with no selectable text layer.
 * - Splits text cleanly at headings, paragraphs, and sentence boundaries without cutting math formulas.
 */

export interface ExtractedBookPage {
  pageNumber: number;
  text: string;
  isLikelyScanned: boolean;
  extractedViaOcr?: boolean;
}

export interface GeneratedDraftChunk {
  tempId: string;
  chunkTitle: string;
  originalContent: string;
  sourcePage: string;
  sourceSection: string;
  contentType: 'explanation' | 'worked_example' | 'definition' | 'summary';
  charCount: number;
}

const HEADING_REGEX = /^(?:unit|chapter|lesson|topic|section|exercise|باب|سبق|مشق)\s*[\d.\-:\u0660-\u0669]*.*$/i;

function detectContentType(text: string): 'explanation' | 'worked_example' | 'definition' | 'summary' {
  const lower = text.toLowerCase();
  if (/\b(example|worked example|solution|step 1|solve)\b|مثال|حل/i.test(lower)) return 'worked_example';
  if (/\b(summary|key points|remember|revision|review)\b|خلاصہ|دہرائی|یاد رکھیں/i.test(lower)) return 'summary';
  if (/\b(definition|is called|is defined as|means)\b|تعریف|کہلاتا ہے/i.test(lower)) return 'definition';
  return 'explanation';
}

function buildChunkTitle(text: string, section: string, pageLabel: string, index: number): string {
  const firstLine = text.split('\n')[0]?.trim() || '';
  if (firstLine.length >= 6 && firstLine.length <= 75 && !/[=+\-*/÷×]{2,}/.test(firstLine)) {
    return firstLine.replace(/[:.\-–—]+$/, '').trim();
  }
  const firstSentence = text.split(/(?<=[.!?؟۔])\s+/)[0]?.trim() || '';
  if (firstSentence.length >= 8 && firstSentence.length <= 75) {
    return firstSentence.replace(/[.!?؟۔]+$/, '').trim();
  }
  return `${section || 'Federal Lesson'} (${pageLabel} · Part ${index + 1})`;
}

/**
 * Splits a list of extracted book pages into formula-safe, overlapping RAG chunks.
 */
export function chunkPagesIntoRagChunks(params: {
  pages: ExtractedBookPage[];
  chunkSizeChars?: number;
  chunkOverlapChars?: number;
  defaultSection?: string;
}): GeneratedDraftChunk[] {
  const maxChars = Math.max(250, Math.min(1800, Number(params.chunkSizeChars || 650)));
  const overlapChars = Math.max(0, Math.min(Math.floor(maxChars * 0.3), Number(params.chunkOverlapChars || 80)));

  const chunks: GeneratedDraftChunk[] = [];
  let currentSection = params.defaultSection || 'Federal Syllabus';

  for (const page of params.pages) {
    if (page.isLikelyScanned) continue;
    const cleaned = page.text
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (cleaned.length < 15) continue;

    const pageLabel = `Page ${page.pageNumber}`;
    const rawBlocks = cleaned
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter((b) => b.length > 0);

    // Further split any oversized block strictly at line or sentence boundaries (never mid-formula!)
    const atomicSegments: string[] = [];
    for (const block of rawBlocks) {
      if (HEADING_REGEX.test(block.split('\n')[0] || '') && block.length <= 120) {
        currentSection = block.split('\n')[0].trim().slice(0, 90);
      }
      if (block.length <= maxChars) {
        atomicSegments.push(block);
      } else {
        const sentences = block.split(/(?<=[.!?؟۔\n])\s+/);
        let buf = '';
        for (const sent of sentences) {
          if (!sent.trim()) continue;
          if (buf && buf.length + sent.length + 1 > maxChars) {
            atomicSegments.push(buf.trim());
            buf = sent;
          } else {
            buf = buf ? `${buf} ${sent}` : sent;
          }
        }
        if (buf.trim()) atomicSegments.push(buf.trim());
      }
    }

    // Pack atomic segments into chunks respecting maxChars + safe sentence-level overlap
    let cur = '';
    for (const seg of atomicSegments) {
      if (HEADING_REGEX.test(seg) && seg.length <= 100) {
        currentSection = seg.slice(0, 90);
      }
      if (cur && cur.length + seg.length + 2 > maxChars) {
        const content = cur.trim();
        if (content.length >= 18) {
          chunks.push({
            tempId: `draft_${page.pageNumber}_${chunks.length + 1}`,
            chunkTitle: buildChunkTitle(content, currentSection, pageLabel, chunks.length),
            originalContent: content,
            sourcePage: pageLabel,
            sourceSection: currentSection,
            contentType: detectContentType(content),
            charCount: content.length
          });
        }
        // Safe overlap: take trailing whole words up to overlapChars
        const tail = overlapChars > 0 && content.length > overlapChars
          ? content.slice(content.length - overlapChars).replace(/^\S*\s+/, '').trim()
          : '';
        cur = tail ? `${tail}\n${seg}` : seg;
      } else {
        cur = cur ? `${cur}\n\n${seg}` : seg;
      }
    }

    if (cur.trim().length >= 18) {
      const content = cur.trim();
      chunks.push({
        tempId: `draft_${page.pageNumber}_${chunks.length + 1}`,
        chunkTitle: buildChunkTitle(content, currentSection, pageLabel, chunks.length),
        originalContent: content,
        sourcePage: pageLabel,
        sourceSection: currentSection,
        contentType: detectContentType(content),
        charCount: content.length
      });
    }
  }

  return chunks;
}

/**
 * Lightly cleans a rendered PDF/image canvas so faint pastel watermarks
 * (such as the diagonal pink "National Book Foundation" watermark) become white
 * while dark textbook text stays crisp for Tesseract OCR.
 */
function preprocessBookCanvasForOcr(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  try {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Faint pink/peach/light-grey watermark or pale background -> push to pure white
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isFaintRedWatermark = r > 185 && g > 130 && b > 130 && r - g > 15;
      if (lum > 195 || isFaintRedWatermark) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
      } else if (lum < 120) {
        // Dark ink -> darken slightly for higher OCR contrast
        d[i] = Math.max(0, r - 25);
        d[i + 1] = Math.max(0, g - 25);
        d[i + 2] = Math.max(0, b - 25);
      }
    }
    ctx.putImageData(img, 0, 0);
  } catch {
    // Ignore canvas security/memory errors and run OCR on original canvas
  }
}

function cleanOcrBookText(raw: string): string {
  return String(raw || '')
    .replace(/national\s+book\s+foundation/gi, '')
    .replace(/[|¦]{2,}/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface ExtractBookOptions {
  languageCode?: 'en' | 'ur';
  enableOcrFallback?: boolean;
  startPage?: number;
  endPage?: number;
  signal?: AbortSignal;
  onProgress?: (info: { currentPage: number; totalPages: number; mode?: 'text' | 'ocr' }) => void;
}

/**
 * Extracts text page-by-page from a PDF, TXT, MD, or textbook page image directly in the browser.
 * Automatically falls back to on-device browser OCR (tesseract.js) for scanned/image-only PDFs
 * (such as National Book Foundation Federal textbooks) with zero Hostinger server load.
 */
export async function extractBookFileInBrowser(
  file: File,
  onProgressOrOptions?:
    | ((info: { currentPage: number; totalPages: number; mode?: 'text' | 'ocr' }) => void)
    | ExtractBookOptions
): Promise<{
  pages: ExtractedBookPage[];
  totalPages: number;
  scannedPages: number[];
  ocrPagesCount: number;
  stoppedEarly?: boolean;
}> {
  const opts: ExtractBookOptions =
    typeof onProgressOrOptions === 'function'
      ? { onProgress: onProgressOrOptions, enableOcrFallback: true }
      : { enableOcrFallback: true, ...(onProgressOrOptions || {}) };
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'txt' || ext === 'md') {
    const raw = await file.text();
    // Split on form-feed or "--- Page X ---" markers if present, otherwise treat as single/multi virtual pages
    const rawParts = raw.includes('\f') ? raw.split('\f') : [raw];
    const pages: ExtractedBookPage[] = rawParts.map((txt, idx) => ({
      pageNumber: idx + 1,
      text: txt.trim(),
      isLikelyScanned: txt.trim().length < 15
    }));
    opts.onProgress?.({ currentPage: pages.length, totalPages: pages.length, mode: 'text' });
    return {
      pages,
      totalPages: pages.length,
      scannedPages: pages.filter((p) => p.isLikelyScanned).map((p) => p.pageNumber),
      ocrPagesCount: 0
    };
  }

  // Direct image upload (PNG/JPG/WebP textbook page)
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp') {
    opts.onProgress?.({ currentPage: 1, totalPages: 1, mode: 'ocr' });
    const Tesseract: any = await import('tesseract.js');
    const ocrLang = opts.languageCode === 'ur' ? 'urd+eng' : 'eng';
    const worker = await Tesseract.createWorker(ocrLang);
    try {
      const url = URL.createObjectURL(file);
      let text = '';
      try {
        const res = await worker.recognize(url);
        text = cleanOcrBookText(res?.data?.text || '');
      } finally {
        URL.revokeObjectURL(url);
      }
      const isLikelyScanned = text.length < 15;
      return {
        pages: [{ pageNumber: 1, text, isLikelyScanned, extractedViaOcr: !isLikelyScanned }],
        totalPages: 1,
        scannedPages: isLikelyScanned ? [1] : [],
        ocrPagesCount: isLikelyScanned ? 0 : 1
      };
    } finally {
      await worker.terminate().catch(() => {});
    }
  }

  if (ext === 'pdf') {
    const [pdfjsLib, workerMod] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    ]);
    if (pdfjsLib.GlobalWorkerOptions && workerMod?.default) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
    }
    const arrBuf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrBuf }).promise;
    const docTotalPages = Math.min(250, Number(pdf.numPages || 1)); // Safety cap 250 pages per book
    const startP = Math.max(1, Math.min(docTotalPages, Number(opts.startPage || 1)));
    const endP = Math.max(startP, Math.min(docTotalPages, Number(opts.endPage || docTotalPages)));
    const pages: ExtractedBookPage[] = [];
    const scannedPages: number[] = [];
    let ocrPagesCount = 0;
    let stoppedEarly = false;
    let ocrWorker: any = null;

    try {
      for (let p = startP; p <= endP; p++) {
        if (opts.signal?.aborted) {
          stoppedEarly = true;
          break;
        }
        opts.onProgress?.({ currentPage: p, totalPages: endP, mode: 'text' });
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        let lastY: number | null = null;
        let pageText = '';
        for (const item of content.items || []) {
          const str = String((item as any).str || '');
          const y = Array.isArray((item as any).transform) ? Math.round((item as any).transform[5]) : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
            pageText += '\n';
          } else if (pageText && !pageText.endsWith(' ') && !pageText.endsWith('\n')) {
            pageText += ' ';
          }
          pageText += str;
          if (y !== null) lastY = y;
        }
        let trimmed = pageText.trim();
        let extractedViaOcr = false;

        // If page has no selectable text layer (e.g., NBF scanned/outlined PDF), run on-device browser OCR!
        if (trimmed.length < 15 && opts.enableOcrFallback !== false && typeof document !== 'undefined') {
          if (opts.signal?.aborted) {
            stoppedEarly = true;
            break;
          }
          opts.onProgress?.({ currentPage: p, totalPages: endP, mode: 'ocr' });
          try {
            if (!ocrWorker) {
              const Tesseract: any = await import('tesseract.js');
              const ocrLang = opts.languageCode === 'ur' ? 'urd+eng' : 'eng';
              ocrWorker = await Tesseract.createWorker(ocrLang);
            }
            const viewport = page.getViewport({ scale: 1.65 });
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.floor(viewport.width));
            canvas.height = Math.max(1, Math.floor(viewport.height));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
              preprocessBookCanvasForOcr(canvas);
              const ocrRes = await ocrWorker.recognize(canvas);
              const ocrText = cleanOcrBookText(ocrRes?.data?.text || '');
              if (ocrText.length >= 15) {
                trimmed = ocrText;
                extractedViaOcr = true;
                ocrPagesCount += 1;
              }
            }
            // Free canvas memory immediately
            canvas.width = 0;
            canvas.height = 0;
          } catch {
            // Keep as scanned page if OCR fails on this specific page
          }
        }

        const isLikelyScanned = trimmed.length < 15;
        if (isLikelyScanned) scannedPages.push(p);
        pages.push({ pageNumber: p, text: trimmed, isLikelyScanned, extractedViaOcr });
      }
    } finally {
      if (ocrWorker) {
        await ocrWorker.terminate().catch(() => {});
      }
    }

    return { pages, totalPages: endP - startP + 1, scannedPages, ocrPagesCount, stoppedEarly };
  }

  throw new Error(`Unsupported file format (.${ext}). Please upload a PDF, TXT, MD, or textbook page image (.PNG/.JPG).`);
}
