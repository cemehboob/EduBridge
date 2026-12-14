import React, { useEffect, useRef, useState } from 'react';
import {
  Calculator,
  Upload,
  Camera,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
  Sparkles,
  ShieldCheck,
  X,
  FileText
} from 'lucide-react';
import type { MathSimulationRecord, MathSimulationTemplateId } from '../../types/mathEngine';
import { MathInteractiveSimulators } from './MathInteractiveSimulators';
import { ImageQuestionCropper, type CropRect } from './ImageQuestionCropper';
import { recognizeMathFromCropDataUrl } from '../../utils/mathImageOcr';

interface SolvedMathResult {
  status: 'verified' | 'requires_user_correction' | 'validation_failed';
  questionId: string;
  inputMethod: 'manual' | 'file_upload' | 'camera';
  originalQuestion: string;
  normalizedExpression: string;
  identifiedTopic: string;
  givenInformation: string[];
  requiredResult: string;
  formulaOrRule: string;
  stepByStepSolution: Array<{ stepNumber: number; title: string; calculation: string; explanation: string }>;
  finalAnswer: string;
  independentVerification: string;
  commonMistakes: string[];
  hintText: string;
  uncertaintyWarnings: string[];
  validationErrors: string[];
  simulatorAvailable: boolean;
  simulatorNotice?: string;
  recommendedTemplateId: MathSimulationTemplateId | null;
  simulation: MathSimulationRecord | null;
}

interface MathQuestionSolverSectionProps {
  language: string;
  lessonId?: string;
  authHeaders: Record<string, string>;
}

const EXAMPLE_QUESTIONS = [
  'Solve 2x + 4 = 12',
  'Calculate 25% of 200',
  'Find the area of a rectangle with length 8 cm and width 5 cm',
  'Calculate 1/2 + 1/4',
  'Solve x² - 5x + 6 = 0',
  'Find the value of sin 30°',
  'Draw the graph of y = 2x + 1',
  '8 + 5'
];

const MATH_SYMBOLS = ['²', '³', '√', '÷', '×', 'π', '°', '=', '+', '-', '(', ')'];
const ALLOWED_EXTS = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt'];

function splitMultiQuestions(rawText: string): string[] {
  const cleaned = rawText.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const numbered = cleaned
    .split(/\n(?=\s*(?:Q?\d+[\).:\-]\s+))/i)
    .map((s) => s.replace(/^\s*Q?\d+[\).:\-]\s+/i, '').trim())
    .filter((s) => s.length >= 3);
  if (numbered.length > 1) return numbered.slice(0, 10);
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);
  // Only treat unnumbered lines as separate questions when every line looks like a real equation or full sentence
  const allLookIndependent =
    lines.length > 1 &&
    lines.length <= 8 &&
    lines.every((l) => l.length >= 8 || /[=+\-*/÷×]/.test(l));
  return allLookIndependent ? lines : [cleaned.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim()];
}

