import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import { invokeFreeAiFromRegistry } from './aiModelRegistryService';
import { getLessonById } from './multilingualLessonService';
import type {
  LessonSimulationRecord,
  SimulationAdminSettings,
  SimulationCheckpointQuestion,
  SimulationDimensionMode,
  SimulationMonitoringSummary,
  SimulationOutputRecord,
  SimulationSceneSpec,
  SimulationStyleId,
  SimulationVisualType
} from '../src/types/lessonSimulations';

export const SIMULATION_DIMENSIONS_CATALOG: Array<{
  id: SimulationDimensionMode;
  label: string;
  badge: string;
  description: string;
}> = [
  { id: '2d', label: '2D Flat Educational Diagram', badge: '2D', description: 'Crisp orthographic vector visuals with clean labels and fast rendering on every device.' },
  { id: '2.5d', label: '2.5D Isometric Depth View', badge: '2.5D', description: 'Layered isometric perspective with extruded blocks, depth shadows, and rich visual hierarchy.' },
  { id: '3d', label: '3D Interactive Perspective Stage', badge: '3D', description: 'Simulated 3D perspective geometry with volumetric lighting, specular highlights, and interactive camera angle.' }
];

export const SIMULATION_STYLES_CATALOG: Array<{
  id: SimulationStyleId;
  label: string;
  description: string;
}> = [
  { id: 'animated_demo', label: 'Animated Educational Demonstration', description: 'Dynamic visual demonstration of concepts and processes.' },
  { id: 'classroom_teacher', label: 'Classroom Teacher Explanation', description: 'Guided blackboard & step-by-step teacher narration.' },
  { id: 'step_by_step_visual', label: 'Step-by-Step Visual Explanation', description: 'Sequential visual breakdown from fundamentals to mastery.' },
  { id: 'scientific_demo', label: 'Scientific Demonstration', description: 'Animated physical, chemical, or biological systems.' },
  { id: 'story_based', label: 'Story-Based Educational Simulation', description: 'Real-world scenario walkthrough for deeper intuition.' },
  { id: 'interactive_exploration', label: 'Interactive Concept Exploration', description: 'Adjustable variables so students experiment safely.' },
  { id: 'math_visualization', label: 'Mathematical Visualization', description: 'Animated geometry, areas, equations, and proofs.' },
  { id: 'process_flow', label: 'Process and Flow Simulation', description: 'Animated stages, algorithms, timelines, and cause-effect.' }
];

export const DEFAULT_SIMULATION_SETTINGS: SimulationAdminSettings = {
  enabled: true,
  studentPortalEnabled: true,
  teacherPortalEnabled: true,
  browserRenderingEnabled: true,
  mp4ExportEnabled: true,
  assessmentsEnabled: true,
  maxSceneCount: 8,
  maxDurationMinutes: 3,
  maxDurationSec: 180,
  defaultResolution: '960x540',
  enabledDimensions: ['2d', '2.5d', '3d'],
  defaultDimension: '2.5d',
  enabledStyles: SIMULATION_STYLES_CATALOG.map((s) => s.id),
  r2StorageEnabled: false, // Disabled by default until Admin verifies free tier & billing safeguards
  r2StorageCeilingGb: 8,
  r2RetentionDays: 90
};

let simTablesReady = false;
const simGenLocks = new Set<string>();

let memSimSettings: SimulationAdminSettings = { ...DEFAULT_SIMULATION_SETTINGS };
const memSimulations = new Map<string, LessonSimulationRecord>();
const memOutputs = new Map<string, SimulationOutputRecord[]>();

