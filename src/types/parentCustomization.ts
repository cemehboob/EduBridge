export type CustomizationLifecycleStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'published'
  | 'disabled'
  | 'archived';

export interface ParentCustomizationAdminConfig {
  id: string;
  customizationEnabled: boolean;
  aiGenerationEnabled: boolean;
  libraryEnabled: boolean;
  maxObjectsPerActivity: number;
  maxDailyAiGenerationsPerParent: number;
  maxVersionsPerCustomization: number;
  updatedAt: string;
}

export interface ParentCustomizationItem {
  id: string;
  customizationId: string;
  versionNumber: number;
  originalActivityId: string;
  objectName: string;
  objectLabel: string;
  emoji: string;
  imageUrl?: string | null;
  audioText: string;
  category: string;
  matchingPairId?: string | null;
  countingQuantity?: number | null;
  distractors?: Array<{ label: string; emoji: string }>;
  metadata?: Record<string, any>;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ParentActivityCustomization {
  id: string;
  originalActivityId: string;
  originalActivityTitle?: string;
  parentUserId: string;
  targetStudentId: string;
  targetStudentName?: string;
  ageGroup: string;
  name: string;
  description?: string;
  status: CustomizationLifecycleStatus;
  versionNumber: number;
  publishedVersionNumber: number;
  approvedBy?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  items: ParentCustomizationItem[];
  publishedItems?: ParentCustomizationItem[];
}

export interface ParentLibraryItem {
  id: string;
  libraryId: string;
  objectName: string;
  objectLabel: string;
  emoji: string;
  imageUrl?: string | null;
  audioText: string;
  category: string;
  language: string;
  ageSuitability: string;
  metadata?: Record<string, any>;
  displayOrder: number;
  isActive: boolean;
}

export interface ParentContentLibrary {
  id: string;
  parentUserId: string;
  collectionName: string;
  description?: string;
  ageSuitability: string;
  status: 'draft' | 'approved' | 'archived';
  versionNumber: number;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  items: ParentLibraryItem[];
}
