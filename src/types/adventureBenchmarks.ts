import type { AgeCohortId } from './index';
import type { AdventureExperienceId, AdventureResourceType } from './adventurePet';

export type BenchmarkTier = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';

export interface PreviewExperienceConfig {
  experienceId: AdventureExperienceId;
  enabled: boolean;
  durationSec: number; // 3..5 (default 4)
  title: string;
  tagline: string;
  highlights: string[];
  updatedAt: string;
}

export interface StudentPreviewStatus {
  adventureWorldCompleted: boolean;
  petAcademyCompleted: boolean;
  adventureConfig: PreviewExperienceConfig;
  petConfig: PreviewExperienceConfig;
}

export interface ScenarioGuideSection {
  id: string;
  scenarioCode: string;
  experienceId: AdventureExperienceId;
  environmentOrActivityCode: string;
  title: string;
  introduction: string;
  objective: string;
  playingRules: string[];
  stepByStep: string[];
  playingTips: string[];
  controls: string[];
  completionAndRewards: string;
  commonMistakes: string[];
  ageCohorts: AgeCohortId[];
  version: number;
  status: 'draft' | 'published' | 'archived';
  updatedBy?: string;
  updatedAt: string;
}

export interface BenchmarkCriterion {
  key: 'required_objects' | 'object_categories' | 'environment_elements' | 'objectives_completed' | 'creative_arrangement';
  label: string;
  weight: number; // All criteria weights must sum to 100
}

export interface IdealSceneObjectSpec {
  objectCode: string;
  minQty: number;
  suggestedX?: number;
  suggestedY?: number;
  /** Optional explicit grid coordinates for every required instance (e.g., 2 trees on 2 tiles) */
  positions?: Array<{ x: number; y: number }>;
}

export interface AdminIdealScenario {
  id: string;
  scenarioCode: string;
  experienceId: AdventureExperienceId;
  environmentOrActivityCode: string;
  name: string;
  adminDescription: string;
  studentInstructions: string;
  idealSceneSummary: string;
  idealObjects: IdealSceneObjectSpec[];
  requiredCategories: string[];
  minTotalStructures: number;
  minPetLevel?: number;
  minPetHappiness?: number;
  minPetAccessories?: number;
  objectives: string[];
  scoringCriteria: BenchmarkCriterion[];
  qualifyingThresholdPct: number; // Default 50
  tierRewards: Record<Exclude<BenchmarkTier, 'none'>, { resources: Partial<Record<AdventureResourceType, number>>; xp: number }>;
  ageCohorts: AgeCohortId[];
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  version: number;
  status: 'draft' | 'published' | 'disabled';
  updatedAt: string;
}

export interface CriterionEvaluationResult {
  key: string;
  label: string;
  weight: number;
  earnedPct: number;
  earnedPoints: number;
}

export interface ScenarioEvaluationRecord {
  id: string;
  userId: string;
  studentName?: string;
  scenarioCode: string;
  scenarioVersion: number;
  experienceId: AdventureExperienceId;
  environmentOrActivityCode: string;
  achievementScore: number; // 0..100
  tier: BenchmarkTier;
  qualified: boolean;
  criterionResults: CriterionEvaluationResult[];
  actualSnapshot: Record<string, any>;
  rewardResources: Partial<Record<AdventureResourceType, number>>;
  rewardXp: number;
  studentFeedback: string;
  evaluatedAt: string;
}

export interface BenchmarkValidationResult {
  valid: boolean;
  errors: string[];
  hasIdealScene: boolean;
  hasScoring100: boolean;
  hasCompleteGuide: boolean;
}
