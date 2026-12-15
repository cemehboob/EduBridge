export type AiUstadLanguageCode = 'en' | 'ur';
export type AiUstadTopicStatus = 'locked' | 'available' | 'in_progress' | 'needs_revision' | 'mastered';
export type AiUstadApprovalStatus = 'draft' | 'pending_review' | 'approved' | 'rejected';
export type AiUstadQuestionType = 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';
export type AiUstadExplanationType =
  | 'introduction'
  | 'simple_explanation'
  | 'detailed_explanation'
  | 'example'
  | 'hint'
  | 'common_mistake'
  | 'revision_summary';

export type AiUstadAskAction =
  | 'question'
  | 'explain_again'
  | 'easier_words'
  | 'another_example'
  | 'give_hint'
  | 'explain_word'
  | 'show_steps'
  | 'short_revision'
  | 'another_practice';

export interface AiUstadEligibilityResult {
  eligible: boolean;
  isAdminBypass: boolean;
  userId: string;
  role: string;
  registeredCountryRaw: string;
  normalizedCountryCode: string;
  reasonCode:
    | 'allowed_pakistan'
    | 'allowed_admin_any_country'
    | 'denied_module_disabled'
    | 'denied_missing_country'
    | 'denied_country_not_pakistan'
    | 'denied_role_not_permitted'
    | 'denied_unauthenticated';
  message: string;
}

export interface AiUstadSettings {
  enabled: boolean;
  allowedCountryCode: 'PK';
  adminCountryException: true;
  allowStudentRole: boolean;
  allowParentRole: boolean;
  allowTeacherRole: boolean;
  masteryPassPercentage: number;
  checkpointQuestionCount: number;
  maxCheckpointAttemptsPerSession: number;
  enforceSequentialUnlock: boolean;
  placementAssessmentEnabled: boolean;
  enabledLanguages: AiUstadLanguageCode[];
  chunkSizeChars: number;
  chunkOverlapChars: number;
}

export interface AiUstadClass {
  id: string;
  curriculumId: string;
  classNumber: number;
  className: string;
  displayOrder: number;
  status: 'active' | 'inactive';
}

export interface AiUstadSubject {
  id: string;
  subjectCode: string;
  subjectName: string;
  supportedLanguages: AiUstadLanguageCode[];
  displayOrder: number;
  status: 'active' | 'inactive';
}

export interface AiUstadTextbook {
  id: string;
  curriculumId: string;
  classId: string;
  subjectId: string;
  title: string;
  publisher: string;
  edition: string;
  publicationYear: number;
  sourceUrl: string;
  usagePermission: string;
  licenceReference: string;
  sourceDocumentReference: string;
  approvalStatus: AiUstadApprovalStatus;
  missingContentFlag?: boolean;
}

export interface AiUstadChapter {
  id: string;
  textbookId: string;
  classId: string;
  subjectId: string;
  chapterNumber: number;
  chapterTitle: string;
  description: string;
  displayOrder: number;
  status: 'active' | 'inactive';
}

export interface AiUstadTopic {
  id: string;
  chapterId: string;
  classId: string;
  subjectId: string;
  parentTopicId: string | null;
  topicTitle: string;
  topicTitleUr?: string;
  topicDescription: string;
  displayOrder: number;
  estimatedDuration: number;
  status: 'active' | 'inactive';
}

export interface AiUstadLearningObjective {
  id: string;
  topicId: string;
  objectiveCode: string;
  objectiveDescription: string;
  expectedOutcome: string;
  difficultyLevel: 'foundational' | 'standard' | 'stretch';
  status: 'active' | 'inactive';
}

export interface AiUstadContentChunk {
  id: string;
  curriculumId: string;
  classId: string;
  subjectId: string;
  textbookId: string;
  bookReference?: string;
  gradeLevel?: string;
  chapterId: string;
  topicId: string;
  objectiveId: string | null;
  languageCode: AiUstadLanguageCode;
  contentType: string;
  chunkTitle: string;
  originalContent: string;
  normalizedContent: string;
  sourcePage: string;
  sourceSection: string;
  contentVersion: number;
  approvalStatus: AiUstadApprovalStatus;
  keywords: string[];
  sourceReference?: string;
  relevanceScore?: number;
}

