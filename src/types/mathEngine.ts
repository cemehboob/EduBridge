export type MathDifficultyLevel = 'Beginner' | 'Easy' | 'Intermediate' | 'Advanced' | 'Expert';

export type MathQuestionType =
  | 'mcq'
  | 'true_false'
  | 'numerical'
  | 'equation_solving'
  | 'word_problem'
  | 'geometry_measurement'
  | 'graph_interpretation'
  | 'multi_step';

export type MathValidationStatus =
  | 'pending_validation'
  | 'verified'
  | 'validation_failed'
  | 'requires_review';

export type MathPublicationStatus =
  | 'draft'
  | 'approved'
  | 'published'
  | 'rejected';

export type MathSimulationTemplateId =
  | 'number_line_arithmetic'
  | 'fraction_visualizer'
  | 'algebra_balance_scale'
  | 'geometry_measurement'
  | 'coordinate_graph';

export type MathLearningMode = 'guided' | 'practice' | 'challenge';

export interface MathTopicRecord {
  id: string;
  category: string;
  topicName: string;
  subtopics: string[];
  gradeLevels: string[];
  ageCohorts: string[];
  recommendedTemplateId: MathSimulationTemplateId;
  active: boolean;
}

export interface MathValidationCheck {
  checkName: string;
  passed: boolean;
  detail: string;
}

export interface MathValidationRecord {
  id: string;
  questionId: string;
  questionVersion: number;
  engineName: string;
  engineVersion: string;
  validationStatus: MathValidationStatus;
  checksPerformed: MathValidationCheck[];
  validationErrors: string[];
  validatedAnswer: string;
  validatedNumericValue: number | null;
  validatedAt: string;
}

export interface MathQuestionRecord {
  id: string;
  lessonId: string;
  lessonVersion: number;
  subject: 'Mathematics';
  topicId: string;
  topicName: string;
  subtopic: string;
  gradeLevel: string;
  ageCohort: string;
  difficulty: MathDifficultyLevel;
  questionType: MathQuestionType;
  questionStatement: string;
  mathExpression: string;
  options: string[];
  correctAnswer: string;
  detailedSolution: string;
  solutionSteps: string[];
  conceptExplanation: string;
  commonMistakes: string[];
  hintText: string;
  simulationEligible: boolean;
  recommendedTemplateId: MathSimulationTemplateId;
  simulationParams: Record<string, any>;
  validationStatus: MathValidationStatus;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  publicationStatus: MathPublicationStatus;
  validationRecord?: MathValidationRecord;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MathSimulationTemplateConfig {
  id: MathSimulationTemplateId;
  name: string;
  version: string;
  description: string;
  supportedTopics: string[];
  supportedQuestionTypes: MathQuestionType[];
  supportedAgeCohorts: string[];
  requiredParams: string[];
  enabled: boolean;
}

export interface MathSimulationRecord {
  id: string;
  lessonId: string;
  lessonVersion: number;
  questionId: string;
  templateId: MathSimulationTemplateId;
  templateVersion: string;
  title: string;
  language: string;
  parameters: Record<string, any>;
  validatedAnswer: string;
  solutionSteps: string[];
  hintText: string;
  mistakeGuidance: string;
  approvalStatus: 'pending' | 'approved' | 'rejected';
  publicationStatus: MathPublicationStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MathSimulationAttemptRecord {
  id: string;
  studentId: string;
  simulationId: string;
  questionId: string;
  learningMode: MathLearningMode;
  submittedAnswer: string;
  isCorrect: boolean;
  hintsUsed: number;
  interactionsCount: number;
  timeSpentSec: number;
  score: number;
  completionStatus: 'in_progress' | 'completed';
  startedAt: string;
  completedAt: string;
}

export interface MathEngineAdminSettings {
  mathematicsEnabled: boolean;
  requireTeacherApproval: boolean;
  studentSimulationEnabled: boolean;
  teacherSimulationEnabled: boolean;
  videoExportEnabled: boolean;
  allowFileUpload?: boolean;
  allowCameraScan?: boolean;
  maxUploadMb?: number;
  enabledQuestionTypes: MathQuestionType[];
  enabledDifficulties: MathDifficultyLevel[];
  enabledTemplates: MathSimulationTemplateId[];
  defaultCurriculum: string;
}
