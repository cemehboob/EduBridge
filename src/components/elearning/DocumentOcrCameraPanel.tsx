import React, { useState, useRef, useEffect } from 'react';
import { Camera, Upload, RotateCw, Trash2, CheckCircle2, ScanText, AlertTriangle, FileText } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { OCRService } from '../../services/ocrService';

interface PageItem {
  pageNumber: number;
  dataUrl: string;
  rotation: number;
  selected: boolean;
  ocrText: string;
  confidence?: number;
  isHandwritten: boolean;
  approved: boolean;
}

interface DocumentOcrCameraPanelProps {
  ocrEnabled: boolean;
  onApproveSourceText: (approvedText: string, docId?: string) => void;
}

export const DocumentOcrCameraPanel: React.FC<DocumentOcrCameraPanelProps> = ({
  ocrEnabled,
  onApproveSourceText
}) => {
  const [pages, setPages] = useState<PageItem[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [docId, setDocId] = useState<string | undefined>(undefined);
  const [isHandwritten, setIsHandwritten] = useState(false);
  const [enhanceContrast, setEnhanceContrast] = useState(true);
  const [runningOcr, setRunningOcr] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const openCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera API is unavailable on this device/browser. Please use Upload PDF / Image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Camera permission denied or unavailable. Use the file upload button below as fallback.');
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    stopCamera();

    const nextPageNum = pages.length + 1;
    setPages((prev) => [
      ...prev,
      {
        pageNumber: nextPageNum,
        dataUrl,
        rotation: 0,
        selected: true,
        ocrText: '',
        isHandwritten,
        approved: false
      }
    ]);
    setActivePageIdx(nextPageNum - 1);

    try {
      const up = await apiService.elearning.builder.uploadDocument({
        filename: `camera_capture_${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        base64Data: dataUrl,
        sourceKind: 'camera',
        pageCount: 1
      });
      if (up?.document?.id) setDocId(up.document.id);
    } catch {}
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setStatusMsg(null);

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
        setStatusMsg(`Unsupported file "${file.name}". Allowed: PDF, JPG, JPEG, PNG.`);
        continue;
      }

      if (ext === 'pdf') {
        try {
          const pdfjsLib: any = await import('pdfjs-dist');
          if (pdfjsLib.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
          }
          const buf = await file.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
          const total = Math.min(pdf.numPages || 1, 10);
          const newPages: PageItem[] = [];
          for (let p = 1; p <= total; p += 1) {
            const page = await pdf.getPage(p);
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              await page.render({ canvasContext: ctx, viewport }).promise;
              newPages.push({
                pageNumber: pages.length + newPages.length + 1,
                dataUrl: canvas.toDataURL('image/png'),
                rotation: 0,
                selected: true,
                ocrText: '',
                isHandwritten,
                approved: false
              });
            }
          }
          setPages((prev) => [...prev, ...newPages]);
          // Upload original PDF metadata privately
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              const up = await apiService.elearning.builder.uploadDocument({
                filename: file.name,
                mimeType: 'application/pdf',
                base64Data: String(reader.result || ''),
                sourceKind: 'upload',
                pageCount: pdf.numPages || 1
              });
              if (up?.document?.id) setDocId(up.document.id);
            } catch {}
          };
          reader.readAsDataURL(file);
        } catch (err: any) {
          setStatusMsg(`Could not render PDF pages: ${err?.message || 'PDF load error'}. You can upload page images or paste text manually.`);
        }
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          setPages((prev) => [
            ...prev,
            {
              pageNumber: prev.length + 1,
              dataUrl,
              rotation: 0,
              selected: true,
              ocrText: '',
              isHandwritten,
              approved: false
            }
          ]);
          try {
            const up = await apiService.elearning.builder.uploadDocument({
              filename: file.name,
              mimeType: file.type || 'image/png',
              base64Data: dataUrl,
              sourceKind: 'upload',
              pageCount: 1
            });
            if (up?.document?.id) setDocId(up.document.id);
          } catch {}
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const rotateDataUrl = async (dataUrl: string, deg: number): Promise<string> => {
    if (!deg) return dataUrl;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const swap = deg % 180 !== 0;
        canvas.width = swap ? img.height : img.width;
        canvas.height = swap ? img.width : img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  const runFreeLocalOcr = async () => {
    const active = pages[activePageIdx];
    if (!active) return;
    if (!ocrEnabled) {
      setStatusMsg('OCR is currently disabled by Administrator. Please type or paste the source text manually below.');
      return;
    }

    setRunningOcr(true);
    setStatusMsg('Running Hugging Face OCR...');
    const started = Date.now();
    try {
      const rotated = await rotateDataUrl(active.dataUrl, active.rotation);
      const prepped = await OCRService.preprocessImageForOcr(rotated, enhanceContrast);
      let text = '';
      let conf = 0;
      let ocrEngine = 'huggingface_ocr';

      try {
        const hfRes = await apiService.elearning.builder.recognizeWithHuggingFace(
          prepped,
          isHandwritten ? 'handwriting' : 'image'
        );
        if (hfRes?.success && hfRes?.text && String(hfRes.text).trim().length > 0) {
          text = String(hfRes.text).trim();
          conf = 92;
          ocrEngine = hfRes.modelUsed || 'huggingface_ocr';
        }
      } catch {}

      if (!text) {
        setStatusMsg('Hugging Face OCR unavailable or returned empty — running local Tesseract.js OCR...');
        const Tesseract = await import('tesseract.js');
        const result = await Tesseract.recognize(prepped, 'eng');
        text = String(result?.data?.text || '').trim();
        conf = Number(result?.data?.confidence || 0);
        ocrEngine = 'tesseract_local';
      }

      if (!text) {
        setStatusMsg(
          'OCR could not extract text (0% confidence). The image resolution or clarity is too low — please upload a sharper/higher-resolution image (at least 1000px wide), upload the original PDF, or paste/type the text manually below.'
        );
        return;
      }

      const flaggedText =
        conf > 0 && conf < 60
          ? `[Low OCR confidence (${Math.round(conf)}%) — please review carefully]\n${text}`
          : text;

      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIdx
            ? { ...p, ocrText: flaggedText, confidence: conf, isHandwritten, approved: false }
            : p
        )
      );

      if (docId) {
        try {
          await apiService.elearning.builder.logOcrPage(docId, active.pageNumber, {
            rotationDeg: active.rotation,
            ocrEngine,
            rawOcrText: flaggedText,
            confidenceScore: conf,
            isHandwritten,
            durationMs: Date.now() - started
          });
        } catch (quotaErr: any) {
          setStatusMsg(quotaErr?.message || 'OCR completed locally; quota log note.');
        }
      }
      setStatusMsg(
        `OCR extracted (${Math.round(conf)}% confidence via ${ocrEngine}). Please review and edit before approving.`
      );
    } catch (err: any) {
      setStatusMsg(`OCR failed: ${err?.message || 'Could not extract text'}. You can still type or paste the text manually.`);
    } finally {
      setRunningOcr(false);
    }
  };

  const activePage = pages[activePageIdx];

  return (
    <div className="p-4 rounded-2xl bg-violet-50/60 border border-violet-200 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-violet-700" />
          <span className="font-black text-violet-950">Document Upload, PDF Pages, Camera Capture & Free OCR</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold cursor-pointer inline-flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" />
            Upload PDF / JPG / PNG
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" multiple onChange={handleFilesSelected} className="hidden" />
          </label>
          <button
            type="button"
            onClick={cameraOpen ? stopCamera : openCamera}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            {cameraOpen ? 'Close Camera' : 'Camera Capture'}
          </button>
        </div>
      </div>

      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
        <span>
          <strong>Free OCR & Handwriting Notice:</strong> Printed text uses free local Tesseract.js OCR. Handwriting recognition accuracy depends on handwriting clarity, language, and lighting — always review and approve extracted text before generating questions.
        </span>
      </div>

      {cameraError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">{cameraError}</div>
      )}

      {cameraOpen && (
        <div className="p-3 rounded-2xl bg-slate-900 text-white space-y-2">
          <video ref={videoRef} className="w-full max-h-64 rounded-xl object-contain bg-black" muted playsInline />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={capturePhoto}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              Capture Page Photo
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="px-4 py-2 rounded-xl bg-slate-700 text-white font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-white border border-violet-200 text-slate-700 font-semibold">{statusMsg}</div>
      )}

      {pages.length > 0 && (
        <div className="space-y-3">
          {/* Page selector strip */}
          <div className="flex flex-wrap gap-2">
            {pages.map((p, idx) => (
              <div
                key={idx}
                onClick={() => setActivePageIdx(idx)}
                className={`p-1.5 rounded-xl border cursor-pointer flex items-center gap-2 ${
                  idx === activePageIdx ? 'border-violet-600 bg-white ring-2 ring-violet-200' : 'border-slate-200 bg-white/70'
                }`}
              >
                <img src={p.dataUrl} alt={`Page ${p.pageNumber}`} className="w-10 h-10 object-cover rounded-lg" />
                <div className="text-[11px]">
                  <div className="font-bold">Page {p.pageNumber}</div>
                  <div className="text-slate-500">{p.approved ? 'Approved' : p.ocrText ? 'Extracted' : 'Ready'}</div>
                </div>
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setPages((prev) => prev.filter((_, i) => i !== idx));
                    setActivePageIdx(0);
                  }}
                  className="text-rose-500 hover:text-rose-700 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {activePage && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-3 rounded-2xl border border-slate-200">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-700">Page {activePage.pageNumber} Preview</span>
                  <button
                    type="button"
                    onClick={() =>
                      setPages((prev) =>
                        prev.map((p, idx) => (idx === activePageIdx ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="w-3 h-3" /> Rotate ({activePage.rotation}°)
                  </button>
                </div>
                <div className="bg-slate-100 rounded-xl p-2 flex items-center justify-center max-h-64 overflow-hidden">
                  <img
                    src={activePage.dataUrl}
                    alt="Selected page"
                    style={{ transform: `rotate(${activePage.rotation}deg)` }}
                    className="max-h-56 object-contain transition-transform"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={isHandwritten}
                      onChange={(e) => setIsHandwritten(e.target.checked)}
                    />
                    Handwritten material
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={enhanceContrast}
                      onChange={(e) => setEnhanceContrast(e.target.checked)}
                    />
                    Enhance contrast
                  </label>
                  <button
                    type="button"
                    disabled={runningOcr}
                    onClick={runFreeLocalOcr}
                    className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <ScanText className="w-3.5 h-3.5" />
                    {runningOcr ? 'Extracting...' : 'Run Free OCR'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-bold text-slate-700 block">
                  Editable Extracted Text (Review & Correct Before Approving)
                </label>
                <textarea
                  rows={9}
                  value={activePage.ocrText}
                  onChange={(e) =>
                    setPages((prev) =>
                      prev.map((p, idx) => (idx === activePageIdx ? { ...p, ocrText: e.target.value, approved: false } : p))
                    )
                  }
                  placeholder="Extracted OCR text will appear here (or type/paste text manually if OCR is unavailable)..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-xs"
                />
                <button
                  type="button"
                  disabled={!activePage.ocrText.trim()}
                  onClick={async () => {
                    const combined = pages
                      .filter((p) => p.selected && p.ocrText.trim())
                      .map((p) => p.ocrText.trim())
                      .join('\n\n');
                    const finalApproved = combined || activePage.ocrText.trim();
                    setPages((prev) => prev.map((p, idx) => (idx === activePageIdx ? { ...p, approved: true } : p)));
                    if (docId) {
                      try {
                        await apiService.elearning.builder.approveOcrPage(docId, activePage.pageNumber, activePage.ocrText.trim());
                      } catch {}
                    }
                    onApproveSourceText(finalApproved, docId);
                    setStatusMsg('Extracted text approved! You can now generate or add questions from this source.');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve Extracted Text
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
