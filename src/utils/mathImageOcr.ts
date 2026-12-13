/**
 * EduBridge On-Device Mathematics Layout & Stacked-Fraction OCR Engine
 *
 * Pure pixel-level ink extraction + horizontal notebook-line suppression +
 * geometric stacked-fraction segmentation (numerator / bar / denominator) +
 * operator recognition (+, -, =, ×, ÷) + Tesseract.js math-whitelist OCR.
 *
 * Zero paid APIs. Works 100% locally in the browser as a rock-solid fallback
 * whenever cloud Vision AI is unavailable, and handles handwritten stacked
 * fractions like "3/5 + 2/3" on lined notebook paper cleanly.
 */

export interface PixelBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface BinaryMask {
  width: number;
  height: number;
  /** 1 = dark ink pixel, 0 = white background */
  data: Uint8Array;
}

export type SegmentedMathToken =
  | { kind: 'fraction'; box: PixelBox; numBox: PixelBox; denBox: PixelBox; barY0: number; barY1: number }
  | { kind: 'operator'; box: PixelBox; symbol: '+' | '-' | '=' | '×' | '÷' }
  | { kind: 'expression'; box: PixelBox };

export interface OnDeviceMathOcrResult {
  text: string;
  confidence: number;
  usedStackedFractionLayout: boolean;
  detectedTokens: number;
}

/**
 * Step 1: Convert RGBA pixels into a clean binary ink mask.
 * - Computes paper background luminance adaptively (75th percentile).
 * - Preserves dark pen/pencil ink (including dark blue pen).
 * - Surgically removes ruled horizontal notebook lines without cutting digits.
 * - Removes solid colored outer borders and 1px speckle noise.
 */
export function buildCleanInkMask(rgba: Uint8ClampedArray, width: number, height: number): BinaryMask {
  const n = width * height;
  const lumArr = new Uint8Array(n);
  const hist = new Int32Array(256);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const lum = Math.round(0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]);
    lumArr[i] = lum;
    hist[lum]++;
  }

  // Estimate paper background luminance (75th percentile)
  let acc = 0;
  let paperLum = 215;
  const target = Math.floor(n * 0.75);
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= target) {
      paperLum = v;
      break;
    }
  }

  // Adaptive threshold: keep genuine dark ink, drop paper gray & light blue notebook lines
  const inkThreshold = Math.max(70, Math.min(155, Math.round(paperLum * 0.67)));
  const mask = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const lum = lumArr[i];

    // Faint blue/cyan notebook rules have higher luminance and blue dominance
    const isFaintBlueRule = b > r + 15 && b > g + 6 && lum > 118;
    // Vivid saturated bright border (e.g. bright magenta/cyan/blue frame)
    const isBrightFrame = Math.max(r, g, b) > 195 && Math.max(r, g, b) - Math.min(r, g, b) > 95;

    if (!isFaintBlueRule && !isBrightFrame && lum < inkThreshold) {
      mask[i] = 1;
    }
  }

  // Strip outer frame border lines (top/bottom/left/right 3% if > 70% filled)
  const borderY = Math.max(2, Math.floor(height * 0.03));
  const borderX = Math.max(2, Math.floor(width * 0.03));
  for (let y = 0; y < height; y++) {
    if (y < borderY || y >= height - borderY) {
      let count = 0;
      for (let x = 0; x < width; x++) count += mask[y * width + x];
      if (count > width * 0.6) {
        for (let x = 0; x < width; x++) mask[y * width + x] = 0;
      }
    }
  }
  for (let x = 0; x < width; x++) {
    if (x < borderX || x >= width - borderX) {
      let count = 0;
      for (let y = 0; y < height; y++) count += mask[y * width + x];
      if (count > height * 0.6) {
        for (let y = 0; y < height; y++) mask[y * width + x] = 0;
      }
    }
  }

  // Surgical Horizontal Notebook-Line Eraser:
  // If a row has a long horizontal run (>= 55% of width), erase ONLY thin rule pixels (vertical thickness <= 4px)
  const maxRuleThickness = Math.max(3, Math.round(height * 0.015));
  for (let y = 0; y < height; y++) {
    let rowInk = 0;
    for (let x = 0; x < width; x++) rowInk += mask[y * width + x];
    if (rowInk >= width * 0.55) {
      for (let x = 0; x < width; x++) {
        if (!mask[y * width + x]) continue;
        // Measure vertical stroke thickness at (x, y)
        let up = 0;
        while (y - up - 1 >= 0 && mask[(y - up - 1) * width + x] && up <= maxRuleThickness + 2) up++;
        let down = 0;
        while (y + down + 1 < height && mask[(y + down + 1) * width + x] && down <= maxRuleThickness + 2) down++;
        if (up + 1 + down <= maxRuleThickness) {
          mask[y * width + x] = 0;
        }
      }
    }
  }

  // Remove isolated 1px speckle noise (pixels with <= 1 neighbor in 3x3)
  const cleaned = new Uint8Array(mask);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (!mask[idx]) continue;
      let neighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          neighbors += mask[(y + dy) * width + (x + dx)];
        }
      }
      if (neighbors <= 1) cleaned[idx] = 0;
    }
  }

  return { width, height, data: cleaned };
}

