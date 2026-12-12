export type MlcDifficulty = 'Beginner' | 'Basic' | 'Intermediate' | 'Advanced';
export type MlcLearningMode = 'ai_generated' | 'existing_material';
export type MlcLessonStatus =
  | 'draft'
  | 'ai_generated'
  | 'pending_review'
  | 'approved'
  | 'published'
  | 'archived';
export type MlcVisibilityScope = 'private_student' | 'teacher_draft' | 'approved_shared';
export type MlcTextDirection = 'ltr' | 'rtl';

export interface MlcLanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  direction: MlcTextDirection;
  enabled: boolean;
  isDefault: boolean;
  testedApproved: boolean;
  lessonGenEnabled: boolean;
  translationEnabled: boolean;
  responseEnabled: boolean;
  ttsEnabled: boolean;
}

export interface MlcGlobalSettings {
  enabled: boolean;
  studentAccessEnabled: boolean;
  teacherAccessEnabled: boolean;
  parentVisibilityEnabled: boolean;
  bilingualModeEnabled: boolean;
  customTopicsAllowed: boolean;
  studentsCanChangeDifficulty: boolean;
  sharedLibraryEnabled: boolean;
  requireTeacherApproval: boolean;
  maxLessonLengthWords: number;
  defaultPracticeQuestions: number;
  maxAttachmentMb: number;
  historyRetentionDays: number;
  allowedDocumentTypes: string[];
  supportedSubjects: string[];
}

export interface MlcVocabularyItem {
  term: string;
  meaning: string;
  englishGloss?: string;
  example?: string;
}

export interface MlcPracticeQuestion {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface MlcStructuredLessonContent {
  title: string;
  introduction: string;
  learningObjectives: string[];
  mainExplanation: string;
  stepByStepExplanation: string[];
  practicalExamples: string[];
  importantVocabulary: MlcVocabularyItem[];
  keyLearningPoints: string[];
  summary: string;
  practiceQuestions: MlcPracticeQuestion[];
  furtherLearningSuggestions: string[];
  bilingualSummary?: {
    englishIntro: string;
    englishMainPoints: string[];
  };
  sourceAttributionNote?: string;
}

export interface MlcLessonLanguageVersion {
  id: string;
  lessonId: string;
  languageCode: string;
  versionNumber: number;
  sourceVersion: number;
  content: MlcStructuredLessonContent;
  status: MlcLessonStatus;
  isOutdated: boolean;
  aiProviderUsed: string;
  aiModelUsed: string;
  isAiGenerated: boolean;
  createdBy: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MlcOriginalMaterial {
  id: string;
  title: string;
  subject: string;
  topic: string;
  sourceLanguage: string;
  sourceType: 'pasted_text' | 'edubridge_lesson' | 'uploaded_document';
  originalText: string;
  contentVersion: number;
  creatorId: string;
  visibility: MlcVisibilityScope;
  approvalStatus: MlcLessonStatus;
  attachmentId?: string | null;
  attachmentFileName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MlcLessonRecord {
  id: string;
  materialId?: string | null;
  title: string;
  subject: string;
  topic: string;
  difficulty: MlcDifficulty;
  ageCohort: string;
  learningMode: MlcLearningMode;
  sourceLanguage: string;
  defaultLanguage: string;
  creatorId: string;
  creatorRole: string;
  visibility: MlcVisibilityScope;
  status: MlcLessonStatus;
  currentVersion: number;
  idempotencyKey?: string | null;
  availableLanguages: string[];
  createdAt: string;
  updatedAt: string;
  activeVersion?: MlcLessonLanguageVersion | null;
  originalMaterial?: MlcOriginalMaterial | null;
  progress?: MlcStudentProgressRecord | null;
}

export interface MlcInteractionRecord {
  id: string;
  lessonId: string;
  versionNumber: number;
  studentId: string;
  question: string;
  questionLanguage: string;
  response: string;
  responseLanguage: string;
  aiProviderUsed: string;
  createdAt: string;
}

export interface MlcStudentProgressRecord {
  id: string;
  studentId: string;
  lessonId: string;
  languageCode: string;
  lessonVersion: number;
  completionStatus: 'not_started' | 'in_progress' | 'completed';
  practiceAttempts: number;
  correctAnswers: number;
  incorrectAnswers: number;
  savedAnswers: Record<string, string>;
  startedAt: string;
  lastAccessedAt: string;
  completedAt?: string | null;
}

export interface MlcStorageMonitoringReport {
  totalLearningMaterials: number;
  totalLessons: number;
  totalLanguageVersions: number;
  totalAttachments: number;
  privateStudentLessons: number;
  teacherDraftLessons: number;
  approvedSharedLessons: number;
  totalTextBytes: number;
  totalAttachmentBytes: number;
  estimatedTotalMb: number;
  failedSaveCount: number;
  lastVerifiedBackupAt: string | null;
  byLanguage: Array<{ languageCode: string; count: number }>;
  bySubject: Array<{ subject: string; count: number }>;
}