export const MathQuestionSolverSection: React.FC<MathQuestionSolverSectionProps> = ({
  language,
  lessonId,
  authHeaders
}) => {
  const [inputMode, setInputMode] = useState<'manual' | 'file_upload' | 'camera'>('manual');
  const [questionText, setQuestionText] = useState('');
  const [extractedCandidates, setExtractedCandidates] = useState<string[]>([]);
  const [ocrConfidence, setOcrConfidence] = useState<number | undefined>(undefined);
  const [ocrConfirmed, setOcrConfirmed] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);

  // Camera & Focus Frame Cropper state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);
  const [cropSourceLabel, setCropSourceLabel] = useState<string>('uploaded sheet');
  const [cropInitialRect, setCropInitialRect] = useState<CropRect | undefined>(undefined);
  const [croppedThumbUrl, setCroppedThumbUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoContainerRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Live Camera Viewfinder Focus Frame state (move & resize while aiming camera)
  const DEFAULT_CAM_FRAME: CropRect = { x: 0.12, y: 0.2, w: 0.76, h: 0.55 };
  const [liveCamCrop, setLiveCamCrop] = useState<CropRect>(DEFAULT_CAM_FRAME);
  const [camDragMode, setCamDragMode] = useState<'move' | 'tl' | 'tr' | 'bl' | 'br' | null>(null);
  const camDragStartRef = useRef<{ clientX: number; clientY: number; startCrop: CropRect }>({
    clientX: 0,
    clientY: 0,
    startCrop: DEFAULT_CAM_FRAME
  });

  const startCamDrag = (mode: 'move' | 'tl' | 'tr' | 'bl' | 'br', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setCamDragMode(mode);
    camDragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startCrop: { ...liveCamCrop }
    };
  };

  useEffect(() => {
    if (!camDragMode) return;
    const onMove = (e: PointerEvent) => {
      const box = videoContainerRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0 || box.height <= 0) return;
      const dx = (e.clientX - camDragStartRef.current.clientX) / box.width;
      const dy = (e.clientY - camDragStartRef.current.clientY) / box.height;
      const s = camDragStartRef.current.startCrop;
      const minSize = 0.12;
      if (camDragMode === 'move') {
        setLiveCamCrop({
          ...s,
          x: Math.max(0, Math.min(1 - s.w, s.x + dx)),
          y: Math.max(0, Math.min(1 - s.h, s.y + dy))
        });
      } else if (camDragMode === 'tl') {
        const nx = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const ny = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        setLiveCamCrop({ x: nx, y: ny, w: s.x + s.w - nx, h: s.y + s.h - ny });
      } else if (camDragMode === 'tr') {
        const nw = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
        const ny = Math.max(0, Math.min(s.y + s.h - minSize, s.y + dy));
        setLiveCamCrop({ x: s.x, y: ny, w: nw, h: s.y + s.h - ny });
      } else if (camDragMode === 'bl') {
        const nx = Math.max(0, Math.min(s.x + s.w - minSize, s.x + dx));
        const nh = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
        setLiveCamCrop({ x: nx, y: s.y, w: s.x + s.w - nx, h: nh });
      } else if (camDragMode === 'br') {
        const nw = Math.max(minSize, Math.min(1 - s.x, s.w + dx));
        const nh = Math.max(minSize, Math.min(1 - s.y, s.h + dy));
        setLiveCamCrop({ x: s.x, y: s.y, w: nw, h: nh });
      }
    };
    const onUp = () => setCamDragMode(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [camDragMode]);

  // Solver & Validation state
  const [solving, setSolving] = useState(false);
  const [result, setResult] = useState<SolvedMathResult | null>(null);
  const [solveError, setSolveError] = useState<string | null>(null);

  // Admin feature toggles
  const [allowUpload, setAllowUpload] = useState(true);
  const [allowCamera, setAllowCamera] = useState(true);
  const [maxUploadMb, setMaxUploadMb] = useState(5);

  useEffect(() => {
    fetch('/api/math-engine/meta', { headers: authHeaders, cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d.settings) {
          if (d.settings.allowFileUpload !== undefined) setAllowUpload(Boolean(d.settings.allowFileUpload));
          if (d.settings.allowCameraScan !== undefined) setAllowCamera(Boolean(d.settings.allowCameraScan));
          if (d.settings.maxUploadMb) setMaxUploadMb(Number(d.settings.maxUploadMb));
        }
      })
      .catch(() => {});
  }, []);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  // Always stop camera stream on unmount (zero memory/camera leaks)
  useEffect(() => {
    return () => stopCameraStream();
  }, []);

  const runHybridExtractionOnCrop = async (payload: {
    colorCropDataUrl: string;
    cleanedCropDataUrl: string;
    sourceLabel: string;
  }) => {
    setExtracting(true);
    setExtractError(null);
    setCroppedThumbUrl(payload.colorCropDataUrl);
    setOcrConfirmed(false);
    setExtractStatus(`Analyzing focused question area from ${payload.sourceLabel}...`);

    // 1. Try Free Vision AI first (handles handwritten stacked fractions like 3/5 + 2/3 accurately)
    try {
      const vRes = await fetch('/api/math-engine/solver/extract-vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          imageBase64: payload.colorCropDataUrl,
          mimeType: 'image/png'
        })
      });
      const vData = await vRes.json().catch(() => ({}));
      if (vRes.ok && vData?.success && vData.usedVisionAi && Array.isArray(vData.extractedQuestions) && vData.extractedQuestions.length > 0) {
        setExtractedCandidates(vData.extractedQuestions);
        setQuestionText(vData.extractedQuestions[0]);
        setOcrConfidence(typeof vData.confidence === 'number' ? vData.confidence : 90);
        setCropSourceUrl(null);
        setExtractStatus(
          `${vData.providerNote} Extracted ${vData.extractedQuestions.length} question(s) (confidence: ${Math.round(vData.confidence || 90)}%). Review below and click Validate & Solve Question.`
        );
        setExtracting(false);
        return;
      }
    } catch {
      // Fall through cleanly to on-device Tesseract OCR
    }

    // 2. Fallback: On-device Math Layout & Stacked-Fraction OCR (notebook-line removal + geometric fraction segmentation)
    setExtractStatus(`Running on-device Math Layout OCR on ${payload.sourceLabel}...`);
    try {
      const localRes = await recognizeMathFromCropDataUrl(payload.colorCropDataUrl);
      const rawText = String(localRes.text || '').trim();
      const conf = localRes.confidence;
      setOcrConfidence(conf);

      if (!rawText) {
        setExtractError(
          'On-device OCR could not read the focused area clearly. Adjust the focus frame tightly around ONE question, or type/correct the expression in the box below (e.g. 3/5 + 2/3).'
        );
        return;
      }
      const candidates = localRes.usedStackedFractionLayout ? [rawText] : splitMultiQuestions(rawText);
      setExtractedCandidates(candidates);
      setQuestionText(candidates[0] || rawText);
      setCropSourceUrl(null);
      setExtractStatus(
        localRes.usedStackedFractionLayout
          ? `Extracted stacked fraction via on-device Math Layout OCR (confidence: ${Math.round(conf)}%). Verify the expression below and click Validate & Solve Question.`
          : `Extracted via on-device Math OCR (confidence: ${Math.round(conf)}%). Verify or adjust the text below before validating.`
      );
    } catch (e: any) {
      setExtractError(e?.message || 'OCR extraction failed. Please edit or enter the question manually below.');
    } finally {
      setExtracting(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setExtractError(null);
    setExtractStatus(null);
    setExtractedCandidates([]);
    setOcrConfidence(undefined);
    setOcrConfirmed(false);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTS.includes(ext)) {
      setExtractError(`Unsupported file type (.${ext}). Allowed: PDF, PNG, JPG, JPEG, WebP, TXT.`);
      return;
    }
    if (file.size > maxUploadMb * 1024 * 1024) {
      setExtractError(`File too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum allowed is ${maxUploadMb} MB.`);
      return;
    }

    if (ext === 'txt') {
      const text = (await file.text()).trim();
      if (!text) {
        setExtractError('Uploaded text file is empty.');
        return;
      }
      const candidates = splitMultiQuestions(text);
      setExtractedCandidates(candidates);
      setQuestionText(candidates[0] || text);
      setOcrConfidence(98);
      setExtractStatus(`Extracted ${candidates.length} question(s) from ${file.name}. Review and confirm before solving.`);
      return;
    }

    if (ext === 'pdf') {
      setExtracting(true);
      setExtractStatus(`Reading PDF document (${file.name})...`);
      try {
        const [pdfjsLib, workerMod]: any[] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        ]);
        if (pdfjsLib.GlobalWorkerOptions && workerMod?.default) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
        }
        const arrBuf = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrBuf }).promise;
        let combined = '';
        const maxPages = Math.min(3, pdf.numPages || 1);
        for (let p = 1; p <= maxPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          combined += content.items.map((it: any) => it.str || '').join(' ') + '\n';
        }
        const trimmed = combined.trim();
        if (trimmed.length >= 5) {
          const candidates = splitMultiQuestions(trimmed);
          setExtractedCandidates(candidates);
          setQuestionText(candidates[0] || trimmed);
          setOcrConfidence(95);
          setExtractStatus(`Extracted ${candidates.length} question(s) from PDF. Please review before validating.`);
        } else {
          // Scanned PDF fallback -> render page 1 to canvas and run OCR
          const page1 = await pdf.getPage(1);
          const viewport = page1.getViewport({ scale: 1.8 });
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            await page1.render({ canvasContext: ctx, viewport }).promise;
            const dataUrl = canvas.toDataURL('image/png');
            setCropSourceUrl(dataUrl);
            setCropSourceLabel(`scanned PDF (${file.name})`);
            setExtractStatus('Adjust the Focus Frame around the specific question you want to solve, then click Extract Framed Question.');
          } else {
            setExtractError('Could not render scanned PDF page. Please upload a clear image or type the question.');
          }
        }
      } catch {
        setExtractError('Unreadable or corrupted PDF document. Please upload a valid PDF or clear PNG/JPG image.');
      } finally {
        setExtracting(false);
      }
      return;
    }

    // Image upload (PNG / JPG / JPEG / WebP) -> Open Interactive Focus Frame Cropper first!
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        setCropSourceUrl(dataUrl);
        setCropSourceLabel(file.name);
        setCroppedThumbUrl(null);
        setExtractStatus('Drag or resize the Focus Frame around your math question, then click Extract Framed Question.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleOpenCamera = async () => {
    setInputMode('camera');
    setExtractError(null);
    setCropSourceUrl(null);
    setCroppedThumbUrl(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setExtractError('Camera access is not supported in this browser. Please use File Upload or Manual Entry.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setExtractError('Camera permission was denied or no camera was detected.');
    }
  };

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    stopCameraStream();
    setCameraOpen(false);
    setCropInitialRect({ ...liveCamCrop });
    setCropSourceUrl(dataUrl);
    setCropSourceLabel('captured camera photo');
    setExtractStatus('Photo captured with your Focus Frame applied! Fine-tune edges if needed, then click Extract Framed Question.');
  };

  const handleValidateAndSolve = async (overrideConfirm = false) => {
    if (!questionText.trim()) {
      setSolveError('Please enter, upload, or scan a mathematical question first.');
      return;
    }
    setSolving(true);
    setSolveError(null);
    try {
      const res = await fetch('/api/math-engine/solver/validate-and-solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          rawQuestion: questionText,
          inputMethod: inputMode,
          ocrConfidence,
          confirmOcrReviewed: overrideConfirm || ocrConfirmed || inputMode === 'manual',
          language,
          lessonId
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.result) {
        throw new Error(data.error || 'Mathematical validation failed.');
      }
      setResult(data.result);
    } catch (e: any) {
      setSolveError(e?.message || 'Could not validate and solve question.');
    } finally {
      setSolving(false);
    }
  };

  return (
    <section className="bg-white rounded-2xl p-5 sm:p-6 border-2 border-indigo-200 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 flex items-center gap-1.5">
            <Calculator className="w-4 h-4" />
            <span>Additional Mathematics Capability (Independent of Generate My Lesson)</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#181C1D] mt-0.5">
            Mathematics Question Solver &amp; Interactive Simulation
          </h3>
          <p className="text-xs text-[#3F484A]">
            Enter, upload, or scan any math question → independently validate accuracy → view step-by-step solution → explore an interactive simulation (0 AI tokens on interaction).
          </p>
        </div>
      </div>

      {/* 3 Input Method Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            stopCameraStream();
            setCameraOpen(false);
            setInputMode('manual');
          }}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
            inputMode === 'manual'
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" /> Enter Question Manually
        </button>

        {allowUpload && (
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              setCameraOpen(false);
              setInputMode('file_upload');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
              inputMode === 'file_upload'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Upload className="w-3.5 h-3.5" /> Upload Question (PDF / Image)
          </button>
        )}

        {allowCamera && (
          <button
            type="button"
            onClick={handleOpenCamera}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
              inputMode === 'camera'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Camera className="w-3.5 h-3.5" /> Scan Question Using Camera
          </button>
        )}
      </div>

      {/* Method B: File Upload Dropzone */}
      {inputMode === 'file_upload' && (
        <label className="block p-5 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/40 hover:bg-indigo-50/80 text-center cursor-pointer transition-colors">
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />
          <FileText className="w-7 h-7 text-indigo-600 mx-auto mb-1.5" />
          <div className="text-xs font-bold text-indigo-950">
            Click to Upload or Drag &amp; Drop a Math Question File
          </div>
          <div className="text-[11px] text-slate-600 mt-0.5">
            Supported: PDF (text &amp; scanned), PNG, JPG, JPEG, WebP, TXT • Max {maxUploadMb} MB • On-device OCR
          </div>
        </label>
      )}

      {/* Method C: Camera Capture with Live Interactive Focus Frame Viewfinder */}
      {inputMode === 'camera' && !cropSourceUrl && (
        <div className="p-4 rounded-xl bg-slate-950 text-white space-y-3 border border-sky-500/30">
          {cameraOpen ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-sky-300">
                  Live Camera Viewfinder — Drag or Resize Frame Over ONE Question
                </span>
                <button
                  type="button"
                  onClick={() => setLiveCamCrop(DEFAULT_CAM_FRAME)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  Reset Frame
                </button>
              </div>

              <div className="flex justify-center bg-black rounded-xl overflow-hidden">
                <div
                  ref={videoContainerRef}
                  className="relative inline-block w-full max-w-xl select-none touch-none"
                >
                  <video ref={videoRef} playsInline muted className="w-full max-h-80 block object-contain bg-black" />

                  {/* Darkened Outer Mask */}
                  <div className="absolute inset-x-0 top-0 bg-black/55 pointer-events-none" style={{ height: `${liveCamCrop.y * 100}%` }} />
                  <div className="absolute inset-x-0 bottom-0 bg-black/55 pointer-events-none" style={{ height: `${Math.max(0, (1 - liveCamCrop.y - liveCamCrop.h) * 100)}%` }} />
                  <div
                    className="absolute left-0 bg-black/55 pointer-events-none"
                    style={{ top: `${liveCamCrop.y * 100}%`, height: `${liveCamCrop.h * 100}%`, width: `${liveCamCrop.x * 100}%` }}
                  />
                  <div
                    className="absolute right-0 bg-black/55 pointer-events-none"
                    style={{ top: `${liveCamCrop.y * 100}%`, height: `${liveCamCrop.h * 100}%`, width: `${Math.max(0, (1 - liveCamCrop.x - liveCamCrop.w) * 100)}%` }}
                  />

                  {/* Live Draggable & Resizable Focus Box */}
                  <div
                    onPointerDown={(e) => startCamDrag('move', e)}
                    style={{
                      left: `${liveCamCrop.x * 100}%`,
                      top: `${liveCamCrop.y * 100}%`,
                      width: `${liveCamCrop.w * 100}%`,
                      height: `${liveCamCrop.h * 100}%`
                    }}
                    className="absolute border-2 border-dashed border-sky-400 bg-sky-400/10 cursor-move"
                  >
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-sky-400 text-slate-950 text-[10px] font-extrabold whitespace-nowrap pointer-events-none">
                      Align Question Inside Frame
                    </div>
                    <button
                      type="button"
                      aria-label="Resize camera frame top-left"
                      onPointerDown={(e) => startCamDrag('tl', e)}
                      className="absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nwse-resize"
                    />
                    <button
                      type="button"
                      aria-label="Resize camera frame top-right"
                      onPointerDown={(e) => startCamDrag('tr', e)}
                      className="absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nesw-resize"
                    />
                    <button
                      type="button"
                      aria-label="Resize camera frame bottom-left"
                      onPointerDown={(e) => startCamDrag('bl', e)}
                      className="absolute -bottom-2.5 -left-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nesw-resize"
                    />
                    <button
                      type="button"
                      aria-label="Resize camera frame bottom-right"
                      onPointerDown={(e) => startCamDrag('br', e)}
                      className="absolute -bottom-2.5 -right-2.5 w-5 h-5 rounded-full bg-sky-400 border-2 border-white cursor-nwse-resize"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4" /> Capture Framed Question Photo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setCameraOpen(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4" /> Close Camera
                </button>
              </div>
            </>
          ) : (
            <div className="text-center py-3">
              <button
                type="button"
                onClick={handleOpenCamera}
                className="px-4 py-2 rounded-xl bg-sky-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Start Camera Scanner
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive Focus Frame Cropper (for Uploaded Images, Scanned PDFs & Camera Captures) */}
      {cropSourceUrl && (
        <ImageQuestionCropper
          imageDataUrl={cropSourceUrl}
          sourceLabel={cropSourceLabel}
          initialCrop={cropInitialRect}
          extracting={extracting}
          onExtractCropped={runHybridExtractionOnCrop}
          onCancel={() => {
            setCropSourceUrl(null);
            setCropInitialRect(undefined);
          }}
        />
      )}

      {/* Cropped Focus Area Thumbnail Preview */}
      {!cropSourceUrl && croppedThumbUrl && (
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <img src={croppedThumbUrl} alt="Focused math crop" className="h-16 rounded-lg border border-slate-300 object-contain bg-white" />
          <div className="text-xs text-slate-600 flex-1">
            <div className="font-bold text-slate-800">Focused Question Area Extracted</div>
            <div>Review or edit the recognized math expression below, then click <strong>Validate &amp; Solve Question</strong>.</div>
          </div>
          <button
            type="button"
            onClick={() => setCroppedThumbUrl(null)}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 px-2 py-1"
          >
            Clear
          </button>
        </div>
      )}

      {extracting && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-semibold flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{extractStatus || 'Extracting mathematical text...'}</span>
        </div>
      )}
      {!extracting && extractStatus && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
          {extractStatus}
        </div>
      )}
      {extractError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> <span>{extractError}</span>
        </div>
      )}

      {/* Multiple Extracted Questions Selector */}
      {extractedCandidates.length > 1 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
          <div className="text-xs font-bold text-amber-900">
            Multiple Questions Detected ({extractedCandidates.length}) — Select one to review &amp; solve:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {extractedCandidates.map((cand, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setQuestionText(cand)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  questionText === cand
                    ? 'bg-amber-600 text-white border-amber-600'
                    : 'bg-white text-slate-800 border-amber-200 hover:bg-amber-100'
                }`}
              >
                Q{idx + 1}: {cand.slice(0, 40)}{cand.length > 40 ? '…' : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Shared Editable Question Review & Manual Input Area */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs font-bold text-slate-800">
            {inputMode === 'manual' ? 'Enter or Paste Mathematical Question' : 'Review & Edit Extracted Mathematical Question'}
          </label>
          <div className="flex flex-wrap gap-1">
            {MATH_SYMBOLS.map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setQuestionText((prev) => `${prev}${sym}`)}
                className="w-7 h-7 rounded-md bg-slate-100 hover:bg-indigo-100 text-slate-800 text-xs font-bold border border-slate-200 cursor-pointer"
                title={`Insert ${sym}`}
              >
                {sym}
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={questionText}
          onChange={(e) => {
            setQuestionText(e.target.value);
            if (inputMode !== 'manual') setOcrConfirmed(true);
          }}
          placeholder="Example: Solve 2x + 4 = 12  |  Calculate 25% of 200  |  Find the area of a rectangle with length 8 cm and width 5 cm"
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none"
        />

        {/* Quick Example Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-500">Quick Examples:</span>
          {EXAMPLE_QUESTIONS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setInputMode('manual');
                setQuestionText(ex);
                setOcrConfidence(undefined);
                setResult(null);
              }}
              className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-900 text-[11px] font-semibold cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {inputMode !== 'manual' && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={ocrConfirmed}
                onChange={(e) => setOcrConfirmed(e.target.checked)}
                className="accent-indigo-600"
              />
              I have reviewed the extracted mathematical expression
            </label>
          )}
          <button
            type="button"
            disabled={solving || !questionText.trim()}
            onClick={() => handleValidateAndSolve(false)}
            className="ml-auto px-5 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            {solving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{solving ? 'Validating & Solving...' : 'Validate & Solve Question'}</span>
          </button>
        </div>
      </div>

      {solveError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> <span>{solveError}</span>
        </div>
      )}

      {/* Validation & Step-by-Step Solution Results */}
      {result && (
        <div className="space-y-4 pt-3 border-t border-indigo-100">
          {result.status === 'requires_user_correction' && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                OCR Uncertainty Warning — Please Review Before Solving
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-900 space-y-1">
                {result.uncertaintyWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  setOcrConfirmed(true);
                  handleValidateAndSolve(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Expression &amp; Validate Now
              </button>
            </div>
          )}

          {result.status === 'validation_failed' && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-1.5">
              <div className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Mathematical Validation Failed
              </div>
              {result.validationErrors.map((err, i) => (
                <p key={i} className="text-xs text-rose-800">{err}</p>
              ))}
              <p className="text-[11px] text-rose-700">
                Edit the question above and click <strong>Validate &amp; Solve Question</strong> to retry.
              </p>
            </div>
          )}

          {result.status === 'verified' && (
            <>
              {/* Verified Header Card */}
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Mathematically verified
                  </span>
                  <span className="text-xs font-bold text-emerald-900">
                    Topic: {result.identifiedTopic}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-800 pt-1">
                  <div><strong>Recognized Expression:</strong> <span className="font-mono">{result.normalizedExpression}</span></div>
                  <div><strong>Verified Final Answer:</strong> <span className="font-extrabold text-emerald-800">{result.finalAnswer}</span></div>
                  <div><strong>Formula / Rule:</strong> {result.formulaOrRule}</div>
                  <div><strong>Given:</strong> {result.givenInformation.join(' · ')}</div>
                </div>
              </div>

              {/* Step-by-Step Solution */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                  Step-by-Step Verified Mathematical Solution
                </div>
                <div className="space-y-2">
                  {result.stepByStepSolution.map((st) => (
                    <div key={st.stepNumber} className="bg-white rounded-lg p-3 border border-slate-200 text-xs space-y-0.5">
                      <div className="font-bold text-slate-900">
                        Step {st.stepNumber}: {st.title}
                      </div>
                      <div className="font-mono font-bold text-indigo-700">{st.calculation}</div>
                      <div className="text-slate-600">{st.explanation}</div>
                    </div>
                  ))}
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Independent Verification: {result.independentVerification}</span>
                </div>
                {result.commonMistakes.length > 0 && (
                  <div className="text-[11px] text-slate-600">
                    <strong>Common Mistakes to Avoid:</strong> {result.commonMistakes.join(' • ')}
                  </div>
                )}
              </div>

              {/* Automatic Reusable Interactive Simulator OR Graceful Notice */}
              {result.simulatorAvailable && result.simulation ? (
                <MathInteractiveSimulators
                  simulation={result.simulation}
                  authHeaders={authHeaders}
                />
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">
                  {result.simulatorNotice || 'This question is recognized, but an appropriate interactive simulator is not currently available.'}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};