function getBoxBounds(mask: BinaryMask, x0: number, y0: number, x1: number, y1: number): { box: PixelBox; ink: number } | null {
  let minX = x1;
  let minY = y1;
  let maxX = x0;
  let maxY = y0;
  let ink = 0;
  for (let y = y0; y <= y1; y++) {
    const rowOff = y * mask.width;
    for (let x = x0; x <= x1; x++) {
      if (mask.data[rowOff + x]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        ink++;
      }
    }
  }
  if (ink === 0) return null;
  return { box: { x0: minX, y0: minY, x1: maxX, y1: maxY }, ink };
}

/**
 * Step 2: Detect if a column box is a vertically stacked fraction (numerator / bar / denominator).
 */
export function detectStackedFractionInBox(
  mask: BinaryMask,
  box: PixelBox,
  maxTokenHeight = 0
): SegmentedMathToken | null {
  const cw = box.x1 - box.x0 + 1;
  const ch = box.y1 - box.y0 + 1;
  if (cw < 12 || ch < 36) return null;
  // A stacked fraction (numerator + bar + denominator) is never a tiny operator next to taller tokens
  if (maxTokenHeight > 0 && ch < maxTokenHeight * 0.52) return null;

  const ySearchStart = box.y0 + Math.floor(ch * 0.24);
  const ySearchEnd = box.y0 + Math.floor(ch * 0.76);

  // Measure per-row ink count and horizontal span inside this column
  const barRows: number[] = [];
  for (let y = ySearchStart; y <= ySearchEnd; y++) {
    const rowOff = y * mask.width;
    let firstX = -1;
    let lastX = -1;
    let count = 0;
    for (let x = box.x0; x <= box.x1; x++) {
      if (mask.data[rowOff + x]) {
        if (firstX === -1) firstX = x;
        lastX = x;
        count++;
      }
    }
    if (firstX !== -1) {
      const span = lastX - firstX + 1;
      // A fraction bar spans most of the column width and is mostly solid ink
      if (span >= cw * 0.6 && count >= cw * 0.45) {
        barRows.push(y);
      }
    }
  }

  if (barRows.length === 0) return null;

  // Group contiguous (allowing 2px vertical jitter for hand-drawn slanted bars) bar rows into bands
  const bands: Array<{ y0: number; y1: number; score: number }> = [];
  let bStart = barRows[0];
  let bEnd = barRows[0];
  let bCount = 1;
  for (let i = 1; i < barRows.length; i++) {
    if (barRows[i] <= bEnd + 3) {
      bEnd = barRows[i];
      bCount++;
    } else {
      bands.push({ y0: bStart, y1: bEnd, score: bCount });
      bStart = barRows[i];
      bEnd = barRows[i];
      bCount = 1;
    }
  }
  bands.push({ y0: bStart, y1: bEnd, score: bCount });

  // Evaluate candidate fraction bars (prefer band closest to vertical center)
  const midY = (box.y0 + box.y1) / 2;
  bands.sort((a, b) => Math.abs((a.y0 + a.y1) / 2 - midY) - Math.abs((b.y0 + b.y1) / 2 - midY));

  for (const band of bands) {
    const bandH = band.y1 - band.y0 + 1;
    if (bandH > Math.max(18, ch * 0.24)) continue;

    // Find the clean whitespace valley above and below the bar so slanted hand-drawn bar ends
    // never leak into the numerator or denominator boxes
    const valleyReach = Math.max(8, Math.round(ch * 0.12));
    let numY1 = Math.max(box.y0, band.y0 - 2);
    let minUpInk = Number.POSITIVE_INFINITY;
    for (let y = band.y0 - 1; y >= Math.max(box.y0 + 6, band.y0 - valleyReach); y--) {
      let rowInk = 0;
      const rowOff = y * mask.width;
      for (let x = box.x0; x <= box.x1; x++) rowInk += mask.data[rowOff + x];
      if (rowInk <= minUpInk) {
        minUpInk = rowInk;
        numY1 = y;
        if (rowInk === 0) break;
      }
    }

    let denY0 = Math.min(box.y1, band.y1 + 2);
    let minDownInk = Number.POSITIVE_INFINITY;
    for (let y = band.y1 + 1; y <= Math.min(box.y1 - 6, band.y1 + valleyReach); y++) {
      let rowInk = 0;
      const rowOff = y * mask.width;
      for (let x = box.x0; x <= box.x1; x++) rowInk += mask.data[rowOff + x];
      if (rowInk <= minDownInk) {
        minDownInk = rowInk;
        denY0 = y;
        if (rowInk === 0) break;
      }
    }

    if (numY1 <= box.y0 + 4 || denY0 >= box.y1 - 4) continue;

    const numRes = getBoxBounds(mask, box.x0, box.y0, box.x1, numY1);
    const denRes = getBoxBounds(mask, box.x0, denY0, box.x1, box.y1);
    if (!numRes || !denRes) continue;

    const numH = numRes.box.y1 - numRes.box.y0 + 1;
    const denH = denRes.box.y1 - denRes.box.y0 + 1;
    const numW = numRes.box.x1 - numRes.box.x0 + 1;
    const denW = denRes.box.x1 - denRes.box.x0 + 1;
    const minDigitH = Math.max(10, ch * 0.16);
    const minDigitW = Math.max(6, cw * 0.22);

    if (
      numH >= minDigitH &&
      denH >= minDigitH &&
      numW >= minDigitW &&
      denW >= minDigitW &&
      numRes.ink >= 20 &&
      denRes.ink >= 20
    ) {
      return {
        kind: 'fraction',
        box,
        numBox: numRes.box,
        denBox: denRes.box,
        barY0: band.y0,
        barY1: band.y1
      };
    }
  }

  return null;
}

