import type { AgeCohortId } from './index';

export type PlayLearnPortalId = 'student' | 'parent' | 'teacher' | 'admin' | 'elearning';

export type PortalVisibilityStatus = 'show' | 'hide' | 'disable';
export type UserOverrideStatus = 'default' | 'enable' | 'hide' | 'disable';

export type PlayLearnEngineType =
  | 'matching'
  | 'memory'
  | 'quiz'
  | 'multiple_choice'
  | 'counting'
  | 'puzzle'
  | 'sequencing'
  | 'pattern'
  | 'word_game'
  | 'listening'
  | 'object_recognition'
  | 'spatial'
  | 'timed_challenge'
  | 'word_guess'
  | 'word_scramble'
  | 'mini_crossword'
  | 'mini_sudoku'
  | 'math_24'
  | 'number_pattern'
  | 'memory_match'
  | 'category_sorting'
  | 'trivia_sprint';

export type PlayLearnRecommendationCategory =
  | 'recommended_for_you'
  | 'improve_skills'
  | 'continue_progress'
  | 'explore_new'
  | 'daily_challenge';

export interface PlayLearnRecommendationSettings {
  recommendedForYou: boolean;
  improveSkills: boolean;
  continueProgress: boolean;
  exploreNew: boolean;
  dailyChallenge: boolean;
  minSessionsForPersonalization: number;
  refreshHours: number;
  excludedGameCodes: string[];
}

export type PlayLearnContentType = 'question' | 'object' | 'image_prompt' | 'audio_cue';
export type PlayLearnContentSource = 'manual' | 'imported' | 'ai_generated';
export type PlayLearnApprovalStatus = 'pending' | 'approved' | 'rejected' | 'archived';

export interface PlayLearnStudioConfig {
  id: string;
  globalEnabled: boolean;
  allowOfflineCache: boolean;
  defaultQuestionsPerSession: number;
  defaultObjectsPerRound: number;
  aiDailyQuotaPerAdmin: number;
  favouritesEnabled: boolean;
  allowFavouriteReordering: boolean;
  maxPinnedGames: number;
  newBadgeDurationDays: number;
  recommendationsEnabled: boolean;
  recommendationSettings: PlayLearnRecommendationSettings;
  updatedAt: string;
}

export interface PlayLearnPortalVisibility {
  portalId: PlayLearnPortalId;
  status: PortalVisibilityStatus;
  updatedBy?: string;
  updatedAt: string;
}

export interface PlayLearnUserOverride {
  userId: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  status: UserOverrideStatus;
  reason?: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface PlayLearnAccessDecision {
  allowed: boolean;
  visibleInMenu: boolean;
  reason: string;
  precedenceRule: 'account_status' | 'global_disabled' | 'user_override' | 'portal_policy';
  portalId: PlayLearnPortalId;
  portalStatus: PortalVisibilityStatus;
  userOverrideStatus: UserOverrideStatus;
}

export interface PlayLearnGame {
  id: string;
  gameCode: string;
  title: string;
  description: string;
  category: string;
  engineType: PlayLearnEngineType;
  ageCohorts: AgeCohortId[];
  minAge?: number;
  maxAge?: number;
  learningObjectives: string;
  difficultyLevels: Array<'Beginner' | 'Intermediate' | 'Advanced'>;
  instructions: string;
  icon: string;
  questionsPerSession: number;
  objectsPerRound: number;
  roundsCount: number;
  attemptsAllowed: number;
  timeLimitSec: number; // 0 = untimed
  hintsEnabled: boolean;
  randomSelection: boolean;
  repeatAvoidance: boolean;
  audioEnabled: boolean;
  rewardXp: number;
  rewardStars: number;
  isActive: boolean;
  isFeatured: boolean;
  publicationStatus: 'published' | 'draft' | 'archived';
  publishedAt?: string;
  firstPublishedAt?: string;
  republishedAt?: string | null;
  newDurationDaysOverride?: number | null;
  displayOrder: number;
  version: number;
  updatedAt?: string;
  // Computed per-user discovery metadata (never stored directly on pl_games)
  isPinned?: boolean;
  pinnedAt?: string | null;
  pinOrder?: number | null;
  isNew?: boolean;
  recommendationReason?: string | null;
  recommendationCategory?: PlayLearnRecommendationCategory | null;
  recommendationScore?: number;
}

export interface PlayLearnContentItem {
  id: string;
  contentType: PlayLearnContentType;
  category: string;
  subject: string;
  topic: string;
  ageCohorts: AgeCohortId[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  language: string;
  learningObjective: string;
  gameCode?: string;
  engineType: PlayLearnEngineType;
  payload: {
    prompt: string;
    emoji?: string;
    imageUrl?: string;
    audioText?: string;
    options?: Array<{ id: string; label: string; emoji?: string; isCorrect?: boolean; matchKey?: string }>;
    sequence?: Array<{ label: string; emoji?: string }>;
    visualCount?: number;
    hint?: string;
    explanation?: string;
    // Extended structured payloads for the 9 new puzzle & game engines
    puzzleData?: Record<string, any>;
  };
  source: PlayLearnContentSource;
  approvalStatus: PlayLearnApprovalStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlayLearnSessionRecord {
  id: string;
  userId: string;
  gameId: string;
  gameTitle?: string;
  ageCohortAtPlay: AgeCohortId;
  gameVersion: number;
  presentedItemIds: string[];
  correctCount: number;
  incorrectCount: number;
  scorePct: number;
  attempts: number;
  durationSec: number;
  starsEarned: number;
  xpAwarded: number;
  completionStatus: 'completed' | 'in_progress';
  clientEventId?: string;
  completedAt?: string;
  createdAt: string;
}

export interface PlayLearnVisibilityAuditLog {
  id: string;
  adminId: string;
  targetType: 'global' | 'portal' | 'user' | 'publication' | 'recommendations';
  targetId: string;
  previousValue: string;
  newValue: string;
  reason?: string;
  createdAt: string;
}

export interface PlayLearnUserFavourite {
  id: string;
  userId: string;
  gameId: string;
  pinnedAt: string;
  pinOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlayLearnRecommendationItem {
  gameId: string;
  category: PlayLearnRecommendationCategory;
  reason: string;
  score: number;
  generatedAt: string;
  expiresAt: string;
  dismissed: boolean;
}

export interface PlayLearnTeacherChallenge {
  id: string;
  teacherId: string;
  teacherName?: string;
  classId?: string;
  lessonOrTaskId?: string;
  lessonOrTaskTitle?: string;
  gameCode: string;
  title: string;
  ageCohorts: AgeCohortId[];
  customItems: Array<Record<string, any>>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PlayLearnUniversalCatalogue {
  pinnedGames: PlayLearnGame[];
  newGames: PlayLearnGame[];
  recommendedGames: PlayLearnGame[];
  featuredGames: PlayLearnGame[];
  allGames: PlayLearnGame[];
  totalEligibleGames: number;
  page: number;
  pageSize: number;
  totalPages: number;
  favouritesCount: number;
  studioConfig: PlayLearnStudioConfig;
}
