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
    if (cleaned.length < 25) continue;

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
        if (content.length >= 30) {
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

    if (cur.trim().length >= 30) {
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
 * Extracts text page-by-page from a PDF, TXT, or MD file directly in the browser.
 * Detects scanned/image-only PDF pages cleanly so Admin is alerted rather than storing empty text.
 */
export async function extractBookFileInBrowser(
  file: File,
  onProgress?: (info: { currentPage: number; totalPages: number }) => void
): Promise<{
  pages: ExtractedBookPage[];
  totalPages: number;
  scannedPages: number[];
}> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (ext === 'txt' || ext === 'md') {
    const raw = await file.text();
    // Split on form-feed or "--- Page X ---" markers if present, otherwise treat as single/multi virtual pages
    const rawParts = raw.includes('\f') ? raw.split('\f') : [raw];
    const pages: ExtractedBookPage[] = rawParts.map((txt, idx) => ({
      pageNumber: idx + 1,
      text: txt.trim(),
      isLikelyScanned: txt.trim().length < 20
    }));
    onProgress?.({ currentPage: pages.length, totalPages: pages.length });
    return {
      pages,
      totalPages: pages.length,
      scannedPages: pages.filter((p) => p.isLikelyScanned).map((p) => p.pageNumber)
    };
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
    const totalPages = Math.min(250, Number(pdf.numPages || 1)); // Safety cap 250 pages per book
    const pages: ExtractedBookPage[] = [];
    const scannedPages: number[] = [];

    for (let p = 1; p <= totalPages; p++) {
      onProgress?.({ currentPage: p, totalPages });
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
      const trimmed = pageText.trim();
      const isLikelyScanned = trimmed.length < 20;
      if (isLikelyScanned) scannedPages.push(p);
      pages.push({ pageNumber: p, text: trimmed, isLikelyScanned });
    }

    return { pages, totalPages, scannedPages };
  }

  throw new Error(`Unsupported file format (.${ext}). Please upload a digital PDF, TXT, or MD file.`);
}