export interface AiUstadTopicExplanation {
  id: string;
  topicId: string;
  languageCode: AiUstadLanguageCode;
  explanationType: AiUstadExplanationType;
  explanationContent: string;
  sourceChunkIds: string[];
  approvalStatus: AiUstadApprovalStatus;
}

export interface AiUstadQuestionOption {
  id: string;
  optionCode: string;
  optionText: string;
  displayOrder: number;
}

export interface AiUstadQuestionPublic {
  id: string;
  topicId: string;
  questionType: AiUstadQuestionType;
  questionText: string;
  languageCode: AiUstadLanguageCode;
  difficultyLevel: 'foundational' | 'standard' | 'stretch';
  options: AiUstadQuestionOption[];
}

export interface AiUstadTopicProgress {
  studentId: string;
  topicId: string;
  status: AiUstadTopicStatus;
  attempts: number;
  correctAnswers: number;
  incorrectAnswers: number;
  bestScore: number;
  latestScore: number;
  masteryPercentage: number;
  startedAt: string | null;
  masteredAt: string | null;
  updatedAt: string;
}

export interface AiUstadPlacement {
  studentId: string;
  curriculumId: string;
  selectedClassId: string;
  recommendedClassId: string;
  languagePreference: AiUstadLanguageCode;
  placementStatus: 'not_started' | 'completed';
  assessmentCompletedAt: string | null;
}

export interface AiUstadAskResponse {
  answered: boolean;
  redirected: boolean;
  responseText: string;
  languageCode: AiUstadLanguageCode;
  detectedRomanUrdu: boolean;
  normalizedQuery: string;
  mathCalculationDetail?: string;
  sources: Array<{
    chunkId: string;
    chunkTitle: string;
    sourcePage: string;
    sourceSection: string;
    textbookTitle: string;
    relevanceScore: number;
  }>;
  suggestedFollowUps: Array<{ action: AiUstadAskAction; label: string }>;
}

export interface AiUstadAccessAuditEvent {
  id: string;
  userId: string;
  userRole: string;
  registeredCountry: string;
  action: string;
  outcome: 'allowed' | 'denied' | 'admin_change';
  reasonCode: string;
  detail: string;
  createdAt: string;
}

export type AiUstadPageWorkflowStatus =
  | 'draft'
  | 'under_review'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'archived';

export type AiUstadContentBlockType =
  | 'page_heading'
  | 'subheading'
  | 'introduction'
  | 'paragraph'
  | 'definition'
  | 'learning_objective'
  | 'example'
  | 'number_expression'
  | 'instruction'
  | 'illustration_description'
  | 'diagram_description'
  | 'table'
  | 'exercise'
  | 'question'
  | 'answer'
  | 'important_note'
  | 'vocabulary'
  | 'summary';

export interface AiUstadTextbookRecord extends AiUstadTextbook {
  languageCode: AiUstadLanguageCode;
  isbn?: string;
  permissionStatus: 'authorized' | 'open_licensed' | 'pending_verification' | 'restricted';
  originalFileRef?: string;
  totalPageCount: number;
  importStatus: 'not_imported' | 'in_progress' | 'imported' | 'published';
  contentVersion: number;
  verificationStatus: 'unverified' | 'partially_verified' | 'verified';
  createdAt?: string;
  updatedAt?: string;
}

export interface AiUstadPageContentBlock {
  id: string;
  pageId: string;
  textbookId: string;
  topicId: string;
  blockOrder: number;
  blockType: AiUstadContentBlockType;
  blockTitle: string;
  contentText: string;
  objectCategory?: string;
  objectQuantity?: number | null;
  mathRelationship?: string;
  illustrationType?: string;
  verifiedByHuman: boolean;
}

