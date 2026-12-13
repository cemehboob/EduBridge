import React, { useEffect, useRef, useState } from 'react';
import { Crop, RotateCw, RotateCcw, Sparkles, Loader2, Maximize2 } from 'lucide-react';

export interface CropRect {
  // Normalized 0..1 coordinates relative to displayed image
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ImageQuestionCropperProps {
  imageDataUrl: string;
  sourceLabel: string;
  extracting: boolean;
  initialCrop?: CropRect;
  onExtractCropped: (payload: {
    colorCropDataUrl: string;
    cleanedCropDataUrl: string;
    sourceLabel: string;
  }) => void;
  onCancel?: () => void;
}

type DragMode = 'move' | 'tl' | 'tr' | 'bl' | 'br' | null;

const DEFAULT_CROP: CropRect = { x: 0.1, y: 0.15, w: 0.8, h: 0.7 };

export const ImageQuestionCropper: React.FC<ImageQuestionCropperProps> = ({
  imageDataUrl,
  sourceLabel,
  extracting,
  initialCrop,
  onExtractCropped,
  onCancel
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<CropRect>(initialCrop || DEFAULT_CROP);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [enhanceInk, setEnhanceInk] = useState<boolean>(true);
  const [dragMode, setDragMode] = useState<DragMode>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number; startCrop: CropRect }>({
    clientX: 0,
    clientY: 0,
    startCrop: initialCrop || DEFAULT_CROP
  });

  useEffect(() => {
    setCrop(initialCrop || DEFAULT_CROP);
    setRotationDeg(0);
  }, [imageDataUrl]);

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setDragMode(mode);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startCrop: { ...crop }
    };
  };

  useEffect(() => {
    if (!dragMode) return;
    const onPointerMove = (e: PointerEvent) => {
      const box = containerRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0 || box.height <= 0) return;

      const dx = (e.clientX - dragStartRef.current.clientX) / box.width;
      const dy = (e.clientY - dragStartRef.current.clientY) / box.height;
      const s = dragStartRef.current.startCrop;
      const minSize = 0.08;

      if (dragMode === 'move') {
        const nx = Math.max(0, Math.min(1 - s.w, s.x + dx));
        const ny = Math.max(0, Math.min(1 - s.h, s.y + dy));
        setCrop({ ...s, x: nx, y: ny });
      } else if (dragMode === 'tl') {
        const nx = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const ny = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        setCrop({ x: nx, y: ny, w: s.x + s.w - nx, h: s.y + s.h - ny });
      } else if (dragMode === 'tr') {
        const nw = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
        const ny = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        setCrop({ x: s.x, y: ny, w: nw, h: s.y + s.h - ny });
      } else if (dragMode === 'bl') {
        const nx = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const nh = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
        setCrop({ x: nx, y: s.y, w: s.x + s.w - nx, h: nh });
      } else if (dragMode === 'br') {
        const nw = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
        const nh = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
        setCrop({ x: s.x, y: s.y, w: nw, h: nh });
      }
    };

    const onPointerUp = () => setDragMode(null);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [dragMode]);

  const handleExtract = () => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) return;

    // 1. Render full rotated image onto an offscreen canvas first
    const rotRad = (rotationDeg * Math.PI) / 180;
    const isSideways = rotationDeg % 180 !== 0;
    const fullW = isSideways ? img.naturalHeight : img.naturalWidth;
    const fullH = isSideways ? img.naturalWidth : img.naturalHeight;

    const rotCanvas = document.createElement('canvas');
    rotCanvas.width = fullW;
    rotCanvas.height = fullH;
    const rCtx = rotCanvas.getContext('2d');
    if (!rCtx) return;
    rCtx.translate(fullW / 2, fullH / 2);
    rCtx.rotate(rotRad);
    rCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

    // 2. Crop strictly to the user's Focus Frame
    const sx = Math.round(crop.x * fullW);
    const sy = Math.round(crop.y * fullH);
    const sw = Math.max(16, Math.round(crop.w * fullW));
    const sh = Math.max(16, Math.round(crop.h * fullH));

    // Scale up small crops slightly so OCR reads digits cleanly (max 1400px wide)
    const scale = Math.min(2.2, Math.max(1, 900 / Math.max(sw, sh)));
    const outW = Math.min(1400, Math.round(sw * scale));
    const outH = Math.min(1400, Math.round(sh * scale));

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = outW;
    colorCanvas.height = outH;
    const cCtx = colorCanvas.getContext('2d');
    if (!cCtx) return;
    cCtx.fillStyle = '#ffffff';
    cCtx.fillRect(0, 0, outW, outH);
    cCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);
    const colorCropDataUrl = colorCanvas.toDataURL('image/png');

    // 3. Optional Ink Enhancement & Notebook-Line Suppression for local OCR
    let cleanedCropDataUrl = colorCropDataUrl;
    if (enhanceInk) {
      const cleanCanvas = document.createElement('canvas');
      cleanCanvas.width = outW;
      cleanCanvas.height = outH;
      const kCtx = cleanCanvas.getContext('2d');
      if (kCtx) {
        kCtx.drawImage(colorCanvas, 0, 0);
        const imgData = kCtx.getImageData(0, 0, outW, outH);
        const d = imgData.data;
        // Compute adaptive luminance threshold to suppress light notebook rules & paper gray
        let sumLum = 0;
        for (let i = 0; i < d.length; i += 4) {
          sumLum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        }
        const avgLum = sumLum / (d.length / 4);
        const threshold = Math.max(85, Math.min(175, avgLum * 0.78));

        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          // Suppress faint cyan/blue ruled notebook lines (high blue + moderate luminance)
          const isFaintBlueRule = b > r + 18 && b > g + 8 && lum > 135;
          const outVal = isFaintBlueRule || lum >= threshold ? 255 : 0;
          d[i] = outVal;
          d[i + 1] = outVal;
          d[i + 2] = outVal;
          d[i + 3] = 255;
        }
        kCtx.putImageData(imgData, 0, 0);
        cleanedCropDataUrl = cleanCanvas.toDataURL('image/png');
      }
    }

    onExtractCropped({ colorCropDataUrl, cleanedCropDataUrl, sourceLabel });
  };

  return (
    <div className="bg-slate-950 rounded-2xl p-4 space-y-3 border border-indigo-500/40 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
          <Crop className="w-4 h-4" />
          <span>Focus Frame — Drag &amp; Resize Box Around ONE Question ({sourceLabel})</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRotationDeg((r) => (r + 90) % 360)}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
          </button>
          <button
            type="button"
            onClick={() => setCrop({ x: 0.02, y: 0.02, w: 0.96, h: 0.96 })}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Full Sheet
          </button>
          <button
            type="button"
            onClick={() => setCrop(DEFAULT_CROP)}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Frame
          </button>
        </div>
      </div>

      {/* Interactive Image + Draggable/Resizable Focus Frame */}
      <div className="flex justify-center bg-black/70 rounded-xl p-2 overflow-hidden">
        <div
          ref={containerRef}
          className="relative inline-block max-w-full select-none touch-none"
        >
          <img
            ref={imgRef}
            src={imageDataUrl}
            alt="Uploaded math sheet"
            draggable={false}
            style={{ transform: `rotate(${rotationDeg}deg)` }}
            className="max-h-[380px] max-w-full block rounded-lg pointer-events-none"
          />

          {/* Translucent dark masks outside focus box */}
          <div className="absolute inset-x-0 top-0 bg-black/55 pointer-events-none" style={{ height: `${crop.y * 100}%` }} />
          <div className="absolute inset-x-0 bottom-0 bg-black/55 pointer-events-none" style={{ height: `${Math.max(0, (1 - crop.y - crop.h) * 100)}%` }} />
          <div
            className="absolute left-0 bg-black/55 pointer-events-none"
            style={{ top: `${crop.y * 100}%`, height: `${crop.h * 100}%`, width: `${crop.x * 100}%` }}
          />
          <div
            className="absolute right-0 bg-black/55 pointer-events-none"
            style={{ top: `${crop.y * 100}%`, height: `${crop.h * 100}%`, width: `${Math.max(0, (1 - crop.x - crop.w) * 100)}%` }}
          />

          {/* Active Focus Box (Drag center to move; drag 4 corners to expand/shrink) */}
          <div
            onPointerDown={(e) => startDrag('move', e)}
            style={{
              left: `${crop.x * 100}%`,
              top: `${crop.y * 100}%`,
              width: `${crop.w * 100}%`,
              height: `${crop.h * 100}%`
            }}
            className="absolute border-2 border-dashed border-sky-400 bg-sky-400/10 cursor-move shadow-[0_0_0_1px_rgba(255,255,255,0.4)]"
          >
            <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-sky-500 text-slate-950 text-[10px] font-extrabold whitespace-nowrap pointer-events-none">
              Focus Question Area
            </div>

            {/* 4 Corner Resize Handles (Large touch-friendly targets) */}
            <button
              type="button"
              aria-label="Resize top-left"
              onPointerDown={(e) => startDrag('tl', e)}
              className="absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nwse-resize"
            />
            <button
              type="button"
              aria-label="Resize top-right"
              onPointerDown={(e) => startDrag('tr', e)}
              className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nesw-resize"
            />
            <button
              type="button"
              aria-label="Resize bottom-left"
              onPointerDown={(e) => startDrag('bl', e)}
              className="absolute -bottom-2.5 -left-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nesw-resize"
            />
            <button
              type="button"
              aria-label="Resize bottom-right"
              onPointerDown={(e) => startDrag('br', e)}
              className="absolute -bottom-2.5 -right-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nwse-resize"
            />
          </div>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={enhanceInk}
            onChange={(e) => setEnhanceInk(e.target.checked)}
            className="accent-sky-400"
          />
          <span>Remove notebook lines &amp; boost ink contrast for OCR</span>
        </label>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={extracting}
            onClick={handleExtract}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-400 to-teal-400 hover:opacity-95 disabled:opacity-50 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{extracting ? 'Extracting Framed Area...' : 'Extract Framed Question'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
