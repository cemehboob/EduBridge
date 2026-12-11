export type StandardizedExamCode =
  | 'IELTS_ACADEMIC'
  | 'IELTS_GENERAL'
  | 'PTE_ACADEMIC'
  | 'TOEFL_IBT'
  | 'CAMBRIDGE_ENGLISH'
  | 'OET_HEALTHCARE'
  | string;

export type ExamModuleName = 'Speaking' | 'Reading' | 'Writing' | 'Listening';

export type ExamDifficultyLevel =
  | 'Beginner'
  | 'Elementary'
  | 'Intermediate'
  | 'Upper Intermediate'
  | 'Advanced'
  | 'Expert';

export type FormatVerificationStatus =
  | 'verified'
  | 'review_required'
  | 'outdated'
  | 'pending_approval';

export type AssessmentCategoryKind =
  | 'complete_set'
  | 'module_practice'
  | 'quiz'
  | 'full_mock';

export type TestSetPublicationStatus =
  | 'draft'
  | 'validated'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'incomplete';

export interface FormatVersionHistoryEntry {
  version: string;
  effectiveDate: string;
  summary: string;
  verifiedAt: string;
  approvedBy: string;
  status: FormatVerificationStatus;
}

export interface ExamModuleBlueprint {
  module: ExamModuleName;
  durationMinutes: number;
  questionCount: number;
  taskTypes: string[];
  instructions: string;
  scoringCriteria: string[];
}

export interface StandardizedExamDefinition {
  examCode: StandardizedExamCode;
  name: string;
  family: string;
  variant: string;
  variantsAvailable: string[];
  description: string;
  isEnabled: boolean;
  isCoreMandatory: boolean;
  formatVersion: string;
  effectiveDate: string;
  officialReferenceUrl: string;
  lastVerifiedAt: string;
  verificationStatus: FormatVerificationStatus;
  adminApproved: boolean;
  scoreScaleLabel: string;
  targetScoreOptions: string[];
  dailyCompleteSetsTarget: number; // Default minimum: 5
  dailyPracticeTarget: number;
  dailyQuizTarget: number;
  dailyMockTarget: number;
  autoPublishValidated: boolean;
  modules: ExamModuleBlueprint[];
  versionHistory: FormatVersionHistoryEntry[];
  updatedAt: string;
}

export interface StandardizedExamTopic {
  id: string;
  title: string;
  description: string;
  examCode: StandardizedExamCode;
  variant: string;
  module: ExamModuleName | 'All';
  taskType: string;
  subjectCategory: string;
  difficulty: ExamDifficultyLevel;
  targetScoreRange: string;
  relatedVocabulary: string[];
  grammarObjectives: string[];
  status: 'draft' | 'approved' | 'disabled';
  formatVersion: string;
  generatedAt: string;
  lastUsedAt?: string;
}

export interface ExamModuleQuestionItem {
  id: string;
  module: ExamModuleName;
  taskType: string;
  prompt: string;
  instruction: string;
  passage?: string;
  audioScript?: string;
  audioDurationSec?: number;
  audioAvailable?: boolean;
  options?: string[];
  correctAnswer?: string;
  explanation?: string;
  wordCountMin?: number;
  prepTimeSec?: number;
  responseTimeSec?: number;
  followUpQuestions?: string[];
  rubricCriteria?: string[];
  sampleResponse?: string;
  difficulty: ExamDifficultyLevel;
  contentFingerprint: string;
}

export interface CompleteExamTestSet {
  id: string;
  examCode: StandardizedExamCode;
  examName: string;
  variant: string;
  formatVersion: string;
  assessmentKind: AssessmentCategoryKind;
  title: string;
  topicId: string;
  topicTitle: string;
  subjectCategory: string;
  difficulty: ExamDifficultyLevel;
  targetScoreRange: string;
  generationDate: string; // YYYY-MM-DD
  setNumber: number;
  totalDurationMinutes: number;
  modulesIncluded: ExamModuleName[];
  speakingItems: ExamModuleQuestionItem[];
  readingItems: ExamModuleQuestionItem[];
  writingItems: ExamModuleQuestionItem[];
  listeningItems: ExamModuleQuestionItem[];
  contentFingerprint: string;
  validationPassed: boolean;
  validationErrors: string[];
  status: TestSetPublicationStatus;
  disclaimer: string;
  createdAt: string;
  publishedAt?: string;
}

export interface DailyExamGenerationRun {
  id: string;
  generationDate: string;
  examCode: StandardizedExamCode;
  examName: string;
  formatVersion: string;
  targetCompleteSets: number;
  generatedCompleteSets: number;
  validatedCompleteSets: number;
  publishedCompleteSets: number;
  failedCompleteSets: number;
  incompleteSets: number;
  practiceGenerated: number;
  quizzesGenerated: number;
  duplicatesBlocked: number;
  aiRequestsUsed: number;
  tokensUsed: number;
  audioAssetsGenerated: number;
  storageBytesDelta: number;
  durationMs: number;
  status: 'pending' | 'generating' | 'completed' | 'partially_completed' | 'failed' | 'requires_review';
  errorDetails?: string;
  startedAt: string;
  completedAt: string;
}

export interface StudentExamGoal {
  userId: string;
  examCode: StandardizedExamCode;
  variant: string;
  targetScore: string;
  estimatedCurrentScore: string;
  preparationWeeks: number;
  plannedExamDate?: string;
  dailyMinutesAvailable: number;
  updatedAt: string;
}

export interface ExamCriterionScore {
  criterion: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface StudentExamAttemptRecord {
  id: string;
  userId: string;
  examCode: StandardizedExamCode;
  variant: string;
  formatVersion: string;
  testSetId: string;
  testTitle: string;
  assessmentKind: AssessmentCategoryKind;
  module: ExamModuleName | 'All';
  scoreLabel: string;
  numericPercent: number;
  scoreSource: 'EduBridge Practice Score' | 'AI-Estimated Practice Score' | 'Teacher-Assessed Score';
  confidenceNote: string;
  timeTakenSec: number;
  criterionScores: ExamCriterionScore[];
  strengths: string[];
  improvements: string[];
  snapshot: Record<string, any>;
  submittedAt: string;
}

export interface PersonalizedExamRecommendation {
  id: string;
  examCode: StandardizedExamCode;
  module: ExamModuleName;
  recommendedDifficulty: ExamDifficultyLevel;
  title: string;
  reason: string;
  targetTestSetId?: string;
}

export const OFFICIAL_NON_AFFILIATION_DISCLAIMER =
  'EduBridge practice material is independently generated for examination preparation. It is not an official examination paper and is not affiliated with the examination provider.';
