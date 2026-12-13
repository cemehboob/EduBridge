/**
 * EduBridge Interactive Mathematics Question, Validation & Reusable Simulation Engine
 *
 * Enforces the 3 Mandatory Architectural Principles:
 * 1. Validate deterministically BEFORE simulation or publication (Generate -> Validate -> Approve -> Simulate -> Save -> Publish).
 * 2. Reusable database-driven simulation templates (5 initial templates serving hundreds of questions via JSON params).
 * 3. Zero AI tokens consumed during normal student interaction, replay, sliders, hints, or deterministic variations.
 */

import crypto from 'node:crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  evaluateFractionOperation,
  evaluateGeometryFormula,
  evaluateGraphPoint,
  evaluatePercentageCalculation,
  evaluateSafeArithmeticExpression,
  formatFraction,
  solveAndVerifyLinearEquation,
  validateMathQuestionDeterministically
} from './mathValidationEngine';
import type {
  MathDifficultyLevel,
  MathEngineAdminSettings,
  MathLearningMode,
  MathQuestionRecord,
  MathQuestionType,
  MathSimulationAttemptRecord,
  MathSimulationRecord,
  MathSimulationTemplateConfig,
  MathSimulationTemplateId,
  MathTopicRecord,
  MathValidationRecord
} from '../src/types/mathEngine';

export const SEED_MATH_TOPICS: MathTopicRecord[] = [
  {
    id: 'mtop_arithmetic',
    category: 'Basic Arithmetic',
    topicName: 'Basic Arithmetic & Number Operations',
    subtopics: ['Counting', 'Addition', 'Subtraction', 'Multiplication', 'Division', 'Number sequences', 'Place value', 'Rounding', 'Factors and multiples', 'Prime numbers'],
    gradeLevels: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5'],
    ageCohorts: ['early', 'junior'],
    recommendedTemplateId: 'number_line_arithmetic',
    active: true
  },
  {
    id: 'mtop_fractions',
    category: 'Fractions and Decimals',
    topicName: 'Fractions, Equivalent Parts & Decimals',
    subtopics: ['Proper and improper fractions', 'Mixed fractions', 'Equivalent fractions', 'Fraction addition and subtraction', 'Fraction multiplication and division', 'Decimal operations', 'Fraction-to-decimal conversion', 'Decimal-to-percentage conversion'],
    gradeLevels: ['Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'],
    ageCohorts: ['early', 'junior', 'academy'],
    recommendedTemplateId: 'fraction_visualizer',
    active: true
  },
  {
    id: 'mtop_percentages',
    category: 'Percentages and Ratios',
    topicName: 'Percentages, Ratios & Proportions',
    subtopics: ['Percentage calculation', 'Percentage increase and decrease', 'Ratios', 'Proportions', 'Direct and inverse proportion', 'Discounts', 'Profit and loss'],
    gradeLevels: ['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'],
    ageCohorts: ['junior', 'academy', 'pro'],
    recommendedTemplateId: 'fraction_visualizer',
    active: true
  },
  {
    id: 'mtop_algebra',
    category: 'Algebra',
    topicName: 'Algebraic Expressions & Linear Equations',
    subtopics: ['Variables and expressions', 'Simplification', 'Linear equations', 'Simultaneous equations', 'Inequalities', 'Factorization', 'Polynomials', 'Quadratic equations', 'Algebraic identities'],
    gradeLevels: ['Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'],
    ageCohorts: ['junior', 'academy', 'pro'],
    recommendedTemplateId: 'algebra_balance_scale',
    active: true
  },
  {
    id: 'mtop_geometry',
    category: 'Geometry and Measurement',
    topicName: 'Geometry, Area, Perimeter & Shapes',
    subtopics: ['Points, lines and angles', 'Triangles', 'Quadrilaterals', 'Circles', 'Perimeter', 'Area', 'Surface area', 'Volume', 'Coordinate geometry', 'Geometric transformations'],
    gradeLevels: ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'],
    ageCohorts: ['early', 'junior', 'academy', 'pro'],
    recommendedTemplateId: 'geometry_measurement',
    active: true
  },
  {
    id: 'mtop_graphs',
    category: 'Graphs and Functions',
    topicName: 'Cartesian Coordinates, Slope & Functions',
    subtopics: ['Number lines', 'Cartesian coordinates', 'Linear functions', 'Quadratic functions', 'Graph interpretation', 'Slope and intercept', 'Function transformations'],
    gradeLevels: ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11'],
    ageCohorts: ['junior', 'academy', 'pro'],
    recommendedTemplateId: 'coordinate_graph',
    active: true
  },
  {
    id: 'mtop_trig',
    category: 'Trigonometry',
    topicName: 'Trigonometry & Right-Angled Triangles',
    subtopics: ['Sine', 'Cosine', 'Tangent', 'Right-angled triangles', 'Unit circle', 'Trigonometric identities'],
    gradeLevels: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
    ageCohorts: ['academy', 'pro'],
    recommendedTemplateId: 'geometry_measurement',
    active: true
  },
  {
    id: 'mtop_stats',
    category: 'Statistics and Probability',
    topicName: 'Statistics, Mean/Median & Probability',
    subtopics: ['Mean', 'Median', 'Mode', 'Range', 'Data interpretation', 'Bar charts', 'Pie charts', 'Histograms', 'Theoretical probability', 'Experimental probability'],
    gradeLevels: ['Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'],
    ageCohorts: ['junior', 'academy', 'pro', 'senior'],
    recommendedTemplateId: 'number_line_arithmetic',
    active: true
  },
  {
    id: 'mtop_reallife',
    category: 'Real-Life Mathematics',
    topicName: 'Real-Life Math, Money & Speed/Distance',
    subtopics: ['Money and shopping', 'Time and calendar calculations', 'Speed, distance and time', 'Measurement and unit conversion', 'Simple and compound interest', 'Budgeting', 'Practical problem-solving'],
    gradeLevels: ['Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'],
    ageCohorts: ['early', 'junior', 'academy', 'pro', 'senior'],
    recommendedTemplateId: 'number_line_arithmetic',
    active: true
  }
];

export const SEED_MATH_TEMPLATES: MathSimulationTemplateConfig[] = [
  {
    id: 'number_line_arithmetic',
    name: 'Number Line & Arithmetic Simulator',
    version: '1.0.0',
    description: 'Interactive number line with animated forward/backward jumps, negative numbers, and arithmetic verification.',
    supportedTopics: ['Basic Arithmetic', 'Real-Life Mathematics', 'Statistics and Probability'],
    supportedQuestionTypes: ['numerical', 'mcq', 'word_problem', 'multi_step'],
    supportedAgeCohorts: ['early', 'junior', 'academy', 'pro', 'senior'],
    requiredParams: ['start', 'delta', 'op'],
    enabled: true
  },
  {
    id: 'fraction_visualizer',
    name: 'Fraction & Percentage Visualizer',
    version: '1.0.0',
    description: 'Interactive fraction circles and bars showing equivalent subdivisions, fraction operations, and percentages.',
    supportedTopics: ['Fractions and Decimals', 'Percentages and Ratios'],
    supportedQuestionTypes: ['mcq', 'numerical', 'word_problem'],
    supportedAgeCohorts: ['early', 'junior', 'academy', 'pro'],
    requiredParams: ['n1', 'd1', 'op', 'n2', 'd2'],
    enabled: true
  },
  {
    id: 'algebra_balance_scale',
    name: 'Algebra Balance Scale Simulator',
    version: '1.0.0',
    description: 'Interactive balanced beam demonstrating equal operations on both sides of linear equations and substitution proof.',
    supportedTopics: ['Algebra'],
    supportedQuestionTypes: ['equation_solving', 'numerical', 'mcq', 'multi_step'],
    supportedAgeCohorts: ['junior', 'academy', 'pro', 'senior'],
    requiredParams: ['a', 'b', 'c', 'variable'],
    enabled: true
  },
  {
    id: 'geometry_measurement',
    name: 'Geometry & Measurement Simulator',
    version: '1.0.0',
    description: 'Interactive Rectangle, Triangle, and Circle canvas with adjustable dimensions, animated unit grids, and live formulas.',
    supportedTopics: ['Geometry and Measurement', 'Trigonometry'],
    supportedQuestionTypes: ['geometry_measurement', 'numerical', 'mcq', 'word_problem'],
    supportedAgeCohorts: ['early', 'junior', 'academy', 'pro', 'senior'],
    requiredParams: ['shape', 'metric'],
    enabled: true
  },
  {
    id: 'coordinate_graph',
    name: 'Interactive Coordinate Graph Simulator',
    version: '1.0.0',
    description: 'Interactive Cartesian X/Y axes with live slope, intercept, quadratic curve sliders, and point plotting.',
    supportedTopics: ['Graphs and Functions', 'Algebra'],
    supportedQuestionTypes: ['graph_interpretation', 'numerical', 'mcq'],
    supportedAgeCohorts: ['junior', 'academy', 'pro', 'senior'],
    requiredParams: ['graphType'],
    enabled: true
  }
];