/**
 * Step 3: Geometrically classify a small operator box (+, -, =, ÷, ×) between expressions.
 */
export function classifyOperatorBox(mask: BinaryMask, box: PixelBox, maxTokenHeight: number): '+' | '-' | '=' | '×' | '÷' | null {
  const w = box.x1 - box.x0 + 1;
  const h = box.y1 - box.y0 + 1;
  if (w < 4 || h < 2) return null;

  // Operators between fractions are shorter than the full stacked fraction height
  if (h > maxTokenHeight * 0.62) return null;

  const aspect = w / h;

  // 1. Minus sign: wide and flat
  if (aspect >= 2.2) return '-';

  // 2. Plus sign: roughly square, strong horizontal & vertical mid-strokes, mostly empty corners
  if (aspect >= 0.55 && aspect <= 1.85) {
    const cx = Math.floor((box.x0 + box.x1) / 2);
    const cy = Math.floor((box.y0 + box.y1) / 2);
    const bandX = Math.max(2, Math.floor(w * 0.22));
    const bandY = Math.max(2, Math.floor(h * 0.22));

    let horizMidInk = 0;
    let vertMidInk = 0;
    let cornerInk = 0;
    let totalInk = 0;

    for (let y = box.y0; y <= box.y1; y++) {
      const rowOff = y * mask.width;
      const inHMid = Math.abs(y - cy) <= bandY;
      for (let x = box.x0; x <= box.x1; x++) {
        if (!mask.data[rowOff + x]) continue;
        totalInk++;
        const inVMid = Math.abs(x - cx) <= bandX;
        if (inHMid) horizMidInk++;
        if (inVMid) vertMidInk++;
        if (!inHMid && !inVMid) cornerInk++;
      }
    }

    if (totalInk > 0) {
      const cornerRatio = cornerInk / totalInk;
      const horizRatio = horizMidInk / totalInk;
      const vertRatio = vertMidInk / totalInk;
      if (cornerRatio < 0.22 && horizRatio > 0.35 && vertRatio > 0.35) {
        return '+';
      }
      if (cornerRatio > 0.45 && aspect >= 0.65 && aspect <= 1.5) {
        return '×';
      }
    }
  }

  // 3. Equals sign: two distinct horizontal bars separated by a vertical whitespace gap
  if (aspect >= 0.9 && aspect <= 3.0) {
    let emptyMidRows = 0;
    const midY0 = box.y0 + Math.floor(h * 0.32);
    const midY1 = box.y0 + Math.floor(h * 0.68);
    for (let y = midY0; y <= midY1; y++) {
      let rowInk = 0;
      for (let x = box.x0; x <= box.x1; x++) rowInk += mask.data[y * mask.width + x];
      if (rowInk === 0) emptyMidRows++;
    }
    if (emptyMidRows >= Math.max(2, Math.floor(h * 0.14))) {
      return '=';
    }
  }

  return null;
}

