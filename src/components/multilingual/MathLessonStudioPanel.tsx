import React, { useEffect, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Play,
  AlertCircle
} from 'lucide-react';
import type {
  MathDifficultyLevel,
  MathQuestionRecord,
  MathSimulationRecord,
  MathSimulationTemplateConfig,
  MathSimulationTemplateId,
  MathTopicRecord
} from '../../types/mathEngine';
import { MathInteractiveSimulators } from './MathInteractiveSimulators';

interface MathLessonStudioPanelProps {
  lessonId: string;
  lessonVersion: number;
  topicName: string;
  language: string;
  ageCohort: string;
  authHeaders: Record<string, string>;
}

export const MathLessonStudioPanel: React.FC<MathLessonStudioPanelProps> = ({
  lessonId,
  lessonVersion,
  topicName,
  language,
  ageCohort,
  authHeaders
}) => {
  const [topics, setTopics] = useState<MathTopicRecord[]>([]);
  const [templates, setTemplates] = useState<MathSimulationTemplateConfig[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<MathSimulationTemplateId>('algebra_balance_scale');
  const [difficulty, setDifficulty] = useState<MathDifficultyLevel>('Intermediate');
  const [questions, setQuestions] = useState<MathQuestionRecord[]>([]);
  const [activeSim, setActiveSim] = useState<MathSimulationRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [simLoadingId, setSimLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [metaRes, qRes] = await Promise.all([
          fetch('/api/math-engine/meta', { headers: authHeaders, cache: 'no-store' }),
          fetch(`/api/math-engine/lessons/${lessonId}/questions`, { headers: authHeaders, cache: 'no-store' })
        ]);
        if (cancelled) return;
        const metaData = await metaRes.json().catch(() => ({}));
        const qData = await qRes.json().catch(() => ({}));
        if (metaData.success) {
          setTopics(metaData.topics || []);
          setTemplates(metaData.templates || []);
          const lower = topicName.toLowerCase();
          if (lower.includes('fraction') || lower.includes('percent') || lower.includes('ratio')) {
            setSelectedTemplate('fraction_visualizer');
          } else if (lower.includes('geometry') || lower.includes('area') || lower.includes('circle') || lower.includes('triangle')) {
            setSelectedTemplate('geometry_measurement');
          } else if (lower.includes('graph') || lower.includes('slope') || lower.includes('function') || lower.includes('coordinate')) {
            setSelectedTemplate('coordinate_graph');
          } else if (lower.includes('add') || lower.includes('subtract') || lower.includes('arithmetic') || lower.includes('number')) {
            setSelectedTemplate('number_line_arithmetic');
          }
        }
        if (qData.success && Array.isArray(qData.questions)) {
          setQuestions(qData.questions);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  const handleGenerateQuestions = async () => {
    setLoading(true);
    setError(null);
    setBanner(null);
    try {
      const res = await fetch(`/api/math-engine/lessons/${lessonId}/questions/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          lessonVersion,
          topicName,
          ageCohort,
          difficulty,
          count: 3,
          templateId: selectedTemplate
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Could not generate math questions.');
      setQuestions((prev) => [...(data.questions || []), ...prev]);
      setBanner(`Generated & deterministically verified ${data.questions?.length || 0} Mathematics questions.`);
    } catch (e: any) {
      setError(e?.message || 'Failed to generate validated math questions.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateVariation = async (qId: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/math-engine/questions/${qId}/variation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.question) throw new Error(data.error || 'Variation failed.');
      setQuestions((prev) => [data.question, ...prev]);
      setBanner('Generated & verified new parameterized math variation (0 AI tokens used).');
    } catch (e: any) {
      setError(e?.message || 'Failed to generate variation.');
    }
  };

  const handleOpenSimulation = async (q: MathQuestionRecord) => {
    setSimLoadingId(q.id);
    setError(null);
    try {
      const res = await fetch('/api/math-engine/simulations/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({
          questionId: q.id,
          templateId: q.recommendedTemplateId,
          language
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.simulation) throw new Error(data.error || 'Simulation failed.');
      setActiveSim(data.simulation);
      setBanner(
        data.reused
          ? 'Loaded saved interactive simulation from database (0 AI tokens used).'
          : 'Created & saved reusable interactive simulation configuration (0 AI tokens used).'
      );
    } catch (e: any) {
      setError(e?.message || 'Could not open interactive simulation.');
    } finally {
      setSimLoadingId(null);
    }
  };

  return (
    <section className="bg-gradient-to-br from-indigo-50/80 to-sky-50/70 border-2 border-indigo-200 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-3">
        <div>
          <h3 className="text-base font-bold text-indigo-950 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-indigo-600" />
            <span>Interactive Mathematics Question &amp; Simulation Engine</span>
          </h3>
          <p className="text-xs text-indigo-800/80 mt-0.5">
            Deterministic Math Validation → Reusable Interactive Templates ({templates.length || 5} active) → Zero AI Tokens on Student Practice.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> {topics.length || 9} Curriculum Categories
        </span>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3.5 rounded-xl border border-indigo-100">
        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Reusable Simulation Template
          </label>
          <select
            value={selectedTemplate}
            onChange={(e) => setSelectedTemplate(e.target.value as MathSimulationTemplateId)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
          >
            {(templates.length > 0
              ? templates
              : [
                  { id: 'number_line_arithmetic', name: 'Number Line & Arithmetic Simulator' },
                  { id: 'fraction_visualizer', name: 'Fraction & Percentage Visualizer' },
                  { id: 'algebra_balance_scale', name: 'Algebra Balance Scale Simulator' },
                  { id: 'geometry_measurement', name: 'Geometry & Measurement Simulator' },
                  { id: 'coordinate_graph', name: 'Interactive Coordinate Graph Simulator' }
                ]
            ).map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-700 mb-1">
            Difficulty Level
          </label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as MathDifficultyLevel)}
            className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
          >
            {(['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'] as MathDifficultyLevel[]).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end">
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerateQuestions}
            className="w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Generating & Validating...' : 'Generate Validated Math Questions'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {banner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* Active Interactive Math Simulator */}
      {activeSim && (
        <MathInteractiveSimulators
          simulation={activeSim}
          authHeaders={authHeaders}
          onAttemptRecorded={(score, ok) =>
            setBanner(ok ? `Attempt recorded! Score: ${score}% (0 AI tokens used).` : 'Attempt recorded — review the mistake guidance and retry!')
          }
        />
      )}

      {/* Validated Questions List */}
      {questions.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-bold text-indigo-950">
            Validated Mathematics Questions ({questions.length})
          </div>
          {questions.map((q, idx) => (
            <div key={q.id} className="bg-white rounded-xl p-3.5 border border-indigo-100 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">
                  {idx + 1}. {q.questionStatement}
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      q.validationStatus === 'verified'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {q.validationStatus === 'verified' ? '✓ VERIFIED' : 'NEEDS REVIEW'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                    {q.difficulty}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={q.validationStatus !== 'verified' || simLoadingId === q.id}
                  onClick={() => handleOpenSimulation(q)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {simLoadingId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  <span>Generate Interactive Simulation</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerateVariation(q.id)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>New Variation (0 AI Tokens)</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
