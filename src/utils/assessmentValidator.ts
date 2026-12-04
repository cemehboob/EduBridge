export type ValidationStatus = 'passed' | 'warning' | 'needs_correction' | 'failed';

export interface QuestionValidationResult {
  questionId: string;
  questionIndex: number;
  status: ValidationStatus;
  reasons: string[];
}

export interface AssessmentValidationReport {
  overallStatus: ValidationStatus;
  passedCount: number;
  warningCount: number;
  needsCorrectionCount: number;
  failedCount: number;
  results: QuestionValidationResult[];
  summaryReasons: string[];
}

export function validateAssessmentQuestions(params: {
  subject: string;
  topic: string;
  gradeLevel: string;
  ageGroup: string;
  assessmentType: string;
  difficulty: string;
  questions: any[];
}): AssessmentValidationReport {
  const { subject, assessmentType, questions } = params;
  const results: QuestionValidationResult[] = [];
  const summaryReasons: string[] = [];

  if (!questions || questions.length === 0) {
    return {
      overallStatus: 'failed',
      passedCount: 0,
      warningCount: 0,
      needsCorrectionCount: 0,
      failedCount: 1,
      results: [],
      summaryReasons: ['Assessment has no questions yet. Add, import, or generate at least one question.']
    };
  }

  const seenTexts = new Set<string>();

  questions.forEach((q, idx) => {
    const reasons: string[] = [];
    let status: ValidationStatus = 'passed';
    const qType = String(q.type || assessmentType || 'mcq').toLowerCase();
    const qText = String(q.questionText || '').trim();
    const options: string[] = Array.isArray(q.options) ? q.options.map((o: any) => String(o).trim()).filter(Boolean) : [];
    const correct = String(q.correctAnswer || '').trim();
    const marks = Number(q.marks ?? 1);

    if (!qText || qText.length < 5) {
      status = 'failed';
      reasons.push('Question wording is missing or too brief to be clear.');
    } else if (seenTexts.has(qText.toLowerCase())) {
      status = 'needs_correction';
      reasons.push('Duplicate question wording detected in this assessment.');
    }
    if (qText) seenTexts.add(qText.toLowerCase());

    if (marks <= 0 || Number.isNaN(marks)) {
      status = 'needs_correction';
      reasons.push('Marks must be greater than 0.');
    }

    if (['mcq', 'reading_comprehension', 'vocabulary', 'grammar'].includes(qType)) {
      if (options.length > 0 && options.length < 2) {
        status = 'failed';
        reasons.push('MCQ has fewer than 2 answer options.');
      } else if (options.length === 0 && qType === 'mcq') {
        status = 'failed';
        reasons.push('MCQ has missing options.');
      } else if (new Set(options.map((o) => o.toLowerCase())).size < options.length) {
        status = 'needs_correction';
        reasons.push('MCQ contains duplicate answer options.');
      } else if (options.length >= 2 && correct && !options.some((o) => o.toLowerCase() === correct.toLowerCase())) {
        status = 'needs_correction';
        reasons.push('Correct answer does not match any of the provided MCQ options.');
      } else if (options.length >= 2 && !correct) {
        status = 'failed';
        reasons.push('No correct answer is specified.');
      }
    } else if (qType === 'true_false') {
      if (!['true', 'false'].includes(correct.toLowerCase())) {
        status = 'needs_correction';
        reasons.push('True/False question must specify "True" or "False" as the correct answer.');
      }
    } else if (qType === 'fill_in_blank') {
      if (!correct) {
        status = 'failed';
        reasons.push('Fill in the Blank question requires a correct answer.');
      }
    } else if (['paragraph_writing', 'speaking', 'long_answer', 'short_answer'].includes(qType)) {
      if (q.requiresManualAnswer && !correct) {
        status = 'failed';
        reasons.push('Teacher/Parent manual answer is required before publishing this assessment.');
      } else if (!q.rubric && !q.explanation && !correct) {
        if (status === 'passed') status = 'warning';
        reasons.push('Subjective/writing/speaking question has no evaluation rubric or model answer.');
      }
    } else if (qType === 'listening') {
      if (!q.audioUrl && !q.mediaUrl && !q.ttsScript) {
        status = 'failed';
        reasons.push('Listening assessment must contain playable audio or approved TTS audio script before publication.');
      }
    }

    if (q.requiresManualAnswer && !correct && status !== 'failed') {
      status = 'failed';
      reasons.push('Teacher/Parent manual answer is required before publishing this assessment.');
    }

    if (q.beyondSource) {
      if (status === 'passed') status = 'warning';
      reasons.push('Question may require knowledge beyond the approved source passage.');
    }

    if (subject && qText && qText.split(/\s+/).length < 4 && status === 'passed') {
      status = 'warning';
      reasons.push('Question is very short; verify clarity for the selected grade level.');
    }

    results.push({
      questionId: q.id || `q_${idx + 1}`,
      questionIndex: idx,
      status,
      reasons
    });
  });

  const failedCount = results.filter((r) => r.status === 'failed').length;
  const needsCorrectionCount = results.filter((r) => r.status === 'needs_correction').length;
  const warningCount = results.filter((r) => r.status === 'warning').length;
  const passedCount = results.filter((r) => r.status === 'passed').length;

  let overallStatus: ValidationStatus = 'passed';
  if (failedCount > 0) overallStatus = 'failed';
  else if (needsCorrectionCount > 0) overallStatus = 'needs_correction';
  else if (warningCount > 0) overallStatus = 'warning';

  return {
    overallStatus,
    passedCount,
    warningCount,
    needsCorrectionCount,
    failedCount,
    results,
    summaryReasons
  };
}