/**
 * Segment a clean binary mask left-to-right into horizontal token columns,
 * and classify stacked fractions and math operators.
 */
export function segmentMathTokens(mask: BinaryMask): SegmentedMathToken[] {
  const { width, height, data } = mask;
  const colCounts = new Int32Array(width);
  let totalInk = 0;

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      if (data[rowOff + x]) {
        colCounts[x]++;
        totalInk++;
      }
    }
  }
  if (totalInk < 20) return [];

  // Merge tiny horizontal gaps (<= 1.2% of width) inside a single glyph/fraction
  const maxGap = Math.max(2, Math.round(width * 0.012));
  const rawCols: Array<{ x0: number; x1: number }> = [];
  let inSpan = false;
  let sStart = 0;
  let gap = 0;

  for (let x = 0; x < width; x++) {
    if (colCounts[x] > 0) {
      if (!inSpan) {
        inSpan = true;
        sStart = x;
      }
      gap = 0;
    } else if (inSpan) {
      gap++;
      if (gap > maxGap) {
        rawCols.push({ x0: sStart, x1: x - gap });
        inSpan = false;
      }
    }
  }
  if (inSpan) {
    let xEnd = width - 1;
    while (xEnd > sStart && colCounts[xEnd] === 0) xEnd--;
    rawCols.push({ x0: sStart, x1: xEnd });
  }

  // Compute tight bounding boxes and filter out tiny noise columns
  const boxes: PixelBox[] = [];
  for (const col of rawCols) {
    const res = getBoxBounds(mask, col.x0, 0, col.x1, height - 1);
    if (!res) continue;
    const bw = res.box.x1 - res.box.x0 + 1;
    const bh = res.box.y1 - res.box.y0 + 1;
    if (res.ink >= Math.max(10, totalInk * 0.004) && (bw >= 4 || bh >= 4)) {
      boxes.push(res.box);
    }
  }

  if (boxes.length === 0) return [];

  const maxTokenHeight = Math.max(...boxes.map((b) => b.y1 - b.y0 + 1));

  // Pass 1: Detect stacked fractions (passing maxTokenHeight so small operators like '+' are never misclassified)
  const tokens: SegmentedMathToken[] = boxes.map((box) => {
    const frac = detectStackedFractionInBox(mask, box, maxTokenHeight);
    if (frac) return frac;
    return { kind: 'expression', box };
  });

  const hasAnyFraction = tokens.some((t) => t.kind === 'fraction');
  if (!hasAnyFraction) return tokens;

  // Pass 2: Classify operators between/around fractions
  return tokens.map((tok) => {
    if (tok.kind !== 'expression') return tok;
    const op = classifyOperatorBox(mask, tok.box, maxTokenHeight);
    if (op) return { kind: 'operator', box: tok.box, symbol: op };
    return tok;
  });
}

