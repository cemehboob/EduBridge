import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Subtitles,
  Tag,
  Download,
  CheckCircle2,
  XCircle,
  Sliders,
  Film,
  Sparkles,
  AlertCircle,
  Loader2,
  Layers,
  Mic,
  UserCircle2,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import type {
  LessonSimulationRecord,
  SimulationDimensionMode,
  SimulationOutputRecord,
  SimulationSceneSpec
} from '../../types/lessonSimulations';

interface LessonSimulationPlayerProps {
  simulation: LessonSimulationRecord;
  mp4ExportEnabled?: boolean;
  assessmentsEnabled?: boolean;
  maxDurationMinutes?: number;
  enabledDimensions?: SimulationDimensionMode[];
  authHeaders: Record<string, string>;
  onOutputRecorded?: (output: SimulationOutputRecord) => void;
}

interface BrowserVideoCapability {
  canCaptureCanvas: boolean;
  hasMediaRecorder: boolean;
  hasWebCodecs: boolean;
  supportsMp4: boolean;
  supportsWebm: boolean;
  preferredMimeType: string | null;
  outputType: 'mp4_video' | 'webm_video' | null;
  extension: 'mp4' | 'webm' | null;
  summary: string;
}

function detectBrowserVideoCapability(): BrowserVideoCapability {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      canCaptureCanvas: false,
      hasMediaRecorder: false,
      hasWebCodecs: false,
      supportsMp4: false,
      supportsWebm: false,
      preferredMimeType: null,
      outputType: null,
      extension: null,
      summary: 'Browser environment unavailable.'
    };
  }
  const testCanvas = document.createElement('canvas');
  const canCaptureCanvas = typeof testCanvas.captureStream === 'function';
  const hasMediaRecorder = typeof (window as any).MediaRecorder !== 'undefined';
  const hasWebCodecs = typeof (window as any).VideoEncoder !== 'undefined';

  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=h264',
    'video/mp4'
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];

  let mp4Mime: string | null = null;
  let webmMime: string | null = null;
  if (hasMediaRecorder && typeof MediaRecorder.isTypeSupported === 'function') {
    for (const m of mp4Candidates) {
      if (MediaRecorder.isTypeSupported(m)) {
        mp4Mime = m;
        break;
      }
    }
    for (const m of webmCandidates) {
      if (MediaRecorder.isTypeSupported(m)) {
        webmMime = m;
        break;
      }
    }
  }

  if (canCaptureCanvas && mp4Mime) {
    return {
      canCaptureCanvas,
      hasMediaRecorder,
      hasWebCodecs,
      supportsMp4: true,
      supportsWebm: Boolean(webmMime),
      preferredMimeType: mp4Mime,
      outputType: 'mp4_video',
      extension: 'mp4',
      summary: `Native browser MP4 export supported (${mp4Mime}).`
    };
  }
  if (canCaptureCanvas && webmMime) {
    return {
      canCaptureCanvas,
      hasMediaRecorder,
      hasWebCodecs,
      supportsMp4: false,
      supportsWebm: true,
      preferredMimeType: webmMime,
      outputType: 'webm_video',
      extension: 'webm',
      summary: `This browser does not natively encode MP4 via MediaRecorder; zero-cost WebM video export (${webmMime}) is available instead. Interactive simulation preview works 100% in all browsers.`
    };
  }
  return {
    canCaptureCanvas,
    hasMediaRecorder,
    hasWebCodecs,
    supportsMp4: false,
    supportsWebm: false,
    preferredMimeType: null,
    outputType: null,
    extension: null,
    summary: 'Browser video recording is not supported on this device/browser. Interactive simulation playback remains fully functional.'
  };
}

function isRtlLanguage(lang: string): boolean {
  const code = (lang || 'en').toLowerCase();
  return code === 'ur' || code === 'ar' || code === 'fa' || code === 'he';
}

type VoicePersonaId =
  | 'friendly_teacher'
  | 'warm_storyteller'
  | 'energetic_coach'
  | 'calm_mentor'
  | 'bridgie_guide';

interface VoicePersonaConfig {
  id: VoicePersonaId;
  label: string;
  description: string;
  rateMultiplier: number;
  pitch: number;
  preferredGenderHint: 'female' | 'male' | 'any';
}

const VOICE_PERSONAS: VoicePersonaConfig[] = [
  {
    id: 'friendly_teacher',
    label: 'Friendly Teacher',
    description: 'Clear, warm classroom explanation',
    rateMultiplier: 0.95,
    pitch: 1.04,
    preferredGenderHint: 'female'
  },
  {
    id: 'warm_storyteller',
    label: 'Warm Storyteller',
    description: 'Gentle, expressive narrative pace',
    rateMultiplier: 0.9,
    pitch: 0.96,
    preferredGenderHint: 'female'
  },
  {
    id: 'energetic_coach',
    label: 'Energetic Coach',
    description: 'Upbeat, motivating study coach',
    rateMultiplier: 1.06,
    pitch: 1.12,
    preferredGenderHint: 'any'
  },
  {
    id: 'calm_mentor',
    label: 'Calm Mentor',
    description: 'Steady, deep academic mentor',
    rateMultiplier: 0.88,
    pitch: 0.86,
    preferredGenderHint: 'male'
  },
  {
    id: 'bridgie_guide',
    label: 'Bridgie Playful Guide',
    description: 'Cheerful, kid-friendly companion',
    rateMultiplier: 1.02,
    pitch: 1.22,
    preferredGenderHint: 'female'
  }
];

const VOICE_PERSONA_STORAGE_KEY = 'edubridge_sim_voice_persona';

function getSpeechLangTag(lang: string): string {
  const map: Record<string, string> = {
    en: 'en-US',
    ur: 'ur-PK',
    ar: 'ar-SA',
    hi: 'hi-IN',
    fr: 'fr-FR',
    es: 'es-ES',
    de: 'de-DE',
    zh: 'zh-CN',
    tr: 'tr-TR',
    pt: 'pt-BR',
    bn: 'bn-BD',
    fa: 'fa-IR',
    id: 'id-ID',
    ms: 'ms-MY',
    ja: 'ja-JP',
    ko: 'ko-KR',
    ru: 'ru-RU'
  };
  return map[(lang || 'en').toLowerCase().slice(0, 2)] || 'en-US';
}

function selectBestVoiceForLanguageAndPersona(
  voices: SpeechSynthesisVoice[],
  langCode: string,
  persona: VoicePersonaConfig,
  explicitVoiceUri?: string
): { voice: SpeechSynthesisVoice | null; exactLanguageMatch: boolean } {
  if (!voices.length) return { voice: null, exactLanguageMatch: false };

  if (explicitVoiceUri && explicitVoiceUri !== 'auto') {
    const manual = voices.find((v) => v.voiceURI === explicitVoiceUri);
    if (manual) {
      const prefix = (langCode || 'en').toLowerCase().slice(0, 2);
      return {
        voice: manual,
        exactLanguageMatch: manual.lang.toLowerCase().startsWith(prefix)
      };
    }
  }

  const targetTag = getSpeechLangTag(langCode).toLowerCase();
  const baseLang = (langCode || 'en').toLowerCase().slice(0, 2);

  // Filter voices matching the simulation's selected language
  const exactTagMatches = voices.filter((v) => v.lang.toLowerCase() === targetTag);
  const baseLangMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(baseLang));
  const pool = exactTagMatches.length > 0 ? exactTagMatches : baseLangMatches;

  if (pool.length === 0) {
    return { voice: null, exactLanguageMatch: false };
  }

  const femaleHints = ['samantha', 'victoria', 'karen', 'moira', 'tessa', 'zira', 'google', 'female', 'woman', 'salma', 'mariam', 'uzma', 'aisha', 'fatima', 'heera', 'swara'];
  const maleHints = ['daniel', 'alex', 'alex', 'fred', 'david', 'mark', 'male', 'man', 'asad', 'maged', 'tarik', 'hamza', 'madhur'];

  const scoreVoice = (v: SpeechSynthesisVoice) => {
    const name = `${v.name} ${v.voiceURI}`.toLowerCase();
    let score = 0;
    if (v.lang.toLowerCase() === targetTag) score += 20;
    if (name.includes('natural') || name.includes('neural') || name.includes('google') || name.includes('enhanced')) score += 12;
    if (persona.preferredGenderHint === 'female' && femaleHints.some((h) => name.includes(h))) score += 10;
    if (persona.preferredGenderHint === 'male' && maleHints.some((h) => name.includes(h))) score += 10;
    return score;
  };

  const sorted = [...pool].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  return { voice: sorted[0] || pool[0], exactLanguageMatch: true };
}

