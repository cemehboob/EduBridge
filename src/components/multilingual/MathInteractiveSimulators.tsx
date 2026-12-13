import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Lightbulb,
  CheckCircle2,
  XCircle,
  Eye,
  Sliders,
  Sparkles,
  Download,
  ChevronRight,
  ChevronLeft,
  ShieldCheck
} from 'lucide-react';
import type {
  MathLearningMode,
  MathSimulationRecord
} from '../../types/mathEngine';

interface MathInteractiveSimulatorsProps {
  simulation: MathSimulationRecord;
  authHeaders: Record<string, string>;
  onAttemptRecorded?: (score: number, isCorrect: boolean) => void;
}

function gcdLocal(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function drawRounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function normalizeMathAnswer(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^[a-z]\s*=\s*/, '')
    .replace(/\s*(cm²|cm|m²|m|units²|units|square units|%)$/i, '')
    .replace(/\s+/g, '');
}

export const MathInteractiveSimulators: React.FC<MathInteractiveSimulatorsProps> = ({
  simulation,
  authHeaders,
  onAttemptRecorded
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<MathLearningMode>('guided');
  const [stepIdx, setStepIdx] = useState(0);
  const [params, setParams] = useState<Record<string, any>>(() => ({ ...(simulation.parameters || {}) }));
  const [studentAnswer, setStudentAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [interactionsCount, setInteractionsCount] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string } | null>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  // Reset state cleanly when loading a different saved simulation (0 AI tokens!)
  useEffect(() => {
    setParams({ ...(simulation.parameters || {}) });
    setStepIdx(0);
    setStudentAnswer('');
    setShowHint(false);
    setShowSolution(false);
    setHintsUsed(0);
    setInteractionsCount(0);
    setFeedback(null);
    setExportNote(null);
    startedAtRef.current = Date.now();
  }, [simulation.id]);

  const updateParam = (key: string, value: any) => {
    setInteractionsCount((c) => c + 1);
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  // Pure deterministic canvas rendering for all 5 reusable templates
  useEffect(() => {
    let rafId = 0;
    let t = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      t += dt;

      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;

      // Dark clean educational slate background
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#172554');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Header Banner
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(0, 0, W, 52);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillText(
        `REUSABLE TEMPLATE v${simulation.templateVersion}  •  ${simulation.templateId.replace(/_/g, ' ').toUpperCase()}  •  0 AI TOKENS`,
        20,
        21
      );
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 16px system-ui, sans-serif';
      ctx.fillText(simulation.title.slice(0, 74), 20, 42);

      // ================================================================
      // TEMPLATE 1: NUMBER LINE & ARITHMETIC SIMULATOR
      // ================================================================
      if (simulation.templateId === 'number_line_arithmetic') {
        const start = Number(params.start ?? 8);
        const delta = Number(params.delta ?? 5);
        const op = params.op === '-' ? '-' : '+';
        const result = op === '+' ? start + delta : start - delta;

        const minVal = Math.min(-4, start - 3, result - 3);
        const maxVal = Math.max(16, start + 3, result + 3);
        const range = Math.max(10, maxVal - minVal);
        const padX = 64;
        const lineY = 265;
        const toX = (v: number) => padX + ((v - minVal) / range) * (W - padX * 2);

        // Main Number Line
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(padX - 18, lineY);
        ctx.lineTo(W - padX + 18, lineY);
        ctx.stroke();

        // Ticks
        const tickStep = range > 28 ? 5 : range > 18 ? 2 : 1;
        ctx.textAlign = 'center';
        for (let v = Math.ceil(minVal); v <= Math.floor(maxVal); v++) {
          const x = toX(v);
          const major = v % tickStep === 0 || v === 0 || v === start || v === result;
          ctx.strokeStyle = v === 0 ? '#fbbf24' : '#64748b';
          ctx.lineWidth = v === 0 ? 3 : 1.5;
          ctx.beginPath();
          ctx.moveTo(x, lineY - (major ? 12 : 6));
          ctx.lineTo(x, lineY + (major ? 12 : 6));
          ctx.stroke();
          if (major) {
            ctx.fillStyle = v === start ? '#38bdf8' : v === result ? '#34d399' : '#cbd5e1';
            ctx.font = '700 12px system-ui, sans-serif';
            ctx.fillText(String(v), x, lineY + 30);
          }
        }

        // Animated Jump Arcs
        const stepsToShow = Math.max(1, Math.min(Math.abs(delta), Math.ceil(((t * 1.6) % (Math.abs(delta) + 2)))));
        const dir = op === '+' ? 1 : -1;
        for (let s = 0; s < stepsToShow; s++) {
          const x1 = toX(start + s * dir);
          const x2 = toX(start + (s + 1) * dir);
          const midX = (x1 + x2) / 2;
          ctx.strokeStyle = op === '+' ? '#34d399' : '#f97316';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x1, lineY - 12);
          ctx.quadraticCurveTo(midX, lineY - 62, x2, lineY - 12);
          ctx.stroke();
        }

        // Start & End markers
        ctx.beginPath();
        ctx.arc(toX(start), lineY, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(toX(result), lineY, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#34d399';
        ctx.fill();

        // Live Equation Card
        drawRounded(ctx, W / 2 - 200, 82, 400, 80, 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 28px system-ui, sans-serif';
        ctx.fillText(`${start} ${op} ${delta} = ${result}`, W / 2, 124);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(
          `Start at ${start}, jump ${delta} unit(s) ${op === '+' ? 'right →' : '← left'} to land on ${result}`,
          W / 2,
          148
        );
      }

      // ================================================================
      // TEMPLATE 2: FRACTION & PERCENTAGE VISUALIZER
      // ================================================================
      else if (simulation.templateId === 'fraction_visualizer') {
        if (params.kind === 'percentage') {
          const percent = Math.max(0, Math.min(100, Number(params.percent ?? 25)));
          const base = Math.max(1, Number(params.base ?? 200));
          const pMode = params.mode === 'increase' ? 'increase' : params.mode === 'decrease' ? 'decrease' : 'of';
          const partVal = Number(((percent / 100) * base).toFixed(2));
          const finalVal = pMode === 'increase' ? Number((base + partVal).toFixed(2)) : pMode === 'decrease' ? Number((base - partVal).toFixed(2)) : partVal;

          // 10x10 Percentage Grid (100 cells) on Left
          const cell = 24;
          const gridX = 88;
          const gridY = 104;
          const filledCells = Math.round(percent);
          for (let row = 0; row < 10; row++) {
            for (let col = 0; col < 10; col++) {
              const cellIdx = row * 10 + col;
              const isHighlighted = cellIdx < filledCells;
              ctx.fillStyle = isHighlighted
                ? pMode === 'decrease' ? '#f97316' : '#38bdf8'
                : 'rgba(148, 163, 184, 0.14)';
              ctx.fillRect(gridX + col * (cell + 2), gridY + row * (cell + 2), cell, cell);
              ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
              ctx.lineWidth = 1;
              ctx.strokeRect(gridX + col * (cell + 2), gridY + row * (cell + 2), cell, cell);
            }
          }

          ctx.textAlign = 'center';
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText(`${filledCells} / 100 squares highlighted (${percent}%)`, gridX + 130, gridY + 282);

          // Live Percentage Breakdown Card on Right
          drawRounded(ctx, 410, 108, 430, 240, 16);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.textAlign = 'left';
          ctx.fillStyle = '#38bdf8';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText('PERCENTAGE VISUALIZER (LIVE)', 436, 142);

          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 22px system-ui, sans-serif';
          ctx.fillText(
            pMode === 'of'
              ? `${percent}% of ${base} = ${finalVal}`
              : `${base} ${pMode === 'increase' ? '+' : '-'} ${percent}% = ${finalVal}`,
            436,
            182
          );

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.fillText(`Decimal: ${percent}% = ${(percent / 100).toFixed(2)}`, 436, 222);
          ctx.fillText(`Portion: ${(percent / 100).toFixed(2)} × ${base} = ${partVal} units`, 436, 252);
          ctx.fillStyle = '#34d399';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`Result: ${finalVal} units`, 436, 290);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '600 12px system-ui, sans-serif';
          ctx.fillText('Move Percent & Base sliders below to experiment!', 436, 326);
        } else {
        const n1 = Math.max(0, Number(params.n1 ?? 1));
        const d1 = Math.max(1, Number(params.d1 ?? 2));
        const n2 = Math.max(0, Number(params.n2 ?? 1));
        const d2 = Math.max(1, Number(params.d2 ?? 4));
        const op: '+' | '-' | '*' = params.op === '-' ? '-' : params.op === '*' ? '*' : '+';

        const rawNum = op === '+' ? n1 * d2 + n2 * d1 : op === '-' ? n1 * d2 - n2 * d1 : n1 * n2;
        const rawDen = d1 * d2;
        const g = gcdLocal(rawNum, rawDen);
        const resNum = rawNum / g;
        const resDen = rawDen / g;

        const drawPie = (cx: number, cy: number, radius: number, num: number, den: number, color: string, label: string) => {
          const filled = Math.max(0, Math.min(den, num));
          for (let i = 0; i < den; i++) {
            const a1 = -Math.PI / 2 + (i / den) * Math.PI * 2;
            const a2 = -Math.PI / 2 + ((i + 1) / den) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, radius, a1, a2);
            ctx.closePath();
            ctx.fillStyle = i < filled ? color : 'rgba(148, 163, 184, 0.16)';
            ctx.fill();
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f8fafc';
          ctx.font = '800 20px system-ui, sans-serif';
          ctx.fillText(label, cx, cy + radius + 34);
        };

        drawPie(185, 200, 74, n1, d1, '#38bdf8', `${n1}/${d1}`);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 34px system-ui, sans-serif';
        ctx.fillText(op === '*' ? '×' : op, 315, 212);

        drawPie(445, 200, 74, n2, d2, '#34d399', `${n2}/${d2}`);
        ctx.fillStyle = '#fbbf24';
        ctx.fillText('=', 575, 212);

        drawPie(720, 200, 74, Math.max(0, resNum), Math.max(1, resDen), '#a855f7', `${resNum}/${resDen}`);

        // Equivalent Fraction Bar Comparison at Bottom
        const barW = 680;
        const barX = (W - barW) / 2;
        const barY = 345;
        const commonDen = Math.max(1, resDen);
        const segW = barW / commonDen;
        for (let i = 0; i < commonDen; i++) {
          ctx.fillStyle = i < Math.max(0, resNum) ? '#a855f7' : 'rgba(148, 163, 184, 0.16)';
          ctx.fillRect(barX + i * segW + 2, barY, segW - 4, 28);
          ctx.strokeStyle = '#cbd5e1';
          ctx.strokeRect(barX + i * segW + 2, barY, segW - 4, 28);
        }
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(
          `Equivalent Common Parts: ${n1}/${d1} ${op === '*' ? '×' : op} ${n2}/${d2} = ${resNum}/${resDen} (${((resNum / resDen) * 100).toFixed(1)}%)`,
          W / 2,
          395
        );
        }
      }

      // ================================================================
      // TEMPLATE 3: ALGEBRA BALANCE SCALE
      // ================================================================
      else if (simulation.templateId === 'algebra_balance_scale') {
        const a = Math.max(1, Number(params.a ?? 2));
        const b = Number(params.b ?? 4);
        const c = Number(params.c ?? 12);
        const xVal = (c - b) / a;

        // Current balance stage controlled by stepIdx (0: original, 1: const removed, 2: divided, 3: verified)
        const stage = Math.min(3, stepIdx);
        const lhsText =
          stage === 0
            ? `${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`
            : stage === 1
              ? `${a}x`
              : stage === 2
                ? 'x'
                : `${a}(${xVal}) ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}`;
        const rhsText =
          stage === 0 ? `${c}` : stage === 1 ? `${c - b}` : stage === 2 ? `${xVal}` : `${c} ✓`;

        // Fulcrum Triangle
        ctx.beginPath();
        ctx.moveTo(W / 2 - 42, 360);
        ctx.lineTo(W / 2 + 42, 360);
        ctx.lineTo(W / 2, 285);
        ctx.closePath();
        ctx.fillStyle = '#475569';
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Perfectly Balanced Beam (subtle gentle oscillation showing equality)
        const tilt = Math.sin(t * 2.2) * 0.015;
        ctx.save();
        ctx.translate(W / 2, 285);
        ctx.rotate(tilt);

        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-260, -8, 520, 14);

        // Left Pan (LHS)
        drawRounded(ctx, -275, -92, 210, 78, 12);
        ctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Right Pan (RHS)
        drawRounded(ctx, 65, -92, 210, 78, 12);
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText(lhsText, -170, -46);
        ctx.fillText(rhsText, 170, -46);

        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 28px system-ui, sans-serif';
        ctx.fillText('=', 0, -44);
        ctx.restore();

        // Step Banner
        drawRounded(ctx, 110, 78, W - 220, 72, 14);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`BALANCE STEP ${stage + 1} OF 4`, W / 2, 102);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 16px system-ui, sans-serif';
        const stepDesc =
          stage === 0
            ? `Both sides are equal: ${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}`
            : stage === 1
              ? `${b >= 0 ? 'Subtract' : 'Add'} ${Math.abs(b)} on BOTH sides → ${a}x = ${c - b}`
              : stage === 2
                ? `Divide BOTH sides by ${a} → x = ${xVal}`
                : `Verified by substitution: ${a}(${xVal}) ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c} ✓`;
        ctx.fillText(stepDesc, W / 2, 132);
      }

      // ================================================================
      // TEMPLATE 4: GEOMETRY & MEASUREMENT SIMULATOR
      // ================================================================
      else if (simulation.templateId === 'geometry_measurement') {
        const shape = params.shape || 'rectangle';
        const length = Math.max(1, Number(params.length ?? 8));
        const width = Math.max(1, Number(params.width ?? 5));
        const base = Math.max(1, Number(params.base ?? 10));
        const height = Math.max(1, Number(params.height ?? 6));
        const radius = Math.max(1, Number(params.radius ?? 7));

        if (shape === 'rectangle') {
          const cell = Math.min(28, Math.floor(380 / Math.max(length, width)));
          const rw = length * cell;
          const rh = width * cell;
          const rx = 110;
          const ry = 235 - rh / 2;

          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.fillRect(rx, ry, rw, rh);
          // Animated unit-square grid
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= length; gx++) {
            ctx.beginPath();
            ctx.moveTo(rx + gx * cell, ry);
            ctx.lineTo(rx + gx * cell, ry + rh);
            ctx.stroke();
          }
          for (let gy = 0; gy <= width; gy++) {
            ctx.beginPath();
            ctx.moveTo(rx, ry + gy * cell);
            ctx.lineTo(rx + rw, ry + gy * cell);
            ctx.stroke();
          }
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.strokeRect(rx, ry, rw, rh);

          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`Length = ${length} cm`, rx + rw / 2, ry - 12);
          ctx.fillText(`Width = ${width} cm`, rx + rw + 62, ry + rh / 2 + 5);

          // Formula Card
          drawRounded(ctx, 560, 120, 300, 210, 16);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fill();
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.textAlign = 'left';
          ctx.fillStyle = '#34d399';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText('RECTANGLE FORMULAS', 584, 152);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 18px system-ui, sans-serif';
          ctx.fillText(`Area = L × W = ${length} × ${width} = ${length * width} cm²`, 584, 194);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.fillText(`Perimeter = 2(L + W) = ${2 * (length + width)} cm`, 584, 234);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '600 13px system-ui, sans-serif';
          ctx.fillText(`Unit squares shown: ${length * width}`, 584, 286);
        } else if (shape === 'triangle') {
          const bw = Math.min(320, base * 24);
          const th = Math.min(200, height * 24);
          const bx = 120;
          const by = 330;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + bw, by);
          ctx.lineTo(bx + bw * 0.45, by - th);
          ctx.closePath();
          ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
          ctx.fill();
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Dashed height line
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(bx + bw * 0.45, by - th);
          ctx.lineTo(bx + bw * 0.45, by);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.textAlign = 'center';
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`Base = ${base} cm`, bx + bw / 2, by + 26);
          ctx.fillStyle = '#fbbf24';
          ctx.fillText(`h = ${height}`, bx + bw * 0.45 + 34, by - th / 2);

          drawRounded(ctx, 540, 130, 320, 180, 16);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fill();
          ctx.strokeStyle = '#34d399';
          ctx.stroke();
          ctx.textAlign = 'left';
          ctx.fillStyle = '#34d399';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText('TRIANGLE AREA', 564, 162);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 18px system-ui, sans-serif';
          ctx.fillText(`Area = ½ × ${base} × ${height} = ${0.5 * base * height} cm²`, 564, 206);
        } else {
          // Circle
          const rPx = Math.min(110, 26 + radius * 8);
          const cx = 270;
          const cy = 235;
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
          ctx.fill();
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + rPx, cy);
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 15px system-ui, sans-serif';
          ctx.fillText(`r = ${radius} cm`, cx + rPx / 2, cy - 10);

          drawRounded(ctx, 510, 130, 350, 195, 16);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.fill();
          ctx.strokeStyle = '#c084fc';
          ctx.stroke();
          ctx.textAlign = 'left';
          ctx.fillStyle = '#c084fc';
          ctx.font = '700 13px system-ui, sans-serif';
          ctx.fillText('CIRCLE FORMULAS', 534, 162);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '700 18px system-ui, sans-serif';
          ctx.fillText(`Area = πr² ≈ ${(Math.PI * radius * radius).toFixed(2)} cm²`, 534, 204);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.fillText(`Circumference = 2πr ≈ ${(2 * Math.PI * radius).toFixed(2)} cm`, 534, 244);
        }
      }

      // ================================================================
      // TEMPLATE 5: INTERACTIVE COORDINATE GRAPH SIMULATOR
      // ================================================================
      else if (simulation.templateId === 'coordinate_graph') {
        const graphType = params.graphType === 'quadratic' ? 'quadratic' : 'linear';
        const m = Number(params.m ?? 2);
        const b = Number(params.b ?? 1);
        const a = Number(params.a ?? 1);
        const c = Number(params.c ?? 0);
        const testX = Number(params.testX ?? 2);
        const evalY = (x: number) => (graphType === 'linear' ? m * x + b : a * x * x + b * x + c);
        const testY = evalY(testX);

        const ox = 330;
        const oy = 250;
        const scale = 22;

        // Grid
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        for (let gx = -10; gx <= 10; gx++) {
          ctx.beginPath();
          ctx.moveTo(ox + gx * scale, 70);
          ctx.lineTo(ox + gx * scale, 400);
          ctx.stroke();
        }
        for (let gy = -6; gy <= 8; gy++) {
          ctx.beginPath();
          ctx.moveTo(90, oy - gy * scale);
          ctx.lineTo(570, oy - gy * scale);
          ctx.stroke();
        }

        // X & Y Axes
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(90, oy);
        ctx.lineTo(570, oy);
        ctx.moveTo(ox, 70);
        ctx.lineTo(ox, 400);
        ctx.stroke();

        // Plot Function Curve
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        let started = false;
        for (let px = -9; px <= 9; px += 0.2) {
          const py = evalY(px);
          const sx = ox + px * scale;
          const sy = oy - py * scale;
          if (sy >= 70 && sy <= 400) {
            if (!started) {
              ctx.moveTo(sx, sy);
              started = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          }
        }
        ctx.stroke();

        // Highlighted Point (testX, testY)
        const ptX = ox + testX * scale;
        const ptY = Math.max(76, Math.min(394, oy - testY * scale));
        ctx.beginPath();
        ctx.arc(ptX, ptY, 7, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();

        // Equation Readout Card
        drawRounded(ctx, 600, 110, 275, 225, 16);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#38bdf8';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText('LIVE GRAPH INSPECTOR', 622, 144);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 20px system-ui, sans-serif';
        ctx.fillText(
          graphType === 'linear' ? `y = ${m}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)}` : `y = ${a}x² ${b >= 0 ? '+' : '-'} ${Math.abs(b)}x`,
          622,
          184
        );
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 16px system-ui, sans-serif';
        ctx.fillText(`Point: (${testX}, ${Number(testY.toFixed(2))})`, 622, 224);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText('Adjust sliders below to move graph!', 622, 278);
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [simulation, params, stepIdx]);

  const handleSubmitAnswer = async () => {
    if (!studentAnswer.trim()) return;
    const isCorrect =
      normalizeMathAnswer(studentAnswer) === normalizeMathAnswer(simulation.validatedAnswer);
    const timeSpentSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

    if (isCorrect) {
      setFeedback({
        correct: true,
        message: `Correct! Verified answer is ${simulation.validatedAnswer}.`
      });
    } else {
      setFeedback({
        correct: false,
        message: `Not quite (${studentAnswer}). Mistake guidance: ${simulation.mistakeGuidance} Try using the interactive controls or Hint!`
      });
    }

    try {
      const res = await fetch(`/api/math-engine/simulations/${simulation.id}/attempt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          questionId: simulation.questionId,
          learningMode: mode,
          submittedAnswer: studentAnswer,
          isCorrect,
          hintsUsed,
          interactionsCount,
          timeSpentSec
        })
      });
      const data = await res.json().catch(() => ({}));
      if (data?.success && data.attempt) {
        onAttemptRecorded?.(data.attempt.score, isCorrect);
      }
    } catch {}
  };

  const handleOptionalVideoSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `edubridge-math-${simulation.templateId}.png`;
      a.click();
      setExportNote('Saved interactive canvas snapshot locally (0 server cost).');
    } catch {
      setExportNote('Snapshot export unavailable in this browser.');
    }
  };

  const controls = useMemo(() => {
    if (simulation.templateId === 'number_line_arithmetic') {
      return [
        { key: 'start', label: 'Start Number', min: -10, max: 20, step: 1, val: Number(params.start ?? 8) },
        { key: 'delta', label: 'Jump Steps', min: 1, max: 15, step: 1, val: Number(params.delta ?? 5) }
      ];
    }
    if (simulation.templateId === 'fraction_visualizer') {
      if (params.kind === 'percentage') {
        return [
          { key: 'percent', label: 'Percentage (%)', min: 5, max: 100, step: 5, val: Number(params.percent ?? 25) },
          { key: 'base', label: 'Base Total', min: 20, max: 1000, step: 20, val: Number(params.base ?? 200) }
        ];
      }
      return [
        { key: 'n1', label: 'Fraction 1 Numerator', min: 1, max: 8, step: 1, val: Number(params.n1 ?? 1) },
        { key: 'd1', label: 'Fraction 1 Denominator', min: 2, max: 10, step: 1, val: Number(params.d1 ?? 2) },
        { key: 'n2', label: 'Fraction 2 Numerator', min: 1, max: 8, step: 1, val: Number(params.n2 ?? 1) },
        { key: 'd2', label: 'Fraction 2 Denominator', min: 2, max: 10, step: 1, val: Number(params.d2 ?? 4) }
      ];
    }
    if (simulation.templateId === 'algebra_balance_scale') {
      return [
        { key: 'a', label: 'Coefficient (a)', min: 1, max: 6, step: 1, val: Number(params.a ?? 2) },
        { key: 'b', label: 'Constant (b)', min: -10, max: 12, step: 1, val: Number(params.b ?? 4) },
        { key: 'c', label: 'Right Side (c)', min: 2, max: 40, step: 1, val: Number(params.c ?? 12) }
      ];
    }
    if (simulation.templateId === 'geometry_measurement') {
      if (params.shape === 'circle') {
        return [{ key: 'radius', label: 'Radius (cm)', min: 1, max: 15, step: 1, val: Number(params.radius ?? 7) }];
      }
      if (params.shape === 'triangle') {
        return [
          { key: 'base', label: 'Base (cm)', min: 2, max: 16, step: 1, val: Number(params.base ?? 10) },
          { key: 'height', label: 'Height (cm)', min: 2, max: 14, step: 1, val: Number(params.height ?? 6) }
        ];
      }
      return [
        { key: 'length', label: 'Length (cm)', min: 2, max: 14, step: 1, val: Number(params.length ?? 8) },
        { key: 'width', label: 'Width (cm)', min: 2, max: 10, step: 1, val: Number(params.width ?? 5) }
      ];
    }
    return [
      { key: 'm', label: 'Slope (m)', min: -5, max: 5, step: 1, val: Number(params.m ?? 2) },
      { key: 'b', label: 'Y-Intercept (b)', min: -6, max: 6, step: 1, val: Number(params.b ?? 1) },
      { key: 'testX', label: 'Inspect X', min: -6, max: 6, step: 1, val: Number(params.testX ?? 2) }
    ];
  }, [simulation.templateId, params]);

  return (
    <div className="bg-white border-2 border-indigo-200 rounded-2xl p-4 space-y-4 shadow-sm">
      {/* Top Mode & Zero-Token Verification Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {(['guided', 'practice', 'challenge'] as MathLearningMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                mode === m ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {m} Mode
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Mathematically Verified · 0 AI Tokens
          </span>
          <button
            type="button"
            onClick={() => {
              setParams({ ...(simulation.parameters || {}) });
              setStepIdx(0);
              setFeedback(null);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={handleOptionalVideoSnapshot}
            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Save Visual
          </button>
        </div>
      </div>

      {/* Canvas Stage */}
      <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} width={900} height={420} className="w-full h-auto block" />
      </div>

      {/* Stepper for Algebra Balance Scale & Guided Mode */}
      {(simulation.templateId === 'algebra_balance_scale' || mode === 'guided') && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-xl p-3">
          <div className="text-xs font-semibold text-indigo-950">
            <strong>Step {stepIdx + 1}:</strong>{' '}
            {simulation.solutionSteps[stepIdx] || simulation.solutionSteps[0]}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
              className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 disabled:opacity-40 text-xs font-bold text-indigo-800 flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev Step
            </button>
            <button
              type="button"
              disabled={stepIdx >= Math.max(3, simulation.solutionSteps.length - 1)}
              onClick={() => setStepIdx((s) => s + 1)}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              Next Step <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Interactive Parameter Sliders (0 AI Tokens!) */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
        <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-indigo-600" />
          Experiment with Values Live (Deterministic Local Math)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {controls.map((c) => (
            <div key={c.key} className="bg-white rounded-lg p-2.5 border border-slate-200">
              <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                <span>{c.label}</span>
                <span className="text-indigo-700">{c.val}</span>
              </div>
              <input
                type="range"
                min={c.min}
                max={c.max}
                step={c.step}
                value={c.val}
                onChange={(e) => updateParam(c.key, Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Student Answer Verification + Template Hint + Mistake Visualization */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={studentAnswer}
          onChange={(e) => setStudentAnswer(e.target.value)}
          placeholder={`Enter your answer (e.g. ${simulation.validatedAnswer.includes('/') ? '3/4' : '4'})`}
          className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900"
        />
        <button
          type="button"
          onClick={handleSubmitAnswer}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" /> Check Answer
        </button>
        {mode !== 'challenge' && (
          <button
            type="button"
            onClick={() => {
              if (!showHint) setHintsUsed((h) => h + 1);
              setShowHint((v) => !v);
            }}
            className="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5" /> Show Hint
          </button>
        )}
        {mode !== 'challenge' && (
          <button
            type="button"
            onClick={() => setShowSolution((v) => !v)}
            className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" /> {showSolution ? 'Hide Solution' : 'Show Solution'}
          </button>
        )}
      </div>

      {showHint && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
          Hint: {simulation.hintText}
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
            feedback.correct
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          {feedback.correct ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {showSolution && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs text-slate-800">
          <div className="font-bold text-indigo-800">Verified Step-by-Step Solution (Answer: {simulation.validatedAnswer})</div>
          <ol className="list-decimal pl-5 space-y-1">
            {simulation.solutionSteps.map((st, idx) => (
              <li key={idx}>{st}</li>
            ))}
          </ol>
        </div>
      )}

      {exportNote && <div className="text-[11px] text-slate-500">{exportNote}</div>}
    </div>
  );
};