/**
 * Render a sub-box of a BinaryMask onto a padded white HTMLCanvasElement data URL
 * sized cleanly (~110px tall) with light 1px stroke thickening so thin handwritten
 * pen strokes read reliably in Tesseract LSTM.
 */
function renderMaskBoxToDataUrl(mask: BinaryMask, box: PixelBox, targetHeight = 110, thickenStrokes = true): string {
  const bw = Math.max(1, box.x1 - box.x0 + 1);
  const bh = Math.max(1, box.y1 - box.y0 + 1);
  const scale = Math.min(3.5, Math.max(1, targetHeight / bh));
  const drawW = Math.max(8, Math.round(bw * scale));
  const drawH = Math.max(8, Math.round(bh * scale));
  const pad = 28;

  // Optional 1px 3x3 dilation so thin ballpoint pen strokes look crisp like printed font
  const boxMask = new Uint8Array(bw * bh);
  for (let y = 0; y < bh; y++) {
    const maskRow = (box.y0 + y) * mask.width;
    for (let x = 0; x < bw; x++) {
      if (!mask.data[maskRow + box.x0 + x]) continue;
      if (!thickenStrokes) {
        boxMask[y * bw + x] = 1;
      } else {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ny = y + dy;
            const nx = x + dx;
            if (ny >= 0 && ny < bh && nx >= 0 && nx < bw) boxMask[ny * bw + nx] = 1;
          }
        }
      }
    }
  }

  // Draw 1:1 binary mask onto small temp canvas first
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = bw;
  srcCanvas.height = bh;
  const sCtx = srcCanvas.getContext('2d')!;
  const imgData = sCtx.createImageData(bw, bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const val = boxMask[y * bw + x] ? 0 : 255;
      const p = (y * bw + x) * 4;
      imgData.data[p] = val;
      imgData.data[p + 1] = val;
      imgData.data[p + 2] = val;
      imgData.data[p + 3] = 255;
    }
  }
  sCtx.putImageData(imgData, 0, 0);

  // Scale onto padded output canvas
  const outCanvas = document.createElement('canvas');
  outCanvas.width = drawW + pad * 2;
  outCanvas.height = drawH + pad * 2;
  const oCtx = outCanvas.getContext('2d')!;
  oCtx.fillStyle = '#ffffff';
  oCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  oCtx.imageSmoothingEnabled = true;
  oCtx.drawImage(srcCanvas, pad, pad, drawW, drawH);
  return outCanvas.toDataURL('image/png');
}

function cleanMathTokenText(raw: string): string {
  return String(raw || '')
    .replace(/\s+/g, '')
    .replace(/[|lI]/g, '1')
    .replace(/[Oo]/g, '0')
    .replace(/[Ss]/g, '5')
    .replace(/[Zz]/g, '2')
    .replace(/[Bb]/g, '8')
    .trim();
}

