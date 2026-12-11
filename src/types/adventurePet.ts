import type { AgeCohortId, UserRole } from './index';

export type AdventureExperienceId = 'adventure_world' | 'pet_academy';
export type AdventureResourceType = 'wood' | 'stone' | 'seeds' | 'water' | 'energy' | 'coins';
export type AdventureDisabledBehavior = 'hide' | 'maintenance';
export type AdventureViewMode = '2d' | '2.5d' | '3d';

export interface AdventureViewModePolicy {
  enable2d: boolean;
  enable25d: boolean;
  enable3d: boolean;
  defaultMode: AdventureViewMode;
}

export interface AdventureGlobalConfig {
  id: string;
  sectionEnabled: boolean;
  menuVisible: boolean;
  adventureWorldEnabled: boolean;
  petAcademyEnabled: boolean;
  adventureMaintenance: boolean;
  petMaintenance: boolean;
  maintenanceMessage: string;
  disabledBehavior: AdventureDisabledBehavior;
  allowIndividualGrantOverride: boolean;
  availableFrom?: string | null;
  availableUntil?: string | null;
  aiCompanionEnabled: boolean;
  dailyMissionClaimCap: number;
  adventureViewModes: AdventureViewModePolicy;
  petViewModes: AdventureViewModePolicy;
  updatedAt: string;
}

export interface AdventureRolePermission {
  role: UserRole;
  sectionAllowed: boolean;
  adventureWorldAllowed: boolean;
  petAcademyAllowed: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export interface AdventureCohortPermission {
  cohort: AgeCohortId;
  sectionAllowed: boolean;
  adventureWorldAllowed: boolean;
  petAcademyAllowed: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export interface AdventureUserOverride {
  userId: string;
  userName?: string;
  userEmail?: string;
  userRole?: string;
  mode: 'default' | 'grant' | 'restrict' | 'hide_menu' | 'suspend';
  adventureWorldOverride: 'inherit' | 'allow' | 'deny';
  petAcademyOverride: 'inherit' | 'allow' | 'deny';
  reason?: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface AdventurePermissionDecision {
  sectionAllowed: boolean;
  menuVisible: boolean;
  adventureWorldAllowed: boolean;
  petAcademyAllowed: boolean;
  maintenanceMode: boolean;
  reason: string;
  precedenceRule:
    | 'account_status'
    | 'global_disabled'
    | 'maintenance'
    | 'schedule_window'
    | 'user_restriction'
    | 'user_grant'
    | 'role_policy'
    | 'cohort_policy'
    | 'experience_policy';
  cohort: AgeCohortId;
  role: UserRole;
}

export interface AdventureEnvironmentDef {
  id: string;
  code: string;
  name: string;
  description: string;
  themeGradient: string;
  groundColor: string;
  icon: string;
  ageCohorts: AgeCohortId[];
  unlockCostCoins: number;
  requiredLearningCount: number;
  isActive: boolean;
  displayOrder: number;
}

export interface AdventureObjectDef {
  id: string;
  code: string;
  name: string;
  description: string;
  category: 'building' | 'nature' | 'decoration' | 'infrastructure' | 'science';
  icon: string;
  cost: Partial<Record<AdventureResourceType, number>>;
  ageCohorts: AgeCohortId[];
  requiredLearningCount: number;
  isActive: boolean;
}

export interface PlacedWorldObject {
  uid: string;
  objectCode: string;
  x: number; // grid column 0..5
  y: number; // grid row 0..3
  placedAt: string;
}

export interface StudentWorldState {
  userId: string;
  activeEnvironmentCode: string;
  unlockedEnvironments: string[];
  placedObjects: PlacedWorldObject[];
  balances: Record<AdventureResourceType, number>;
  updatedAt: string;
}

export interface PetCatalogueDef {
  id: string;
  code: string;
  name: string;
  species: string;
  icon: string;
  description: string;
  ageCohorts: AgeCohortId[];
  unlockCostCoins: number;
  requiredLearningCount: number;
  isActive: boolean;
}

export interface PetAccessoryDef {
  id: string;
  code: string;
  name: string;
  category: 'accessory' | 'toy' | 'habitat' | 'food';
  icon: string;
  costCoins: number;
  ageCohorts: AgeCohortId[];
  requiredLearningCount: number;
  isActive: boolean;
}

export interface StudentPetRecord {
  id: string;
  userId: string;
  petCode: string;
  nickname: string;
  level: number;
  xp: number;
  happiness: number; // 40..100 (never dies or becomes distressed)
  energy: number;    // 30..100
  cleanliness: number; // 40..100
  equippedAccessories: string[];
  habitatCode: string;
  lastCaredAt: string;
  createdAt: string;
}

export interface AdventureMissionDef {
  id: string;
  code: string;
  title: string;
  description: string;
  missionType: 'daily' | 'weekly' | 'milestone' | 'subject';
  subject: string;
  requiredActivities: number;
  rewardResources: Partial<Record<AdventureResourceType, number>>;
  rewardXp: number;
  ageCohorts: AgeCohortId[];
  isActive: boolean;
}

export interface AdventureAuditLog {
  id: string;
  adminId: string;
  targetType: 'global' | 'role' | 'cohort' | 'user' | 'catalogue' | 'mission';
  targetId: string;
  previousValue: string;
  newValue: string;
  reason?: string;
  createdAt: string;
}

export interface ResourceLedgerEntry {
  id: string;
  txKey: string;
  userId: string;
  direction: 'credit' | 'debit';
  resourceType: AdventureResourceType;
  amount: number;
  balanceAfter: number;
  source: string;
  createdAt: string;
}
