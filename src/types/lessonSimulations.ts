export type SimulationDimensionMode = '2d' | '2.5d' | '3d';

export type SimulationStyleId =
  | 'animated_demo'
  | 'classroom_teacher'
  | 'step_by_step_visual'
  | 'scientific_demo'
  | 'story_based'
  | 'interactive_exploration'
  | 'math_visualization'
  | 'process_flow';

export type SimulationVisualType =
  | 'math_pythagoras'
  | 'physics_newton_laws'
  | 'science_water_cycle'
  | 'science_photosynthesis'
  | 'biology_heart'
  | 'language_sentence'
  | 'process_flow';

export type SimulationStatus =
  | 'draft'
  | 'planned'
  | 'ready'
  | 'approved'
  | 'interrupted'
  | 'failed';

export interface SimulationInteractiveVariable {
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface SimulationSceneSpec {
  id: string;
  simulationId: string;
  sceneNumber: number;
  sceneTitle: string;
  learningObjective: string;
  narration: string;
  subtitleText: string;
  visualType: SimulationVisualType;
  visualDescription: string;
  onScreenText: string[];
  mathematicalFormulas: string[];
  keyLabels: string[];
  animationStage: string;
  durationSec: number;
  interactiveVariables: SimulationInteractiveVariable[];
  processingStatus: 'ready' | 'pending' | 'failed';
}

export interface SimulationCheckpointQuestion {
  id: string;
  question: string;
  type: 'mcq' | 'true_false';
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface LessonSimulationRecord {
  id: string;
  sourceLessonId: string;
  sourceLessonVersion: number;
  userId: string;
  userRole: string;
  subject: string;
  topic: string;
  language: string;
  ageCohort: string;
  difficulty: string;
  simulationStyle: SimulationStyleId;
  dimensionMode: SimulationDimensionMode;
  visualType: SimulationVisualType;
  title: string;
  learningObjectives: string[];
  status: SimulationStatus;
  lessonChangedNotice: boolean;
  narrationEnabled: boolean;
  subtitlesEnabled: boolean;
  totalDurationSec: number;
  aiProviderUsed: string;
  aiModelUsed: string;
  scenes: SimulationSceneSpec[];
  checkpoints: SimulationCheckpointQuestion[];
  outputs: SimulationOutputRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface SimulationOutputRecord {
  id: string;
  simulationId: string;
  outputType: 'browser_simulation' | 'mp4_video' | 'webm_video';
  storageProvider: 'browser_local' | 'cloudflare_r2';
  storageReference: string;
  fileFormat: string;
  fileSizeBytes: number;
  durationSec: number;
  resolution: string;
  outputVersion: number;
  status: 'ready' | 'uploading' | 'interrupted' | 'failed';
  createdAt: string;
}

export interface SimulationAdminSettings {
  enabled: boolean;
  studentPortalEnabled: boolean;
  teacherPortalEnabled: boolean;
  browserRenderingEnabled: boolean;
  mp4ExportEnabled: boolean;
  assessmentsEnabled: boolean;
  maxSceneCount: number;
  maxDurationMinutes: number;
  maxDurationSec: number;
  defaultResolution: '1280x720' | '960x540';
  enabledDimensions: SimulationDimensionMode[];
  defaultDimension: SimulationDimensionMode;
  enabledStyles: SimulationStyleId[];
  r2StorageEnabled: boolean;
  r2StorageCeilingGb: number;
  r2RetentionDays: number;
}

export interface SimulationMonitoringSummary {
  totalSimulations: number;
  completedSimulations: number;
  failedSimulations: number;
  videoExports: number;
  totalExportBytes: number;
  r2UsedGb: number;
  r2CeilingGb: number;
  bySubject: Array<{ subject: string; count: number }>;
  byLanguage: Array<{ language: string; count: number }>;
}