function useLiveDb(): boolean {
  return process.env.MLC_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function inferVisualType(subject: string, topic: string): SimulationVisualType {
  const s = `${subject} ${topic}`.toLowerCase();
  if (s.includes('pythagor') || s.includes('triangle') || s.includes('geometry') || s.includes('مثلث') || s.includes('فیثاغورث')) {
    return 'math_pythagoras';
  }
  if (s.includes('newton') || s.includes('laws of motion') || s.includes('inertia') || s.includes('f = ma') || s.includes('force and motion') || s.includes('نیوٹن') || s.includes('قوانين نيوتن')) {
    return 'physics_newton_laws';
  }
  if (s.includes('water cycle') || s.includes('evaporat') || s.includes('precipit') || s.includes('آبی چکر') || s.includes('دورة المياه')) {
    return 'science_water_cycle';
  }
  if (s.includes('photosynth') || s.includes('chlorophyll') || s.includes('ضیائی تالیف') || s.includes('التمثيل الضوئي')) {
    return 'science_photosynthesis';
  }
  if (s.includes('heart') || s.includes('blood') || s.includes('circulat') || s.includes('قلب') || s.includes('دل')) {
    return 'biology_heart';
  }
  if (
    s.includes('sentence') ||
    s.includes('grammar') ||
    s.includes('tense') ||
    s.includes('verb') ||
    s.includes('noun') ||
    s.includes('اسم') ||
    s.includes('فعل') ||
    s.includes('جملہ') ||
    s.includes('جملة') ||
    subject.toLowerCase() === 'english' ||
    subject.toLowerCase() === 'urdu' ||
    subject.toLowerCase() === 'arabic'
  ) {
    return 'language_sentence';
  }
  return 'process_flow';
}

export function recommendSimulationStyle(subject: string, topic: string): SimulationStyleId {
  const vt = inferVisualType(subject, topic);
  if (vt === 'math_pythagoras') return 'math_visualization';
  if (vt === 'physics_newton_laws' || vt === 'science_water_cycle' || vt === 'science_photosynthesis' || vt === 'biology_heart') return 'scientific_demo';
  if (vt === 'language_sentence') return 'classroom_teacher';
  return 'process_flow';
}

export async function ensureSimulationTables(): Promise<void> {
  if (simTablesReady || !useLiveDb()) {
    simTablesReady = true;
    return;
  }
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_settings (
      id VARCHAR(64) PRIMARY KEY,
      config_json LONGTEXT NOT NULL,
      updated_by VARCHAR(128) DEFAULT 'system',
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_lesson_simulations (
      id VARCHAR(64) PRIMARY KEY,
      source_lesson_id VARCHAR(64) NOT NULL,
      source_lesson_version INT NOT NULL DEFAULT 1,
      user_id VARCHAR(128) NOT NULL,
      user_role VARCHAR(32) NOT NULL DEFAULT 'student',
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      language VARCHAR(16) NOT NULL DEFAULT 'en',
      age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
      difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
      simulation_style VARCHAR(64) NOT NULL DEFAULT 'animated_demo',
      dimension_mode VARCHAR(16) NOT NULL DEFAULT '2.5d',
      visual_type VARCHAR(64) NOT NULL DEFAULT 'process_flow',
      title VARCHAR(255) NOT NULL,
      learning_objectives_json LONGTEXT,
      checkpoints_json LONGTEXT,
      status VARCHAR(32) NOT NULL DEFAULT 'ready',
      narration_enabled TINYINT(1) NOT NULL DEFAULT 1,
      subtitles_enabled TINYINT(1) NOT NULL DEFAULT 1,
      total_duration_sec INT NOT NULL DEFAULT 60,
      ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
      ai_model_used VARCHAR(128) NOT NULL DEFAULT 'deterministic-free',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_mlc_sim_lesson (source_lesson_id, source_lesson_version),
      INDEX idx_mlc_sim_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_scenes (
      id VARCHAR(64) PRIMARY KEY,
      simulation_id VARCHAR(64) NOT NULL,
      scene_number INT NOT NULL,
      scene_title VARCHAR(255) NOT NULL,
      learning_objective TEXT,
      narration LONGTEXT NOT NULL,
      subtitle_text LONGTEXT NOT NULL,
      visual_type VARCHAR(64) NOT NULL DEFAULT 'process_flow',
      visual_config_json LONGTEXT NOT NULL,
      animation_config_json LONGTEXT NOT NULL,
      interactive_config_json LONGTEXT,
      duration_sec INT NOT NULL DEFAULT 12,
      processing_status VARCHAR(32) NOT NULL DEFAULT 'ready',
      INDEX idx_mlc_scene_sim (simulation_id, scene_number)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_outputs (
      id VARCHAR(64) PRIMARY KEY,
      simulation_id VARCHAR(64) NOT NULL,
      output_type VARCHAR(32) NOT NULL DEFAULT 'browser_simulation',
      storage_provider VARCHAR(32) NOT NULL DEFAULT 'browser_local',
      storage_reference VARCHAR(512) NOT NULL,
      file_format VARCHAR(32) NOT NULL DEFAULT 'interactive_json',
      file_size_bytes BIGINT NOT NULL DEFAULT 0,
      duration_sec INT NOT NULL DEFAULT 0,
      resolution VARCHAR(32) NOT NULL DEFAULT '960x540',
      output_version INT NOT NULL DEFAULT 1,
      status VARCHAR(32) NOT NULL DEFAULT 'ready',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_mlc_out_sim (simulation_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_usage (
      id VARCHAR(64) PRIMARY KEY,
      simulation_id VARCHAR(64) NOT NULL,
      source_lesson_id VARCHAR(64) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      ai_provider VARCHAR(64) NOT NULL,
      model_name VARCHAR(128) NOT NULL,
      operation VARCHAR(64) NOT NULL,
      tokens_used INT NOT NULL DEFAULT 0,
      render_duration_ms INT NOT NULL DEFAULT 0,
      status VARCHAR(32) NOT NULL DEFAULT 'success',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_settings (
      id VARCHAR(64) PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_by VARCHAR(128) DEFAULT 'system',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_lesson_simulations (
      id VARCHAR(64) PRIMARY KEY,
      source_lesson_id VARCHAR(64) NOT NULL,
      source_lesson_version INTEGER NOT NULL DEFAULT 1,
      user_id VARCHAR(128) NOT NULL,
      user_role VARCHAR(32) NOT NULL DEFAULT 'student',
      subject VARCHAR(100) NOT NULL,
      topic VARCHAR(255) NOT NULL,
      language VARCHAR(16) NOT NULL DEFAULT 'en',
      age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
      difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
      simulation_style VARCHAR(64) NOT NULL DEFAULT 'animated_demo',
      dimension_mode VARCHAR(16) NOT NULL DEFAULT '2.5d',
      visual_type VARCHAR(64) NOT NULL DEFAULT 'process_flow',
      title VARCHAR(255) NOT NULL,
      learning_objectives_json TEXT,
      checkpoints_json TEXT,
      status VARCHAR(32) NOT NULL DEFAULT 'ready',
      narration_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      subtitles_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      total_duration_sec INTEGER NOT NULL DEFAULT 60,
      ai_provider_used VARCHAR(64) NOT NULL DEFAULT 'free_ai',
      ai_model_used VARCHAR(128) NOT NULL DEFAULT 'deterministic-free',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_scenes (
      id VARCHAR(64) PRIMARY KEY,
      simulation_id VARCHAR(64) NOT NULL,
      scene_number INTEGER NOT NULL,
      scene_title VARCHAR(255) NOT NULL,
      learning_objective TEXT,
      narration TEXT NOT NULL,
      subtitle_text TEXT NOT NULL,
      visual_type VARCHAR(64) NOT NULL DEFAULT 'process_flow',
      visual_config_json TEXT NOT NULL,
      animation_config_json TEXT NOT NULL,
      interactive_config_json TEXT,
      duration_sec INTEGER NOT NULL DEFAULT 12,
      processing_status VARCHAR(32) NOT NULL DEFAULT 'ready'
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_outputs (
      id VARCHAR(64) PRIMARY KEY,
      simulation_id VARCHAR(64) NOT NULL,
      output_type VARCHAR(32) NOT NULL DEFAULT 'browser_simulation',
      storage_provider VARCHAR(32) NOT NULL DEFAULT 'browser_local',
      storage_reference VARCHAR(512) NOT NULL,
      file_format VARCHAR(32) NOT NULL DEFAULT 'interactive_json',
      file_size_bytes BIGINT NOT NULL DEFAULT 0,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      resolution VARCHAR(32) NOT NULL DEFAULT '960x540',
      output_version INTEGER NOT NULL DEFAULT 1,
      status VARCHAR(32) NOT NULL DEFAULT 'ready',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_simulation_usage (
      id VARCHAR(64) PRIMARY KEY,
      simulation_id VARCHAR(64) NOT NULL,
      source_lesson_id VARCHAR(64) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      ai_provider VARCHAR(64) NOT NULL,
      model_name VARCHAR(128) NOT NULL,
      operation VARCHAR(64) NOT NULL,
      tokens_used INTEGER NOT NULL DEFAULT 0,
      render_duration_ms INTEGER NOT NULL DEFAULT 0,
      status VARCHAR(32) NOT NULL DEFAULT 'success',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }

  // Safe auto-migration for existing tables missing dimension_mode
  try {
    await sql`ALTER TABLE mlc_lesson_simulations ADD COLUMN dimension_mode VARCHAR(16) NOT NULL DEFAULT '2.5d'`;
  } catch {
    // Column already exists
  }

  const existing = await sql`SELECT id FROM mlc_simulation_settings WHERE id = 'default' LIMIT 1`;
  if (!existing || existing.length === 0) {
    await sql`INSERT INTO mlc_simulation_settings (id, config_json, updated_by) VALUES ('default', ${JSON.stringify(DEFAULT_SIMULATION_SETTINGS)}, 'system')`;
  }
  simTablesReady = true;
}

export async function getSimulationSettings(): Promise<SimulationAdminSettings> {
  await ensureSimulationTables();
  if (!useLiveDb()) return { ...memSimSettings };
  try {
    const sql = getSql();
    const rows = await sql`SELECT config_json FROM mlc_simulation_settings WHERE id = 'default' LIMIT 1`;
    if (rows?.[0]?.config_json) {
      const merged = { ...DEFAULT_SIMULATION_SETTINGS, ...JSON.parse(rows[0].config_json) };
      const mins = Math.max(1, Math.min(15, Number(merged.maxDurationMinutes ?? Math.round((merged.maxDurationSec || 180) / 60)) || 3));
      const validDims: SimulationDimensionMode[] = Array.isArray(merged.enabledDimensions)
        ? (merged.enabledDimensions.filter((d: any) => d === '2d' || d === '2.5d' || d === '3d') as SimulationDimensionMode[])
        : ['2d', '2.5d', '3d'];
      const enabledDimensions: SimulationDimensionMode[] = validDims.length > 0 ? validDims : ['2d'];
      const defaultDimension: SimulationDimensionMode = enabledDimensions.includes(merged.defaultDimension)
        ? merged.defaultDimension
        : enabledDimensions[0];
      return {
        ...merged,
        maxDurationMinutes: mins,
        maxDurationSec: mins * 60,
        enabledDimensions,
        defaultDimension
      };
    }
  } catch {}
  return { ...DEFAULT_SIMULATION_SETTINGS };
}

export async function updateSimulationSettings(
  patch: Partial<SimulationAdminSettings>,
  actorId: string
): Promise<SimulationAdminSettings> {
  await ensureSimulationTables();
  const current = await getSimulationSettings();
  const rawMinutes =
    patch.maxDurationMinutes !== undefined
      ? Number(patch.maxDurationMinutes)
      : patch.maxDurationSec !== undefined
        ? Math.round(Number(patch.maxDurationSec) / 60)
        : current.maxDurationMinutes;
  const maxDurationMinutes = Math.max(1, Math.min(15, Number.isFinite(rawMinutes) && rawMinutes > 0 ? Math.round(rawMinutes) : 3));
  const rawDims = Array.isArray(patch.enabledDimensions) ? patch.enabledDimensions : current.enabledDimensions;
  const filteredDims = (rawDims || []).filter((d): d is SimulationDimensionMode => d === '2d' || d === '2.5d' || d === '3d');
  const enabledDimensions: SimulationDimensionMode[] = filteredDims.length > 0 ? filteredDims : ['2d'];
  const requestedDefault = patch.defaultDimension ?? current.defaultDimension;
  const defaultDimension: SimulationDimensionMode = enabledDimensions.includes(requestedDefault)
    ? requestedDefault
    : enabledDimensions[0];
  const next: SimulationAdminSettings = {
    ...current,
    ...patch,
    maxDurationMinutes,
    maxDurationSec: maxDurationMinutes * 60,
    enabledDimensions,
    defaultDimension,
    r2StorageCeilingGb: Math.min(9.5, Math.max(1, Number(patch.r2StorageCeilingGb ?? current.r2StorageCeilingGb ?? 8)))
  };
  if (!useLiveDb()) {
    memSimSettings = next;
    return next;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`
      INSERT INTO mlc_simulation_settings (id, config_json, updated_by)
      VALUES ('default', ${JSON.stringify(next)}, ${actorId})
      ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)
    `;
  } else {
    await sql`
      INSERT INTO mlc_simulation_settings (id, config_json, updated_by)
      VALUES ('default', ${JSON.stringify(next)}, ${actorId})
      ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json, updated_by = EXCLUDED.updated_by, updated_at = NOW()
    `;
  }
  return next;
}

/**
 * Deterministic subject-specific educational simulation director blueprints.
 * Guarantees accurate visuals, interactive sliders, and multilingual RTL support
 * even when free external AI providers are offline or rate-limited.
 */
function buildSubjectSimulationBlueprint(params: {
  simulationId: string;
  subject: string;
  topic: string;
  language: string;
  visualType: SimulationVisualType;
  lessonTitle: string;
  lessonMainExplanation?: string;
  lessonSummary: string;
  lessonSteps: string[];
  lessonExamples?: string[];
  lessonVocabulary?: Array<{ term: string; meaning: string }>;
}): { scenes: SimulationSceneSpec[]; checkpoints: SimulationCheckpointQuestion[] } {
  const {
    simulationId,
    subject,
    topic,
    language,
    visualType,
    lessonTitle,
    lessonMainExplanation = '',
    lessonSummary,
    lessonSteps,
    lessonExamples = [],
    lessonVocabulary = []
  } = params;
  const isUr = language === 'ur';
  const isAr = language === 'ar';

  if (visualType === 'math_pythagoras') {
    const vars = [
      { key: 'sideA', label: isUr ? 'عمود (a)' : isAr ? 'الضلع (a)' : 'Side a (height)', unit: 'u', min: 2, max: 8, step: 1, defaultValue: 3 },
      { key: 'sideB', label: isUr ? 'قاعدہ (b)' : isAr ? 'الضلع (b)' : 'Side b (base)', unit: 'u', min: 2, max: 8, step: 1, defaultValue: 4 }
    ];
    return {
      scenes: [
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 1,
          sceneTitle: isUr ? 'قائمہ زاویہ مثلث کا تعارف' : isAr ? 'مقدمة المثلث قائم الزاوية' : 'Right-Angled Triangle Foundation',
          learningObjective: 'Identify the two legs (a, b) and the hypotenuse (c) opposite the 90° angle.',
          narration: isUr
            ? 'قائمہ زاویہ مثلث میں نوے درجے کے سامنے والا سب سے لمبا ضلع وتر (c) کہلاتا ہے۔'
            : isAr
              ? 'في المثلث قائم الزاوية، الضلع المقابل للزاوية القائمة هو الوتر (c).'
              : 'In every right-angled triangle, the longest side opposite the 90-degree angle is called the hypotenuse (c).',
          subtitleText: isUr ? 'وتر (c) ہمیشہ 90° زاویے کے سامنے ہوتا ہے۔' : isAr ? 'الوتر (c) يقابل الزاوية القائمة 90°.' : 'Hypotenuse (c) is always opposite the 90° right angle.',
          visualType,
          visualDescription: 'Animated right-angled triangle highlighting sides a, b, and hypotenuse c with 90° square marker.',
          onScreenText: ['a = 3', 'b = 4', '∠ = 90°'],
          mathematicalFormulas: ['a² + b² = c²'],
          keyLabels: ['Leg a', 'Leg b', 'Hypotenuse c', '90°'],
          animationStage: 'triangle_intro',
          durationSec: 12,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 2,
          sceneTitle: isUr ? 'اضلاع پر مربعات کی تعمیر' : isAr ? 'بناء المربعات على الأضلاع' : 'Constructing Squares on Each Side',
          learningObjective: 'Visualize area a² on leg a and area b² on leg b.',
          narration: isUr
            ? 'اب ضلع a پر a² اور ضلع b پر b² کے مربعات بناتے ہیں۔ مثال کے طور پر 3² = 9 اور 4² = 16۔'
            : isAr
              ? 'نبني مربعاً مساحته a² على الضلع a ومربعاً مساحته b² على الضلع b.'
              : 'Now watch squares grow on each leg: side a forms area a-squared (9), and side b forms area b-squared (16).',
          subtitleText: isUr ? 'a² = 9 اور b² = 16 — دونوں کا مجموعہ 25 ہے۔' : isAr ? 'a² + b² = 9 + 16 = 25.' : 'a² = 9 and b² = 16; together their areas equal 25.',
          visualType,
          visualDescription: 'Animated geometric squares expanding outward from leg a and leg b with unit grids.',
          onScreenText: ['a² = 9', 'b² = 16', 'a² + b² = 25'],
          mathematicalFormulas: ['3² + 4² = 9 + 16 = 25'],
          keyLabels: ['Area a²', 'Area b²'],
          animationStage: 'squares_ab',
          durationSec: 14,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 3,
          sceneTitle: isUr ? 'رقبوں کا توازن: a² + b² = c²' : isAr ? 'تساوي المساحات: a² + b² = c²' : 'Area Proof & Interactive Exploration',
          learningObjective: 'Verify that area a² + area b² exactly equals area c² for any legs a and b.',
          narration: isUr
            ? 'دونوں چھوٹے مربعات کا کل رقبہ بالکل وتر پر بنے بڑے مربع c² کے برابر ہوتا ہے۔ سلائیڈر بدل کر خود تجربہ کریں!'
            : isAr
              ? 'مجموع مساحتي المربعين الصغيرين يساوي تماماً مساحة المربع الكبير c².'
              : 'The two smaller squares combine to match the hypotenuse square c-squared exactly. Drag the sliders below to test any right triangle!',
          subtitleText: isUr ? 'a² + b² = c² — سلائیڈر سے نئی قدریں آزمائیں!' : isAr ? 'جرّب تغيير قيم a و b بالمؤشر.' : 'a² + b² = c² — Adjust sliders to test live triangles!',
          visualType,
          visualDescription: 'Full Pythagoras area equivalence with live hypotenuse square c² and dynamic formula readout.',
          onScreenText: ['c = √(a² + b²)', 'c = 5'],
          mathematicalFormulas: ['a² + b² = c²', 'c = √(a² + b²)'],
          keyLabels: ['Area a²', 'Area b²', 'Area c² = a² + b²'],
          animationStage: 'area_proof',
          durationSec: 16,
          interactiveVariables: vars,
          processingStatus: 'ready'
        }
      ],
      checkpoints: [
        {
          id: 'cp_pyth_1',
          question: isUr ? 'اگر a = 3 اور b = 4 ہو تو وتر c کی لمبائی کیا ہوگی؟' : 'If a right triangle has legs a = 3 and b = 4, what is the hypotenuse c?',
          type: 'mcq',
          options: ['5', '7', '12', '25'],
          correctAnswer: '5',
          explanation: '3² + 4² = 9 + 16 = 25, and √25 = 5.'
        },
        {
          id: 'cp_pyth_2',
          question: isUr ? 'قائمہ زاویہ مثلث میں وتر کس زاویے کے سامنے ہوتا ہے؟' : 'Which angle is the hypotenuse always opposite to?',
          type: 'mcq',
          options: ['90° right angle', '45° acute angle', '180° straight angle', '30° angle'],
          correctAnswer: '90° right angle',
          explanation: 'The hypotenuse is always the longest side directly opposite the 90° right angle.'
        },
        {
          id: 'cp_pyth_3',
          question: 'True or False: In Pythagoras’ theorem, the sum of the two smaller square areas equals the largest square area.',
          type: 'true_false',
          options: ['True', 'False'],
          correctAnswer: 'True',
          explanation: 'Geometrically, Area(a²) + Area(b²) = Area(c²).'
        }
      ]
    };
  }

  if (visualType === 'physics_newton_laws') {
    const vars = [
      {
        key: 'appliedForce',
        label: isUr ? 'لگائی گئی قوت F (نیوٹن)' : isAr ? 'القوة المؤثرة F (نيوتن)' : 'Applied Force F',
        unit: 'N',
        min: 0,
        max: 40,
        step: 2,
        defaultValue: 12
      },
      {
        key: 'objectMass',
        label: isUr ? 'جسم کی کمیت m (کلوگرام)' : isAr ? 'كتلة الجسم m (كغ)' : 'Object Mass m',
        unit: 'kg',
        min: 1,
        max: 10,
        step: 1,
        defaultValue: 3
      }
    ];
    return {
      scenes: [
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 1,
          sceneTitle: isUr
            ? 'نیوٹن کا پہلا قانون: قانونِ جمود (Law of Inertia)'
            : isAr
              ? 'القانون الأول لنيوتن: القصور الذاتي (Inertia)'
              : "Newton's First Law: Law of Inertia",
          learningObjective:
            'Observe that an object at rest stays at rest and a moving object keeps constant velocity when net force is 0 N.',
          narration: isUr
            ? 'نیوٹن کے پہلے قانون کو قانونِ جمود کہا جاتا ہے۔ اسکرین پر دیکھیں: جب گاڑی پر کوئی بیرونی قوت عمل نہیں کر رہی یعنی خالص قوت صفر نیوٹن ہے، تو رکی ہوئی گاڑی رکی رہتی ہے اور چلتی ہوئی گاڑی سیدھے راستے پر یکساں رفتار سے چلتی رہتی ہے۔'
            : isAr
              ? 'يُعرف القانون الأول لنيوتن بقانون القصور الذاتي. عندما تكون القوة المحصلة صفراً نيوتن، يبقى الجسم الساكن ساكناً ويستمر الجسم المتحرك بسرعة ثابتة في خط مستقيم.'
              : "Newton's First Law is the Law of Inertia. Watch the physics cart on the track: when the net force is zero Newtons, an object at rest stays at rest, and a moving object keeps gliding at a steady speed in a straight line until an unbalanced force acts on it.",
          subtitleText: isUr
            ? 'پہلا قانون (جمود): اگر خالص قوت صفر ہو تو جسم اپنی سکون یا حرکت کی حالت برقرار رکھتا ہے۔'
            : isAr
              ? 'القانون الأول: عند تساوي القوى (F = 0) لا تتغير حالة السكون أو الحركة.'
              : '1st Law (Inertia): When Net Force = 0 N, objects stay at rest or keep constant velocity.',
          visualType,
          visualDescription: 'Physics cart on a low-friction track demonstrating balanced forces (F_net = 0) and inertia.',
          onScreenText: ['1st Law: Law of Inertia', 'If F_net = 0 N → Velocity stays constant'],
          mathematicalFormulas: ['F_net = 0 N  ⇒  a = 0 m/s²'],
          keyLabels: ['Inertia', 'Balanced Forces', 'Constant Velocity'],
          animationStage: 'newton_law_1',
          durationSec: 15,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 2,
          sceneTitle: isUr
            ? 'نیوٹن کا دوسرا قانون: قوت، کمیت اور اسراع (F = m × a)'
            : isAr
              ? 'القانون الثاني لنيوتن: القوة والكتلة والتسارع (F = m × a)'
              : "Newton's Second Law: Force, Mass & Acceleration (F = m × a)",
          learningObjective:
            'Experiment with Force (N) and Mass (kg) sliders to observe live acceleration changes via a = F / m.',
          narration: isUr
            ? 'نیوٹن کے دوسرے قانون کے مطابق قوت کمیت اور اسراع کے حاصلِ ضرب کے برابر ہوتی ہے: ایف برابر ایم ضرب اے۔ نیچے موجود قوت اور کمیت کے سلائیڈرز کو بدلیں: قوت بڑھانے سے گاڑی زیادہ تیزی سے اسراع پکڑتی ہے، جبکہ کمیت بڑھانے سے اسراع کم ہو جاتا ہے۔'
            : isAr
              ? 'ينص القانون الثاني لنيوتن على أن القوة تساوي الكتلة مضروبة في التسارع: F = m × a. حرّك شريط القوة والكتلة في الأسفل لتشاهد كيف يزداد التسارع بزيادة القوة ويقل بزيادة الكتلة.'
              : "Newton's Second Law connects Force, Mass, and Acceleration with the equation F equals m times a. Try moving the Force and Mass sliders below! Increasing the pushing force accelerates the cart faster, while adding more mass slows its acceleration down because a equals F divided by m.",
          subtitleText: isUr
            ? 'دوسرا قانون: F = m × a (یا a = F / m) — زیادہ قوت = زیادہ اسراع، زیادہ کمیت = کم اسراع۔'
            : isAr
              ? 'القانون الثاني: F = m × a — زيادة القوة تزيد التسارع وزيادة الكتلة تقلله.'
              : '2nd Law: F = m × a (a = F ÷ m). Adjust Force (N) and Mass (kg) live!',
          visualType,
          visualDescription: 'Live animated cart with force vector arrow, mass blocks, and real-time a = F/m speedometer.',
          onScreenText: ['2nd Law: F = m × a', 'Live Acceleration: a = F ÷ m'],
          mathematicalFormulas: ['F = m × a', 'a = F / m'],
          keyLabels: ['Applied Force (N)', 'Mass (kg)', 'Acceleration (m/s²)'],
          animationStage: 'newton_law_2',
          durationSec: 18,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 3,
          sceneTitle: isUr
            ? 'نیوٹن کا تیسرا قانون: عمل اور مساوی مخالف ردِعمل'
            : isAr
              ? 'القانون الثالث لنيوتن: الفعل ورد الفعل'
              : "Newton's Third Law: Action & Equal Opposite Reaction",
          learningObjective:
            'Visualize equal-magnitude, opposite-direction force vectors in a rocket launch.',
          narration: isUr
            ? 'نیوٹن کا تیسرا قانون کہتا ہے کہ ہر عمل کا مساوی مگر مخالف سمت میں ردِعمل ہوتا ہے۔ راکٹ کی حرکت دیکھیں: انجن گرم گیسوں کو نیچے کی طرف دھکیلتا ہے جو عمل ہے، اور بدلے میں گیسیں اتنی ہی قوت سے راکٹ کو اوپر خلا کی طرف دھکیلتی ہیں جو ردِعمل ہے۔'
            : isAr
              ? 'ينص القانون الثالث لنيوتن على أن لكل فعل رد فعل مساوٍ له في المقدار ومعاكس له في الاتجاه. يدفع الصاروخ الغازات لأسفل (الفعل)، فتدفع الغازات الصاروخ للأعلى بنفس القوة (رد الفعل).'
              : "Newton's Third Law states that for every action, there is an equal and opposite reaction. Watch the rocket launch: the engine pushes hot exhaust gases downward as the action force, and the gases simultaneously push the rocket upward with an equal and opposite reaction thrust.",
          subtitleText: isUr
            ? 'تیسرا قانون: راکٹ گیس کو نیچے دھکیلتا ہے (عمل) ← گیس راکٹ کو اوپر دھکیلتی ہے (ردِعمل)۔'
            : isAr
              ? 'القانون الثالث: دفع الغازات لأسفل (فعل) يقابله اندفاع الصاروخ لأعلى (رد فعل).'
              : '3rd Law: Exhaust pushes DOWN (Action) ⇄ Thrust lifts Rocket UP (Reaction).',
          visualType,
          visualDescription: 'Animated rocket launch showing opposing red Action and cyan Reaction force vectors.',
          onScreenText: ['3rd Law: F_action = -F_reaction', 'Equal Magnitude · Opposite Direction'],
          mathematicalFormulas: ['F_AB = −F_BA'],
          keyLabels: ['Action Force ↓', 'Reaction Thrust ↑', 'Two Different Objects'],
          animationStage: 'newton_law_3',
          durationSec: 16,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 4,
          sceneTitle: isUr
            ? 'خلاصہ: تینوں قوانینِ حرکت کا ایک ساتھ جائزہ'
            : isAr
              ? 'ملخص: القوانين الثلاثة للحركة معاً'
              : "Summary: Applying All Three Newton's Laws Together",
          learningObjective:
            'Synthesize Inertia, F = m × a, and Action–Reaction to explain real-world motion.',
          narration: isUr
            ? 'آئیے تینوں قوانین کا خلاصہ کریں: پہلا قانون جمود بتاتا ہے، دوسرا قانون ایف برابر ایم اے سے اسراع ناپتا ہے، اور تیسرا قانون عمل اور ردِعمل کے جوڑے بیان کرتا ہے۔ اب نیچے دیے گئے کوئز سے اپنی سمجھ کی جانچ کریں!'
            : isAr
              ? 'لنلخص القوانين الثلاثة: القانون الأول يفسر القصور الذاتي، والثاني يحسب التسارع عبر F = m × a، والثالث يوضح أزواج الفعل ورد الفعل. اختبر فهمك الآن في الأسئلة بالأسفل!'
              : "Let's recap all three laws together: Law 1 explains inertia when forces are balanced, Law 2 calculates acceleration using F equals m times a, and Law 3 explains action and reaction pairs. Test your mastery with the checkpoint quiz below!",
          subtitleText: isUr
            ? 'خلاصہ: پہلا (جمود) · دوسرا (F = ma) · تیسرا (عمل اور ردِعمل)۔'
            : isAr
              ? 'الملخص: 1- القصور الذاتي · 2- F = ma · 3- الفعل ورد الفعل.'
              : 'Recap: Law 1 (Inertia) • Law 2 (F = m × a) • Law 3 (Action ⇄ Reaction).',
          visualType,
          visualDescription: 'Unified summary dashboard comparing all three laws of motion with live force-mass readout.',
          onScreenText: ['1st: Inertia', '2nd: F = m × a', '3rd: Action = −Reaction'],
          mathematicalFormulas: ['F = m × a', 'F_AB = −F_BA'],
          keyLabels: ['1st Law: Inertia', '2nd Law: F = ma', '3rd Law: Action–Reaction'],
          animationStage: 'newton_summary',
          durationSec: 14,
          interactiveVariables: vars,
          processingStatus: 'ready'
        }
      ],
      checkpoints: [
        {
          id: 'cp_nw_1',
          question: 'Which Newton Law explains why passengers move forward when a car stops suddenly?',
          type: 'mcq',
          options: ['1st Law (Law of Inertia)', '2nd Law (F = m × a)', '3rd Law (Action–Reaction)', 'Law of Refraction'],
          correctAnswer: '1st Law (Law of Inertia)',
          explanation: "By Newton's 1st Law, objects in motion tend to keep moving forward until an unbalanced force stops them."
        },
        {
          id: 'cp_nw_2',
          question: 'If a net force of 20 N pushes a 4 kg cart, what is its acceleration (a = F / m)?',
          type: 'mcq',
          options: ['5 m/s²', '80 m/s²', '16 m/s²', '24 m/s²'],
          correctAnswer: '5 m/s²',
          explanation: "Using Newton's 2nd Law, a = F / m = 20 N ÷ 4 kg = 5 m/s²."
        },
        {
          id: 'cp_nw_3',
          question: 'A rocket pushes exhaust gas downward and rises upward. Which law is this?',
          type: 'mcq',
          options: ['3rd Law (Action–Reaction)', '1st Law only', '2nd Law only', "Boyle's Law"],
          correctAnswer: '3rd Law (Action–Reaction)',
          explanation: 'Every action force (exhaust downward) produces an equal and opposite reaction force (rocket upward).'
        }
      ]
    };
  }

  if (visualType === 'science_water_cycle') {
    const vars = [
      { key: 'sunHeat', label: isUr ? 'سورج کی حرارت' : isAr ? 'حرارة الشمس' : 'Sunlight / Temperature', unit: '°C', min: 15, max: 45, step: 5, defaultValue: 30 }
    ];
    return {
      scenes: [
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 1,
          sceneTitle: isUr ? 'مرحلہ 1: عملِ تبخیر (Evaporation)' : isAr ? 'المرحلة 1: التبخر' : 'Stage 1: Evaporation',
          learningObjective: 'Observe how solar heat turns liquid surface water into rising water vapor.',
          narration: isUr
            ? 'سورج کی حرارت سمندروں اور دریاؤں کے پانی کو گرم کر کے بخارات میں تبدیل کر دیتی ہے جو اوپر آسمان کی طرف اٹھتے ہیں۔'
            : isAr
              ? 'تسخن الشمس مياه البحار والأنهار فتتحول إلى بخار ماء يصعد إلى الأعلى.'
              : 'Solar energy heats oceans, rivers, and lakes, turning liquid water into invisible water vapor that rises into the atmosphere.',
          subtitleText: isUr ? 'تبخیر: سورج کی گرمی سے پانی بخارات بن کر اوپر اٹھتا ہے۔' : 'Evaporation: Sun heats liquid water into rising water vapor.',
          visualType,
          visualDescription: 'Animated sun rays warming ocean surface with rising vapor particles.',
          onScreenText: ['1. Evaporation', 'Liquid → Water Vapor'],
          mathematicalFormulas: [],
          keyLabels: ['Sun', 'Evaporation', 'Water Vapor'],
          animationStage: 'evaporation',
          durationSec: 12,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 2,
          sceneTitle: isUr ? 'مرحلہ 2: عملِ تکثیف (Condensation)' : isAr ? 'المرحلة 2: التكثف' : 'Stage 2: Condensation',
          learningObjective: 'Understand how cooling water vapor forms clouds high in the sky.',
          narration: isUr
            ? 'اوپر جا کر بخارات ٹھنڈے ہو جاتے ہیں اور ننھے قطروں میں بدل کر بادل بناتے ہیں۔ اس عمل کو تکثیف کہتے ہیں۔'
            : isAr
              ? 'يبرد بخار الماء في الطبقات العليا ويتحول إلى قطرات صغيرة تشكل السحب.'
              : 'High in the cooler atmosphere, water vapor cools down and condenses into tiny liquid droplets, forming clouds.',
          subtitleText: isUr ? 'تکثیف: ٹھنڈے بخارات مل کر بادل بناتے ہیں۔' : 'Condensation: Cooling vapor forms clouds in the sky.',
          visualType,
          visualDescription: 'Rising vapor cooling and clustering into animated clouds.',
          onScreenText: ['2. Condensation', 'Water Vapor → Clouds'],
          mathematicalFormulas: [],
          keyLabels: ['Cooling Air', 'Condensation', 'Clouds'],
          animationStage: 'condensation',
          durationSec: 12,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 3,
          sceneTitle: isUr ? 'مرحلہ 3 و 4: بارش اور اجتماع (Precipitation & Collection)' : isAr ? 'الهطول والتجمع' : 'Stages 3 & 4: Precipitation & Collection',
          learningObjective: 'Trace rainfall returning to mountains, rivers, and oceans to repeat the cycle.',
          narration: isUr
            ? 'جب بادل بھاری ہو جاتے ہیں تو بارش برستی ہے اور پانی ندی نالوں سے ہوتا ہوا دوبارہ سمندر میں جمع ہو جاتا ہے۔'
            : isAr
              ? 'عندما تثقل السحب يسقط المطر ويعود الماء عبر الأنهار إلى البحار لتتكرر الدورة.'
              : 'When cloud droplets grow heavy, they fall as rain or snow (precipitation) and flow back into rivers and oceans (collection), continuing the water cycle.',
          subtitleText: isUr ? 'بارش اور اجتماع: پانی دوبارہ دریاؤں اور سمندر میں لوٹ آتا ہے۔' : 'Precipitation & Collection: Rain flows back to rivers and oceans.',
          visualType,
          visualDescription: 'Animated raindrops falling onto mountains, flowing down a river into the ocean.',
          onScreenText: ['3. Precipitation', '4. Collection'],
          mathematicalFormulas: [],
          keyLabels: ['Precipitation', 'Mountain Runoff', 'Collection'],
          animationStage: 'full_cycle',
          durationSec: 14,
          interactiveVariables: vars,
          processingStatus: 'ready'
        }
      ],
      checkpoints: [
        {
          id: 'cp_wc_1',
          question: 'Which stage turns liquid ocean water into rising water vapor?',
          type: 'mcq',
          options: ['Evaporation', 'Condensation', 'Precipitation', 'Collection'],
          correctAnswer: 'Evaporation',
          explanation: 'Solar heat drives evaporation from liquid water into gas vapor.'
        },
        {
          id: 'cp_wc_2',
          question: 'What happens during Condensation?',
          type: 'mcq',
          options: ['Cooling vapor forms clouds', 'Rain falls to the ground', 'Rivers enter the sea', 'Ice melts underground'],
          correctAnswer: 'Cooling vapor forms clouds',
          explanation: 'Condensation occurs when water vapor cools in the atmosphere and forms droplets/clouds.'
        },
        {
          id: 'cp_wc_3',
          question: 'True or False: The water cycle is a continuous repeating process.',
          type: 'true_false',
          options: ['True', 'False'],
          correctAnswer: 'True',
          explanation: 'Water continuously moves through evaporation, condensation, precipitation, and collection.'
        }
      ]
    };
  }

  if (visualType === 'biology_heart') {
    const vars = [
      { key: 'bpm', label: isUr ? 'دل کی دھڑکن (BPM)' : isAr ? 'نبضات القلب (BPM)' : 'Heart Rate (BPM)', unit: 'bpm', min: 50, max: 130, step: 10, defaultValue: 72 }
    ];
    return {
      scenes: [
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 1,
          sceneTitle: isUr ? 'دل کے چار خانے (Chambers)' : isAr ? 'حجرات القلب الأربع' : 'Four Chambers of the Human Heart',
          learningObjective: 'Identify Right Atrium, Right Ventricle, Left Atrium, and Left Ventricle.',
          narration: isUr
            ? 'انسانی دل چار خانوں پر مشتمل ہے: دائیں جانب غیر آکسیجن شدہ خون (نیلا) اور بائیں جانب آکسیجن شدہ خون (سرخ) ہوتا ہے۔'
            : isAr
              ? 'يتكون القلب من أربع حجرات: الجانب الأيمن للدم غير المؤكسج والأيسر للدم المؤكسج.'
              : 'The human heart has four chambers: the right side handles deoxygenated blood (blue), while the left side pumps oxygen-rich blood (red).',
          subtitleText: isUr ? 'دایاں حصہ (نیلا): غیر آکسیجن شدہ خون · بایاں حصہ (سرخ): آکسیجن شدہ خون' : 'Right side (blue): Deoxygenated · Left side (red): Oxygenated.',
          visualType,
          visualDescription: 'Animated 4-chamber heart diagram with color-coded oxygenated and deoxygenated pathways.',
          onScreenText: ['Right Atrium & Ventricle (Blue)', 'Left Atrium & Ventricle (Red)'],
          mathematicalFormulas: [],
          keyLabels: ['Right Atrium', 'Right Ventricle', 'Left Atrium', 'Left Ventricle'],
          animationStage: 'chambers',
          durationSec: 14,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 2,
          sceneTitle: isUr ? 'خون کی گردش کا تسلسل' : isAr ? 'مسار الدورة الدموية' : 'Blood Circulation Sequence',
          learningObjective: 'Trace blood from body → right heart → lungs → left heart → body.',
          narration: isUr
            ? 'جسم سے آنے والا خون پھیپھڑوں میں جا کر آکسیجن حاصل کرتا ہے اور پھر بائیں دل کے ذریعے پورے جسم میں پمپ ہوتا ہے۔'
            : isAr
              ? 'يصل الدم إلى الرئتين ليتزود بالأكسجين ثم يضخه الجانب الأيسر إلى سائر الجسم.'
              : 'Deoxygenated blood enters the right atrium, flows to the lungs to pick up oxygen, returns to the left atrium, and is pumped through the aorta to the entire body.',
          subtitleText: 'Body → Right Heart → Lungs (O₂) → Left Heart → Body',
          visualType,
          visualDescription: 'Animated red and blue blood cells circulating through lungs and systemic loop.',
          onScreenText: ['Pulmonary Loop (Lungs)', 'Systemic Loop (Body)'],
          mathematicalFormulas: [],
          keyLabels: ['Lungs (O₂ Exchange)', 'Aorta', 'Vena Cava'],
          animationStage: 'circulation',
          durationSec: 15,
          interactiveVariables: vars,
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 3,
          sceneTitle: isUr ? 'والوز اور ورزش کے دوران دل کی رفتار' : isAr ? 'الصمامات ومعدل النبض أثناء النشاط' : 'One-Way Valves & Exercise Heart Rate',
          learningObjective: 'Understand how heart valves prevent backflow and why BPM rises during physical activity.',
          narration: isUr
            ? 'دل کے والوز خون کو الٹا بہنے سے روکتے ہیں۔ ورزش کے دوران عضلات کو زیادہ آکسیجن چاہیے ہوتی ہے اس لیے دل کی دھڑکن تیز ہو جاتی ہے۔'
            : isAr
              ? 'تمنع الصمامات رجوع الدم للخلف، ويزداد النبض أثناء الرياضة لتزويد العضلات بالأكسجين.'
              : 'Heart valves act like one-way doors preventing backflow. Adjust the BPM slider to see how the heart beats faster during exercise to deliver extra oxygen to muscles.',
          subtitleText: isUr ? 'دل کے والوز ایک طرفہ بہاؤ برقرار رکھتے ہیں اور ورزش پر دھڑکن تیز ہوتی ہے۔' : 'Valves prevent backflow; BPM increases during exercise.',
          visualType,
          visualDescription: 'Heart beat speed comparison between resting (70 BPM) and active exercise (120 BPM).',
          onScreenText: ['One-Way Valves', 'Resting vs Active BPM'],
          mathematicalFormulas: [],
          keyLabels: ['Valves', 'Resting BPM', 'Active BPM'],
          animationStage: 'valves_bpm',
          durationSec: 12,
          interactiveVariables: vars,
          processingStatus: 'ready'
        }
      ],
      checkpoints: [
        {
          id: 'cp_ht_1',
          question: 'Which side of the heart pumps oxygen-rich blood to the body?',
          type: 'mcq',
          options: ['Left side (Left Atrium & Ventricle)', 'Right side (Right Atrium & Ventricle)', 'Only the Vena Cava', 'Only the valves'],
          correctAnswer: 'Left side (Left Atrium & Ventricle)',
          explanation: 'Oxygenated blood returns from the lungs to the left atrium and is pumped out by the left ventricle.'
        },
        {
          id: 'cp_ht_2',
          question: 'Where does deoxygenated blood pick up fresh oxygen?',
          type: 'mcq',
          options: ['Lungs', 'Stomach', 'Kidneys', 'Bones'],
          correctAnswer: 'Lungs',
          explanation: 'The right ventricle pumps deoxygenated blood to the lungs for gas exchange.'
        }
      ]
    };
  }

  if (visualType === 'language_sentence') {
    return {
      scenes: [
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 1,
          sceneTitle: isUr ? 'جملے کی ساخت: فاعل، فعل اور مفعول' : isAr ? 'بناء الجملة: الفاعل والفعل والمفعول' : 'Sentence Building Blocks: Subject + Verb + Object',
          learningObjective: 'Identify Subject, Verb, and Object and see how they combine into a clear sentence.',
          narration: isUr
            ? 'ایک مکمل جملہ فاعل (کام کرنے والا)، مفعول (جس پر کام ہو) اور فعل (کام) کے درست ملاپ سے بنتا ہے۔'
            : isAr
              ? 'تتكون الجملة المفيدة من الفاعل والفعل والمفعول به بترتيب واضح.'
              : 'A clear English sentence connects a Subject (who acts), a Verb (the action), and an Object (what receives the action).',
          subtitleText: isUr ? 'احمد (اسم/فاعل) + کتاب (مفعول) + پڑھتا ہے (فعل)' : 'The student (Subject) + reads (Verb) + a science book (Object).',
          visualType,
          visualDescription: 'Animated color-coded grammar tiles sliding into place with glowing Subject/Verb/Object brackets.',
          onScreenText: isUr
            ? ['احمد (اسم / فاعل)', 'کتاب (مفعول)', 'پڑھتا ہے (فعل)']
            : ['The student (Subject)', 'reads (Verb)', 'a science book (Object)'],
          mathematicalFormulas: [],
          keyLabels: isUr ? ['اسم / فاعل', 'مفعول', 'فعل'] : ['Subject', 'Verb', 'Object'],
          animationStage: 'svo_build',
          durationSec: 12,
          interactiveVariables: [
            { key: 'exampleIndex', label: isUr ? 'مثال منتخب کریں' : 'Example Sentence', min: 1, max: 3, step: 1, defaultValue: 1 }
          ],
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 2,
          sceneTitle: isUr ? 'متعدد مثالوں کی مشق' : isAr ? 'تطبيق على أمثلة متعددة' : 'Animated Example Variations',
          learningObjective: 'Apply sentence structure rules across multiple everyday examples.',
          narration: isUr
            ? 'مثال کا سلائیڈر بدل کر مختلف جملوں میں اسم، فعل اور حرف کا کردار براہِ راست دیکھیں۔'
            : 'Switch the example slider below to watch how different subjects, verbs, and objects form complete sentences.',
          subtitleText: isUr ? 'مختلف مثالوں میں فاعل، مفعول اور فعل کا مشاہدہ کریں۔' : 'Explore how changing the subject or verb transforms the sentence.',
          visualType,
          visualDescription: 'Interactive sentence matrix highlighting grammatical roles.',
          onScreenText: ['Subject = Who?', 'Verb = Action', 'Object = What?'],
          mathematicalFormulas: [],
          keyLabels: ['Subject', 'Verb', 'Object'],
          animationStage: 'svo_examples',
          durationSec: 14,
          interactiveVariables: [
            { key: 'exampleIndex', label: isUr ? 'مثال منتخب کریں' : 'Example Sentence', min: 1, max: 3, step: 1, defaultValue: 2 }
          ],
          processingStatus: 'ready'
        },
        {
          id: makeId('scn'),
          simulationId,
          sceneNumber: 3,
          sceneTitle: isUr ? 'خلاصہ اور جملہ سازی کا جائزہ' : isAr ? 'ملخص ومراجعة بناء الجملة' : 'Mastery Check & Sentence Clarity',
          learningObjective: 'Verify subject-verb agreement and clear word order when writing your own sentences.',
          narration: isUr
            ? 'اب آپ خود بھی فاعل، مفعول اور فعل کو درست ترتیب دے کر بامعنی جملے بنا سکتے ہیں۔ نیچے دیے گئے سوالات حل کریں۔'
            : isAr
              ? 'الآن يمكنك تكوين جمل واضحة وصحيحة بترتيب الفاعل والفعل والمفعول به.'
              : 'Putting the Subject, Verb, and Object in clear order makes writing easy to understand. Try the interactive knowledge check below!',
          subtitleText: isUr ? 'درست ترتیب سے جملے واضح اور بامعنی بنتے ہیں۔' : 'Clear Subject-Verb-Object order creates strong sentences.',
          visualType,
          visualDescription: 'Final animated recap of Subject, Verb, and Object harmony.',
          onScreenText: ['Check Subject', 'Match Verb Tense', 'Verify Object'],
          mathematicalFormulas: [],
          keyLabels: ['Clarity', 'Agreement', 'Word Order'],
          animationStage: 'svo_summary',
          durationSec: 10,
          interactiveVariables: [
            { key: 'exampleIndex', label: isUr ? 'مثال منتخب کریں' : 'Example Sentence', min: 1, max: 3, step: 1, defaultValue: 3 }
          ],
          processingStatus: 'ready'
        }
      ],
      checkpoints: [
        {
          id: 'cp_lang_1',
          question: 'In "The teacher explains the lesson", which word is the Verb?',
          type: 'mcq',
          options: ['explains', 'The teacher', 'the lesson', 'the'],
          correctAnswer: 'explains',
          explanation: '"explains" expresses the action, making it the Verb.'
        },
        {
          id: 'cp_lang_2',
          question: 'In "Maya writes a clear essay", what is "a clear essay"?',
          type: 'mcq',
          options: ['Object', 'Verb', 'Subject', 'Preposition'],
          correctAnswer: 'Object',
          explanation: '"a clear essay" receives the action of the verb "writes".'
        }
      ]
    };
  }

  // Default: Photosynthesis or Classroom Teacher Board Simulation driven directly from the saved lesson's full description, steps & examples
  const cleanMain = String(lessonMainExplanation || '').replace(/\s+/g, ' ').trim();
  const cleanSummary = String(lessonSummary || '').replace(/\s+/g, ' ').trim();
  const vocabTerms = lessonVocabulary.slice(0, 4).map((v) => v.term).filter(Boolean);

  const builtScenes: SimulationSceneSpec[] = [];
  let sceneNo = 1;

  // Scene 1: Full Topic Overview & Detailed Description (as Teacher Introduces the Lesson)
  if (cleanMain.length > 40) {
    const overviewText = cleanMain.slice(0, 420);
    builtScenes.push({
      id: makeId('scn'),
      simulationId,
      sceneNumber: sceneNo++,
      sceneTitle: `${isUr ? 'تعارف اور تفصیلی وضاحت' : isAr ? 'المقدمة والشرح التفصيلي' : 'Core Concept & Detailed Overview'}: ${topic}`,
      learningObjective: `Understand what ${topic} is and how its foundational principles operate in ${subject}.`,
      narration: `${lessonTitle}. ${overviewText}`,
      subtitleText: overviewText.slice(0, 175),
      visualType,
      visualDescription: overviewText,
      onScreenText: [overviewText],
      mathematicalFormulas: [],
      keyLabels: vocabTerms.length > 0 ? vocabTerms : [subject, topic, 'Core Concept'],
      animationStage: 'teacher_overview',
      durationSec: 16,
      interactiveVariables:
        visualType === 'science_photosynthesis'
          ? [{ key: 'sunlight', label: isUr ? 'سورج کی روشنی' : 'Sunlight Intensity', unit: '%', min: 20, max: 100, step: 10, defaultValue: 80 }]
          : [],
      processingStatus: 'ready'
    });
  }

  // Scenes 2..N: Every Detailed Learning Step from the Saved Lesson
  const steps = lessonSteps.length > 0 ? lessonSteps.slice(0, 4) : [
    `Understand the core mechanism and real-world principles of ${topic} in ${subject}.`,
    `Trace how key elements of ${topic} interact step by step.`,
    `Apply ${topic} to practical everyday scenarios.`
  ];
  steps.forEach((stepText, idx) => {
    const cleanStep = String(stepText || '').replace(/\s+/g, ' ').trim();
    const exampleHint = lessonExamples[idx] ? String(lessonExamples[idx]).replace(/\s+/g, ' ').trim() : '';
    const fullTeacherText = exampleHint && cleanStep.length < 220
      ? `${cleanStep} ${exampleHint}`
      : cleanStep;
    builtScenes.push({
      id: makeId('scn'),
      simulationId,
      sceneNumber: sceneNo++,
      sceneTitle: `${isUr ? 'تفصیلی مرحلہ' : isAr ? 'الخطوة التفصيلية' : 'Detailed Step'} ${idx + 1}: ${topic}`,
      learningObjective: cleanStep.slice(0, 180),
      narration: fullTeacherText,
      subtitleText: cleanStep.slice(0, 175),
      visualType,
      visualDescription: fullTeacherText,
      onScreenText: [cleanStep, ...(exampleHint ? [exampleHint] : [])],
      mathematicalFormulas: [],
      keyLabels: vocabTerms.length > 0 ? vocabTerms : [subject, topic, `Step ${idx + 1}`],
      animationStage: `stage_${idx + 1}`,
      durationSec: 15,
      interactiveVariables:
        visualType === 'science_photosynthesis'
          ? [{ key: 'sunlight', label: isUr ? 'سورج کی روشنی' : 'Sunlight Intensity', unit: '%', min: 20, max: 100, step: 10, defaultValue: 80 }]
          : [],
      processingStatus: 'ready'
    });
  });

  // Final Scene: Real-World Examples & Summary Recap
  const recapText = cleanSummary || lessonExamples[0] || `Summary of ${topic} in ${subject}.`;
  builtScenes.push({
    id: makeId('scn'),
    simulationId,
    sceneNumber: sceneNo++,
    sceneTitle: `${isUr ? 'خلاصہ اور عملی مثالیں' : isAr ? 'الملخص والأمثلة العملية' : 'Summary & Key Takeaways'}: ${topic}`,
    learningObjective: `Review the complete explanation and practical applications of ${topic}.`,
    narration: `${recapText}${lessonExamples[0] && !recapText.includes(lessonExamples[0].slice(0, 25)) ? ' ' + lessonExamples[0] : ''}`,
    subtitleText: recapText.slice(0, 175),
    visualType,
    visualDescription: recapText,
    onScreenText: [recapText, ...(lessonExamples.slice(0, 1))],
    mathematicalFormulas: [],
    keyLabels: vocabTerms.length > 0 ? vocabTerms : ['Summary', 'Examples', 'Mastery'],
    animationStage: 'teacher_summary',
    durationSec: 14,
    interactiveVariables: [],
    processingStatus: 'ready'
  });

  return {
    scenes: builtScenes,
    checkpoints: [
      {
        id: 'cp_proc_1',
        question: `What is the core takeaway of the "${topic}" simulation?`,
        type: 'mcq',
        options: [
          cleanSummary.slice(0, 95) || `Understanding how ${topic} operates step by step`,
          'Skipping the visual stages entirely',
          'Ignoring cause-and-effect relationships',
          'Memorizing unrelated definitions'
        ],
        correctAnswer: cleanSummary.slice(0, 95) || `Understanding how ${topic} operates step by step`,
        explanation: cleanSummary || `The simulation demonstrates ${topic} sequentially.`
      }
    ]
  };
}

export async function generateSimulationFromSavedLesson(params: {
  lessonId: string;
  userId: string;
  userRole: string;
  language?: string;
  simulationStyle?: SimulationStyleId;
  dimensionMode?: SimulationDimensionMode;
  narrationEnabled?: boolean;
  subtitlesEnabled?: boolean;
}): Promise<LessonSimulationRecord> {
  await ensureSimulationTables();
  const settings = await getSimulationSettings();
  if (!settings.enabled) throw new Error('Educational Simulation generation is currently disabled by Admin.');
  if (params.userRole === 'student' && !settings.studentPortalEnabled) {
    throw new Error('Simulation generation is disabled for the Student Portal.');
  }
  if (params.userRole === 'teacher' && !settings.teacherPortalEnabled) {
    throw new Error('Simulation generation is disabled for the Teacher Portal.');
  }

  const lesson = await getLessonById(params.lessonId, params.userId, params.userRole, params.language);
  if (!lesson || !lesson.activeVersion) {
    throw new Error('Saved lesson not found or access denied. Generate and save a lesson first.');
  }

  const targetLang = params.language || lesson.activeVersion.languageCode || lesson.defaultLanguage || 'en';
  const lockKey = `sim:${params.userId}:${lesson.id}:${targetLang}`;
  if (simGenLocks.has(lockKey)) {
    throw new Error('A simulation for this lesson is already being generated.');
  }

  simGenLocks.add(lockKey);
  try {
    const simulationId = makeId('mlcsim');
    const visualType = inferVisualType(lesson.subject, lesson.topic);
    const chosenStyle = params.simulationStyle || recommendSimulationStyle(lesson.subject, lesson.topic);
    if (!settings.enabledStyles.includes(chosenStyle)) {
      throw new Error(`Simulation style '${chosenStyle}' is disabled by Admin.`);
    }
    const chosenDimension: SimulationDimensionMode = params.dimensionMode || settings.defaultDimension || settings.enabledDimensions[0] || '2d';
    if (!settings.enabledDimensions.includes(chosenDimension)) {
      throw new Error(`Simulation dimension mode '${chosenDimension.toUpperCase()}' is currently hidden/disabled by Admin.`);
    }

    const blueprint = buildSubjectSimulationBlueprint({
      simulationId,
      subject: lesson.subject,
      topic: lesson.topic,
      language: targetLang,
      visualType,
      lessonTitle: lesson.activeVersion.content.title,
      lessonMainExplanation: lesson.activeVersion.content.mainExplanation || lesson.activeVersion.content.introduction || '',
      lessonSummary: lesson.activeVersion.content.summary,
      lessonSteps: lesson.activeVersion.content.stepByStepExplanation || [],
      lessonExamples: lesson.activeVersion.content.practicalExamples || [],
      lessonVocabulary: lesson.activeVersion.content.importantVocabulary || []
    });

    // ALWAYS include the saved lesson's Detailed Explanation as Scene 1 of EVERY simulation video
    const fullDetailedExplanation = String(
      lesson.activeVersion.content.mainExplanation ||
        lesson.activeVersion.content.introduction ||
        lesson.activeVersion.content.summary ||
        ''
    )
      .replace(/\s+/g, ' ')
      .trim();

    if (
      fullDetailedExplanation.length > 0 &&
      !blueprint.scenes.some(
        (s) => s.animationStage === 'detailed_explanation' || s.animationStage === 'teacher_overview'
      )
    ) {
      const isUr = targetLang === 'ur';
      const isAr = targetLang === 'ar';
      const vocabChips = (lesson.activeVersion.content.importantVocabulary || [])
        .slice(0, 4)
        .map((v) => v.term)
        .filter(Boolean);
      const detailScene: SimulationSceneSpec = {
        id: makeId('scn'),
        simulationId,
        sceneNumber: 1,
        sceneTitle: isUr
          ? `تفصیلی وضاحت: ${lesson.topic}`
          : isAr
            ? `الشرح التفصيلي: ${lesson.topic}`
            : `Detailed Explanation: ${lesson.topic}`,
        learningObjective:
          lesson.activeVersion.content.learningObjectives?.[0] ||
          `Understand the detailed explanation of ${lesson.topic} in ${lesson.subject}.`,
        narration: `${lesson.activeVersion.content.title}. ${fullDetailedExplanation}`,
        subtitleText: fullDetailedExplanation.slice(0, 185),
        visualType,
        visualDescription: fullDetailedExplanation,
        onScreenText: [fullDetailedExplanation],
        mathematicalFormulas: [],
        keyLabels: vocabChips.length > 0 ? vocabChips : [lesson.subject, lesson.topic, 'Detailed Explanation'],
        animationStage: 'detailed_explanation',
        durationSec: 16,
        interactiveVariables: [],
        processingStatus: 'ready'
      };
      blueprint.scenes = [detailScene, ...blueprint.scenes].map((sc, idx) => ({
        ...sc,
        sceneNumber: idx + 1
      }));
    }

    let aiProviderUsed = 'free_director_blueprint';
    let aiModelUsed = 'edubridge-sim-director-v1';
    let tokensUsed = 0;

    // Enforce Admin maxSceneCount and maxDurationMinutes (default 3 minutes = 180s)
    if (blueprint.scenes.length > settings.maxSceneCount) {
      blueprint.scenes = blueprint.scenes.slice(0, settings.maxSceneCount);
    }
    const maxMins = Math.max(1, Number(settings.maxDurationMinutes || 3));
    const maxSecs = maxMins * 60;
    const perSceneBudgetSec = Math.max(5, Math.floor(maxSecs / Math.max(1, blueprint.scenes.length)));

    // Optional Free AI Director enhancement (uses DB-configured Gemini/Groq/HF free models only)
    if (process.env.MLC_IN_MEMORY_TEST !== '1') {
      try {
        const sceneListSummary = blueprint.scenes
          .map((s) => `Scene ${s.sceneNumber}: "${s.sceneTitle}" — Objective: ${s.learningObjective}`)
          .join('\n');
        const directorPrompt = `You are the EduBridge AI Educational Film Director and Voice-Over Scriptwriter.
Write FULL, clear, natural, step-by-step teacher voice-over narrations and synchronized subtitles for EVERY scene strictly in language code "${targetLang}".
STRICT DURATION CONSTRAINT: Keep the complete animation and video strictly under ${maxMins} minute${maxMins === 1 ? '' : 's'} (maximum ${maxSecs} seconds total across all ${blueprint.scenes.length} scenes; keep each scene's spoken voice-over clear and well-paced within ${perSceneBudgetSec} seconds).
VOICE-OVER REQUIREMENTS:
- Explain EVERY step fully in "${targetLang}" (2–3 natural spoken sentences per scene: introduce what is shown on screen, explain how/why it works, and state the key takeaway).
- Do NOT mix English into Urdu/Arabic/other-language narration unless citing a standard scientific symbol/formula.
- Write clean spoken sentences (avoid markdown symbols like ** or #).
Lesson Title: ${lesson.activeVersion.content.title}
Subject: ${lesson.subject} | Topic: ${lesson.topic} | Cohort: ${lesson.ageCohort}
Summary: ${lesson.activeVersion.content.summary}
Scenes to narrate:
${sceneListSummary}
Return ONLY valid JSON: {"sceneNarrations": ["full spoken narration for scene 1", ...], "sceneSubtitles": ["concise subtitle for scene 1", ...]} with exactly ${blueprint.scenes.length} items.`;
        const aiRes = await invokeFreeAiFromRegistry(
          directorPrompt,
          'Return strictly valid JSON with educational narrations and subtitles matching the lesson.'
        );
        if (aiRes.ok && aiRes.data) {
          const sIdx = aiRes.data.indexOf('{');
          const eIdx = aiRes.data.lastIndexOf('}');
          if (sIdx !== -1 && eIdx > sIdx) {
            const parsed = JSON.parse(aiRes.data.slice(sIdx, eIdx + 1));
            if (Array.isArray(parsed.sceneNarrations) && parsed.sceneNarrations.length === blueprint.scenes.length) {
              blueprint.scenes.forEach((sc, i) => {
                if (typeof parsed.sceneNarrations[i] === 'string' && parsed.sceneNarrations[i].trim()) {
                  sc.narration = parsed.sceneNarrations[i].trim();
                }
                if (Array.isArray(parsed.sceneSubtitles) && typeof parsed.sceneSubtitles[i] === 'string' && parsed.sceneSubtitles[i].trim()) {
                  sc.subtitleText = parsed.sceneSubtitles[i].trim();
                }
              });
              aiProviderUsed = aiRes.providerUsed;
              aiModelUsed = aiRes.modelUsed;
              tokensUsed = aiRes.tokensUsed || 0;
            }
          }
        }
      } catch {
        // Gracefully keep validated blueprint when external free AI is unavailable
      }
    }

    // Enforce Admin maxDurationSec ceiling on final scene durations
    let rawTotalDurationSec = blueprint.scenes.reduce((sum, s) => sum + s.durationSec, 0);
    if (rawTotalDurationSec > maxSecs && rawTotalDurationSec > 0) {
      const ratio = maxSecs / rawTotalDurationSec;
      blueprint.scenes.forEach((sc) => {
        sc.durationSec = Math.max(4, Math.floor(sc.durationSec * ratio));
      });
      rawTotalDurationSec = blueprint.scenes.reduce((sum, s) => sum + s.durationSec, 0);
    }
    const totalDurationSec = Math.min(maxSecs, rawTotalDurationSec);
    const now = new Date().toISOString();
    const initialOutput: SimulationOutputRecord = {
      id: makeId('simout'),
      simulationId,
      outputType: 'browser_simulation',
      storageProvider: 'browser_local',
      storageReference: `simulation://${simulationId}`,
      fileFormat: 'interactive_json',
      fileSizeBytes: Buffer.byteLength(JSON.stringify(blueprint.scenes), 'utf8'),
      durationSec: totalDurationSec,
      resolution: settings.defaultResolution,
      outputVersion: 1,
      status: 'ready',
      createdAt: now
    };

    const record: LessonSimulationRecord = {
      id: simulationId,
      sourceLessonId: lesson.id,
      sourceLessonVersion: lesson.activeVersion.versionNumber,
      userId: params.userId,
      userRole: params.userRole,
      subject: lesson.subject,
      topic: lesson.topic,
      language: targetLang,
      ageCohort: lesson.ageCohort,
      difficulty: lesson.difficulty,
      simulationStyle: chosenStyle,
      dimensionMode: chosenDimension,
      visualType,
      title: `${lesson.activeVersion.content.title} — Interactive Simulation`,
      learningObjectives: lesson.activeVersion.content.learningObjectives || [],
      status: params.userRole === 'teacher' ? 'draft' : 'ready',
      lessonChangedNotice: false,
      narrationEnabled: params.narrationEnabled !== false,
      subtitlesEnabled: params.subtitlesEnabled !== false,
      totalDurationSec,
      aiProviderUsed,
      aiModelUsed,
      scenes: blueprint.scenes,
      checkpoints: settings.assessmentsEnabled ? blueprint.checkpoints : [],
      outputs: [initialOutput],
      createdAt: now,
      updatedAt: now
    };

    if (!useLiveDb()) {
      memSimulations.set(simulationId, record);
      memOutputs.set(simulationId, [initialOutput]);
    } else {
      const sql = getSql();
      const mysql = isMysql();
      await sql`
        INSERT INTO mlc_lesson_simulations (
          id, source_lesson_id, source_lesson_version, user_id, user_role, subject, topic, language,
          age_cohort, difficulty, simulation_style, dimension_mode, visual_type, title, learning_objectives_json,
          checkpoints_json, status, narration_enabled, subtitles_enabled, total_duration_sec, ai_provider_used, ai_model_used
        ) VALUES (
          ${record.id}, ${record.sourceLessonId}, ${record.sourceLessonVersion}, ${record.userId}, ${record.userRole},
          ${record.subject}, ${record.topic}, ${record.language}, ${record.ageCohort}, ${record.difficulty},
          ${record.simulationStyle}, ${record.dimensionMode}, ${record.visualType}, ${record.title}, ${JSON.stringify(record.learningObjectives)},
          ${JSON.stringify(record.checkpoints)}, ${record.status}, ${mysql ? (record.narrationEnabled ? 1 : 0) : record.narrationEnabled},
          ${mysql ? (record.subtitlesEnabled ? 1 : 0) : record.subtitlesEnabled}, ${record.totalDurationSec},
          ${record.aiProviderUsed}, ${record.aiModelUsed}
        )
      `;
      for (const sc of record.scenes) {
        await sql`
          INSERT INTO mlc_simulation_scenes (
            id, simulation_id, scene_number, scene_title, learning_objective, narration, subtitle_text,
            visual_type, visual_config_json, animation_config_json, interactive_config_json, duration_sec, processing_status
          ) VALUES (
            ${sc.id}, ${record.id}, ${sc.sceneNumber}, ${sc.sceneTitle}, ${sc.learningObjective}, ${sc.narration},
            ${sc.subtitleText}, ${sc.visualType},
            ${JSON.stringify({ visualDescription: sc.visualDescription, onScreenText: sc.onScreenText, mathematicalFormulas: sc.mathematicalFormulas, keyLabels: sc.keyLabels })},
            ${JSON.stringify({ animationStage: sc.animationStage })},
            ${JSON.stringify(sc.interactiveVariables)}, ${sc.durationSec}, ${sc.processingStatus}
          )
        `;
      }
      await sql`
        INSERT INTO mlc_simulation_outputs (
          id, simulation_id, output_type, storage_provider, storage_reference, file_format, file_size_bytes, duration_sec, resolution, output_version, status
        ) VALUES (
          ${initialOutput.id}, ${record.id}, ${initialOutput.outputType}, ${initialOutput.storageProvider},
          ${initialOutput.storageReference}, ${initialOutput.fileFormat}, ${initialOutput.fileSizeBytes},
          ${initialOutput.durationSec}, ${initialOutput.resolution}, 1, 'ready'
        )
      `;
      await sql`
        INSERT INTO mlc_simulation_usage (id, simulation_id, source_lesson_id, user_id, ai_provider, model_name, operation, tokens_used, status)
        VALUES (${makeId('simusg')}, ${record.id}, ${record.sourceLessonId}, ${record.userId}, ${record.aiProviderUsed}, ${record.aiModelUsed}, 'generate_simulation', ${tokensUsed}, 'success')
      `;
    }

    return record;
  } finally {
    simGenLocks.delete(lockKey);
  }
}

export async function listSimulationsForLesson(
  lessonId: string,
  userId: string,
  userRole: string
): Promise<LessonSimulationRecord[]> {
  await ensureSimulationTables();
  if (!useLiveDb()) {
    return Array.from(memSimulations.values())
      .filter((s) => s.sourceLessonId === lessonId && (userRole === 'admin' || s.userId === userId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const sql = getSql();
  const rows =
    userRole === 'admin'
      ? await sql`SELECT * FROM mlc_lesson_simulations WHERE source_lesson_id = ${lessonId} ORDER BY created_at DESC LIMIT 20`
      : await sql`SELECT * FROM mlc_lesson_simulations WHERE source_lesson_id = ${lessonId} AND user_id = ${userId} ORDER BY created_at DESC LIMIT 20`;

  const out: LessonSimulationRecord[] = [];
  for (const r of rows || []) {
    const [sceneRows, outputRows] = await Promise.all([
      sql`SELECT * FROM mlc_simulation_scenes WHERE simulation_id = ${r.id} ORDER BY scene_number ASC`,
      sql`SELECT * FROM mlc_simulation_outputs WHERE simulation_id = ${r.id} ORDER BY created_at DESC`
    ]);
    out.push({
      id: String(r.id),
      sourceLessonId: String(r.source_lesson_id),
      sourceLessonVersion: Number(r.source_lesson_version || 1),
      userId: String(r.user_id),
      userRole: String(r.user_role || 'student'),
      subject: String(r.subject),
      topic: String(r.topic),
      language: String(r.language || 'en'),
      ageCohort: String(r.age_cohort || 'junior'),
      difficulty: String(r.difficulty || 'Beginner'),
      simulationStyle: r.simulation_style as SimulationStyleId,
      dimensionMode: (r.dimension_mode === '2d' || r.dimension_mode === '2.5d' || r.dimension_mode === '3d'
        ? r.dimension_mode
        : '2.5d') as SimulationDimensionMode,
      visualType: r.visual_type as SimulationVisualType,
      title: String(r.title),
      learningObjectives: r.learning_objectives_json ? JSON.parse(r.learning_objectives_json) : [],
      checkpoints: r.checkpoints_json ? JSON.parse(r.checkpoints_json) : [],
      status: r.status,
      lessonChangedNotice: false,
      narrationEnabled: Boolean(r.narration_enabled),
      subtitlesEnabled: Boolean(r.subtitles_enabled),
      totalDurationSec: Number(r.total_duration_sec || 30),
      aiProviderUsed: String(r.ai_provider_used || 'free_ai'),
      aiModelUsed: String(r.ai_model_used || 'edubridge-sim-director-v1'),
      scenes: (sceneRows || []).map((sc: any) => {
        const vc = sc.visual_config_json ? JSON.parse(sc.visual_config_json) : {};
        const ac = sc.animation_config_json ? JSON.parse(sc.animation_config_json) : {};
        const ic = sc.interactive_config_json ? JSON.parse(sc.interactive_config_json) : [];
        return {
          id: String(sc.id),
          simulationId: String(sc.simulation_id),
          sceneNumber: Number(sc.scene_number),
          sceneTitle: String(sc.scene_title),
          learningObjective: String(sc.learning_objective || ''),
          narration: String(sc.narration || ''),
          subtitleText: String(sc.subtitle_text || ''),
          visualType: sc.visual_type as SimulationVisualType,
          visualDescription: vc.visualDescription || '',
          onScreenText: Array.isArray(vc.onScreenText) ? vc.onScreenText : [],
          mathematicalFormulas: Array.isArray(vc.mathematicalFormulas) ? vc.mathematicalFormulas : [],
          keyLabels: Array.isArray(vc.keyLabels) ? vc.keyLabels : [],
          animationStage: ac.animationStage || 'stage_1',
          durationSec: Number(sc.duration_sec || 12),
          interactiveVariables: Array.isArray(ic) ? ic : [],
          processingStatus: sc.processing_status || 'ready'
        };
      }),
      outputs: (outputRows || []).map((o: any) => ({
        id: String(o.id),
        simulationId: String(o.simulation_id),
        outputType: o.output_type,
        storageProvider: o.storage_provider,
        storageReference: String(o.storage_reference),
        fileFormat: String(o.file_format),
        fileSizeBytes: Number(o.file_size_bytes || 0),
        durationSec: Number(o.duration_sec || 0),
        resolution: String(o.resolution || '960x540'),
        outputVersion: Number(o.output_version || 1),
        status: o.status,
        createdAt: new Date(o.created_at).toISOString()
      })),
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString()
    });
  }
  return out;
}

export async function recordSimulationVideoOutput(params: {
  simulationId: string;
  userId: string;
  outputType: 'mp4_video' | 'webm_video';
  fileFormat: string;
  fileSizeBytes: number;
  durationSec: number;
  resolution: string;
  renderDurationMs: number;
}): Promise<SimulationOutputRecord> {
  await ensureSimulationTables();
  const output: SimulationOutputRecord = {
    id: makeId('simout'),
    simulationId: params.simulationId,
    outputType: params.outputType,
    storageProvider: 'browser_local',
    storageReference: `browser-download://${params.simulationId}_${Date.now()}.${params.outputType === 'mp4_video' ? 'mp4' : 'webm'}`,
    fileFormat: params.fileFormat,
    fileSizeBytes: params.fileSizeBytes,
    durationSec: params.durationSec,
    resolution: params.resolution,
    outputVersion: 1,
    status: 'ready',
    createdAt: new Date().toISOString()
  };

  if (!useLiveDb()) {
    const prev = memOutputs.get(params.simulationId) || [];
    memOutputs.set(params.simulationId, [output, ...prev]);
    const sim = memSimulations.get(params.simulationId);
    if (sim) sim.outputs = [output, ...(sim.outputs || [])];
    return output;
  }

  const sql = getSql();
  await sql`
    INSERT INTO mlc_simulation_outputs (
      id, simulation_id, output_type, storage_provider, storage_reference, file_format, file_size_bytes, duration_sec, resolution, output_version, status
    ) VALUES (
      ${output.id}, ${output.simulationId}, ${output.outputType}, ${output.storageProvider},
      ${output.storageReference}, ${output.fileFormat}, ${output.fileSizeBytes},
      ${output.durationSec}, ${output.resolution}, 1, 'ready'
    )
  `;
  return output;
}

export async function getSimulationMonitoringSummary(): Promise<SimulationMonitoringSummary> {
  await ensureSimulationTables();
  const settings = await getSimulationSettings();
  if (!useLiveDb()) {
    const all = Array.from(memSimulations.values());
    const allOutputs = Array.from(memOutputs.values()).flat();
    const videoOutputs = allOutputs.filter((o) => o.outputType !== 'browser_simulation');
    const totalExportBytes = videoOutputs.reduce((s, o) => s + o.fileSizeBytes, 0);
    const subjMap = new Map<string, number>();
    const langMap = new Map<string, number>();
    for (const s of all) {
      subjMap.set(s.subject, (subjMap.get(s.subject) || 0) + 1);
      langMap.set(s.language, (langMap.get(s.language) || 0) + 1);
    }
    return {
      totalSimulations: all.length,
      completedSimulations: all.filter((s) => s.status === 'ready' || s.status === 'approved').length,
      failedSimulations: all.filter((s) => s.status === 'failed').length,
      videoExports: videoOutputs.length,
      totalExportBytes,
      r2UsedGb: Number((totalExportBytes / (1024 ** 3)).toFixed(4)),
      r2CeilingGb: settings.r2StorageCeilingGb,
      bySubject: Array.from(subjMap.entries()).map(([subject, count]) => ({ subject, count })),
      byLanguage: Array.from(langMap.entries()).map(([language, count]) => ({ language, count }))
    };
  }

  const sql = getSql();
  const [simStats, outStats, bySubj, byLang] = await Promise.all([
    sql`SELECT COUNT(*) AS total,
               SUM(CASE WHEN status IN ('ready','approved') THEN 1 ELSE 0 END) AS ok,
               SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS fail
        FROM mlc_lesson_simulations`,
    sql`SELECT COUNT(*) AS exports, COALESCE(SUM(file_size_bytes), 0) AS bytes
        FROM mlc_simulation_outputs WHERE output_type != 'browser_simulation'`,
    sql`SELECT subject, COUNT(*) AS c FROM mlc_lesson_simulations GROUP BY subject`,
    sql`SELECT language, COUNT(*) AS c FROM mlc_lesson_simulations GROUP BY language`
  ]);
  const totalExportBytes = Number(outStats?.[0]?.bytes || 0);
  return {
    totalSimulations: Number(simStats?.[0]?.total || 0),
    completedSimulations: Number(simStats?.[0]?.ok || 0),
    failedSimulations: Number(simStats?.[0]?.fail || 0),
    videoExports: Number(outStats?.[0]?.exports || 0),
    totalExportBytes,
    r2UsedGb: Number((totalExportBytes / (1024 ** 3)).toFixed(4)),
    r2CeilingGb: settings.r2StorageCeilingGb,
    bySubject: (bySubj || []).map((r: any) => ({ subject: String(r.subject), count: Number(r.c || 0) })),
    byLanguage: (byLang || []).map((r: any) => ({ language: String(r.language), count: Number(r.c || 0) }))
  };
}