export interface AiUstadStructuredPage {
  id: string;
  textbookId: string;
  curriculumId: string;
  classId: string;
  subjectId: string;
  chapterId: string;
  topicId: string;
  pageNumber: number;
  pageHeading: string;
  pageLanguage: AiUstadLanguageCode;
  rawExtractedText: string;
  extractionMethod: 'digital_pdf' | 'browser_ocr' | 'manual';
  workflowStatus: AiUstadPageWorkflowStatus;
  contentVersion: number;
  validationWarnings: string[];
  blocks: AiUstadPageContentBlock[];
  reviewedBy?: string | null;
  approvedBy?: string | null;
  publishedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AiUstadPageValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  verifiedBlockCount: number;
  unverifiedIllustrationCount: number;
}

export type AiUstadMediaLevel = 'level1_original_page' | 'level2_question_image' | 'level3_object_crop';

export type AiUstadStructuredQuestionType =
  | 'MATCH_NUMBER_TO_OBJECT_GROUP'
  | 'COUNT_OBJECTS'
  | 'MATCH_PICTURE_TO_WORD'
  | 'MATCH_WORD_TO_PICTURE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_THE_BLANK'
  | 'ORDER_NUMBERS'
  | 'ORDER_OBJECTS'
  | 'ADDITION'
  | 'SUBTRACTION'
  | 'IDENTIFY_SHAPES'
  | 'MATCH_COLUMNS'
  | 'READING_COMPREHENSION'
  | 'SHORT_ANSWER';

export interface AiUstadNormalizedCropCoords {
  x: number; // 0..1 relative to original image width
  y: number; // 0..1 relative to original image height
  w: number; // 0..1 relative width
  h: number; // 0..1 relative height
}

export interface AiUstadMediaAsset {
  id: string;
  textbookId: string;
  pageId: string;
  pageNumber: number;
  mediaLevel: AiUstadMediaLevel;
  parentAssetId?: string | null;
  questionId?: string | null;
  itemId?: string | null;
  fileRef: string;
  fileFormat: string;
  widthPx: number;
  heightPx: number;
  fileSizeBytes: number;
  cropCoords?: AiUstadNormalizedCropCoords | null;
  cropType?: string;
  label: string;
  isDecorative: boolean;
  verificationStatus: 'unverified' | 'verified' | 'rejected';
  createdAt: string;
}

export interface AiUstadObjectGroupRecord {
  id: string;
  questionId: string;
  objectName: string;
  objectDescription: string;
  quantity: number;
  matchingValue: string;
  isWorkedExample: boolean;
  cropAssetId?: string | null;
  cropCoords?: AiUstadNormalizedCropCoords | null;
  verifiedByHuman: boolean;
}

export interface AiUstadStructuredQuestion {
  id: string;
  textbookId: string;
  pageId: string;
  pageNumber: number;
  topicId: string;
  questionType: AiUstadStructuredQuestionType;
  exerciseNumber?: string;
  instruction: string;
  numberChoices?: number[];
  questionMediaAssetId?: string | null;
  languageCode: AiUstadLanguageCode;
  isWorkedExample: boolean;
  generationMethod: 'textbook_original' | 'generated_practice' | 'admin_created';
  fingerprint: string;
  objectGroups: AiUstadObjectGroupRecord[];
  expectedAnswerMap: Record<string, string>;
  explanation: string;
  hints: string[];
  difficultyLevel: 'foundational' | 'standard' | 'stretch';
  approvalStatus: AiUstadApprovalStatus;
  createdAt: string;
}

export interface AiUstadGeneratedLessonExplanation {
  pageId: string;
  textbookId: string;
  pageNumber: number;
  learningTopic: string;
  learningObjective: string;
  introduction: string;
  simpleExplanationSteps: string[];
  workedExamples: string[];
  independentPracticePrompts: string[];
  summary: string;
  revisionActivity: string;
  sourceTraceability: string;
}

export type AiUstadBookCategoryKey =
  | 'counting_examples'
  | 'picture_matching'
  | 'text_lessons'
  | 'worked_examples'
  | 'exercises_assessment'
  | 'full_book_import';

export interface AiUstadBookCategoryApproval {
  id: string;
  textbookId: string;
  bookTitle: string;
  categoryKey: AiUstadBookCategoryKey;
  categoryLabel: string;
  status: 'pending_demo' | 'approved' | 'rejected';
  pilotPageNumbers: number[];
  notes?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
}
