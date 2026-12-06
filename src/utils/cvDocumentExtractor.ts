/**
 * Client-side CV / Resume Document Text Extractor
 * Supports PDF (via pdfjs-dist), DOCX (native ZIP + XML), DOC/RTF, TXT, MD, and JSON.
 */

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(compressed as unknown as BufferSource);
    writer.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(out);
  }
  throw new Error('Browser does not support DecompressionStream for DOCX extraction.');
}

/**
 * Pure-JS ZIP reader targeting word/header*.xml and word/document.xml inside a .docx archive.
 */
async function extractTextFromDocxArrayBuffer(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Locate End of Central Directory (EOCD) signature 0x06054b50
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid DOCX archive structure.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  const xmlEntries: { name: string; xml: string }[] = [];
  let ptr = centralDirOffset;

  for (let i = 0; i < totalEntries && ptr + 46 <= bytes.length; i++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const fileNameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);

    const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + fileNameLen));
    ptr += 46 + fileNameLen + extraLen + commentLen;

    const isTargetXml =
      fileName === 'word/document.xml' ||
      /^word\/header\d*\.xml$/i.test(fileName);
    if (!isTargetXml) continue;

    if (localHeaderOffset + 30 > bytes.length) continue;
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);

    let inflated: Uint8Array;
    if (compressionMethod === 0) {
      inflated = rawSlice;
    } else if (compressionMethod === 8) {
      inflated = await inflateRaw(rawSlice);
    } else {
      continue;
    }

    xmlEntries.push({ name: fileName, xml: decoder.decode(inflated) });
  }

  // Headers first, then main document body
  xmlEntries.sort((a, b) => {
    if (a.name === 'word/document.xml') return 1;
    if (b.name === 'word/document.xml') return -1;
    return a.name.localeCompare(b.name);
  });

  const sections: string[] = [];
  for (const entry of xmlEntries) {
    // Convert Word XML paragraph, break, tab, and cell tags to clean plain text
    const text = entry.xml
      .replace(/<w:tab[^>]*\/>/g, ' | ')
      .replace(/<w:br[^>]*\/>/g, '\n')
      .replace(/<\/w:tc>/g, ' | ')
      .replace(/<\/w:tr>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<[^>]+>/g, '')
      .split('\n')
      .map((line) => decodeXmlEntities(line).replace(/\s*\|\s*$/, '').replace(/\s{2,}/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
    if (text) sections.push(text);
  }

  return sections.join('\n');
}

async function extractTextFromPdfArrayBuffer(buffer: ArrayBuffer): Promise<string> {
  const pdfjs: any = await import('pdfjs-dist');
  if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
    // Use workerless / inline fallback safely in browser
    try {
      const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    } catch {
      // Fallback handled by pdfjs
    }
  }

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; str: string }[]>();

    for (const item of content.items as any[]) {
      const str = typeof item.str === 'string' ? item.str : '';
      if (!str.trim()) continue;
      const transform = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
      const x = Math.round(transform[4] || 0);
      const y = Math.round((transform[5] || 0) / 3) * 3; // bucket within 3pt tolerance
      const list = rows.get(y) || [];
      list.push({ x, str });
      rows.set(y, list);
    }

    const sortedY = Array.from(rows.keys()).sort((a, b) => b - a);
    const pageLines = sortedY
      .map((y) => {
        const items = (rows.get(y) || []).sort((a, b) => a.x - b.x);
        return items.map((it) => it.str).join(' ').replace(/\s{2,}/g, ' ').trim();
      })
      .filter(Boolean);

    if (pageLines.length > 0) {
      pages.push(pageLines.join('\n'));
    }
  }

  return pages.join('\n\n');
}

function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line/g, '\n')
    .replace(/\\tab/g, ' | ')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

function extractTextFromLegacyDoc(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const asLatin = new TextDecoder('latin1').decode(bytes);

  // Many ".doc" exports (including EduBridge Word exports) are HTML or RTF
  if (/<html[\s>]|<body[\s>]|<p[\s>]/i.test(asLatin.slice(0, 2000))) {
    return asLatin
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .split('\n')
      .map((l) => decodeXmlEntities(l).replace(/\s{2,}/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
  }

  if (asLatin.trimStart().startsWith('{\\rtf')) {
    return stripRtf(asLatin);
  }

  // Fallback for binary OLE .doc: extract readable ASCII/UTF-8 text runs
  const runs = asLatin.match(/[A-Za-z0-9@.+:,;()\-/|&' ]{6,}/g) || [];
  const filtered = runs
    .map((r) => r.replace(/\s{2,}/g, ' ').trim())
    .filter((r) => r.length >= 4 && !/^(Root Entry|WordDocument|CompObj|SummaryInformation|Microsoft Word|Normal\.dotm|Times New Roman|Calibri|Cambria|Arial)$/i.test(r));
  return filtered.join('\n');
}

export async function extractTextFromCvFile(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    return extractTextFromPdfArrayBuffer(buffer);
  }

  if (
    lower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return extractTextFromDocxArrayBuffer(buffer);
  }

  if (lower.endsWith('.rtf') || file.type === 'application/rtf') {
    const raw = new TextDecoder('utf-8').decode(buffer);
    return stripRtf(raw);
  }

  if (lower.endsWith('.doc') || file.type === 'application/msword') {
    // Check if it's actually a ZIP-based DOCX saved with .doc extension
    const bytes = new Uint8Array(buffer);
    if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return extractTextFromDocxArrayBuffer(buffer);
    }
    return extractTextFromLegacyDoc(buffer);
  }

  // Plain text, JSON, Markdown
  return new TextDecoder('utf-8').decode(buffer);
}