function buildFullStepNarrationText(scene: SimulationSceneSpec, totalScenes: number, langCode: string): string {
  const clean = (t: string) => String(t || '').replace(/[*#_`]/g, '').trim();
  const title = clean(scene.sceneTitle);
  const narration = clean(scene.narration || scene.subtitleText);
  const objective = clean(scene.learningObjective);
  const isUr = langCode === 'ur';
  const isAr = langCode === 'ar';

  const stepIntro = isUr
    ? `مرحلہ ${scene.sceneNumber} از ${totalScenes}: ${title}۔`
    : isAr
      ? `الخطوة ${scene.sceneNumber} من ${totalScenes}: ${title}.`
      : `Step ${scene.sceneNumber} of ${totalScenes}: ${title}.`;

  // Combine step intro + full narration (avoid duplicating if narration already includes objective)
  if (narration.length >= 60) {
    return `${stepIntro} ${narration}`;
  }
  if (objective && !isUr && !isAr && !narration.toLowerCase().includes(objective.toLowerCase().slice(0, 20))) {
    return `${stepIntro} ${narration} ${objective}`;
  }
  return `${stepIntro} ${narration}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Deterministic, safe educational canvas renderer (no arbitrary code execution).
 */
function renderSimulationFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sim: LessonSimulationRecord,
  scene: SimulationSceneSpec,
  sceneProgress: number, // 0..1
  timeSec: number,
  vars: Record<string, number>,
  showLabels: boolean,
  showSubtitles: boolean,
  dimensionMode: SimulationDimensionMode = '2.5d',
  cameraYawDeg = 0
) {
  const rtl = isRtlLanguage(sim.language);

  // Background gradient tailored to 2D / 2.5D / 3D mode
  const bg = ctx.createLinearGradient(0, 0, width, height);
  if (dimensionMode === '3d') {
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(1, '#1e1b4b');
  } else if (dimensionMode === '2.5d') {
    bg.addColorStop(0, '#0b192c');
    bg.addColorStop(0.55, '#172a45');
    bg.addColorStop(1, '#0f2942');
  } else {
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.55, '#1e293b');
    bg.addColorStop(1, '#0f2942');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Stage Grid tailored to 2D (flat), 2.5D (isometric diamond), or 3D (vanishing perspective floor + spotlight)
  if (dimensionMode === '3d') {
    // Volumetric overhead spotlight
    const spot = ctx.createRadialGradient(width * 0.5, 110, 20, width * 0.5, 250, 480);
    spot.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    spot.addColorStop(0.55, 'rgba(99, 102, 241, 0.08)');
    spot.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 64, width, height - 64);

    // 3D Perspective Floor Grid
    const horizonY = 175;
    const vanishX = width / 2 + Math.sin(timeSec * 0.4 + (cameraYawDeg * Math.PI) / 180) * 65;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX, horizonY);
      ctx.lineTo(width / 2 + i * 115, height);
      ctx.stroke();
    }
    for (let row = 1; row <= 7; row++) {
      const t = row / 7;
      const y = horizonY + t * t * (height - horizonY);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (dimensionMode === '2.5d') {
    // 2.5D Isometric Diagonal Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    for (let offset = -height; offset < width + height; offset += 48) {
      ctx.beginPath();
      ctx.moveTo(offset, 64);
      ctx.lineTo(offset + height * 0.65, height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(offset, 64);
      ctx.lineTo(offset - height * 0.65, height);
      ctx.stroke();
    }
  } else {
    // Crisp 2D Orthographic Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < width; gx += 40) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = 40; gy < height; gy += 40) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }
  }

  // Top Header Bar
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = dimensionMode === '3d' ? '#818cf8' : dimensionMode === '2.5d' ? '#2dd4bf' : '#38bdf8';
  ctx.fillRect(0, 62, width * Math.max(0.02, Math.min(1, sceneProgress)), 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `EDUBRIDGE ${dimensionMode.toUpperCase()} SIMULATION  •  ${sim.subject.toUpperCase()}  •  SCENE ${scene.sceneNumber}/${sim.scenes.length}`,
    24,
    24
  );

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(scene.sceneTitle.slice(0, 64), 24, 50);

  // Language, Dimension & Style Badge (Top Right)
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${dimensionMode.toUpperCase()} • ${sim.language.toUpperCase()} • ${sim.simulationStyle.replace(/_/g, ' ')}`,
    width - 24,
    26
  );

  // Main Visual Stage Area (y: 80..430) with 2.5D/3D spatial transform & depth shadow
  const stageTop = 80;
  const stageHeight = 345;
  const visualType = scene.visualType || sim.visualType;
  const isDetailedExplanationScene =
    scene.animationStage === 'detailed_explanation' || scene.animationStage === 'teacher_overview';

  ctx.save();
  if (dimensionMode === '2.5d') {
    // Layered 2.5D Isometric Depth Panel
    ctx.shadowColor = 'rgba(2, 6, 23, 0.65)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 12;
    ctx.translate(width / 2, 255);
    ctx.transform(1, -0.04, 0.08, 0.94, 0, 0);
    ctx.translate(-width / 2, -255);
  } else if (dimensionMode === '3d') {
    // 3D Interactive Perspective Stage with smooth camera yaw & extruded shadow depth
    const yawRad = ((cameraYawDeg + Math.sin(timeSec * 0.7) * 5) * Math.PI) / 180;
    const scaleX = Math.max(0.82, Math.cos(yawRad));
    const skewY = Math.sin(yawRad) * 0.14;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetX = Math.sin(yawRad) * 18;
    ctx.shadowOffsetY = 14;
    ctx.translate(width / 2, 255);
    ctx.transform(scaleX, skewY, -skewY * 0.45, 0.95, 0, 0);
    ctx.translate(-width / 2, -255);
  }

  if (!isDetailedExplanationScene && visualType === 'math_pythagoras') {
    const a = Number(vars.sideA ?? 3);
    const b = Number(vars.sideB ?? 4);
    const c = Math.sqrt(a * a + b * b);
    const scale = 28;
    const baseX = 360;
    const baseY = 330;
    const ax = baseX + b * scale;
    const by = baseY - a * scale;
    const reveal = Math.min(1, sceneProgress * 1.4);

    // Square on side a (left)
    const sqA = a * scale;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(baseX - sqA * reveal, by, sqA * reveal, sqA);
    ctx.strokeRect(baseX - sqA * reveal, by, sqA * reveal, sqA);

    // Square on side b (bottom)
    const sqB = b * scale;
    ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.strokeStyle = '#34d399';
    ctx.fillRect(baseX, baseY, sqB, sqB * reveal * 0.65);
    ctx.strokeRect(baseX, baseY, sqB, sqB * reveal * 0.65);

    // Right-angled triangle
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.lineTo(ax, baseY);
    ctx.lineTo(baseX, by);
    ctx.closePath();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Right-angle corner marker
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(baseX, baseY - 16, 16, 16);

    // Animated pulse dot along hypotenuse
    const pulseT = (timeSec * 0.45) % 1;
    const hx = baseX + (ax - baseX) * pulseT;
    const hy = by + (baseY - by) * pulseT;
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#f472b6';
    ctx.fill();

    if (showLabels) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(`a = ${a}  (a² = ${(a * a).toFixed(0)})`, baseX - sqA / 2, by + sqA / 2);

      ctx.fillStyle = '#34d399';
      ctx.fillText(`b = ${b}  (b² = ${(b * b).toFixed(0)})`, baseX + sqB / 2, baseY + 34);

      ctx.fillStyle = '#f472b6';
      ctx.fillText(`c = ${c.toFixed(2)}  (c² = ${(c * c).toFixed(1)})`, (baseX + ax) / 2 + 78, (baseY + by) / 2 - 12);
    }

    // Live Formula Card on Right
    drawRoundedRect(ctx, 630, 115, 295, 215, 16);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('LIVE EQUATION VERIFICATION', 652, 148);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText('a² + b² = c²', 652, 184);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(`${a}² + ${b}² = ${a * a} + ${b * b} = ${a * a + b * b}`, 652, 220);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`c = √${a * a + b * b} = ${c.toFixed(2)} units`, 652, 254);

    ctx.fillStyle = '#34d399';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('Adjust sliders below to test any triangle!', 652, 300);
  } else if (!isDetailedExplanationScene && visualType === 'physics_newton_laws') {
    const forceN = Number(vars.appliedForce ?? 12);
    const massKg = Math.max(1, Number(vars.objectMass ?? 3));
    const accel = forceN / massKg;
    const stage = scene.animationStage || 'newton_law_2';

    if (stage === 'newton_law_3') {
      // Scene 3: Rocket Launch (Action ↓ vs Reaction ↑)
      const launchT = (timeSec * 0.35) % 1;
      const rocketX = 330;
      const rocketY = 335 - launchT * 145;

      // Launchpad
      ctx.fillStyle = '#334155';
      ctx.fillRect(240, 370, 180, 16);

      // Exhaust Flame
      const flameLen = 38 + Math.sin(timeSec * 28) * 10;
      ctx.beginPath();
      ctx.moveTo(rocketX - 18, rocketY + 35);
      ctx.lineTo(rocketX + 18, rocketY + 35);
      ctx.lineTo(rocketX, rocketY + 35 + flameLen);
      ctx.closePath();
      ctx.fillStyle = '#f97316';
      ctx.fill();

      // Rocket Body
      drawRoundedRect(ctx, rocketX - 24, rocketY - 45, 48, 80, 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Nose Cone
      ctx.beginPath();
      ctx.moveTo(rocketX - 24, rocketY - 42);
      ctx.lineTo(rocketX + 24, rocketY - 42);
      ctx.lineTo(rocketX, rocketY - 78);
      ctx.closePath();
      ctx.fillStyle = '#ef4444';
      ctx.fill();

      // Reaction Force Arrow (UP - Cyan)
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(rocketX + 75, rocketY + 10);
      ctx.lineTo(rocketX + 75, rocketY - 65);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(rocketX + 65, rocketY - 58);
      ctx.lineTo(rocketX + 85, rocketY - 58);
      ctx.lineTo(rocketX + 75, rocketY - 78);
      ctx.closePath();
      ctx.fill();

      // Action Force Arrow (DOWN - Red/Orange)
      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(rocketX - 75, rocketY - 10);
      ctx.lineTo(rocketX - 75, rocketY + 65);
      ctx.stroke();
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.moveTo(rocketX - 85, rocketY + 58);
      ctx.lineTo(rocketX - 65, rocketY + 58);
      ctx.lineTo(rocketX - 75, rocketY + 78);
      ctx.closePath();
      ctx.fill();

      if (showLabels) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText('REACTION ↑', rocketX + 75, rocketY - 88);
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('ACTION ↓', rocketX - 75, rocketY + 95);
      }

      // Law 3 Explanation Card
      drawRoundedRect(ctx, 565, 130, 355, 220, 16);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fca5a5';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText("NEWTON'S 3RD LAW", 588, 164);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.fillText('F_action = −F_reaction', 588, 202);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.fillText('↓ Exhaust gas pushed downward', 588, 242);
      ctx.fillText('↑ Rocket pushed upward equally', 588, 272);
      ctx.fillStyle = '#34d399';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.fillText('Forces act on TWO different objects!', 588, 316);
    } else if (stage === 'newton_summary') {
      // Scene 4: 3-Law Visual Summary Cards
      const cards = [
        { num: '1ST LAW', title: 'Inertia', eq: 'F_net = 0 ⇒ a = 0', desc: 'Rest stays at rest; steady motion continues.', color: '#0284c7' },
        { num: '2ND LAW', title: 'Acceleration', eq: `a = ${forceN}/${massKg} = ${accel.toFixed(1)} m/s²`, desc: 'F = m × a connects force, mass & motion.', color: '#059669' },
        { num: '3RD LAW', title: 'Action–Reaction', eq: 'F_AB = −F_BA', desc: 'Every push creates an equal opposite push.', color: '#dc2626' }
      ];
      cards.forEach((c, idx) => {
        const cx = 56 + idx * 292;
        const cy = 148 + Math.sin(timeSec * 2 + idx) * 5;
        drawRoundedRect(ctx, cx, cy, 268, 210, 18);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fill();
        ctx.strokeStyle = c.color;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = c.color;
        ctx.font = '800 13px system-ui, sans-serif';
        ctx.fillText(c.num, cx + 134, cy + 36);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText(c.title, cx + 134, cy + 72);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(c.eq, cx + 134, cy + 114);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 13px system-ui, sans-serif';
        wrapCanvasText(ctx, c.desc, 230).forEach((ln, lIdx) => {
          ctx.fillText(ln, cx + 134, cy + 152 + lIdx * 20);
        });
      });
    } else {
      // Scene 1 (Inertia) & Scene 2 (F = m * a Interactive Physics Track)
      const isLaw1 = stage === 'newton_law_1';
      const trackY = 345;
      ctx.fillStyle = '#334155';
      ctx.fillRect(50, trackY, 540, 12);
      // Track distance ticks
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let m = 0; m <= 5; m++) {
        const tx = 80 + m * 95;
        ctx.fillRect(tx, trackY + 12, 2, 8);
        ctx.fillText(`${m * 2}m`, tx, trackY + 34);
      }

      // Compute cart horizontal motion
      const loopT = (timeSec * (isLaw1 ? 0.28 : 0.22 + Math.min(0.65, accel * 0.06))) % 1;
      const distNorm = isLaw1 ? loopT : loopT * loopT; // constant velocity vs accelerating x = 1/2 a t^2
      const cartX = 90 + distNorm * 365;
      const cartW = 92 + massKg * 4;
      const cartH = 44 + massKg * 3;
      const cartY = trackY - cartH - 14;

      // Cart Body & Mass Block
      drawRoundedRect(ctx, cartX, cartY, cartW, cartH, 10);
      ctx.fillStyle = isLaw1 ? '#0284c7' : '#059669';
      ctx.fill();
      ctx.strokeStyle = isLaw1 ? '#38bdf8' : '#34d399';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Wheels
      [cartX + 20, cartX + cartW - 20].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, trackY - 7, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.stroke();
      });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.fillText(`m = ${massKg} kg`, cartX + cartW / 2, cartY + cartH / 2 + 6);

      if (isLaw1) {
        // Balanced Normal ↑ & Gravity ↓ arrows
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cartX + cartW / 2, cartY - 4);
        ctx.lineTo(cartX + cartW / 2, cartY - 46);
        ctx.stroke();
        if (showLabels) {
          ctx.fillStyle = '#7dd3fc';
          ctx.font = '700 12px system-ui, sans-serif';
          ctx.fillText('Normal Force ↑ (Balanced)', cartX + cartW / 2, cartY - 54);
          ctx.fillStyle = '#fbbf24';
          ctx.fillText('Constant Velocity (F_net = 0 N)', 320, 150);
        }
      } else if (forceN > 0) {
        // Applied Force Vector Arrow →
        const arrowLen = 28 + forceN * 2.4;
        const ay = cartY + cartH / 2;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cartX + cartW + 6, ay);
        ctx.lineTo(cartX + cartW + 6 + arrowLen, ay);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(cartX + cartW + arrowLen, ay - 9);
        ctx.lineTo(cartX + cartW + arrowLen, ay + 9);
        ctx.lineTo(cartX + cartW + arrowLen + 16, ay);
        ctx.closePath();
        ctx.fill();
        if (showLabels) {
          ctx.fillStyle = '#fde047';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText(`F = ${forceN} N →`, cartX + cartW + arrowLen / 2 + 12, ay - 16);
        }
      }

      // Live Physics Metrics Card on Right
      drawRoundedRect(ctx, 622, 118, 306, 232, 16);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = isLaw1 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(52, 211, 153, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = isLaw1 ? '#38bdf8' : '#34d399';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(isLaw1 ? "NEWTON'S 1ST LAW (INERTIA)" : "NEWTON'S 2ND LAW LIVE LAB", 644, 150);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText(isLaw1 ? 'F_net = 0 N' : 'F = m × a', 644, 186);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 15px system-ui, sans-serif';
      if (isLaw1) {
        ctx.fillText('Acceleration: a = 0.0 m/s²', 644, 224);
        ctx.fillText('Motion: Constant straight speed', 644, 254);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText('Inertia resists change in velocity.', 644, 306);
      } else {
        ctx.fillText(`Force (F) = ${forceN} N`, 644, 222);
        ctx.fillText(`Mass (m) = ${massKg} kg`, 644, 248);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 17px system-ui, sans-serif';
        ctx.fillText(`a = ${forceN} ÷ ${massKg} = ${accel.toFixed(2)} m/s²`, 644, 286);
        ctx.fillStyle = '#34d399';
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.fillText('Move Force & Mass sliders below!', 644, 324);
      }
    }
  } else if (!isDetailedExplanationScene && visualType === 'science_water_cycle') {
    const heat = Number(vars.sunHeat ?? 70);
    const speedFactor = 0.4 + (heat / 100) * 1.4;

    // Sky & Ocean & Mountain
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(36, 320, 460, 88);
    // Waves
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    for (let w = 0; w < 3; w++) {
      ctx.beginPath();
      for (let x = 40; x <= 490; x += 15) {
        const y = 335 + w * 22 + Math.sin(x * 0.05 + timeSec * 2 + w) * 4;
        if (x === 40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Mountain / Land
    ctx.beginPath();
    ctx.moveTo(470, 408);
    ctx.lineTo(630, 195);
    ctx.lineTo(790, 260);
    ctx.lineTo(920, 408);
    ctx.closePath();
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.stroke();

    // River flowing back to ocean
    ctx.beginPath();
    ctx.moveTo(645, 250);
    ctx.quadraticCurveTo(580, 325, 485, 345);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Sun with animated rays
    const sunX = 125;
    const sunY = 135;
    const sunRadius = 32 + (heat / 100) * 12;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    for (let r = 0; r < 10; r++) {
      const ang = (r / 10) * Math.PI * 2 + timeSec * 0.5;
      ctx.beginPath();
      ctx.moveTo(sunX + Math.cos(ang) * (sunRadius + 6), sunY + Math.sin(ang) * (sunRadius + 6));
      ctx.lineTo(sunX + Math.cos(ang) * (sunRadius + 18), sunY + Math.sin(ang) * (sunRadius + 18));
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Rising Evaporation Vapor Particles
    for (let i = 0; i < 12; i++) {
      const px = 90 + (i % 6) * 62;
      const py = 315 - ((timeSec * 55 * speedFactor + i * 27) % 155);
      ctx.beginPath();
      ctx.arc(px + Math.sin(timeSec * 3 + i) * 6, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.8)';
      ctx.fill();
    }

    // Clouds (Condensation)
    const cloudX = 330 + Math.sin(timeSec * 0.6) * 20;
    const drawCloud = (cx: number, cy: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 10, 34, 0, Math.PI * 2);
      ctx.arc(cx + 60, cy, 26, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(cloudX, 140, '#e2e8f0');
    drawCloud(620, 130, '#cbd5e1');

    // Falling Rain (Precipitation)
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 14; i++) {
      const rx = 605 + (i % 7) * 18;
      const ry = 160 + ((timeSec * 120 * speedFactor + i * 19) % 110);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 12);
      ctx.stroke();
    }

    if (showLabels) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.fillText(`Solar Heat: ${heat}%`, sunX, 200);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('1. EVAPORATION ↑', 245, 250);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('2. CONDENSATION', 430, 100);
      ctx.fillStyle = '#93c5fd';
      ctx.fillText('3. PRECIPITATION ↓', 660, 100);
      ctx.fillStyle = '#34d399';
      ctx.fillText('4. COLLECTION / RUNOFF', 565, 385);
    }
  } else if (!isDetailedExplanationScene && visualType === 'science_photosynthesis') {
    const sunlight = Number(vars.sunlight ?? 75);

    // Sun
    ctx.beginPath();
    ctx.arc(130, 145, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();

    // Animated light beams to leaf
    for (let i = 0; i < 4; i++) {
      const beamP = (timeSec * 0.9 + i * 0.25) % 1;
      const lx = 168 + beamP * 240;
      const ly = 155 + beamP * 90;
      ctx.beginPath();
      ctx.arc(lx, ly, 6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.4 + (sunlight / 100) * 0.6})`;
      ctx.fill();
    }

    // Leaf Chloroplast
    ctx.save();
    ctx.translate(485, 255);
    ctx.beginPath();
    ctx.ellipse(0, 0, 145, 82, -0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#15803d';
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Leaf vein
    ctx.beginPath();
    ctx.moveTo(-135, 18);
    ctx.lineTo(135, -18);
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // O2 bubbles rising right
    for (let i = 0; i < 8; i++) {
      const ox = 670 + (i % 4) * 35;
      const oy = 270 - ((timeSec * 45 + i * 25) % 130);
      ctx.beginPath();
      ctx.arc(ox, oy, 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.fill();
    }

    if (showLabels) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(`Sunlight (${sunlight}%)`, 130, 210);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('CO₂ + H₂O →', 270, 325);
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText('CHLOROPLAST', 485, 260);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('O₂ Released + Glucose (C₆H₁₂O₆)', 745, 145);
    }
  } else if (!isDetailedExplanationScene && visualType === 'biology_heart') {
    const bpm = Number(vars.bpm ?? 72);
    const beatPhase = (timeSec * (bpm / 60)) % 1;
    const beatScale = 1 + Math.sin(beatPhase * Math.PI * 2) * 0.055;

    ctx.save();
    ctx.translate(420, 255);
    ctx.scale(beatScale, beatScale);

    // 4-Chamber Stylized Heart Diagram
    // Right Atrium & Ventricle (Viewer's Left - Deoxygenated Blue)
    drawRoundedRect(ctx, -130, -105, 122, 95, 22);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.55)';
    ctx.fill();
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRect(ctx, -120, 2, 112, 105, 24);
    ctx.fillStyle = 'rgba(29, 78, 216, 0.65)';
    ctx.fill();
    ctx.stroke();

    // Left Atrium & Ventricle (Viewer's Right - Oxygenated Red)
    drawRoundedRect(ctx, 8, -105, 122, 95, 22);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.fill();
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRect(ctx, 8, 2, 112, 105, 24);
    ctx.fillStyle = 'rgba(185, 28, 28, 0.68)';
    ctx.fill();
    ctx.stroke();

    // Animated blood cells pulsing through chambers
    const flowY = -70 + beatPhase * 150;
    ctx.beginPath();
    ctx.arc(-65, flowY, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#93c5fd';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(65, flowY, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#fca5a5';
    ctx.fill();

    if (showLabels) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText('Right Atrium', -69, -54);
      ctx.fillText('Right Ventricle', -64, 58);
      ctx.fillText('Left Atrium', 69, -54);
      ctx.fillText('Left Ventricle', 64, 58);
    }
    ctx.restore();

    // Live Vitals Panel
    drawRoundedRect(ctx, 645, 130, 275, 210, 16);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f87171';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText('CIRCULATORY METRICS', 665, 162);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText(`${bpm} BPM`, 665, 205);
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('● Blue: Deoxygenated → Lungs', 665, 245);
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('● Red: Oxygenated → Body', 665, 275);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12px system-ui, sans-serif';
    ctx.fillText('Valves enforce one-way blood flow', 665, 312);
  } else if (!isDetailedExplanationScene && visualType === 'language_sentence') {
    const exIdx = Math.max(0, Math.min(2, Math.round(Number(vars.exampleIndex ?? 1)) - 1));
    const examples =
      sim.language === 'ur'
        ? [
            { s: 'طالب علم (Subject)', v: 'پڑھتا ہے (Verb)', o: 'کتاب (Object)' },
            { s: 'استاد (Subject)', v: 'سمجھاتے ہیں (Verb)', o: 'سبق (Object)' },
            { s: 'بچے (Subject)', v: 'سیکھتے ہیں (Verb)', o: 'سائنس (Object)' }
          ]
        : sim.language === 'ar'
        ? [
            { s: 'الطالب (Subject)', v: 'يقرأ (Verb)', o: 'الكتاب (Object)' },
            { s: 'المعلم (Subject)', v: 'يشرح (Verb)', o: 'الدرس (Object)' },
            { s: 'الأطفال (Subject)', v: 'يتعلمون (Verb)', o: 'العلوم (Object)' }
          ]
        : [
            { s: 'The student', v: 'reads', o: 'a science book.' },
            { s: 'The teacher', v: 'explains', o: 'the new lesson.' },
            { s: 'Curiosity', v: 'builds', o: 'strong knowledge.' }
          ];
    const ex = examples[exIdx] || examples[0];
    const blocks = [
      { role: 'SUBJECT (WHO)', text: ex.s, color: '#0284c7', border: '#38bdf8' },
      { role: 'VERB (ACTION)', text: ex.v, color: '#059669', border: '#34d399' },
      { role: 'OBJECT (RECEIVER)', text: ex.o, color: '#d97706', border: '#fbbf24' }
    ];

    blocks.forEach((b, idx) => {
      const bx = 75 + idx * 280;
      const bounce = Math.sin(timeSec * 2.5 + idx * 1.1) * 6;
      const by = 180 + bounce;
      drawRoundedRect(ctx, bx, by, 245, 130, 18);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.strokeStyle = b.border;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.textAlign = 'center';
      if (showLabels) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.fillText(b.role, bx + 122, by + 34);
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 21px system-ui, sans-serif';
      ctx.fillText(b.text, bx + 122, by + 82);

      if (idx < 2) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 28px system-ui, sans-serif';
        ctx.fillText('+', bx + 262, by + 76);
      }
    });

    // Complete Sentence Banner
    drawRoundedRect(ctx, 110, 345, 740, 56, 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.fillText(`${ex.s}  ${ex.v}  ${ex.o}`, width / 2, 380);
  } else {
    // Interactive Classroom Teacher Board (Displays full step description, details & animated teacher explanation)
    const totalSteps = Math.max(1, sim.scenes.length);
    const currentStepNum = scene.sceneNumber;

    // 1. Top Horizontal Step Progress Stepper
    const stepBarW = Math.min(760, totalSteps * 155);
    const stepStartX = (width - stepBarW) / 2;
    const stepGap = totalSteps > 1 ? stepBarW / (totalSteps - 1) : 0;
    const stepY = 104;

    if (totalSteps > 1) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(stepStartX, stepY);
      ctx.lineTo(stepStartX + stepBarW, stepY);
      ctx.stroke();

      const completedW = ((currentStepNum - 1) / (totalSteps - 1)) * stepBarW;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(stepStartX, stepY);
      ctx.lineTo(stepStartX + completedW, stepY);
      ctx.stroke();
    }

    for (let s = 1; s <= totalSteps; s++) {
      const sx = totalSteps > 1 ? stepStartX + (s - 1) * stepGap : width / 2;
      const isDone = s < currentStepNum;
      const isActive = s === currentStepNum;
      const r = isActive ? 16 + Math.sin(timeSec * 5) * 1.5 : 13;

      ctx.beginPath();
      ctx.arc(sx, stepY, r, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#38bdf8' : isDone ? '#10b981' : '#1e293b';
      ctx.fill();
      ctx.strokeStyle = isActive ? '#e0f2fe' : isDone ? '#6ee7b7' : '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = isActive || isDone ? '#0f172a' : '#cbd5e1';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillText(String(s), sx, stepY + 4);
    }

    // 2. Main Classroom Teacher Explanation Board
    drawRoundedRect(ctx, 56, 136, width - 112, 274, 18);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Animated Teacher Voice Indicator (Top-Left of Board)
    const waveBaseX = 82;
    const waveBaseY = 166;
    for (let b = 0; b < 4; b++) {
      const barH = 8 + Math.abs(Math.sin(timeSec * 6 + b * 0.9)) * 12;
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(waveBaseX + b * 6, waveBaseY - barH / 2, 4, barH);
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(
      isDetailedExplanationScene
        ? `DETAILED EXPLANATION  •  STEP ${currentStepNum} OF ${totalSteps}`
        : `TEACHER EXPLANATION  •  STEP ${currentStepNum} OF ${totalSteps}`,
      116,
      170
    );

    // Board Headline
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(scene.sceneTitle.slice(0, 62), 82, 204);

    // Full Multi-Line Wrapped Step Description & Details (Revealed progressively as teacher speaks)
    const fullBoardText =
      (scene.onScreenText && scene.onScreenText.join('  ')) ||
      scene.visualDescription ||
      scene.narration ||
      scene.learningObjective;

    ctx.fillStyle = '#f1f5f9';
    ctx.font = rtl
      ? '600 18px "Noto Nastaliq Urdu", "Noto Naskh Arabic", system-ui, sans-serif'
      : '500 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = rtl ? 'right' : 'left';
    const textX = rtl ? width - 82 : 82;
    const detailLines = wrapCanvasText(ctx, fullBoardText, width - 170, 6);
    const visibleCount = Math.max(
      1,
      Math.min(detailLines.length, Math.ceil((sceneProgress + 0.15) * detailLines.length))
    );
    detailLines.slice(0, visibleCount).forEach((line, lIdx) => {
      ctx.fillText(line, textX, 238 + lIdx * 24);
    });

    // 3. Key Concept Chips along Bottom of Teacher Board
    const chips = scene.keyLabels.slice(0, 4);
    if (showLabels && chips.length > 0) {
      let chipX = 82;
      const chipY = 382;
      ctx.font = '700 12px system-ui, sans-serif';
      chips.forEach((chip) => {
        const label = chip.slice(0, 22);
        const chipW = Math.min(185, ctx.measureText(label).width + 24);
        if (chipX + chipW < width - 70) {
          drawRoundedRect(ctx, chipX, chipY - 16, chipW, 24, 12);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#7dd3fc';
          ctx.fillText(label, chipX + chipW / 2, chipY);
          chipX += chipW + 10;
        }
      });
    }
  }

  ctx.restore();

  // Formula strip if present and not pythagoras
  if (showLabels && visualType !== 'math_pythagoras' && scene.mathematicalFormulas.length > 0) {
    drawRoundedRect(ctx, 24, stageTop + 6, 320, 32, 8);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(scene.mathematicalFormulas[0].slice(0, 44), 36, stageTop + 26);
  }

  // Bottom Synchronized Subtitles Bar (y: 432..530)
  if (showSubtitles) {
    drawRoundedRect(ctx, 24, stageTop + stageHeight + 10, width - 48, 92, 14);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = rtl
      ? '600 19px "Noto Nastaliq Urdu", "Noto Naskh Arabic", system-ui, sans-serif'
      : '600 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const subLines = wrapCanvasText(ctx, scene.subtitleText || scene.narration, width - 110);
    subLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, stageTop + stageHeight + 40 + idx * 24);
    });
  }
}

export const LessonSimulationPlayer: React.FC<LessonSimulationPlayerProps> = ({
  simulation,
  mp4ExportEnabled = true,
  assessmentsEnabled = true,
  maxDurationMinutes = 3,
  enabledDimensions = ['2d', '2.5d', '3d'],
  authHeaders,
  onOutputRecorded
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sceneIdx, setSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [showLabels, setShowLabels] = useState(true);
  const [showSubtitles, setShowSubtitles] = useState(simulation.subtitlesEnabled);
  const [narrationOn, setNarrationOn] = useState(simulation.narrationEnabled);
  const [sceneElapsedSec, setSceneElapsedSec] = useState(0);
  const [activeDimension, setActiveDimension] = useState<SimulationDimensionMode>(() => {
    const initial = simulation.dimensionMode || '2.5d';
    return enabledDimensions.includes(initial) ? initial : (enabledDimensions[0] || '2d');
  });
  const [cameraYawDeg, setCameraYawDeg] = useState<number>(0);

  // Voice Persona & Multilingual TTS state
  const [voicePersonaId, setVoicePersonaId] = useState<VoicePersonaId>(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(VOICE_PERSONA_STORAGE_KEY) : null;
      if (saved && VOICE_PERSONAS.some((p) => p.id === saved)) return saved as VoicePersonaId;
    } catch {}
    return 'friendly_teacher';
  });
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('auto');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSpeakingRef = useRef(false);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsBlobUrlRef = useRef<string | null>(null);
  const [speakNonce, setSpeakNonce] = useState(0);
  const [voiceMatchNote, setVoiceMatchNote] = useState<string | null>(null);

  const activePersona = useMemo(
    () => VOICE_PERSONAS.find((p) => p.id === voicePersonaId) || VOICE_PERSONAS[0],
    [voicePersonaId]
  );

  // Load installed browser TTS voices (including async Chrome/Safari voiceschanged event)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices() || [];
        if (list.length > 0) setAvailableVoices(list);
      } catch {}
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, []);

  const handlePersonaChange = (nextId: VoicePersonaId) => {
    setVoicePersonaId(nextId);
    try {
      localStorage.setItem(VOICE_PERSONA_STORAGE_KEY, nextId);
    } catch {}
    setSpeakNonce((n) => n + 1);
  };

  // Interactive variables state initialized from all scenes
  const [varValues, setVarValues] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const sc of simulation.scenes) {
      for (const v of sc.interactiveVariables || []) {
        if (init[v.key] === undefined) init[v.key] = v.defaultValue;
      }
    }
    return init;
  });

  // Video export state
  const capability = useMemo(() => detectBrowserVideoCapability(), []);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [outputs, setOutputs] = useState<SimulationOutputRecord[]>(simulation.outputs || []);

  // Checkpoint Quiz state (collapsed by default; expands on user click)
  const [checkpointOpen, setCheckpointOpen] = useState(false);
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, string>>({});
  const [checkpointSubmitted, setCheckpointSubmitted] = useState(false);

  const activeScene = simulation.scenes[sceneIdx] || simulation.scenes[0];
  const rtl = isRtlLanguage(simulation.language);

  // Reset when simulation ID changes
  useEffect(() => {
    setSceneIdx(0);
    setSceneElapsedSec(0);
    setIsPlaying(true);
    setShowSubtitles(simulation.subtitlesEnabled);
    setNarrationOn(simulation.narrationEnabled);
    const nextDim = simulation.dimensionMode || '2.5d';
    setActiveDimension(enabledDimensions.includes(nextDim) ? nextDim : (enabledDimensions[0] || '2d'));
    setCameraYawDeg(0);
    setOutputs(simulation.outputs || []);
    setCheckpointOpen(false);
    setCheckpointAnswers({});
    setCheckpointSubmitted(false);
    setExportMessage(null);
    setExportError(null);
    const init: Record<string, number> = {};
    for (const sc of simulation.scenes) {
      for (const v of sc.interactiveVariables || []) {
        if (init[v.key] === undefined) init[v.key] = v.defaultValue;
      }
    }
    setVarValues(init);
  }, [simulation.id]);

  // Full Step-by-Step Multilingual Voice-Over (Real Server MP3 TTS for ALL languages + Browser TTS fallback)
  useEffect(() => {
    const stopAllAudio = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
      if (ttsAudioRef.current) {
        try {
          ttsAudioRef.current.pause();
          ttsAudioRef.current.src = '';
        } catch {}
        ttsAudioRef.current = null;
      }
      if (ttsBlobUrlRef.current) {
        try {
          URL.revokeObjectURL(ttsBlobUrlRef.current);
        } catch {}
        ttsBlobUrlRef.current = null;
      }
      isSpeakingRef.current = false;
      setIsSpeaking(false);
    };

    stopAllAudio();
    if (!narrationOn || !isPlaying || exporting || !activeScene) return stopAllAudio;

    const fullScript = buildFullStepNarrationText(
      activeScene,
      simulation.scenes.length,
      simulation.language
    );
    const { voice, exactLanguageMatch } = selectBestVoiceForLanguageAndPersona(
      availableVoices,
      simulation.language,
      activePersona,
      selectedVoiceUri
    );

    const langCode = (simulation.language || 'en').toLowerCase().slice(0, 2);
    const preferServerTts =
      (langCode !== 'en' && selectedVoiceUri === 'auto') ||
      (selectedVoiceUri === 'auto' && !exactLanguageMatch);

    let cancelled = false;
    const abortController = new AbortController();

    const speakWithBrowserTts = () => {
      if (cancelled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        return;
      }
      try {
        const utter = new SpeechSynthesisUtterance(fullScript);
        utter.lang = voice?.lang || getSpeechLangTag(simulation.language);
        if (voice) utter.voice = voice;
        utter.rate = Math.max(0.65, Math.min(1.6, speed * activePersona.rateMultiplier));
        utter.pitch = Math.max(0.5, Math.min(1.8, activePersona.pitch));
        utter.volume = 1;
        utter.onstart = () => {
          if (cancelled) return;
          isSpeakingRef.current = true;
          setIsSpeaking(true);
        };
        utter.onend = () => {
          if (cancelled) return;
          isSpeakingRef.current = false;
          setIsSpeaking(false);
        };
        utter.onerror = () => {
          if (cancelled) return;
          isSpeakingRef.current = false;
          setIsSpeaking(false);
        };
        isSpeakingRef.current = true;
        setIsSpeaking(true);
        window.speechSynthesis.speak(utter);
      } catch {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
      }
    };

    if (preferServerTts) {
      // Use EduBridge Zero-Cost Server Multilingual TTS (supports Urdu, Arabic, Hindi, French, Spanish, German, Chinese, Turkish, etc.)
      isSpeakingRef.current = true;
      setIsSpeaking(true);
      setVoiceMatchNote(null);
      (async () => {
        try {
          const resp = await fetch('/api/multilingual-lessons/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...authHeaders },
            body: JSON.stringify({ text: fullScript, language: langCode }),
            signal: abortController.signal
          });
          if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
          const blob = await resp.blob();
          if (cancelled || blob.size === 0) return;

          const blobUrl = URL.createObjectURL(blob);
          ttsBlobUrlRef.current = blobUrl;
          const audio = new Audio(blobUrl);
          audio.playbackRate = Math.max(0.75, Math.min(1.5, speed * activePersona.rateMultiplier));
          ttsAudioRef.current = audio;

          audio.onended = () => {
            if (cancelled) return;
            isSpeakingRef.current = false;
            setIsSpeaking(false);
          };
          audio.onerror = () => {
            if (cancelled) return;
            speakWithBrowserTts();
          };
          await audio.play();
        } catch {
          if (!cancelled) {
            if (exactLanguageMatch) {
              speakWithBrowserTts();
            } else {
              setVoiceMatchNote(
                `Multilingual voice stream unavailable right now; using browser voice & full ${simulation.language.toUpperCase()} subtitles.`
              );
              speakWithBrowserTts();
            }
          }
        }
      })();
    } else {
      setVoiceMatchNote(null);
      speakWithBrowserTts();
    }

    return () => {
      cancelled = true;
      abortController.abort();
      stopAllAudio();
    };
  }, [
    sceneIdx,
    narrationOn,
    isPlaying,
    exporting,
    simulation.id,
    simulation.language,
    activePersona,
    selectedVoiceUri,
    availableVoices,
    speed,
    speakNonce
  ]);

  // Animation loop (waits for full step voice-over to finish before advancing to next scene)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let localElapsed = sceneElapsedSec;
    let totalTime = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      totalTime += dt;

      if (isPlaying && !exporting && activeScene) {
        localElapsed += dt * speed;
        const speechStillGoing = narrationOn && isSpeakingRef.current;
        if (localElapsed >= activeScene.durationSec && !speechStillGoing) {
          if (sceneIdx < simulation.scenes.length - 1) {
            localElapsed = 0;
            setSceneIdx((prev) => prev + 1);
            setSceneElapsedSec(0);
          } else {
            localElapsed = activeScene.durationSec;
            setIsPlaying(false);
          }
        } else {
          setSceneElapsedSec(Math.min(localElapsed, activeScene.durationSec));
        }
      }

      const canvas = canvasRef.current;
      if (canvas && activeScene) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const progress = activeScene.durationSec > 0
            ? Math.min(1, localElapsed / activeScene.durationSec)
            : 1;
          renderSimulationFrame(
            ctx,
            canvas.width,
            canvas.height,
            simulation,
            activeScene,
            progress,
            totalTime,
            varValues,
            showLabels,
            showSubtitles,
            activeDimension,
            cameraYawDeg
          );
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, exporting, speed, sceneIdx, activeScene, simulation, varValues, showLabels, showSubtitles, activeDimension, cameraYawDeg]);

  // Browser-side zero-cost video export
  const handleExportVideo = async () => {
    if (!mp4ExportEnabled) {
      setExportError('Video export is currently disabled by Admin settings.');
      return;
    }
    if (!capability.preferredMimeType || !capability.outputType || !capability.extension) {
      setExportError(capability.summary);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setExporting(true);
    setIsPlaying(false);
    setExportError(null);
    setExportMessage(null);
    setExportProgress(2);

    const startedAt = performance.now();
    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;

    try {
      stream = canvas.captureStream(24);
      const chunks: BlobPart[] = [];
      recorder = new MediaRecorder(stream, {
        mimeType: capability.preferredMimeType,
        videoBitsPerSecond: 1_400_000
      });

      const stoppedPromise = new Promise<Blob>((resolve, reject) => {
        if (!recorder) return reject(new Error('Recorder unavailable'));
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onerror = () => reject(new Error('Browser MediaRecorder failed during capture.'));
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: capability.preferredMimeType || 'video/webm' }));
        };
      });

      recorder.start(250);

      // Render each scene cleanly while staying strictly under Admin's maxDurationMinutes ceiling
      const fps = 24;
      const maxTotalExportSec = Math.max(15, maxDurationMinutes * 60);
      const perSceneExportSec = Math.max(
        2,
        Math.min(3, Math.floor(maxTotalExportSec / Math.max(1, simulation.scenes.length)))
      );
      const totalFrames = simulation.scenes.length * perSceneExportSec * fps;
      let frameCounter = 0;

      for (let s = 0; s < simulation.scenes.length; s++) {
        const sc = simulation.scenes[s];
        const sceneFrames = perSceneExportSec * fps;
        for (let f = 0; f < sceneFrames; f++) {
          const progress = f / Math.max(1, sceneFrames - 1);
          renderSimulationFrame(
            ctx,
            canvas.width,
            canvas.height,
            simulation,
            sc,
            progress,
            frameCounter / fps,
            varValues,
            showLabels,
            showSubtitles,
            activeDimension,
            cameraYawDeg
          );
          frameCounter += 1;
          if (f % 6 === 0) {
            setExportProgress(Math.min(95, Math.round((frameCounter / totalFrames) * 95)));
          }
          await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
        }
      }

      recorder.stop();
      const blob = await stoppedPromise;
      const renderDurationMs = Math.round(performance.now() - startedAt);

      // Trigger local download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = simulation.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'simulation';
      a.href = url;
      a.download = `edubridge-${safeName}-${simulation.language}.${capability.extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      setExportProgress(100);
      setExportMessage(
        `Exported ${capability.extension.toUpperCase()} (${(blob.size / 1024).toFixed(1)} KB, ${capability.preferredMimeType}) in ${(renderDurationMs / 1000).toFixed(1)}s.`
      );

      // Record Simulation Video output metadata in MySQL (NEVER uploads binary to MySQL)
      try {
        const res = await fetch(`/api/multilingual-lessons/simulations/${simulation.id}/outputs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders },
          body: JSON.stringify({
            outputType: capability.outputType,
            fileFormat: capability.preferredMimeType,
            fileSizeBytes: blob.size,
            durationSec: simulation.scenes.length * perSceneExportSec,
            resolution: `${canvas.width}x${canvas.height}`,
            renderDurationMs
          })
        });
        const data = await res.json();
        if (data?.success && data.output) {
          setOutputs((prev) => [data.output, ...prev]);
          onOutputRecorded?.(data.output);
        }
      } catch {
        // Download succeeded even if metadata recording failed
      }
    } catch (err: any) {
      setExportError(err?.message || 'Video export failed in this browser.');
    } finally {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      setExporting(false);
    }
  };

  // Deduplicated interactive variables across all scenes
  const allInteractiveVars = useMemo(() => {
    const map = new Map<string, SimulationSceneSpec['interactiveVariables'][number]>();
    for (const sc of simulation.scenes) {
      for (const v of sc.interactiveVariables || []) {
        if (!map.has(v.key)) map.set(v.key, v);
      }
    }
    return Array.from(map.values());
  }, [simulation.scenes]);

  const checkpointScore = useMemo(() => {
    if (!checkpointSubmitted || simulation.checkpoints.length === 0) return null;
    let correct = 0;
    for (const q of simulation.checkpoints) {
      if (checkpointAnswers[q.id] === q.correctAnswer) correct += 1;
    }
    return {
      correct,
      total: simulation.checkpoints.length,
      pct: Math.round((correct / simulation.checkpoints.length) * 100)
    };
  }, [checkpointSubmitted, checkpointAnswers, simulation.checkpoints]);

  if (!activeScene) return null;

  return (
    <div className="space-y-4">
      {/* Main Canvas Stage */}
      <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-lg">
        <div className="relative w-full aspect-video bg-slate-950">
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            className="w-full h-full block"
          />
          {exporting && (
            <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-sky-400" />
              <div className="text-sm font-bold">
                Rendering Browser Video ({capability.extension?.toUpperCase()})... {exportProgress}%
              </div>
              <div className="w-56 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Playback Controls Bar */}
        <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-slate-100">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSceneIdx(0);
                setSceneElapsedSec(0);
                setIsPlaying(true);
              }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="Restart Simulation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={sceneIdx === 0}
              onClick={() => {
                setSceneIdx((p) => Math.max(0, p - 1));
                setSceneElapsedSec(0);
              }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
              title="Previous Scene"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              disabled={sceneIdx >= simulation.scenes.length - 1}
              onClick={() => {
                setSceneIdx((p) => Math.min(simulation.scenes.length - 1, p + 1));
                setSceneElapsedSec(0);
              }}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
              title="Next Scene"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Speed, Dimension Switcher & Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            {enabledDimensions.length > 1 && (
              <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
                {enabledDimensions.map((dim) => (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => setActiveDimension(dim)}
                    className={`px-2 py-1 rounded-md text-[11px] font-extrabold transition-colors ${
                      activeDimension === dim
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title={`Switch simulation view to ${dim.toUpperCase()}`}
                  >
                    {dim.toUpperCase()}
                  </button>
                ))}
              </div>
            )}

            {activeDimension === '3d' && (
              <label className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-semibold text-sky-300">
                <span>3D Angle</span>
                <input
                  type="range"
                  min={-24}
                  max={24}
                  step={2}
                  value={cameraYawDeg}
                  onChange={(e) => setCameraYawDeg(Number(e.target.value))}
                  className="w-16 accent-sky-400"
                />
              </label>
            )}

            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100"
              aria-label="Playback Speed"
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={1.5}>1.5×</option>
              <option value={2}>2×</option>
            </select>

            <button
              type="button"
              onClick={() => setNarrationOn((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                narrationOn ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
              title="Toggle Browser Voice Narration"
            >
              {narrationOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Narration
            </button>

            <button
              type="button"
              onClick={() => setShowSubtitles((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                showSubtitles ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Subtitles className="w-3.5 h-3.5" />
              Subtitles
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                showLabels ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              Labels
            </button>

            {mp4ExportEnabled && (
              <button
                type="button"
                disabled={exporting || !capability.preferredMimeType}
                onClick={handleExportVideo}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                title={capability.summary}
              >
                <Download className="w-3.5 h-3.5" />
                Export {capability.extension ? capability.extension.toUpperCase() : 'Video'}
              </button>
            )}
          </div>
        </div>

        {/* Voice-Over Persona & Step Explanation Bar */}
        <div className="px-4 py-3 bg-slate-900/95 border-t border-slate-800 space-y-2.5 text-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1">
                <UserCircle2 className="w-4 h-4" />
                Voice Persona:
              </span>
              <select
                value={voicePersonaId}
                onChange={(e) => handlePersonaChange(e.target.value as VoicePersonaId)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100"
                aria-label="Voice Persona"
              >
                {VOICE_PERSONAS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} — {p.description}
                  </option>
                ))}
              </select>

              {availableVoices.length > 0 && (
                <select
                  value={selectedVoiceUri}
                  onChange={(e) => {
                    setSelectedVoiceUri(e.target.value);
                    setSpeakNonce((n) => n + 1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 max-w-[220px]"
                  aria-label="Browser Voice"
                >
                  <option value="auto">
                    Auto Match ({simulation.language.toUpperCase()})
                  </option>
                  {availableVoices
                    .filter((v) => v.lang.toLowerCase().startsWith(simulation.language.toLowerCase().slice(0, 2)))
                    .map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        ★ {v.name} ({v.lang})
                      </option>
                    ))}
                  {availableVoices
                    .filter((v) => !v.lang.toLowerCase().startsWith(simulation.language.toLowerCase().slice(0, 2)))
                    .slice(0, 15)
                    .map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isSpeaking && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold flex items-center gap-1.5 animate-pulse">
                  <Mic className="w-3.5 h-3.5" />
                  Speaking Step {activeScene.sceneNumber}...
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setNarrationOn(true);
                  setIsPlaying(true);
                  setSpeakNonce((n) => n + 1);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-sky-300 flex items-center gap-1"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Replay Step Voice
              </button>
            </div>
          </div>

          {/* Full Spoken Step Explanation Box (Read-Along in Selected Language) */}
          <div
            dir={rtl ? 'rtl' : 'ltr'}
            className={`p-3 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs text-slate-100 leading-relaxed ${
              rtl ? 'text-right font-medium text-sm' : 'text-left'
            }`}
          >
            <div dir="ltr" className="text-[10px] font-bold uppercase tracking-wider text-sky-400 mb-1">
              Step {activeScene.sceneNumber} Full Voice-Over ({simulation.language.toUpperCase()} · {activePersona.label})
            </div>
            {buildFullStepNarrationText(activeScene, simulation.scenes.length, simulation.language)}
          </div>

          {voiceMatchNote && (
            <div className="text-[11px] text-amber-300/90 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{voiceMatchNote}</span>
            </div>
          )}
        </div>
      </div>

      {/* Browser Video Export Disclosure & Status */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 flex flex-col gap-1.5">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <Film className="w-4 h-4 text-teal-600 shrink-0" />
          <span>Browser Video Export Status:</span>
          <span className="font-normal text-slate-600">{capability.summary}</span>
        </div>
        {exportMessage && (
          <div className="text-emerald-700 font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {exportMessage}
          </div>
        )}
        {exportError && (
          <div className="text-rose-700 font-semibold flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" /> {exportError}
          </div>
        )}
        {outputs.length > 0 && (
          <div className="text-[11px] text-slate-500">
            Recorded Video Exports for this Simulation: {outputs.filter((o) => o.outputType !== 'browser_simulation').length} file(s)
          </div>
        )}
      </div>

      {/* Scene Timeline Selector */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-teal-600" />
            Simulation Scenes ({simulation.scenes.length})
          </div>
          <div className="text-[11px] text-slate-500">
            Director: {simulation.aiModelUsed} • Total ~{simulation.totalDurationSec}s (Max {maxDurationMinutes} min)
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {simulation.scenes.map((sc, idx) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setSceneIdx(idx);
                setSceneElapsedSec(0);
              }}
              dir={rtl ? 'rtl' : 'ltr'}
              className={`text-left p-2.5 rounded-xl border transition-all ${
                idx === sceneIdx
                  ? 'border-teal-500 bg-teal-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="text-[11px] font-bold text-teal-700">
                Scene {sc.sceneNumber} • {sc.durationSec}s
              </div>
              <div className="text-xs font-bold text-slate-800 line-clamp-1">{sc.sceneTitle}</div>
              <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{sc.learningObjective}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Variable Sliders */}
      {allInteractiveVars.length > 0 && (
        <div className="bg-gradient-to-r from-sky-50 to-teal-50 border border-teal-200 rounded-xl p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5 mb-3">
            <Sliders className="w-4 h-4" />
            Interactive Controls — Experiment Live
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {allInteractiveVars.map((v) => {
              const val = varValues[v.key] ?? v.defaultValue;
              return (
                <div key={v.key} className="bg-white rounded-lg p-3 border border-teal-100">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1.5">
                    <span>{v.label}</span>
                    <span className="text-teal-700">
                      {val}
                      {v.unit ? ` ${v.unit}` : ''}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={v.min}
                    max={v.max}
                    step={v.step}
                    value={val}
                    onChange={(e) =>
                      setVarValues((prev) => ({ ...prev, [v.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-teal-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                    <span>{v.min}{v.unit || ''}</span>
                    <span>{v.max}{v.unit || ''}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Embedded Knowledge Checkpoint Quiz (Collapsed by Default — Expand on Click) */}
      {assessmentsEnabled && simulation.checkpoints && simulation.checkpoints.length > 0 && (
        <div
          dir={rtl ? 'rtl' : 'ltr'}
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setCheckpointOpen((o) => !o)}
            aria-expanded={checkpointOpen}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/80 hover:bg-slate-100/80 transition-colors cursor-pointer"
          >
            <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Simulation Knowledge Check ({simulation.checkpoints.length} Questions)</span>
            </div>
            <div dir="ltr" className="flex items-center gap-2 shrink-0">
              {checkpointScore && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  Score: {checkpointScore.correct}/{checkpointScore.total} ({checkpointScore.pct}%)
                </span>
              )}
              <span className="px-2.5 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold flex items-center gap-1">
                <span>{checkpointOpen ? 'Hide' : 'Open Knowledge Check'}</span>
                {checkpointOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </div>
          </button>

          {checkpointOpen && (
            <div className="p-4 space-y-3 border-t border-slate-200">
              <div className="space-y-3">
                {simulation.checkpoints.map((q, idx) => {
                  const chosen = checkpointAnswers[q.id];
                  const isCorrect = checkpointSubmitted && chosen === q.correctAnswer;
                  return (
                    <div key={q.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-xs font-bold text-slate-800">
                        {idx + 1}. {q.question}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt) => {
                          const selected = chosen === opt;
                          const showRight = checkpointSubmitted && opt === q.correctAnswer;
                          const showWrong = checkpointSubmitted && selected && opt !== q.correctAnswer;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={checkpointSubmitted}
                              onClick={() =>
                                setCheckpointAnswers((prev) => ({ ...prev, [q.id]: opt }))
                              }
                              className={`text-left px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                                showRight
                                  ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                                  : showWrong
                                  ? 'bg-rose-100 border-rose-500 text-rose-900'
                                  : selected
                                  ? 'bg-teal-600 border-teal-600 text-white'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {checkpointSubmitted && (
                        <div className={`text-xs flex items-start gap-1.5 pt-1 ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {isCorrect ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                          <span>{q.explanation}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!checkpointSubmitted ? (
                <button
                  type="button"
                  disabled={Object.keys(checkpointAnswers).length < simulation.checkpoints.length}
                  onClick={() => setCheckpointSubmitted(true)}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-45 text-white text-xs font-bold"
                >
                  Check Simulation Answers ({Object.keys(checkpointAnswers).length}/{simulation.checkpoints.length})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCheckpointAnswers({});
                    setCheckpointSubmitted(false);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold"
                >
                  Retry Checkpoints
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
