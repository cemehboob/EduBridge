import React, { useState, useEffect } from 'react';
import { AIQuotaBanner } from '../common/AIQuotaBanner';
import {
  Sparkles,
  FileSpreadsheet,
  ScanText,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  RefreshCw,
  Eye,
  Save,
  ArrowUp,
  ArrowDown,
  FileText
} from 'lucide-react';
import { apiService } from '../../services/apiService';
import { SpreadsheetImportPanel } from './SpreadsheetImportPanel';
import { DocumentOcrCameraPanel } from './DocumentOcrCameraPanel';
import { PredictiveFieldInput } from './PredictiveFieldInput';
import { validateAssessmentQuestions, AssessmentValidationReport } from '../../utils/assessmentValidator';
import { generateQuestionsFromExistingText } from '../../utils/localTextQuestionGenerator';
import { formatLocalDateTime } from '../../utils/dateTime';
import { sound } from '../../utils/audio';

interface SmartAssessmentBuilderProps {
  userId: string;
  editingAssessment?: any | null;
  onCancelEdit?: () => void;
  onAssessmentSaved: () => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const ASSESSMENT_TYPES = [
  { value: 'mcq', label: 'MCQ (Multiple Choice)' },
  { value: 'true_false', label: 'True / False' },
  { value: 'fill_in_blank', label: 'Fill in the Blanks' },
  { value: 'short_answer', label: 'Short Answer' },
  { value: 'long_answer', label: 'Long Answer' },
  { value: 'paragraph_writing', label: 'Paragraph Writing' },
  { value: 'reading_comprehension', label: 'Reading Comprehension' },
  { value: 'vocabulary', label: 'Vocabulary' },
  { value: 'grammar', label: 'Grammar' },
  { value: 'listening', label: 'Listening (Audio)' },
  { value: 'speaking', label: 'Speaking' },
  { value: 'mixed', label: 'Mixed Format' }
];

export const SmartAssessmentBuilder: React.FC<SmartAssessmentBuilderProps> = ({
  userId,
  editingAssessment,
  onCancelEdit,
  onAssessmentSaved,
  onNotice,
  onError
}) => {
  const draftStorageKey = `edubridge_smart_builder_draft_${userId}`;

  // Configuration State
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [topic, setTopic] = useState('Algebra');
  const [subtopic, setSubtopic] = useState('');
  const [gradeLevel, setGradeLevel] = useState('Grade 8');
  const [ageGroup, setAgeGroup] = useState('13-14 years');
  const [assessmentType, setAssessmentType] = useState('mcq');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [language, setLanguage] = useState('English');
  const [learningObjectives, setLearningObjectives] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [marksPerQuestion, setMarksPerQuestion] = useState(1);
  const [duration, setDuration] = useState(30);
  const [additionalTimePercent, setAdditionalTimePercent] = useState(0);
  const [instructions, setInstructions] = useState('Read each question carefully before answering.');
  const [wordLimit, setWordLimit] = useState<string>('');
  const [referenceMaterial, setReferenceMaterial] = useState('');

  // Source Mode & Draft State
  const [sourceMode, setSourceMode] = useState<'manual' | 'import' | 'ai_paragraph' | 'ocr_document'>('manual');
  const [questions, setQuestions] = useState<any[]>([]);
  const [sourceParagraph, setSourceParagraph] = useState('');
  const [paragraphLength, setParagraphLength] = useState('150-220 words');
  const [sourceApproved, setSourceApproved] = useState(false);
  const [sourceDocId, setSourceDocId] = useState<string | undefined>(undefined);

  // Provider & Usage Status
  const [providerStatus, setProviderStatus] = useState<any>({ aiEnabled: true, ocrEnabled: true, defaultAiProvider: 'huggingface' });
  const [usageStats, setUsageStats] = useState<any>(null);
  const [fieldHistory, setFieldHistory] = useState<Record<string, string[]>>({});
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // Manual Question Adder
  const [manText, setManText] = useState('');
  const [manOpts, setManOpts] = useState('Option A, Option B, Option C, Option D');
  const [manCorrect, setManCorrect] = useState('Option A');
  const [manRubric, setManRubric] = useState('');
  const [manAudioUrl, setManAudioUrl] = useState('');

  // Validation & Preview
  const [validationReport, setValidationReport] = useState<AssessmentValidationReport | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Restore saved draft on mount (skipped if actively editing a saved assessment)
  useEffect(() => {
    if (!editingAssessment) {
      try {
        const raw = localStorage.getItem(draftStorageKey);
        if (raw) {
          const d = JSON.parse(raw);
          if (d.title) setTitle(d.title);
          if (d.subject) setSubject(d.subject);
          if (d.topic) setTopic(d.topic);
          if (d.subtopic) setSubtopic(d.subtopic);
          if (d.gradeLevel) setGradeLevel(d.gradeLevel);
          if (d.ageGroup) setAgeGroup(d.ageGroup);
          if (d.assessmentType) setAssessmentType(d.assessmentType);
          if (d.difficulty) setDifficulty(d.difficulty);
          if (d.language) setLanguage(d.language);
          if (d.learningObjectives) setLearningObjectives(d.learningObjectives);
          if (d.duration !== undefined) setDuration(Math.max(5, Number(d.duration || 30)));
          if (d.additionalTimePercent !== undefined) setAdditionalTimePercent(Math.max(0, Math.min(100, Number(d.additionalTimePercent || 0))));
          if (Array.isArray(d.questions)) setQuestions(d.questions);
          if (d.sourceParagraph) setSourceParagraph(d.sourceParagraph);
          if (typeof d.sourceApproved === 'boolean') setSourceApproved(d.sourceApproved);
        }
      } catch {}
    }

    Promise.all([
      apiService.elearning.builder.getProviderStatus().catch(() => null),
      apiService.elearning.builder.getMyUsage().catch(() => null),
      apiService.elearning.builder.getFieldHistory().catch(() => null)
    ]).then(([p, u, h]) => {
      if (p) setProviderStatus(p);
      if (u) setUsageStats(u);
      if (h?.history) setFieldHistory(h.history);
    });
  }, [draftStorageKey, editingAssessment]);

  // Populate builder state when editing an existing draft/assessment
  useEffect(() => {
    if (!editingAssessment) return;
    const s = editingAssessment.settings || {};
    const v = editingAssessment.version || {};
    setTitle(editingAssessment.title || '');
    setSubject(editingAssessment.subject || 'Mathematics');
    setTopic(editingAssessment.topic || '');
    setSubtopic(s.subtopic || '');
    setGradeLevel(editingAssessment.gradeLevel || 'Grade 8');
    setAgeGroup(s.ageGroup || '13-14 years');
    setAssessmentType(s.assessmentType || (editingAssessment.category === 'quiz' ? 'mcq' : 'short_answer'));
    setDifficulty(editingAssessment.difficulty || 'Intermediate');
    setLanguage(s.language || 'English');
    setLearningObjectives(s.learningObjectives || '');
    setDuration(Math.max(5, Number(v.durationMinutes || 30)));
    setAdditionalTimePercent(Math.max(0, Math.min(100, Number(v.additionalTimePercent || 0))));
    setInstructions(v.instructions || 'Read each question carefully before answering.');
    setWordLimit(s.wordLimit ? String(s.wordLimit) : '');
    setReferenceMaterial(s.referenceMaterial || '');
    setSourceParagraph(s.referenceMaterial || '');
    setSourceApproved(Boolean(s.referenceMaterial));
    setQuestions(Array.isArray(v.questions) ? v.questions : []);
    setValidationReport(null);
    setAiNotice(null);
  }, [editingAssessment]);

  // Persist draft automatically on changes (AI-independent draft recovery)
  useEffect(() => {
    try {
      localStorage.setItem(
        draftStorageKey,
        JSON.stringify({
          title,
          subject,
          topic,
          subtopic,
          gradeLevel,
          ageGroup,
          assessmentType,
          difficulty,
          language,
          learningObjectives,
          duration,
          additionalTimePercent,
          questions,
          sourceParagraph,
          sourceApproved
        })
      );
    } catch {}
  }, [
    draftStorageKey,
    title,
    subject,
    topic,
    subtopic,
    gradeLevel,
    ageGroup,
    assessmentType,
    difficulty,
    language,
    learningObjectives,
    duration,
    additionalTimePercent,
    questions,
    sourceParagraph,
    sourceApproved
  ]);

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || marksPerQuestion), 0) || questionCount * marksPerQuestion;
  const isWritingOrSpeaking = ['paragraph_writing', 'speaking', 'long_answer', 'short_answer'].includes(assessmentType);
  const isListening = assessmentType === 'listening';

  const refreshUsage = async () => {
    try {
      const u = await apiService.elearning.builder.getMyUsage();
      setUsageStats(u);
    } catch {}
  };

  const handleGenerateParagraph = async () => {
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await apiService.elearning.builder.generateParagraph({
        subject,
        topic,
        gradeLevel,
        ageGroup,
        difficulty,
        language,
        paragraphLength,
        learningObjectives,
        instructions,
        customPrompt: sourceParagraph.trim() || undefined,
        idempotencyKey: `para_${userId}_${Date.now()}`
      });
      setSourceParagraph(res.paragraph || '');
      setSourceApproved(false);
      setAiNotice(`Paragraph generated via ${res.providerUsed} (${res.modelUsed}). Review, edit, and approve before generating questions.`);
      await refreshUsage();
    } catch (err: any) {
      setAiNotice(err?.message || 'Free AI provider unavailable. You can write or paste your paragraph manually below.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleGenerateQuestionsFromApproved = async (mode: 'ai_paragraph' | 'ocr_document') => {
    if (!sourceApproved || !sourceParagraph.trim()) {
      onError('Please review and approve the source text first.');
      return;
    }
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await apiService.elearning.builder.generateQuestionsFromText({
        approvedText: sourceParagraph,
        textApproved: true,
        sourceMode: mode,
        subject,
        topic,
        gradeLevel,
        difficulty,
        language,
        count: questionCount,
        format: assessmentType,
        marksPerQuestion,
        idempotencyKey: `qgen_${userId}_${Date.now()}`
      });
      setQuestions((prev) => [...prev, ...(res.questions || [])]);
      setAiNotice(`Generated ${res.questions?.length || 0} draft questions via ${res.providerUsed}. Review and approve each question before saving.`);
      sound.playSuccess();
      await refreshUsage();
    } catch (err: any) {
      setAiNotice(err?.message || 'Free AI question generation unavailable. Your approved text and existing questions are preserved — you can add questions manually.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleCreateQuestionsFromExistingText = () => {
    setAiNotice(null);
    const res = generateQuestionsFromExistingText({
      text: sourceParagraph,
      count: questionCount,
      assessmentType,
      marksPerQuestion,
      difficulty,
      subject,
      topic
    });
    if (!res.ok) {
      setAiNotice(res.errorMessage || 'Unable to generate questions from existing text.');
      onError(res.errorMessage || 'Unable to generate questions from existing text.');
      return;
    }
    setQuestions((prev) => [...prev, ...res.questions]);
    setValidationReport(null);
    sound.playSuccess();
    const feedbackMsg =
      res.manualRequiredCount > 0
        ? 'Questions have been successfully prepared from your supplied text. Some questions require manual answers. Please complete the missing answers before publishing the assessment.'
        : 'Questions have been successfully prepared from your supplied text. Please review the questions and answers before saving the assessment.';
    setAiNotice(feedbackMsg);
    onNotice(feedbackMsg);
  };

  const handleRegenerateSingleQuestion = async (idx: number) => {
    if (!sourceParagraph.trim()) {
      setAiNotice('Provide or approve a source paragraph/text to regenerate a question with AI, or edit it manually.');
      return;
    }
    setAiBusy(true);
    try {
      const res = await apiService.elearning.builder.generateQuestionsFromText({
        approvedText: sourceParagraph,
        textApproved: true,
        isRegeneration: true,
        subject,
        topic,
        gradeLevel,
        difficulty,
        language,
        count: 1,
        format: questions[idx]?.type || assessmentType,
        marksPerQuestion: questions[idx]?.marks || marksPerQuestion,
        idempotencyKey: `qregen_${userId}_${idx}_${Date.now()}`
      });
      if (res.questions && res.questions[0]) {
        setQuestions((prev) => prev.map((q, i) => (i === idx ? res.questions[0] : q)));
        await refreshUsage();
      }
    } catch (err: any) {
      setAiNotice(err?.message || 'Regeneration unavailable — you can edit the question manually.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAddManualQuestion = () => {
    if (!manText.trim()) return;
    const opts = isWritingOrSpeaking
      ? []
      : assessmentType === 'true_false'
        ? ['True', 'False']
        : manOpts.split(',').map((s) => s.trim()).filter(Boolean);

    setQuestions((prev) => [
      ...prev,
      {
        id: `man_${Date.now()}`,
        type: assessmentType === 'mixed' ? 'mcq' : assessmentType,
        questionText: manText.trim(),
        options: opts,
        correctAnswer: isWritingOrSpeaking ? '' : manCorrect.trim() || opts[0] || '',
        marks: marksPerQuestion,
        difficulty,
        rubric: isWritingOrSpeaking ? manRubric.trim() || 'Clarity, structure, grammar, and relevance' : undefined,
        audioUrl: isListening ? manAudioUrl.trim() : undefined,
        explanation: '',
        draftApproved: true
      }
    ]);
    setManText('');
    setManRubric('');
  };

  const handleRunValidation = () => {
    const report = validateAssessmentQuestions({
      subject,
      topic,
      gradeLevel,
      ageGroup,
      assessmentType,
      difficulty,
      questions
    });
    setValidationReport(report);
    return report;
  };

  const handleSaveAndApprove = async (approveNow: boolean) => {
    if (!title.trim()) {
      onError('Assessment Title is required.');
      return;
    }
    const hasMissingManualAnswer = questions.some(
      (q) => q.requiresManualAnswer && !String(q.correctAnswer || '').trim()
    );
    if (approveNow && hasMissingManualAnswer) {
      onError('Some questions require manual answers. Please complete the missing answers before publishing the assessment.');
      return;
    }
    const report = handleRunValidation();
    if (approveNow && report.failedCount > 0) {
      onError(`Cannot approve assessment: ${report.failedCount} question(s) failed validation. Fix highlighted issues first.`);
      return;
    }

    setSaving(true);
    try {
      const category = assessmentType === 'mcq' ? 'quiz' : 'sample_test';
      const settingsPayload = {
        subtopic,
        ageGroup,
        assessmentType,
        language,
        learningObjectives,
        wordLimit: wordLimit ? Number(wordLimit) : undefined,
        referenceMaterial: referenceMaterial || sourceParagraph || undefined,
        sourceMode
      };

      let targetAssessmentId = editingAssessment?.id;
      if (targetAssessmentId) {
        const updated = await apiService.elearning.createRevision(targetAssessmentId, {
          title: title.trim(),
          subject,
          topic,
          gradeLevel,
          difficulty,
          category,
          status: approveNow ? 'approved' : (editingAssessment.status || 'draft'),
          settings: settingsPayload,
          durationMinutes: duration,
          additionalTimePercent,
          instructions,
          maxMarks: totalMarks,
          questions
        });
        targetAssessmentId = updated?.assessment?.id || targetAssessmentId;
      } else {
        const created = await apiService.elearning.createAssessment({
          title: title.trim(),
          subject,
          topic,
          subtopic,
          gradeLevel,
          ageGroup,
          assessmentType,
          difficulty,
          language,
          learningObjectives,
          category,
          status: approveNow ? 'approved' : 'draft',
          settings: settingsPayload,
          durationMinutes: duration,
          additionalTimePercent,
          instructions,
          wordLimit: wordLimit ? Number(wordLimit) : undefined,
          referenceMaterial: referenceMaterial || sourceParagraph || undefined,
          sourceMode,
          sourceDocumentId: sourceDocId,
          maxMarks: totalMarks,
          questions
        });
        targetAssessmentId = created?.assessment?.id;
      }

      if (targetAssessmentId) {
        await apiService.elearning.builder.saveValidation(targetAssessmentId, {
          overallStatus: report.overallStatus,
          checks: report.results,
          validationMode: 'rule_based'
        });
        if (approveNow) {
          await apiService.elearning.builder.approveAssessment(targetAssessmentId, 'approved');
        }
      }

      sound.playSuccess();
      localStorage.removeItem(draftStorageKey);
      setTitle('');
      setAdditionalTimePercent(0);
      setQuestions([]);
      setValidationReport(null);
      if (editingAssessment && onCancelEdit) {
        onCancelEdit();
      }
      onNotice(
        editingAssessment
          ? approveNow
            ? 'Assessment updated, validated, and approved!'
            : 'Assessment draft updated (new revision saved)!'
          : approveNow
            ? 'Smart Assessment validated, approved, and saved for assignment!'
            : 'Assessment draft saved!'
      );
      apiService.elearning.builder.getFieldHistory().then((h) => {
        if (h?.history) setFieldHistory(h.history);
      }).catch(() => {});
      onAssessmentSaved();
    } catch (err: any) {
      onError(err?.message || 'Failed to save assessment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-5">
      <AIQuotaBanner feature="all" compact />
      {editingAssessment && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-black text-amber-950 block">
              Editing Assessment: {editingAssessment.title} (v{editingAssessment.currentVersion}) · Status: {(editingAssessment.status || 'draft').toUpperCase()}
            </span>
            {editingAssessment.createdAt && (
              <span className="text-[11px] text-amber-800">
                Created: {formatLocalDateTime(editingAssessment.createdAt)}
                {editingAssessment.updatedAt ? ` · Last Updated: ${formatLocalDateTime(editingAssessment.updatedAt)}` : ''}
              </span>
            )}
          </div>
          {onCancelEdit && (
            <button
              type="button"
              onClick={() => {
                onCancelEdit();
                setTitle('');
                setQuestions([]);
                setValidationReport(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold cursor-pointer"
            >
              Cancel Edit / Create New
            </button>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-slate-900 text-base">
            Smart Assessment Builder (Manual · CSV/Excel · Free AI · OCR & Camera)
          </h3>
          <p className="text-xs text-slate-500">
            Works 100% independently even when AI/OCR providers are disabled. Drafts are auto-preserved locally.
          </p>
        </div>
        {usageStats && (
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
              AI Ops Today: {usageStats.ai.used}/{usageStats.ai.limit}
            </span>
            <span className="px-2.5 py-1 rounded-xl bg-violet-50 border border-violet-200 text-violet-900">
              OCR Ops Today: {usageStats.ocr.used}/{usageStats.ocr.limit}
            </span>
          </div>
        )}
      </div>

      {/* Dynamic Assessment Configuration with Google-style Predictive Autocomplete */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <PredictiveFieldInput
          label="Assessment Title *"
          value={title}
          onChange={setTitle}
          suggestions={fieldHistory.titles || []}
          placeholder="e.g. Algebra & Reading Quiz"
          className="font-semibold"
        />
        <PredictiveFieldInput
          label="Subject"
          value={subject}
          onChange={setSubject}
          suggestions={fieldHistory.subjects || []}
          placeholder="e.g. English, Mathematics"
        />
        <PredictiveFieldInput
          label="Topic"
          value={topic}
          onChange={setTopic}
          suggestions={fieldHistory.topics || []}
          placeholder="e.g. Reading Comprehension"
        />
        <PredictiveFieldInput
          label="Subtopic (Optional)"
          value={subtopic}
          onChange={setSubtopic}
          suggestions={fieldHistory.subtopics || []}
          placeholder="e.g. Inference & Main Idea"
        />
        <PredictiveFieldInput
          label="Grade / Class Level"
          value={gradeLevel}
          onChange={setGradeLevel}
          suggestions={fieldHistory.gradeLevels || []}
          placeholder="e.g. Grade 8"
        />
        <PredictiveFieldInput
          label="Student Age Group"
          value={ageGroup}
          onChange={setAgeGroup}
          suggestions={fieldHistory.ageGroups || []}
          placeholder="e.g. 13-14 years"
        />
        <div>
          <label className="font-bold text-slate-700 block mb-1">Assessment Type</label>
          <select
            value={assessmentType}
            onChange={(e) => setAssessmentType(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
          >
            {ASSESSMENT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="font-bold text-slate-700 block mb-1">Difficulty Level</label>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>
        <PredictiveFieldInput
          label="Language"
          value={language}
          onChange={setLanguage}
          suggestions={fieldHistory.languages || []}
          placeholder="e.g. English"
        />
        <div>
          <label className="font-bold text-slate-700 block mb-1">Number of Questions</label>
          <input
            type="number"
            min={1}
            max={50}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value || 5))}
            placeholder="5"
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label className="font-bold text-slate-700 block mb-1">Marks per Question</label>
          <input
            type="number"
            min={1}
            value={marksPerQuestion}
            onChange={(e) => setMarksPerQuestion(Number(e.target.value || 1))}
            placeholder="1"
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="font-bold text-slate-700 block mb-1 truncate" title="Time Duration (Minutes)">Time Duration (Minutes)</label>
            <input
              type="number"
              min={5}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value || 30))}
              placeholder="30"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="font-bold text-slate-700 block mb-1 truncate" title="Additional Grace Time (%)">Additional Grace Time (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={additionalTimePercent}
              onChange={(e) => setAdditionalTimePercent(Math.max(0, Math.min(100, Number(e.target.value || 0))))}
              placeholder="0"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <PredictiveFieldInput
          label="Learning Objectives"
          value={learningObjectives}
          onChange={setLearningObjectives}
          suggestions={fieldHistory.learningObjectives || []}
          placeholder="e.g. Identify main idea and supporting details"
        />
        <PredictiveFieldInput
          label="Instructions for Students"
          value={instructions}
          onChange={setInstructions}
          suggestions={fieldHistory.instructions || []}
          placeholder="Read each question carefully before answering."
        />
        {isWritingOrSpeaking ? (
          <div>
            <label className="font-bold text-slate-700 block mb-1">Word Limit (Optional)</label>
            <input
              type="number"
              value={wordLimit}
              onChange={(e) => setWordLimit(e.target.value)}
              placeholder="e.g. 250"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
        ) : (
          <PredictiveFieldInput
            label="Reference / Source Material (Optional)"
            value={referenceMaterial}
            onChange={setReferenceMaterial}
            suggestions={fieldHistory.referenceMaterials || []}
            placeholder="Book, chapter, or source link..."
          />
        )}
      </div>

      {/* Source Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'manual', label: 'Manual Questions', icon: Plus },
          { id: 'import', label: 'CSV / Excel Import', icon: FileSpreadsheet },
          { id: 'ai_paragraph', label: 'Free AI Paragraph → Questions', icon: Sparkles },
          { id: 'ocr_document', label: 'PDF / Image / Camera OCR', icon: ScanText }
        ].map((m) => {
          const Icon = m.icon;
          const active = sourceMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setSourceMode(m.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active ? 'bg-slate-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {m.label}
            </button>
          );
        })}
      </div>

      {aiNotice && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
          {aiNotice}
        </div>
      )}

      {/* Mode 1: CSV / Excel Import */}
      {sourceMode === 'import' && (
        <SpreadsheetImportPanel
          assessmentType={assessmentType}
          defaultMarks={marksPerQuestion}
          defaultDifficulty={difficulty}
          defaultTopic={topic}
          onImportValidQuestions={(imported) => {
            setQuestions((prev) => [...prev, ...imported]);
            sound.playSuccess();
          }}
        />
      )}

      {/* Mode 2: Free AI Paragraph -> Approve -> Generate Questions */}
      {sourceMode === 'ai_paragraph' && (
        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-amber-950">
              Step 1: Free AI Paragraph Generation ({providerStatus.aiEnabled ? `Provider: ${providerStatus.defaultAiProvider}` : 'AI Disabled — Manual Mode'})
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={paragraphLength}
                onChange={(e) => setParagraphLength(e.target.value)}
                placeholder="150-220 words"
                className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white w-36"
              />
              <button
                type="button"
                disabled={aiBusy || !providerStatus.aiEnabled}
                onClick={handleGenerateParagraph}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {aiBusy ? 'Generating...' : 'Generate Paragraph'}
              </button>
            </div>
          </div>

          <textarea
            rows={5}
            value={sourceParagraph}
            onChange={(e) => {
              setSourceParagraph(e.target.value);
              setSourceApproved(false);
            }}
            placeholder="AI-generated paragraph appears here (or type/paste your own paragraph manually if AI is unavailable)..."
            className="w-full p-3 rounded-xl border border-amber-300 bg-white text-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!sourceParagraph.trim()}
              onClick={() => setSourceApproved(true)}
              className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                sourceApproved ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {sourceApproved ? 'Paragraph Approved' : 'Approve Final Paragraph'}
            </button>

            <button
              type="button"
              disabled={!sourceParagraph.trim()}
              onClick={handleCreateQuestionsFromExistingText}
              title="Extract questions directly from the text above without calling any AI API (0 AI ops)"
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              Create Questions from Existing Text
            </button>

            <button
              type="button"
              disabled={!sourceApproved || aiBusy || !providerStatus.aiEnabled}
              onClick={() => handleGenerateQuestionsFromApproved('ai_paragraph')}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate {questionCount} Questions from Approved Paragraph (AI)
            </button>
          </div>
        </div>
      )}

      {/* Mode 3: Document / PDF / Camera OCR -> Approve -> Generate Questions */}
      {sourceMode === 'ocr_document' && (
        <div className="space-y-3">
          <DocumentOcrCameraPanel
            ocrEnabled={Boolean(providerStatus.ocrEnabled)}
            onApproveSourceText={(approvedText, docId) => {
              setSourceParagraph(approvedText);
              setSourceApproved(true);
              setSourceDocId(docId);
            }}
          />
          {sourceApproved && sourceParagraph && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-emerald-900">
                OCR Source Text Approved ({sourceParagraph.length} chars) — Ready for Question Generation or Manual Entry.
              </span>
              <button
                type="button"
                disabled={aiBusy || !providerStatus.aiEnabled}
                onClick={() => handleGenerateQuestionsFromApproved('ocr_document')}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate {questionCount} {assessmentType.toUpperCase()} Questions from OCR Text
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual Question Adder (Always Available) */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
        <span className="font-black text-slate-800 block">Add Question Manually (0 AI operations)</span>
        <input
          type="text"
          value={manText}
          onChange={(e) => setManText(e.target.value)}
          placeholder="Question or prompt text..."
          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
        />
        {!isWritingOrSpeaking && assessmentType !== 'true_false' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={manOpts}
              onChange={(e) => setManOpts(e.target.value)}
              placeholder="Comma-separated options"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
            />
            <input
              type="text"
              value={manCorrect}
              onChange={(e) => setManCorrect(e.target.value)}
              placeholder="Correct answer"
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
            />
          </div>
        )}
        {assessmentType === 'true_false' && (
          <select
            value={manCorrect === 'False' ? 'False' : 'True'}
            onChange={(e) => setManCorrect(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="True">Correct Answer: True</option>
            <option value="False">Correct Answer: False</option>
          </select>
        )}
        {isWritingOrSpeaking && (
          <input
            type="text"
            value={manRubric}
            onChange={(e) => setManRubric(e.target.value)}
            placeholder="Evaluation rubric (no MCQ options required)..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
          />
        )}
        {isListening && (
          <input
            type="url"
            value={manAudioUrl}
            onChange={(e) => setManAudioUrl(e.target.value)}
            placeholder="Playable Audio URL (required for Listening assessments before publication)"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
          />
        )}
        <button
          type="button"
          onClick={handleAddManualQuestion}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Add Question ({questions.length} in draft)
        </button>
      </div>

      {/* Draft Questions List (Editable + Regenerate + Delete) */}
      {questions.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-slate-900 text-xs">
              Draft Questions ({questions.length} · Total Marks: {totalMarks})
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRunValidation}
                className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Validate Questions
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> {previewOpen ? 'Hide Preview' : 'Preview'}
              </button>
            </div>
          </div>

          {validationReport && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="text-emerald-700">Passed: {validationReport.passedCount}</span>
              <span className="text-amber-700">Warning: {validationReport.warningCount}</span>
              <span className="text-orange-700">Needs Correction: {validationReport.needsCorrectionCount}</span>
              <span className="text-rose-700">Failed: {validationReport.failedCount}</span>
            </div>
          )}

          <div className="space-y-3 max-h-[34rem] overflow-y-auto pr-1">
            {questions.map((q, idx) => {
              const vRes = validationReport?.results.find((r) => r.questionIndex === idx);
              const qTypeStr = String(q.type || 'mcq').toLowerCase();
              const isMcqLike = ['mcq', 'reading_comprehension', 'vocabulary', 'grammar', 'true_false'].includes(qTypeStr);
              const opts: string[] = Array.isArray(q.options) ? q.options : [];
              const missingManual = q.requiresManualAnswer && !String(q.correctAnswer || '').trim();
              return (
                <div key={q.id || idx} className={`p-3.5 rounded-2xl border space-y-2.5 text-xs ${missingManual ? 'bg-amber-50/70 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-slate-800">Q{idx + 1}</span>
                      <select
                        value={q.type || 'mcq'}
                        onChange={(e) => {
                          const nextType = e.target.value;
                          setQuestions((prev) =>
                            prev.map((item, i) => {
                              if (i !== idx) return item;
                              if (nextType === 'true_false') {
                                return { ...item, type: nextType, options: ['True', 'False'], correctAnswer: ['True', 'False'].includes(item.correctAnswer) ? item.correctAnswer : 'True' };
                              }
                              if (['fill_in_blank', 'short_answer', 'long_answer', 'paragraph_writing', 'speaking'].includes(nextType)) {
                                return { ...item, type: nextType, options: [] };
                              }
                              return {
                                ...item,
                                type: nextType,
                                options: Array.isArray(item.options) && item.options.length >= 2 ? item.options : ['Option A', 'Option B', 'Option C', 'Option D']
                              };
                            })
                          );
                        }}
                        className="px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold text-[11px]"
                      >
                        {ASSESSMENT_TYPES.filter((t) => t.value !== 'mixed').map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                        Marks:
                        <input
                          type="number"
                          min={1}
                          value={q.marks ?? 1}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, marks: Math.max(1, Number(e.target.value || 1)) } : item))
                            )
                          }
                          className="w-12 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-center"
                        />
                      </label>
                      {missingManual ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-200 text-amber-950">
                          [Teacher/Parent input required]
                        </span>
                      ) : q.answerSource === 'extracted' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Extracted from source text
                        </span>
                      ) : null}
                      {vRes && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase inline-flex items-center gap-1 ${
                            vRes.status === 'passed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : vRes.status === 'warning'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {vRes.status === 'passed' && <CheckCircle2 className="w-3 h-3" />}
                          {vRes.status === 'warning' && <AlertTriangle className="w-3 h-3" />}
                          {(vRes.status === 'failed' || vRes.status === 'needs_correction') && <XCircle className="w-3 h-3" />}
                          {vRes.status.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        title="Move question up"
                        onClick={() =>
                          setQuestions((prev) => {
                            if (idx <= 0) return prev;
                            const copy = [...prev];
                            const tmp = copy[idx - 1];
                            copy[idx - 1] = copy[idx];
                            copy[idx] = tmp;
                            return copy;
                          })
                        }
                        className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === questions.length - 1}
                        title="Move question down"
                        onClick={() =>
                          setQuestions((prev) => {
                            if (idx >= prev.length - 1) return prev;
                            const copy = [...prev];
                            const tmp = copy[idx + 1];
                            copy[idx + 1] = copy[idx];
                            copy[idx] = tmp;
                            return copy;
                          })
                        }
                        className="p-1 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      {providerStatus.aiEnabled && sourceParagraph && (
                        <button
                          type="button"
                          onClick={() => handleRegenerateSingleQuestion(idx)}
                          className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" /> Regenerate
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={q.questionText}
                    onChange={(e) =>
                      setQuestions((prev) => prev.map((item, i) => (i === idx ? { ...item, questionText: e.target.value } : item)))
                    }
                    placeholder="Question text..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                  />

                  {isMcqLike && opts.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {opts.map((opt, oIdx) => {
                        const letter = String.fromCharCode(65 + oIdx);
                        return (
                          <div key={oIdx} className="flex items-center gap-1.5">
                            <span className="font-black text-slate-500 w-5">{letter})</span>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const newVal = e.target.value;
                                setQuestions((prev) =>
                                  prev.map((item, i) => {
                                    if (i !== idx) return item;
                                    const nextOpts = [...(item.options || [])];
                                    const oldVal = nextOpts[oIdx];
                                    nextOpts[oIdx] = newVal;
                                    const nextCorrect = item.correctAnswer === oldVal ? newVal : item.correctAnswer;
                                    return { ...item, options: nextOpts, correctAnswer: nextCorrect };
                                  })
                                );
                              }}
                              className="flex-1 px-2 py-1 rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                        Correct / Reference Answer {missingManual ? '(Required before publishing)' : ''}
                      </label>
                      {isMcqLike && opts.length > 0 ? (
                        <select
                          value={q.correctAnswer || ''}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, correctAnswer: e.target.value, requiresManualAnswer: !e.target.value } : item
                              )
                            )
                          }
                          className={`w-full px-2.5 py-1.5 rounded-lg border bg-white font-semibold ${missingManual ? 'border-amber-400' : 'border-slate-300'}`}
                        >
                          <option value="">-- Select Correct Answer --</option>
                          {opts.map((o, oIdx) => (
                            <option key={oIdx} value={o}>
                              {String.fromCharCode(65 + oIdx)}) {o}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={q.correctAnswer || ''}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, correctAnswer: e.target.value, requiresManualAnswer: !e.target.value.trim() } : item
                              )
                            )
                          }
                          placeholder={missingManual ? '[Teacher/Parent input required]' : 'Enter expected/model answer...'}
                          className={`w-full px-2.5 py-1.5 rounded-lg border bg-white ${missingManual ? 'border-amber-400' : 'border-slate-300'}`}
                        />
                      )}
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                        Explanation / Feedback / Source Note
                      </label>
                      <input
                        type="text"
                        value={q.explanation || ''}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, explanation: e.target.value } : item))
                          )
                        }
                        placeholder="Supporting source sentence or teacher explanation..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                      />
                    </div>
                  </div>

                  {q.sourceSentence && (
                    <div className="text-[11px] text-slate-500 italic bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                      Source Reference: &ldquo;{q.sourceSentence}&rdquo;
                    </div>
                  )}

                  {vRes && vRes.reasons.length > 0 && (
                    <div className="text-[11px] text-rose-700 font-semibold">
                      {vRes.reasons.join(' · ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {previewOpen && (
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5 text-xs">
              <div className="font-black text-indigo-950">Formatted Questions Preview</div>
              {questions.map((q, idx) => (
                <div key={q.id || idx} className="p-2.5 rounded-xl bg-white border border-indigo-100 space-y-1">
                  <div className="font-bold text-slate-900">
                    {idx + 1}. {q.questionText} <span className="text-slate-400 font-normal">({q.marks || 1} mark)</span>
                  </div>
                  {Array.isArray(q.options) && q.options.length > 0 && (
                    <ul className="pl-4 space-y-0.5 text-slate-700">
                      {q.options.map((opt: string, oIdx: number) => (
                        <li key={oIdx}>
                          <strong>{String.fromCharCode(65 + oIdx)})</strong> {opt}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="text-[11px] font-bold text-emerald-700">
                    Correct Answer:{' '}
                    {q.correctAnswer
                      ? (() => {
                          const oIdx = Array.isArray(q.options) ? q.options.findIndex((o: string) => o === q.correctAnswer) : -1;
                          return oIdx >= 0 ? `${String.fromCharCode(65 + oIdx)}) ${q.correctAnswer}` : q.correctAnswer;
                        })()
                      : '[Teacher/Parent input required]'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Unified Save / Approve Actions */}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
        <button
          type="button"
          disabled={saving || questions.length === 0}
          onClick={() => handleSaveAndApprove(false)}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" /> {editingAssessment ? 'Update Draft' : 'Save Draft'}
        </button>
        <button
          type="button"
          disabled={saving || questions.length === 0}
          onClick={() => handleSaveAndApprove(true)}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />{' '}
          {editingAssessment ? 'Validate, Approve & Update Assessment' : 'Validate, Approve & Save Assessment'}
        </button>
      </div>
    </div>
  );
};