export const DEFAULT_MATH_ADMIN_SETTINGS: MathEngineAdminSettings = {
  mathematicsEnabled: true,
  requireTeacherApproval: false,
  studentSimulationEnabled: true,
  teacherSimulationEnabled: true,
  videoExportEnabled: true,
  allowFileUpload: true,
  allowCameraScan: true,
  maxUploadMb: 5,
  enabledQuestionTypes: ['mcq', 'true_false', 'numerical', 'equation_solving', 'word_problem', 'geometry_measurement', 'graph_interpretation', 'multi_step'],
  enabledDifficulties: ['Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert'],
  enabledTemplates: SEED_MATH_TEMPLATES.map((t) => t.id),
  defaultCurriculum: 'International STEM Core'
};

let mathTablesReady = false;
let memMathSettings: MathEngineAdminSettings = { ...DEFAULT_MATH_ADMIN_SETTINGS };
const memMathTopics = new Map<string, MathTopicRecord>(SEED_MATH_TOPICS.map((t) => [t.id, { ...t }]));
const memMathTemplates = new Map<string, MathSimulationTemplateConfig>(SEED_MATH_TEMPLATES.map((t) => [t.id, { ...t }]));
const memMathQuestions = new Map<string, MathQuestionRecord>();
const memMathValidations = new Map<string, MathValidationRecord[]>();
const memMathSimulations = new Map<string, MathSimulationRecord>();
const memMathAttempts = new Map<string, MathSimulationAttemptRecord[]>();