/**
 * Full Browser On-Device Math OCR Pipeline:
 * 1. Loads the cropped image onto an offscreen canvas.
 * 2. Builds a notebook-line-free binary ink mask.
 * 3. Segments stacked fractions & operators geometrically.
 * 4. Uses Tesseract.js with a single reusable worker + math whitelist for sub-boxes.
 * 5. Falls back to full-crop cleaned OCR for regular printed equations / word problems.
 */
export async function recognizeMathFromCropDataUrl(colorCropDataUrl: string): Promise<OnDeviceMathOcrResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode cropped image.'));
    el.src = colorCropDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const mask = buildCleanInkMask(imgData.data, canvas.width, canvas.height);
  const tokens = segmentMathTokens(mask);
  const hasStackedFraction = tokens.some((t) => t.kind === 'fraction');

  const Tesseract: any = await import('tesseract.js');
  const worker = await Tesseract.createWorker('eng');

  try {
    if (hasStackedFraction) {
      const recognizeSubBox = async (subBox: PixelBox) => {
        const bw = subBox.x1 - subBox.x0 + 1;
        const bh = subBox.y1 - subBox.y0 + 1;
        const isSingleGlyph = bw / Math.max(1, bh) < 1.25;
        await worker.setParameters({
          tessedit_pageseg_mode: isSingleGlyph ? '10' : '7', // PSM 10 = single char, PSM 7 = single line
          tessedit_char_whitelist: '0123456789xyzXYZ()+-=.'
        });
        const boxUrl = renderMaskBoxToDataUrl(mask, subBox, 115, true);
        return worker.recognize(boxUrl);
      };

      const parts: string[] = [];
      const confs: number[] = [];

      for (const tok of tokens) {
        if (tok.kind === 'operator') {
          parts.push(tok.symbol);
          confs.push(92);
        } else if (tok.kind === 'fraction') {
          const numRes = await recognizeSubBox(tok.numBox);
          const denRes = await recognizeSubBox(tok.denBox);

          const numText = cleanMathTokenText(numRes?.data?.text || '');
          const denText = cleanMathTokenText(denRes?.data?.text || '');
          confs.push(
            typeof numRes?.data?.confidence === 'number' ? numRes.data.confidence : 70,
            typeof denRes?.data?.confidence === 'number' ? denRes.data.confidence : 70
          );

          if (numText && denText) {
            parts.push(`${numText}/${denText}`);
          } else if (numText || denText) {
            parts.push(`${numText || '?'}/${denText || '?'}`);
          }
        } else {
          const res = await recognizeSubBox(tok.box);
          const txt = cleanMathTokenText(res?.data?.text || '');
          if (txt) {
            parts.push(txt);
            confs.push(typeof res?.data?.confidence === 'number' ? res.data.confidence : 70);
          }
        }
      }

      const assembled = parts.join(' ').replace(/\s+/g, ' ').trim();
      const avgConf = confs.length > 0 ? confs.reduce((a, b) => a + b, 0) / confs.length : 72;
      if (assembled) {
        return {
          text: assembled,
          confidence: Math.max(60, Math.min(96, Math.round(avgConf))),
          usedStackedFractionLayout: true,
          detectedTokens: tokens.length
        };
      }
    }

    // Standard cleaned full-crop OCR (for printed equations, algebra, word problems)
    await worker.setParameters({
      tessedit_pageseg_mode: '6',
      tessedit_char_whitelist: ''
    });
    const fullBox: PixelBox = { x0: 0, y0: 0, x1: mask.width - 1, y1: mask.height - 1 };
    const cleanFullUrl = renderMaskBoxToDataUrl(mask, fullBox, Math.min(480, mask.height), false);
    const res = await worker.recognize(cleanFullUrl);
    const rawText = String(res?.data?.text || '').trim();
    const conf = typeof res?.data?.confidence === 'number' ? res.data.confidence : 60;
    return {
      text: rawText,
      confidence: Math.round(conf),
      usedStackedFractionLayout: false,
      detectedTokens: tokens.length
    };
  } finally {
    await worker.terminate();
  }
}
