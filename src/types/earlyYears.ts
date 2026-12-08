export type EarlyYearsCategoryId =
  | 'match_learn'
  | 'number_fun'
  | 'colours_shapes'
  | 'animal_explorer'
  | 'feelings_emotions'
  | 'memory_games'
  | 'sounds_words'
  | 'patterns_logic'
  | 'story_time'
  | 'nature_explorer';

export type EarlyYearsGameCode =
  | 'MATCH_LEARN'
  | 'NUMBER_FUN'
  | 'COLOUR_SHAPES'
  | 'ANIMAL_EXPLORER'
  | 'FEELINGS_EMOTIONS'
  | 'MEMORY_GAMES'
  | 'SOUNDS_WORDS'
  | 'PATTERNS_LOGIC'
  | 'STORY_TIME'
  | 'NATURE_EXPLORER';

export type EarlyYearsLevel = 'level_a' | 'level_b';

export interface EarlyYearsGameAgeConfig {
  id: string;
  gameId: string;
  ageGroupId: EarlyYearsLevel;
  enabled: boolean;
  minimumAge: number;
  maximumAge: number;
  difficultyLevel: 1 | 2 | 3;
  audioEnabled: boolean;
  rewardsEnabled: boolean;
  displayOrder: number;
  updatedAt?: string;
}

export interface EarlyYearsGameRegistryItem {
  id: string;
  gameCode: EarlyYearsGameCode;
  gameName: string;
  description: string;
  icon: string;
  category: EarlyYearsCategoryId;
  globalEnabled: boolean;
  publicationStatus: 'published' | 'draft';
  displayOrder: number;
  startDate?: string | null;
  endDate?: string | null;
  notes?: string | null;
  ageConfigs: {
    level_a: EarlyYearsGameAgeConfig;
    level_b: EarlyYearsGameAgeConfig;
  };
  updatedAt?: string;
}

export interface EarlyYearsConfigAuditLog {
  id: string;
  administratorId: string;
  gameId: string;
  gameCode: string;
  ageGroupId?: string | null;
  action: string;
  previousValue: string;
  newValue: string;
  createdAt: string;
}

export type EarlyYearsInteractionType =
  | 'tap_choice'
  | 'pair_match'
  | 'memory_flip'
  | 'story_pages'
  | 'sequence_complete';

export interface EarlyYearsOptionItem {
  id: string;
  label: string;
  emoji: string;
  colorHex?: string;
  soundCue?: string;
  audioText?: string;
  fact?: string;
  isCorrect?: boolean;
  matchKey?: string;
}

export interface EarlyYearsRound {
  id: string;
  prompt: string;
  audioPrompt: string;
  hint: string;
  praise: string;
  visualDisplay?: string;
  visualCount?: number;
  visualEmoji?: string;
  interactionType: EarlyYearsInteractionType;
  options: EarlyYearsOptionItem[];
  sequencePreview?: Array<{ label: string; emoji: string }>;
  storyPages?: Array<{
    title: string;
    text: string;
    emoji: string;
    audioText: string;
  }>;
}

export interface EarlyYearsActivity {
  id: string;
  category: EarlyYearsCategoryId;
  title: string;
  description: string;
  learningObjective: string;
  level: EarlyYearsLevel;
  minAge: number;
  maxAge: number;
  difficulty: 1 | 2 | 3;
  instructionsAudioText: string;
  rounds: EarlyYearsRound[];
  rewardStars: number;
  rewardXp: number;
  isPublished: boolean;
  isActive: boolean;
  sortOrder: number;
  updatedAt?: string;
}

export interface EarlyYearsConfig {
  id: string;
  minAge: number;
  maxAge: number;
  levelAMaxAge: number;
  defaultSessionMinutes: number;
  maxDailyXpCap: number;
  starsPerActivity: number;
  allowTransitionAge5To6: boolean;
  reducedMotionDefault: boolean;
  soundEnabledDefault: boolean;
  updatedAt: string;
}

export interface EarlyYearsChildSettings {
  userId: string;
  enabled: boolean;
  preferredLevel: 'auto' | EarlyYearsLevel;
  audioEnabled: boolean;
  musicEnabled: boolean;
  volume: number;
  reducedMotion: boolean;
  dailyUsageMinutesLimit: number;
  breakReminderMinutes: number;
  teacherRecommendedCategories: EarlyYearsCategoryId[];
  updatedBy?: string;
  updatedAt: string;
}

export interface EarlyYearsEligibility {
  eligible: boolean;
  reason: string;
  actualAge: number | null;
  recommendedLevel: EarlyYearsLevel;
  isUnderMinimumAge: boolean;
  isTransitionAge: boolean;
  parentEnabled: boolean;
}

export interface EarlyYearsProgressRecord {
  id: string;
  userId: string;
  activityId: string;
  category: EarlyYearsCategoryId;
  level: EarlyYearsLevel;
  status: 'started' | 'completed';
  attempts: number;
  correctSelections: number;
  incorrectSelections: number;
  skillsPracticed: string[];
  starsEarned: number;
  xpAwarded: number;
  clientEventId?: string;
  completedAt?: string;
  createdAt: string;
}

export interface EarlyYearsRewardItem {
  id: string;
  userId: string;
  rewardType: 'sticker' | 'animal' | 'flower' | 'trophy' | 'badge';
  rewardKey: string;
  rewardName: string;
  rewardEmoji: string;
  earnedAt: string;
}

export interface EarlyYearsSkillIndicator {
  category: EarlyYearsCategoryId;
  label: string;
  activitiesCompleted: number;
  totalAttempts: number;
  whatItDevelops: string;
  offlineSuggestion: string;
}

export interface EarlyYearsDashboardData {
  config: EarlyYearsConfig;
  eligibility: EarlyYearsEligibility;
  settings: EarlyYearsChildSettings;
  availableGames?: EarlyYearsGameRegistryItem[];
  activities: EarlyYearsActivity[];
  completedActivityIds: string[];
  recommendedActivityId: string | null;
  totalStars: number;
  todayXpEarned: number;
  rewards: EarlyYearsRewardItem[];
  skillIndicators: EarlyYearsSkillIndicator[];
  recentProgress: EarlyYearsProgressRecord[];
}