function useLiveDb(): boolean {
  return process.env.MLC_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export async function ensureMathEngineTables(): Promise<void> {
  if (mathTablesReady || !useLiveDb()) {
    mathTablesReady = true;
    return;
  }
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_settings (
      id VARCHAR(64) PRIMARY KEY,
      config_json LONGTEXT NOT NULL,
      updated_by VARCHAR(128) DEFAULT 'system',
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_math_topics (
      id VARCHAR(64) PRIMARY KEY,
      category VARCHAR(100) NOT NULL,
      topic_name VARCHAR(150) NOT NULL,
      subtopics_json TEXT NOT NULL,
      grade_levels_json TEXT NOT NULL,
      age_cohorts_json TEXT NOT NULL,
      recommended_template_id VARCHAR(64) NOT NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_math_simulation_templates (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
      description TEXT NOT NULL,
      supported_topics_json TEXT NOT NULL,
      supported_question_types_json TEXT NOT NULL,
      supported_age_cohorts_json TEXT NOT NULL,
      required_params_json TEXT NOT NULL,
      enabled TINYINT(1) NOT NULL DEFAULT 1,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_math_questions (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NOT NULL,
      lesson_version INT NOT NULL DEFAULT 1,
      subject VARCHAR(64) NOT NULL DEFAULT 'Mathematics',
      topic_id VARCHAR(64) NOT NULL,
      topic_name VARCHAR(150) NOT NULL,
      subtopic VARCHAR(150) NOT NULL DEFAULT '',
      grade_level VARCHAR(64) NOT NULL DEFAULT 'Grade 6',
      age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior',
      difficulty VARCHAR(32) NOT NULL DEFAULT 'Intermediate',
      question_type VARCHAR(48) NOT NULL DEFAULT 'numerical',
      question_statement TEXT NOT NULL,
      math_expression VARCHAR(255) NOT NULL DEFAULT '',
      options_json TEXT,
      correct_answer VARCHAR(255) NOT NULL,
      detailed_solution LONGTEXT NOT NULL,
      solution_steps_json LONGTEXT NOT NULL,
      concept_explanation TEXT,
      common_mistakes_json TEXT,
      hint_text TEXT,
      simulation_eligible TINYINT(1) NOT NULL DEFAULT 1,
      recommended_template_id VARCHAR(64) NOT NULL,
      simulation_params_json LONGTEXT NOT NULL,
      validation_status VARCHAR(32) NOT NULL DEFAULT 'pending_validation',
      approval_status VARCHAR(32) NOT NULL DEFAULT 'pending',
      publication_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      created_by VARCHAR(128) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_math_q_lesson (lesson_id, lesson_version)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_math_validation_records (
      id VARCHAR(64) PRIMARY KEY,
      question_id VARCHAR(64) NOT NULL,
      question_version INT NOT NULL DEFAULT 1,
      engine_name VARCHAR(128) NOT NULL,
      engine_version VARCHAR(32) NOT NULL,
      validation_status VARCHAR(32) NOT NULL,
      checks_performed_json LONGTEXT NOT NULL,
      validation_errors_json LONGTEXT NOT NULL,
      validated_answer VARCHAR(255) NOT NULL,
      validated_numeric_value DOUBLE NULL,
      validated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_math_val_q (question_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_math_simulations (
      id VARCHAR(64) PRIMARY KEY,
      lesson_id VARCHAR(64) NOT NULL,
      lesson_version INT NOT NULL DEFAULT 1,
      question_id VARCHAR(64) NOT NULL,
      template_id VARCHAR(64) NOT NULL,
      template_version VARCHAR(32) NOT NULL DEFAULT '1.0.0',
      title VARCHAR(255) NOT NULL,
      language VARCHAR(16) NOT NULL DEFAULT 'en',
      parameters_json LONGTEXT NOT NULL,
      validated_answer VARCHAR(255) NOT NULL,
      solution_steps_json LONGTEXT NOT NULL,
      hint_text TEXT,
      mistake_guidance TEXT,
      approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
      publication_status VARCHAR(32) NOT NULL DEFAULT 'published',
      created_by VARCHAR(128) NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_math_sim_lesson (lesson_id, lesson_version)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS mlc_math_simulation_attempts (
      id VARCHAR(64) PRIMARY KEY,
      student_id VARCHAR(128) NOT NULL,
      simulation_id VARCHAR(64) NOT NULL,
      question_id VARCHAR(64) NOT NULL,
      learning_mode VARCHAR(32) NOT NULL DEFAULT 'practice',
      submitted_answer VARCHAR(255) NOT NULL,
      is_correct TINYINT(1) NOT NULL DEFAULT 0,
      hints_used INT NOT NULL DEFAULT 0,
      interactions_count INT NOT NULL DEFAULT 0,
      time_spent_sec INT NOT NULL DEFAULT 0,
      score INT NOT NULL DEFAULT 0,
      completion_status VARCHAR(32) NOT NULL DEFAULT 'completed',
      started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_math_att_student (student_id, simulation_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_settings (id VARCHAR(64) PRIMARY KEY, config_json TEXT NOT NULL, updated_by VARCHAR(128) DEFAULT 'system', updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_topics (id VARCHAR(64) PRIMARY KEY, category VARCHAR(100) NOT NULL, topic_name VARCHAR(150) NOT NULL, subtopics_json TEXT NOT NULL, grade_levels_json TEXT NOT NULL, age_cohorts_json TEXT NOT NULL, recommended_template_id VARCHAR(64) NOT NULL, active BOOLEAN NOT NULL DEFAULT TRUE, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_simulation_templates (id VARCHAR(64) PRIMARY KEY, name VARCHAR(150) NOT NULL, version VARCHAR(32) NOT NULL DEFAULT '1.0.0', description TEXT NOT NULL, supported_topics_json TEXT NOT NULL, supported_question_types_json TEXT NOT NULL, supported_age_cohorts_json TEXT NOT NULL, required_params_json TEXT NOT NULL, enabled BOOLEAN NOT NULL DEFAULT TRUE, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_questions (id VARCHAR(64) PRIMARY KEY, lesson_id VARCHAR(64) NOT NULL, lesson_version INT NOT NULL DEFAULT 1, subject VARCHAR(64) NOT NULL DEFAULT 'Mathematics', topic_id VARCHAR(64) NOT NULL, topic_name VARCHAR(150) NOT NULL, subtopic VARCHAR(150) NOT NULL DEFAULT '', grade_level VARCHAR(64) NOT NULL DEFAULT 'Grade 6', age_cohort VARCHAR(32) NOT NULL DEFAULT 'junior', difficulty VARCHAR(32) NOT NULL DEFAULT 'Intermediate', question_type VARCHAR(48) NOT NULL DEFAULT 'numerical', question_statement TEXT NOT NULL, math_expression VARCHAR(255) NOT NULL DEFAULT '', options_json TEXT, correct_answer VARCHAR(255) NOT NULL, detailed_solution TEXT NOT NULL, solution_steps_json TEXT NOT NULL, concept_explanation TEXT, common_mistakes_json TEXT, hint_text TEXT, simulation_eligible BOOLEAN NOT NULL DEFAULT TRUE, recommended_template_id VARCHAR(64) NOT NULL, simulation_params_json TEXT NOT NULL, validation_status VARCHAR(32) NOT NULL DEFAULT 'pending_validation', approval_status VARCHAR(32) NOT NULL DEFAULT 'pending', publication_status VARCHAR(32) NOT NULL DEFAULT 'draft', created_by VARCHAR(128) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_validation_records (id VARCHAR(64) PRIMARY KEY, question_id VARCHAR(64) NOT NULL, question_version INT NOT NULL DEFAULT 1, engine_name VARCHAR(128) NOT NULL, engine_version VARCHAR(32) NOT NULL, validation_status VARCHAR(32) NOT NULL, checks_performed_json TEXT NOT NULL, validation_errors_json TEXT NOT NULL, validated_answer VARCHAR(255) NOT NULL, validated_numeric_value DOUBLE PRECISION NULL, validated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_simulations (id VARCHAR(64) PRIMARY KEY, lesson_id VARCHAR(64) NOT NULL, lesson_version INT NOT NULL DEFAULT 1, question_id VARCHAR(64) NOT NULL, template_id VARCHAR(64) NOT NULL, template_version VARCHAR(32) NOT NULL DEFAULT '1.0.0', title VARCHAR(255) NOT NULL, language VARCHAR(16) NOT NULL DEFAULT 'en', parameters_json TEXT NOT NULL, validated_answer VARCHAR(255) NOT NULL, solution_steps_json TEXT NOT NULL, hint_text TEXT, mistake_guidance TEXT, approval_status VARCHAR(32) NOT NULL DEFAULT 'approved', publication_status VARCHAR(32) NOT NULL DEFAULT 'published', created_by VARCHAR(128) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`CREATE TABLE IF NOT EXISTS mlc_math_simulation_attempts (id VARCHAR(64) PRIMARY KEY, student_id VARCHAR(128) NOT NULL, simulation_id VARCHAR(64) NOT NULL, question_id VARCHAR(64) NOT NULL, learning_mode VARCHAR(32) NOT NULL DEFAULT 'practice', submitted_answer VARCHAR(255) NOT NULL, is_correct BOOLEAN NOT NULL DEFAULT FALSE, hints_used INT NOT NULL DEFAULT 0, interactions_count INT NOT NULL DEFAULT 0, time_spent_sec INT NOT NULL DEFAULT 0, score INT NOT NULL DEFAULT 0, completion_status VARCHAR(32) NOT NULL DEFAULT 'completed', started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  }

  // Idempotently seed settings, topics & reusable simulation templates
  const existingSet = await sql`SELECT id FROM mlc_math_settings WHERE id = 'default' LIMIT 1`;
  if (!existingSet || existingSet.length === 0) {
    await sql`INSERT INTO mlc_math_settings (id, config_json, updated_by) VALUES ('default', ${JSON.stringify(DEFAULT_MATH_ADMIN_SETTINGS)}, 'system')`;
  }

  for (const t of SEED_MATH_TOPICS) {
    try {
      if (mysql) {
        await sql`INSERT IGNORE INTO mlc_math_topics (id, category, topic_name, subtopics_json, grade_levels_json, age_cohorts_json, recommended_template_id, active) VALUES (${t.id}, ${t.category}, ${t.topicName}, ${JSON.stringify(t.subtopics)}, ${JSON.stringify(t.gradeLevels)}, ${JSON.stringify(t.ageCohorts)}, ${t.recommendedTemplateId}, 1)`;
      } else {
        await sql`INSERT INTO mlc_math_topics (id, category, topic_name, subtopics_json, grade_levels_json, age_cohorts_json, recommended_template_id, active) VALUES (${t.id}, ${t.category}, ${t.topicName}, ${JSON.stringify(t.subtopics)}, ${JSON.stringify(t.gradeLevels)}, ${JSON.stringify(t.ageCohorts)}, ${t.recommendedTemplateId}, TRUE) ON CONFLICT (id) DO NOTHING`;
      }
    } catch {}
  }

  for (const tpl of SEED_MATH_TEMPLATES) {
    try {
      if (mysql) {
        await sql`INSERT IGNORE INTO mlc_math_simulation_templates (id, name, version, description, supported_topics_json, supported_question_types_json, supported_age_cohorts_json, required_params_json, enabled) VALUES (${tpl.id}, ${tpl.name}, ${tpl.version}, ${tpl.description}, ${JSON.stringify(tpl.supportedTopics)}, ${JSON.stringify(tpl.supportedQuestionTypes)}, ${JSON.stringify(tpl.supportedAgeCohorts)}, ${JSON.stringify(tpl.requiredParams)}, 1)`;
      } else {
        await sql`INSERT INTO mlc_math_simulation_templates (id, name, version, description, supported_topics_json, supported_question_types_json, supported_age_cohorts_json, required_params_json, enabled) VALUES (${tpl.id}, ${tpl.name}, ${tpl.version}, ${tpl.description}, ${JSON.stringify(tpl.supportedTopics)}, ${JSON.stringify(tpl.supportedQuestionTypes)}, ${JSON.stringify(tpl.supportedAgeCohorts)}, ${JSON.stringify(tpl.requiredParams)}, TRUE) ON CONFLICT (id) DO NOTHING`;
      }
    } catch {}
  }

  mathTablesReady = true;
}

export async function getMathAdminSettings(): Promise<MathEngineAdminSettings> {
  await ensureMathEngineTables();
  if (!useLiveDb()) return { ...memMathSettings };
  try {
    const sql = getSql();
    const rows = await sql`SELECT config_json FROM mlc_math_settings WHERE id = 'default' LIMIT 1`;
    if (rows?.[0]?.config_json) {
      return { ...DEFAULT_MATH_ADMIN_SETTINGS, ...JSON.parse(rows[0].config_json) };
    }
  } catch {}
  return { ...DEFAULT_MATH_ADMIN_SETTINGS };
}

export async function updateMathAdminSettings(
  patch: Partial<MathEngineAdminSettings>,
  actorId: string
): Promise<MathEngineAdminSettings> {
  await ensureMathEngineTables();
  const current = await getMathAdminSettings();
  const next: MathEngineAdminSettings = { ...current, ...patch };
  if (!useLiveDb()) {
    memMathSettings = next;
    return next;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`INSERT INTO mlc_math_settings (id, config_json, updated_by) VALUES ('default', ${JSON.stringify(next)}, ${actorId}) ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_by = VALUES(updated_by)`;
  } else {
    await sql`INSERT INTO mlc_math_settings (id, config_json, updated_by) VALUES ('default', ${JSON.stringify(next)}, ${actorId}) ON CONFLICT (id) DO UPDATE SET config_json = EXCLUDED.config_json, updated_by = EXCLUDED.updated_by, updated_at = NOW()`;
  }
  return next;
}

export async function listMathTopics(onlyActive = true): Promise<MathTopicRecord[]> {
  await ensureMathEngineTables();
  if (!useLiveDb()) {
    const all = Array.from(memMathTopics.values());
    return onlyActive ? all.filter((t) => t.active) : all;
  }
  const sql = getSql();
  const rows = onlyActive
    ? await sql`SELECT * FROM mlc_math_topics WHERE active = ${isMysql() ? 1 : true} ORDER BY category ASC`
    : await sql`SELECT * FROM mlc_math_topics ORDER BY category ASC`;
  return (rows || []).map((r: any) => ({
    id: String(r.id),
    category: String(r.category),
    topicName: String(r.topic_name),
    subtopics: JSON.parse(r.subtopics_json || '[]'),
    gradeLevels: JSON.parse(r.grade_levels_json || '[]'),
    ageCohorts: JSON.parse(r.age_cohorts_json || '[]'),
    recommendedTemplateId: r.recommended_template_id as MathSimulationTemplateId,
    active: Boolean(r.active)
  }));
}

export async function listMathTemplates(onlyEnabled = false): Promise<MathSimulationTemplateConfig[]> {
  await ensureMathEngineTables();
  if (!useLiveDb()) {
    const all = Array.from(memMathTemplates.values());
    return onlyEnabled ? all.filter((t) => t.enabled) : all;
  }
  const sql = getSql();
  const rows = onlyEnabled
    ? await sql`SELECT * FROM mlc_math_simulation_templates WHERE enabled = ${isMysql() ? 1 : true}`
    : await sql`SELECT * FROM mlc_math_simulation_templates`;
  return (rows || []).map((r: any) => ({
    id: r.id as MathSimulationTemplateId,
    name: String(r.name),
    version: String(r.version || '1.0.0'),
    description: String(r.description),
    supportedTopics: JSON.parse(r.supported_topics_json || '[]'),
    supportedQuestionTypes: JSON.parse(r.supported_question_types_json || '[]'),
    supportedAgeCohorts: JSON.parse(r.supported_age_cohorts_json || '[]'),
    requiredParams: JSON.parse(r.required_params_json || '[]'),
    enabled: Boolean(r.enabled)
  }));
}

export async function toggleMathTopicActive(topicId: string, active: boolean): Promise<void> {
  await ensureMathEngineTables();
  if (!useLiveDb()) {
    const t = memMathTopics.get(topicId);
    if (t) t.active = active;
    return;
  }
  const sql = getSql();
  await sql`UPDATE mlc_math_topics SET active = ${isMysql() ? (active ? 1 : 0) : active} WHERE id = ${topicId}`;
}

export async function toggleMathTemplateEnabled(templateId: MathSimulationTemplateId, enabled: boolean): Promise<void> {
  await ensureMathEngineTables();
  if (!useLiveDb()) {
    const t = memMathTemplates.get(templateId);
    if (t) t.enabled = enabled;
    return;
  }
  const sql = getSql();
  await sql`UPDATE mlc_math_simulation_templates SET enabled = ${isMysql() ? (enabled ? 1 : 0) : enabled} WHERE id = ${templateId}`;
}

// ============================================================================
// DETERMINISTIC PARAMETERIZED QUESTION BUILDER (Zero AI Tokens for Variations!)
// ============================================================================

export function recommendMathTemplate(topicOrText: string): MathSimulationTemplateId {
  const s = String(topicOrText || '').toLowerCase();
  if (s.includes('fraction') || s.includes('decimal') || s.includes('percent') || s.includes('ratio') || s.includes('discount')) {
    return 'fraction_visualizer';
  }
  if (s.includes('algebra') || s.includes('equation') || s.includes('linear') || s.includes('variable') || s.includes('solve')) {
    return 'algebra_balance_scale';
  }
  if (s.includes('geometry') || s.includes('area') || s.includes('perimeter') || s.includes('triangle') || s.includes('circle') || s.includes('rectangle') || s.includes('trig')) {
    return 'geometry_measurement';
  }
  if (s.includes('graph') || s.includes('coordinate') || s.includes('slope') || s.includes('function') || s.includes('quadratic') || s.includes('parabola')) {
    return 'coordinate_graph';
  }
  return 'number_line_arithmetic';
}

interface RawBuiltMathQuestion {
  questionType: MathQuestionType;
  questionStatement: string;
  mathExpression: string;
  options: string[];
  correctAnswer: string;
  solutionSteps: string[];
  conceptExplanation: string;
  commonMistakes: string[];
  hintText: string;
  recommendedTemplateId: MathSimulationTemplateId;
  simulationParams: Record<string, any>;
}

function buildDeterministicMathQuestions(
  templateId: MathSimulationTemplateId,
  difficulty: MathDifficultyLevel,
  count: number,
  seedOffset = 0
): RawBuiltMathQuestion[] {
  const out: RawBuiltMathQuestion[] = [];
  const scale = difficulty === 'Beginner' ? 1 : difficulty === 'Easy' ? 2 : difficulty === 'Intermediate' ? 3 : 4;

  for (let i = 0; i < count; i++) {
    const idx = i + seedOffset;
    if (templateId === 'algebra_balance_scale') {
      const a = 2 + (idx % 4);
      const x = 3 + ((idx * 2 + scale) % 7);
      const isSub = idx % 2 === 1;
      const bAbs = 2 + ((idx * 3 + 2) % 8);
      const b = isSub ? -bAbs : bAbs;
      const c = a * x + b;
      const expr = `${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}`;
      const sol = solveAndVerifyLinearEquation(expr)!;
      const ans = `x = ${sol.xValue}`;
      out.push({
        questionType: 'equation_solving',
        questionStatement: `Solve the linear equation ${expr} for x.`,
        mathExpression: expr,
        options: [ans, `x = ${sol.xValue + 2}`, `x = ${Math.max(1, sol.xValue - 1)}`, `x = ${sol.xValue + a}`],
        correctAnswer: ans,
        solutionSteps: sol.verifiedSteps,
        conceptExplanation: 'Perform the exact same inverse operation on both sides of the equation to keep the balance scale level and isolate x.',
        commonMistakes: ['Forgetting to apply the operation to both sides', 'Adding instead of subtracting the constant term'],
        hintText: `First ${b > 0 ? 'subtract' : 'add'} ${Math.abs(b)} on both sides, then divide both sides by ${a}.`,
        recommendedTemplateId: 'algebra_balance_scale',
        simulationParams: { kind: 'algebra', a, b, c, variable: 'x', expectedX: sol.xValue }
      });
    } else if (templateId === 'fraction_visualizer') {
      const presets: Array<{ n1: number; d1: number; op: '+' | '-' | '*'; n2: number; d2: number }> = [
        { n1: 1, d1: 2, op: '+', n2: 1, d2: 4 },
        { n1: 3, d1: 4, op: '-', n2: 1, d2: 4 },
        { n1: 2, d1: 3, op: '*', n2: 3, d2: 5 },
        { n1: 1, d1: 3, op: '+', n2: 1, d2: 6 },
        { n1: 5, d1: 6, op: '-', n2: 1, d2: 3 }
      ];
      const p = presets[idx % presets.length];
      const r = evaluateFractionOperation(p.n1, p.d1, p.op, p.n2, p.d2);
      const ans = formatFraction(r);
      const opSym = p.op === '*' ? '×' : p.op;
      const expr = `${p.n1}/${p.d1} ${opSym} ${p.n2}/${p.d2}`;
      const steps =
        p.op === '*'
          ? [
              `Multiply numerators: ${p.n1} × ${p.n2} = ${p.n1 * p.n2}`,
              `Multiply denominators: ${p.d1} × ${p.d2} = ${p.d1 * p.d2}`,
              `Simplify ${p.n1 * p.n2}/${p.d1 * p.d2} = ${ans}`
            ]
          : [
              `Find common denominator for ${p.d1} and ${p.d2}: ${p.d1 * p.d2}`,
              `Rewrite as equivalent parts: ${p.n1 * p.d2}/${p.d1 * p.d2} ${opSym} ${p.n2 * p.d1}/${p.d1 * p.d2}`,
              `Combine numerators and simplify to ${ans}`
            ];
      out.push({
        questionType: 'mcq',
        questionStatement: `Calculate and simplify ${expr}.`,
        mathExpression: expr,
        options: Array.from(new Set([ans, `${r.num + 1}/${r.den + 1}`, `${Math.max(1, r.num)}/${r.den + 2}`, `${r.num + 2}/${r.den + 3}`])).slice(0, 4),
        correctAnswer: ans,
        solutionSteps: steps,
        conceptExplanation: 'Fractions represent equal parts of a whole. For addition/subtraction, express both fractions with the same denominator before combining.',
        commonMistakes: ['Adding denominators together directly', 'Forgetting to simplify the final fraction'],
        hintText: p.op === '*' ? 'Multiply numerator × numerator and denominator × denominator.' : 'Convert both fractions to equal-sized parts (common denominator) first.',
        recommendedTemplateId: 'fraction_visualizer',
        simulationParams: { kind: 'fraction', ...p, expectedResult: ans }
      });
    } else if (templateId === 'geometry_measurement') {
      const shapes: Array<{ shape: 'rectangle' | 'triangle' | 'circle'; metric: 'area' | 'perimeter'; length?: number; width?: number; base?: number; height?: number; radius?: number }> = [
        { shape: 'rectangle', metric: 'area', length: 8 + (idx % 4), width: 5 + (idx % 3) },
        { shape: 'triangle', metric: 'area', base: 10 + (idx % 3) * 2, height: 6 + (idx % 3) * 2 },
        { shape: 'circle', metric: 'area', radius: 7 + (idx % 3) },
        { shape: 'rectangle', metric: 'perimeter', length: 9 + (idx % 4), width: 4 + (idx % 3) }
      ];
      const g = shapes[idx % shapes.length];
      const val = evaluateGeometryFormula(g);
      const ans = String(val);
      const stmt =
        g.shape === 'rectangle'
          ? `Calculate the ${g.metric} of a rectangle with length ${g.length} cm and width ${g.width} cm.`
          : g.shape === 'triangle'
            ? `Calculate the area of a triangle with base ${g.base} cm and height ${g.height} cm.`
            : `Calculate the area of a circle with radius ${g.radius} cm (rounded to 2 decimal places).`;
      const steps =
        g.shape === 'rectangle' && g.metric === 'area'
          ? ['Formula: Area = Length × Width', `Substitute: Area = ${g.length} × ${g.width} = ${val} cm²`]
          : g.shape === 'rectangle'
            ? ['Formula: Perimeter = 2 × (Length + Width)', `Substitute: 2 × (${g.length} + ${g.width}) = ${val} cm`]
            : g.shape === 'triangle'
              ? ['Formula: Area = ½ × Base × Height', `Substitute: 0.5 × ${g.base} × ${g.height} = ${val} cm²`]
              : ['Formula: Area = π × r²', `Substitute: π × ${g.radius}² ≈ ${val} cm²`];
      out.push({
        questionType: 'geometry_measurement',
        questionStatement: stmt,
        mathExpression:
          g.shape === 'rectangle' && g.metric === 'area'
            ? `${g.length} * ${g.width}`
            : g.shape === 'rectangle'
              ? `2 * (${g.length} + ${g.width})`
              : g.shape === 'triangle'
                ? `0.5 * ${g.base} * ${g.height}`
                : `3.14159 * ${g.radius}^2`,
        options: [ans, String(Number((val + 6).toFixed(2))), String(Number((val * 2).toFixed(2))), String(Number(Math.max(1, val - 5).toFixed(2)))],
        correctAnswer: ans,
        solutionSteps: steps,
        conceptExplanation: 'Geometry formulas connect linear dimensions (length, width, base, height, radius) to enclosed area or boundary perimeter.',
        commonMistakes: ['Confusing area with perimeter', 'Forgetting the ½ factor for triangles or squaring radius for circles'],
        hintText: steps[0],
        recommendedTemplateId: 'geometry_measurement',
        simulationParams: { kind: 'geometry', ...g, expectedResult: val }
      });
    } else if (templateId === 'coordinate_graph') {
      const isQuad = idx % 3 === 2;
      const m = 2 + (idx % 3);
      const b = 1 + (idx % 4);
      const testX = 2 + (idx % 3);
      const yVal = isQuad
        ? evaluateGraphPoint({ graphType: 'quadratic', a: 1, b: 0, c: 0, x: testX })
        : evaluateGraphPoint({ graphType: 'linear', m, b, x: testX });
      const ans = String(yVal);
      const eqLabel = isQuad ? 'y = x²' : `y = ${m}x + ${b}`;
      out.push({
        questionType: 'graph_interpretation',
        questionStatement: `On the graph of ${eqLabel}, find the y-coordinate when x = ${testX}.`,
        mathExpression: isQuad ? `${testX}^2` : `${m} * ${testX} + ${b}`,
        options: [ans, String(yVal + 2), String(yVal - 1), String(yVal + m)],
        correctAnswer: ans,
        solutionSteps: isQuad
          ? [`Start with ${eqLabel}`, `Substitute x = ${testX}: y = (${testX})² = ${yVal}`]
          : [`Start with ${eqLabel} (slope m = ${m}, y-intercept b = ${b})`, `Substitute x = ${testX}: y = ${m}(${testX}) + ${b} = ${yVal}`],
        conceptExplanation: 'Every point (x, y) on a function graph satisfies its equation. Changing slope m tilts the line; changing b shifts it vertically.',
        commonMistakes: ['Swapping x and y coordinates', 'Adding slope and intercept before multiplying by x'],
        hintText: `Replace x with ${testX} in ${eqLabel} and evaluate carefully.`,
        recommendedTemplateId: 'coordinate_graph',
        simulationParams: isQuad
          ? { kind: 'coordinate_graph', graphType: 'quadratic', a: 1, b: 0, c: 0, testX, expectedY: yVal }
          : { kind: 'coordinate_graph', graphType: 'linear', m, b, testX, expectedY: yVal }
      });
    } else {
      // number_line_arithmetic
      const isSub = idx % 2 === 1;
      const start = 5 + ((idx * 3 + scale * 2) % 12);
      const delta = 3 + ((idx * 2 + scale) % 8);
      const expr = isSub ? `${start} - ${delta}` : `${start} + ${delta}`;
      const val = evaluateSafeArithmeticExpression(expr);
      const ans = String(val);
      out.push({
        questionType: 'numerical',
        questionStatement: `Use the number line to calculate ${expr}.`,
        mathExpression: expr,
        options: [ans, String(val + 2), String(val - 1), String(val + 3)],
        correctAnswer: ans,
        solutionSteps: [
          `Start at ${start} on the number line.`,
          `Move ${delta} units to the ${isSub ? 'left (subtract)' : 'right (add)'}.`,
          `Land on ${val}. Therefore, ${expr} = ${val}.`
        ],
        conceptExplanation: 'Addition moves rightward on a number line while subtraction moves leftward, including across zero into negative integers.',
        commonMistakes: ['Counting the starting position as the first jump', 'Moving in the wrong direction for subtraction'],
        hintText: `Begin at ${start} and count ${delta} steps ${isSub ? 'backward' : 'forward'}.`,
        recommendedTemplateId: 'number_line_arithmetic',
        simulationParams: { kind: 'number_line', start, delta, op: isSub ? '-' : '+', expectedResult: val }
      });
    }
  }
  return out;
}

async function persistMathQuestionAndValidation(
  q: MathQuestionRecord,
  valRec: MathValidationRecord
): Promise<void> {
  if (!useLiveDb()) {
    memMathQuestions.set(q.id, q);
    const prev = memMathValidations.get(q.id) || [];
    memMathValidations.set(q.id, [valRec, ...prev]);
    return;
  }
  const sql = getSql();
  const mysql = isMysql();
  await sql`
    INSERT INTO mlc_math_questions (
      id, lesson_id, lesson_version, subject, topic_id, topic_name, subtopic, grade_level, age_cohort,
      difficulty, question_type, question_statement, math_expression, options_json, correct_answer,
      detailed_solution, solution_steps_json, concept_explanation, common_mistakes_json, hint_text,
      simulation_eligible, recommended_template_id, simulation_params_json, validation_status,
      approval_status, publication_status, created_by
    ) VALUES (
      ${q.id}, ${q.lessonId}, ${q.lessonVersion}, 'Mathematics', ${q.topicId}, ${q.topicName}, ${q.subtopic},
      ${q.gradeLevel}, ${q.ageCohort}, ${q.difficulty}, ${q.questionType}, ${q.questionStatement},
      ${q.mathExpression}, ${JSON.stringify(q.options)}, ${q.correctAnswer}, ${q.detailedSolution},
      ${JSON.stringify(q.solutionSteps)}, ${q.conceptExplanation}, ${JSON.stringify(q.commonMistakes)},
      ${q.hintText}, ${mysql ? (q.simulationEligible ? 1 : 0) : q.simulationEligible},
      ${q.recommendedTemplateId}, ${JSON.stringify(q.simulationParams)}, ${q.validationStatus},
      ${q.approvalStatus}, ${q.publicationStatus}, ${q.createdBy}
    )
  `;
  await sql`
    INSERT INTO mlc_math_validation_records (
      id, question_id, question_version, engine_name, engine_version, validation_status,
      checks_performed_json, validation_errors_json, validated_answer, validated_numeric_value
    ) VALUES (
      ${valRec.id}, ${valRec.questionId}, ${valRec.questionVersion}, ${valRec.engineName},
      ${valRec.engineVersion}, ${valRec.validationStatus}, ${JSON.stringify(valRec.checksPerformed)},
      ${JSON.stringify(valRec.validationErrors)}, ${valRec.validatedAnswer}, ${valRec.validatedNumericValue}
    )
  `;
}

export async function generateValidatedMathQuestions(params: {
  lessonId: string;
  lessonVersion?: number;
  topicId?: string;
  topicName: string;
  subtopic?: string;
  gradeLevel?: string;
  ageCohort?: string;
  difficulty?: MathDifficultyLevel;
  count?: number;
  templateOverride?: MathSimulationTemplateId;
  userId: string;
  userRole: string;
}): Promise<MathQuestionRecord[]> {
  await ensureMathEngineTables();
  const settings = await getMathAdminSettings();
  if (!settings.mathematicsEnabled) {
    throw new Error('Mathematics Engine is currently disabled by Admin.');
  }

  const templateId = params.templateOverride || recommendMathTemplate(`${params.topicName} ${params.subtopic || ''}`);
  const difficulty = params.difficulty || 'Intermediate';
  const count = Math.max(1, Math.min(8, Number(params.count || 3)));
  const rawList = buildDeterministicMathQuestions(templateId, difficulty, count, Math.floor(Math.random() * 5));

  const saved: MathQuestionRecord[] = [];
  const now = new Date().toISOString();

  for (const raw of rawList) {
    const qId = makeId('mq');
    // MANDATORY PRINCIPLE 1: Independent Deterministic Validation BEFORE saving/simulating/publishing
    const valRec = validateMathQuestionDeterministically({
      questionId: qId,
      questionVersion: 1,
      questionType: raw.questionType,
      questionStatement: raw.questionStatement,
      mathExpression: raw.mathExpression,
      options: raw.options,
      claimedAnswer: raw.correctAnswer,
      solutionSteps: raw.solutionSteps,
      templateId: raw.recommendedTemplateId,
      simulationParams: raw.simulationParams
    });

    const isVerified = valRec.validationStatus === 'verified';
    const autoPublish = isVerified && !settings.requireTeacherApproval;
    const record: MathQuestionRecord = {
      id: qId,
      lessonId: params.lessonId,
      lessonVersion: params.lessonVersion || 1,
      subject: 'Mathematics',
      topicId: params.topicId || 'mtop_arithmetic',
      topicName: params.topicName,
      subtopic: params.subtopic || '',
      gradeLevel: params.gradeLevel || 'Grade 6',
      ageCohort: params.ageCohort || 'junior',
      difficulty,
      questionType: raw.questionType,
      questionStatement: raw.questionStatement,
      mathExpression: raw.mathExpression,
      options: raw.options,
      correctAnswer: raw.correctAnswer,
      detailedSolution: raw.solutionSteps.join(' → '),
      solutionSteps: raw.solutionSteps,
      conceptExplanation: raw.conceptExplanation,
      commonMistakes: raw.commonMistakes,
      hintText: raw.hintText,
      simulationEligible: isVerified,
      recommendedTemplateId: raw.recommendedTemplateId,
      simulationParams: raw.simulationParams,
      validationStatus: valRec.validationStatus,
      approvalStatus: autoPublish ? 'approved' : 'pending',
      publicationStatus: autoPublish ? 'published' : 'draft',
      validationRecord: valRec,
      createdBy: params.userId,
      createdAt: now,
      updatedAt: now
    };
    await persistMathQuestionAndValidation(record, valRec);
    saved.push(record);
  }
  return saved;
}

export async function generateMathQuestionVariation(
  sourceQuestionId: string,
  userId: string
): Promise<MathQuestionRecord> {
  await ensureMathEngineTables();
  const existing = await getMathQuestionById(sourceQuestionId);
  if (!existing) throw new Error('Source mathematics question not found.');

  // Zero AI tokens: deterministic parameterized variation + deterministic validation
  const raw = buildDeterministicMathQuestions(
    existing.recommendedTemplateId,
    existing.difficulty,
    1,
    Math.floor(Math.random() * 50) + 3
  )[0];
  const qId = makeId('mqvar');
  const valRec = validateMathQuestionDeterministically({
    questionId: qId,
    questionVersion: 1,
    questionType: raw.questionType,
    questionStatement: raw.questionStatement,
    mathExpression: raw.mathExpression,
    options: raw.options,
    claimedAnswer: raw.correctAnswer,
    solutionSteps: raw.solutionSteps,
    templateId: raw.recommendedTemplateId,
    simulationParams: raw.simulationParams
  });
  const isVerified = valRec.validationStatus === 'verified';
  const now = new Date().toISOString();
  const record: MathQuestionRecord = {
    ...existing,
    id: qId,
    questionStatement: raw.questionStatement,
    mathExpression: raw.mathExpression,
    options: raw.options,
    correctAnswer: raw.correctAnswer,
    detailedSolution: raw.solutionSteps.join(' → '),
    solutionSteps: raw.solutionSteps,
    hintText: raw.hintText,
    simulationEligible: isVerified,
    simulationParams: raw.simulationParams,
    validationStatus: valRec.validationStatus,
    approvalStatus: isVerified ? 'approved' : 'pending',
    publicationStatus: isVerified ? 'published' : 'draft',
    validationRecord: valRec,
    createdBy: userId,
    createdAt: now,
    updatedAt: now
  };
  await persistMathQuestionAndValidation(record, valRec);
  return record;
}

export async function getMathQuestionById(questionId: string): Promise<MathQuestionRecord | null> {
  await ensureMathEngineTables();
  if (!useLiveDb()) return memMathQuestions.get(questionId) || null;
  const sql = getSql();
  const rows = await sql`SELECT * FROM mlc_math_questions WHERE id = ${questionId} LIMIT 1`;
  if (!rows?.[0]) return null;
  const r = rows[0];
  return {
    id: String(r.id),
    lessonId: String(r.lesson_id),
    lessonVersion: Number(r.lesson_version || 1),
    subject: 'Mathematics',
    topicId: String(r.topic_id),
    topicName: String(r.topic_name),
    subtopic: String(r.subtopic || ''),
    gradeLevel: String(r.grade_level || 'Grade 6'),
    ageCohort: String(r.age_cohort || 'junior'),
    difficulty: r.difficulty as MathDifficultyLevel,
    questionType: r.question_type as MathQuestionType,
    questionStatement: String(r.question_statement),
    mathExpression: String(r.math_expression || ''),
    options: JSON.parse(r.options_json || '[]'),
    correctAnswer: String(r.correct_answer),
    detailedSolution: String(r.detailed_solution || ''),
    solutionSteps: JSON.parse(r.solution_steps_json || '[]'),
    conceptExplanation: String(r.concept_explanation || ''),
    commonMistakes: JSON.parse(r.common_mistakes_json || '[]'),
    hintText: String(r.hint_text || ''),
    simulationEligible: Boolean(r.simulation_eligible),
    recommendedTemplateId: r.recommended_template_id as MathSimulationTemplateId,
    simulationParams: JSON.parse(r.simulation_params_json || '{}'),
    validationStatus: r.validation_status,
    approvalStatus: r.approval_status,
    publicationStatus: r.publication_status,
    createdBy: String(r.created_by),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString()
  };
}

export async function listMathQuestionsForLesson(lessonId: string): Promise<MathQuestionRecord[]> {
  await ensureMathEngineTables();
  if (!useLiveDb()) {
    return Array.from(memMathQuestions.values())
      .filter((q) => q.lessonId === lessonId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const sql = getSql();
  const rows = await sql`SELECT * FROM mlc_math_questions WHERE lesson_id = ${lessonId} ORDER BY created_at DESC LIMIT 30`;
  return (rows || []).map((r: any) => ({
    id: String(r.id),
    lessonId: String(r.lesson_id),
    lessonVersion: Number(r.lesson_version || 1),
    subject: 'Mathematics',
    topicId: String(r.topic_id),
    topicName: String(r.topic_name),
    subtopic: String(r.subtopic || ''),
    gradeLevel: String(r.grade_level || 'Grade 6'),
    ageCohort: String(r.age_cohort || 'junior'),
    difficulty: r.difficulty as MathDifficultyLevel,
    questionType: r.question_type as MathQuestionType,
    questionStatement: String(r.question_statement),
    mathExpression: String(r.math_expression || ''),
    options: JSON.parse(r.options_json || '[]'),
    correctAnswer: String(r.correct_answer),
    detailedSolution: String(r.detailed_solution || ''),
    solutionSteps: JSON.parse(r.solution_steps_json || '[]'),
    conceptExplanation: String(r.concept_explanation || ''),
    commonMistakes: JSON.parse(r.common_mistakes_json || '[]'),
    hintText: String(r.hint_text || ''),
    simulationEligible: Boolean(r.simulation_eligible),
    recommendedTemplateId: r.recommended_template_id as MathSimulationTemplateId,
    simulationParams: JSON.parse(r.simulation_params_json || '{}'),
    validationStatus: r.validation_status,
    approvalStatus: r.approval_status,
    publicationStatus: r.publication_status,
    createdBy: String(r.created_by),
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString()
  }));
}

/**
 * Principle 2 & 3: Create or reuse a saved DB simulation config for a mathematically VERIFIED question.
 * Consumes 0 AI tokens!
 */
export async function createOrReuseMathSimulation(params: {
  questionId: string;
  templateId?: MathSimulationTemplateId;
  language?: string;
  userId: string;
  userRole: string;
}): Promise<{ simulation: MathSimulationRecord; reused: boolean; aiTokensUsed: 0 }> {
  await ensureMathEngineTables();
  const settings = await getMathAdminSettings();
  if (!settings.mathematicsEnabled) throw new Error('Mathematics Engine is disabled by Admin.');

  const q = await getMathQuestionById(params.questionId);
  if (!q) throw new Error('Mathematics question not found.');
  if (q.validationStatus !== 'verified') {
    throw new Error(
      `Cannot generate simulation: question is "${q.validationStatus}". Only deterministically verified math questions are eligible for simulation.`
    );
  }

  const chosenTemplate = params.templateId || q.recommendedTemplateId;
  const templates = await listMathTemplates(true);
  const tplConfig = templates.find((t) => t.id === chosenTemplate);
  if (!tplConfig) {
    throw new Error(`Simulation template "${chosenTemplate}" is disabled by Admin.`);
  }

  const lang = (params.language || 'en').toLowerCase();

  // Reuse existing saved simulation config if already persisted for this question + template + language (Principle 3)
  if (!useLiveDb()) {
    const existing = Array.from(memMathSimulations.values()).find(
      (s) => s.questionId === q.id && s.templateId === chosenTemplate && s.language === lang
    );
    if (existing) return { simulation: existing, reused: true, aiTokensUsed: 0 };
  } else {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM mlc_math_simulations
      WHERE question_id = ${q.id} AND template_id = ${chosenTemplate} AND language = ${lang}
      LIMIT 1
    `;
    if (rows?.[0]) {
      const r = rows[0];
      return {
        simulation: {
          id: String(r.id),
          lessonId: String(r.lesson_id),
          lessonVersion: Number(r.lesson_version || 1),
          questionId: String(r.question_id),
          templateId: r.template_id as MathSimulationTemplateId,
          templateVersion: String(r.template_version || '1.0.0'),
          title: String(r.title),
          language: String(r.language || 'en'),
          parameters: JSON.parse(r.parameters_json || '{}'),
          validatedAnswer: String(r.validated_answer),
          solutionSteps: JSON.parse(r.solution_steps_json || '[]'),
          hintText: String(r.hint_text || ''),
          mistakeGuidance: String(r.mistake_guidance || ''),
          approvalStatus: r.approval_status,
          publicationStatus: r.publication_status,
          createdBy: String(r.created_by),
          createdAt: new Date(r.created_at).toISOString(),
          updatedAt: new Date(r.updated_at).toISOString()
        },
        reused: true,
        aiTokensUsed: 0
      };
    }
  }

  const now = new Date().toISOString();
  const sim: MathSimulationRecord = {
    id: makeId('msim'),
    lessonId: q.lessonId,
    lessonVersion: q.lessonVersion,
    questionId: q.id,
    templateId: chosenTemplate,
    templateVersion: tplConfig.version,
    title: `${tplConfig.name}: ${q.mathExpression || q.topicName}`,
    language: lang,
    parameters: q.simulationParams,
    validatedAnswer: q.correctAnswer,
    solutionSteps: q.solutionSteps,
    hintText: q.hintText,
    mistakeGuidance: q.commonMistakes.join(' • ') || 'Check each step carefully and verify your arithmetic.',
    approvalStatus: settings.requireTeacherApproval && params.userRole === 'student' ? 'pending' : 'approved',
    publicationStatus: settings.requireTeacherApproval && params.userRole === 'student' ? 'draft' : 'published',
    createdBy: params.userId,
    createdAt: now,
    updatedAt: now
  };

  if (!useLiveDb()) {
    memMathSimulations.set(sim.id, sim);
  } else {
    const sql = getSql();
    await sql`
      INSERT INTO mlc_math_simulations (
        id, lesson_id, lesson_version, question_id, template_id, template_version, title, language,
        parameters_json, validated_answer, solution_steps_json, hint_text, mistake_guidance,
        approval_status, publication_status, created_by
      ) VALUES (
        ${sim.id}, ${sim.lessonId}, ${sim.lessonVersion}, ${sim.questionId}, ${sim.templateId},
        ${sim.templateVersion}, ${sim.title}, ${sim.language}, ${JSON.stringify(sim.parameters)},
        ${sim.validatedAnswer}, ${JSON.stringify(sim.solutionSteps)}, ${sim.hintText},
        ${sim.mistakeGuidance}, ${sim.approvalStatus}, ${sim.publicationStatus}, ${sim.createdBy}
      )
    `;
  }
  return { simulation: sim, reused: false, aiTokensUsed: 0 };
}

export async function recordMathSimulationAttempt(params: {
  studentId: string;
  simulationId: string;
  questionId: string;
  learningMode: MathLearningMode;
  submittedAnswer: string;
  isCorrect: boolean;
  hintsUsed: number;
  interactionsCount: number;
  timeSpentSec: number;
}): Promise<MathSimulationAttemptRecord> {
  await ensureMathEngineTables();
  const now = new Date().toISOString();
  const score = params.isCorrect ? Math.max(50, 100 - params.hintsUsed * 10) : 0;
  const rec: MathSimulationAttemptRecord = {
    id: makeId('matt'),
    studentId: params.studentId,
    simulationId: params.simulationId,
    questionId: params.questionId,
    learningMode: params.learningMode,
    submittedAnswer: params.submittedAnswer,
    isCorrect: params.isCorrect,
    hintsUsed: Math.max(0, params.hintsUsed),
    interactionsCount: Math.max(0, params.interactionsCount),
    timeSpentSec: Math.max(1, params.timeSpentSec),
    score,
    completionStatus: 'completed',
    startedAt: now,
    completedAt: now
  };
  if (!useLiveDb()) {
    const prev = memMathAttempts.get(params.studentId) || [];
    memMathAttempts.set(params.studentId, [rec, ...prev]);
    return rec;
  }
  const sql = getSql();
  const mysql = isMysql();
  await sql`
    INSERT INTO mlc_math_simulation_attempts (
      id, student_id, simulation_id, question_id, learning_mode, submitted_answer,
      is_correct, hints_used, interactions_count, time_spent_sec, score, completion_status
    ) VALUES (
      ${rec.id}, ${rec.studentId}, ${rec.simulationId}, ${rec.questionId}, ${rec.learningMode},
      ${rec.submittedAnswer}, ${mysql ? (rec.isCorrect ? 1 : 0) : rec.isCorrect},
      ${rec.hintsUsed}, ${rec.interactionsCount}, ${rec.timeSpentSec}, ${rec.score}, 'completed'
    )
  `;
  return rec;
}

export async function getMathEngineAdminOverview() {
  await ensureMathEngineTables();
  const [settings, topics, templates] = await Promise.all([
    getMathAdminSettings(),
    listMathTopics(false),
    listMathTemplates(false)
  ]);

  if (!useLiveDb()) {
    const qs = Array.from(memMathQuestions.values());
    const sims = Array.from(memMathSimulations.values());
    const attempts = Array.from(memMathAttempts.values()).flat();
    return {
      settings,
      topics,
      templates,
      metrics: {
        totalQuestions: qs.length,
        verifiedQuestions: qs.filter((q) => q.validationStatus === 'verified').length,
        failedValidations: qs.filter((q) => q.validationStatus === 'validation_failed').length,
        totalSimulations: sims.length,
        totalStudentAttempts: attempts.length,
        avgAccuracyPct: attempts.length
          ? Math.round((attempts.filter((a) => a.isCorrect).length / attempts.length) * 100)
          : 0
      }
    };
  }

  const sql = getSql();
  const [qRows, sRows, aRows] = await Promise.all([
    sql`SELECT COUNT(*) AS total, SUM(CASE WHEN validation_status = 'verified' THEN 1 ELSE 0 END) AS verified, SUM(CASE WHEN validation_status = 'validation_failed' THEN 1 ELSE 0 END) AS failed FROM mlc_math_questions`,
    sql`SELECT COUNT(*) AS total FROM mlc_math_simulations`,
    sql`SELECT COUNT(*) AS total, SUM(CASE WHEN is_correct = ${isMysql() ? 1 : true} THEN 1 ELSE 0 END) AS correct FROM mlc_math_simulation_attempts`
  ]);
  const totalAtt = Number(aRows?.[0]?.total || 0);
  const correctAtt = Number(aRows?.[0]?.correct || 0);
  return {
    settings,
    topics,
    templates,
    metrics: {
      totalQuestions: Number(qRows?.[0]?.total || 0),
      verifiedQuestions: Number(qRows?.[0]?.verified || 0),
      failedValidations: Number(qRows?.[0]?.failed || 0),
      totalSimulations: Number(sRows?.[0]?.total || 0),
      totalStudentAttempts: totalAtt,
      avgAccuracyPct: totalAtt > 0 ? Math.round((correctAtt / totalAtt) * 100) : 0
    }
  };
}
