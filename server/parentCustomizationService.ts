/**
 * EduBridge – Parent-Customized Learning Activities & Reusable Content Library Service
 *
 * Mandatory Invariants:
 * 1. Original global activities (SEED_EARLY_YEARS_ACTIVITIES / ey_activities) are NEVER modified.
 * 2. Parent customizations are stored in isolated pc_* tables keyed by (original_activity_id, parent_user_id, target_student_id).
 * 3. AI-generated items ALWAYS enter as 'draft' and NEVER appear to the child until explicitly approved & published by the parent.
 * 4. Editing a published customization creates a new draft version while published_version_number remains live for the child until approved.
 * 5. Normal child activity loading composes Original + Published Custom Items directly from DB with ZERO AI calls.
 * 6. Reusable Library collections are strictly private to their owning parent; copying to another child/activity creates an independent draft customization.
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import { SEED_EARLY_YEARS_ACTIVITIES } from '../src/data/earlyYearsActivitiesData';
import type { EarlyYearsActivity, EarlyYearsRound } from '../src/types/earlyYears';
import type {
  CustomizationLifecycleStatus,
  ParentActivityCustomization,
  ParentContentLibrary,
  ParentCustomizationAdminConfig,
  ParentCustomizationItem,
  ParentLibraryItem
} from '../src/types/parentCustomization';

let pcReady = false;

export const DEFAULT_PC_ADMIN_CONFIG: ParentCustomizationAdminConfig = {
  id: 'default',
  customizationEnabled: true,
  aiGenerationEnabled: true,
  libraryEnabled: true,
  maxObjectsPerActivity: 20,
  maxDailyAiGenerationsPerParent: 20,
  maxVersionsPerCustomization: 25,
  updatedAt: '2026-12-11T00:00:00.000Z'
};

// Child-safe curated toddler/preschool visual vocabulary dictionary for instant, free AI-assisted generation
const VISUAL_OBJECT_DICTIONARY: Array<{ name: string; emoji: string; category: string; audio: string }> = [
  // Fruits
  { name: 'Apple', emoji: '🍎', category: 'fruits', audio: 'Apple' },
  { name: 'Banana', emoji: '🍌', category: 'fruits', audio: 'Banana' },
  { name: 'Mango', emoji: '🥭', category: 'fruits', audio: 'Mango' },
  { name: 'Orange', emoji: '🍊', category: 'fruits', audio: 'Orange' },
  { name: 'Grapes', emoji: '🍇', category: 'fruits', audio: 'Grapes' },
  { name: 'Watermelon', emoji: '🍉', category: 'fruits', audio: 'Watermelon' },
  { name: 'Pineapple', emoji: '🍍', category: 'fruits', audio: 'Pineapple' },
  { name: 'Strawberry', emoji: '🍓', category: 'fruits', audio: 'Strawberry' },
  { name: 'Pear', emoji: '🍐', category: 'fruits', audio: 'Pear' },
  { name: 'Peach', emoji: '🍑', category: 'fruits', audio: 'Peach' },
  { name: 'Cherry', emoji: '🍒', category: 'fruits', audio: 'Cherry' },
  { name: 'Kiwi', emoji: '🥝', category: 'fruits', audio: 'Kiwi' },
  // Vegetables
  { name: 'Carrot', emoji: '🥕', category: 'vegetables', audio: 'Carrot' },
  { name: 'Broccoli', emoji: '🥦', category: 'vegetables', audio: 'Broccoli' },
  { name: 'Corn', emoji: '🌽', category: 'vegetables', audio: 'Corn' },
  { name: 'Tomato', emoji: '🍅', category: 'vegetables', audio: 'Tomato' },
  { name: 'Potato', emoji: '🥔', category: 'vegetables', audio: 'Potato' },
  { name: 'Cucumber', emoji: '🥒', category: 'vegetables', audio: 'Cucumber' },
  // Animals
  { name: 'Cat', emoji: '🐱', category: 'animals', audio: 'Cat. Meow!' },
  { name: 'Dog', emoji: '🐶', category: 'animals', audio: 'Dog. Woof woof!' },
  { name: 'Cow', emoji: '🐮', category: 'animals', audio: 'Cow. Moo!' },
  { name: 'Duck', emoji: '🦆', category: 'animals', audio: 'Duck. Quack quack!' },
  { name: 'Horse', emoji: '🐴', category: 'animals', audio: 'Horse. Neigh!' },
  { name: 'Sheep', emoji: '🐑', category: 'animals', audio: 'Sheep. Baa!' },
  { name: 'Rabbit', emoji: '🐰', category: 'animals', audio: 'Rabbit' },
  { name: 'Lion', emoji: '🦁', category: 'animals', audio: 'Lion. Roar!' },
  { name: 'Elephant', emoji: '🐘', category: 'animals', audio: 'Elephant' },
  { name: 'Monkey', emoji: '🐵', category: 'animals', audio: 'Monkey' },
  { name: 'Panda', emoji: '🐼', category: 'animals', audio: 'Panda' },
  { name: 'Frog', emoji: '🐸', category: 'animals', audio: 'Frog. Ribbit!' },
  { name: 'Bird', emoji: '🐦', category: 'animals', audio: 'Bird. Tweet tweet!' },
  { name: 'Fish', emoji: '🐟', category: 'animals', audio: 'Fish' },
  { name: 'Turtle', emoji: '🐢', category: 'animals', audio: 'Turtle' },
  // Vehicles
  { name: 'Car', emoji: '🚗', category: 'vehicles', audio: 'Car' },
  { name: 'Bus', emoji: '🚌', category: 'vehicles', audio: 'Bus' },
  { name: 'Train', emoji: '🚂', category: 'vehicles', audio: 'Train. Choo choo!' },
  { name: 'Airplane', emoji: '✈️', category: 'vehicles', audio: 'Airplane' },
  { name: 'Bicycle', emoji: '🚲', category: 'vehicles', audio: 'Bicycle' },
  { name: 'Boat', emoji: '⛵', category: 'vehicles', audio: 'Boat' },
  { name: 'Truck', emoji: '🚚', category: 'vehicles', audio: 'Truck' },
  { name: 'Rocket', emoji: '🚀', category: 'vehicles', audio: 'Rocket' },
  // Toys & Household
  { name: 'Ball', emoji: '⚽', category: 'toys', audio: 'Ball' },
  { name: 'Teddy Bear', emoji: '🧸', category: 'toys', audio: 'Teddy Bear' },
  { name: 'Balloon', emoji: '🎈', category: 'toys', audio: 'Balloon' },
  { name: 'Kite', emoji: '🪁', category: 'toys', audio: 'Kite' },
  { name: 'Book', emoji: '📖', category: 'household', audio: 'Book' },
  { name: 'Cup', emoji: '☕', category: 'household', audio: 'Cup' },
  { name: 'Chair', emoji: '🪑', category: 'household', audio: 'Chair' },
  { name: 'Bed', emoji: '🛏️', category: 'household', audio: 'Bed' },
  { name: 'Clock', emoji: '⏰', category: 'household', audio: 'Clock' },
  { name: 'Lamp', emoji: '💡', category: 'household', audio: 'Lamp' },
  { name: 'Spoon', emoji: '🥄', category: 'household', audio: 'Spoon' },
  { name: 'Key', emoji: '🔑', category: 'household', audio: 'Key' },
  // Nature & Colours/Shapes
  { name: 'Sun', emoji: '☀️', category: 'nature', audio: 'Sun' },
  { name: 'Moon', emoji: '🌙', category: 'nature', audio: 'Moon' },
  { name: 'Star', emoji: '⭐', category: 'shapes', audio: 'Star' },
  { name: 'Flower', emoji: '🌸', category: 'nature', audio: 'Flower' },
  { name: 'Tree', emoji: '🌳', category: 'nature', audio: 'Tree' },
  { name: 'Rainbow', emoji: '🌈', category: 'nature', audio: 'Rainbow' },
  { name: 'Red Circle', emoji: '🔴', category: 'shapes', audio: 'Red Circle' },
  { name: 'Blue Square', emoji: '🟦', category: 'shapes', audio: 'Blue Square' },
  { name: 'Yellow Star', emoji: '⭐', category: 'shapes', audio: 'Yellow Star' },
  { name: 'Green Triangle', emoji: '🔺', category: 'shapes', audio: 'Triangle' }
];

const UNSAFE_WORDS = /\b(weapons?|guns?|knife|knives|blood|kill\w*|hate|drugs?|alcohol|violen\w*|adult|porn\w*|gambl\w*)\b/i;

function safeJson<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback;
  if (typeof raw === 'object') return raw as T;
  try {
    return JSON.parse(String(raw)) as T;
  } catch {
    return fallback;
  }
}

export async function ensureParentCustomizationTables(): Promise<void> {
  if (pcReady || !isDbConfigured()) return;
  const sql = getSql();
  const mysql = isMysql();

  if (mysql) {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_config (
        id VARCHAR(64) PRIMARY KEY,
        customization_enabled TINYINT(1) NOT NULL DEFAULT 1,
        ai_generation_enabled TINYINT(1) NOT NULL DEFAULT 1,
        library_enabled TINYINT(1) NOT NULL DEFAULT 1,
        max_objects_per_activity INT NOT NULL DEFAULT 20,
        max_daily_ai_generations_per_parent INT NOT NULL DEFAULT 20,
        max_versions_per_customization INT NOT NULL DEFAULT 25,
        updated_at VARCHAR(40) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_activity_customizations (
        id VARCHAR(96) PRIMARY KEY,
        original_activity_id VARCHAR(96) NOT NULL,
        parent_user_id VARCHAR(96) NOT NULL,
        target_student_id VARCHAR(96) NOT NULL,
        age_group VARCHAR(32) NOT NULL DEFAULT 'early_years',
        name VARCHAR(191) NOT NULL,
        description TEXT NULL,
        status VARCHAR(24) NOT NULL DEFAULT 'draft',
        version_number INT NOT NULL DEFAULT 1,
        published_version_number INT NOT NULL DEFAULT 0,
        approved_by VARCHAR(96) NULL,
        approved_at VARCHAR(40) NULL,
        published_at VARCHAR(40) NULL,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        UNIQUE KEY uq_pc_parent_child_act (parent_user_id, target_student_id, original_activity_id),
        INDEX idx_pc_student_act (target_student_id, original_activity_id, status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_customization_items (
        id VARCHAR(96) PRIMARY KEY,
        customization_id VARCHAR(96) NOT NULL,
        version_number INT NOT NULL DEFAULT 1,
        original_activity_id VARCHAR(96) NOT NULL,
        object_name VARCHAR(128) NOT NULL,
        object_label VARCHAR(160) NOT NULL,
        emoji VARCHAR(32) NOT NULL DEFAULT '🌟',
        image_url TEXT NULL,
        audio_text VARCHAR(255) NOT NULL,
        category VARCHAR(64) NOT NULL DEFAULT 'general',
        matching_pair_id VARCHAR(96) NULL,
        counting_quantity INT NULL,
        distractors_json TEXT NULL,
        metadata_json TEXT NULL,
        display_order INT NOT NULL DEFAULT 1,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        INDEX idx_pc_items_cust_ver (customization_id, version_number, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_parent_libraries (
        id VARCHAR(96) PRIMARY KEY,
        parent_user_id VARCHAR(96) NOT NULL,
        collection_name VARCHAR(160) NOT NULL,
        description TEXT NULL,
        age_suitability VARCHAR(64) NOT NULL DEFAULT 'Ages 3-5',
        status VARCHAR(24) NOT NULL DEFAULT 'draft',
        version_number INT NOT NULL DEFAULT 1,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        INDEX idx_pc_lib_parent (parent_user_id, status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_library_items (
        id VARCHAR(96) PRIMARY KEY,
        library_id VARCHAR(96) NOT NULL,
        object_name VARCHAR(128) NOT NULL,
        object_label VARCHAR(160) NOT NULL,
        emoji VARCHAR(32) NOT NULL DEFAULT '🌟',
        image_url TEXT NULL,
        audio_text VARCHAR(255) NOT NULL,
        category VARCHAR(64) NOT NULL DEFAULT 'general',
        language VARCHAR(24) NOT NULL DEFAULT 'en',
        age_suitability VARCHAR(64) NOT NULL DEFAULT 'Ages 3-5',
        metadata_json TEXT NULL,
        display_order INT NOT NULL DEFAULT 1,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        INDEX idx_pc_lib_items (library_id, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_library_usage (
        id VARCHAR(96) PRIMARY KEY,
        library_id VARCHAR(96) NOT NULL,
        library_version INT NOT NULL DEFAULT 1,
        original_activity_id VARCHAR(96) NOT NULL,
        customization_id VARCHAR(96) NOT NULL,
        target_student_id VARCHAR(96) NOT NULL,
        applied_at VARCHAR(40) NOT NULL,
        INDEX idx_pc_lib_use (library_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_ai_generation_logs (
        id VARCHAR(96) PRIMARY KEY,
        parent_user_id VARCHAR(96) NOT NULL,
        target_student_id VARCHAR(96) NULL,
        original_activity_id VARCHAR(96) NULL,
        customization_id VARCHAR(96) NULL,
        library_id VARCHAR(96) NULL,
        prompt_summary VARCHAR(255) NOT NULL,
        generated_count INT NOT NULL DEFAULT 0,
        status VARCHAR(24) NOT NULL DEFAULT 'success',
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_pc_ai_parent_day (parent_user_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_audit_logs (
        id VARCHAR(96) PRIMARY KEY,
        customization_id VARCHAR(96) NOT NULL,
        user_id VARCHAR(96) NOT NULL,
        action VARCHAR(64) NOT NULL,
        previous_status VARCHAR(32) NULL,
        new_status VARCHAR(32) NULL,
        details TEXT NULL,
        created_at VARCHAR(40) NOT NULL,
        INDEX idx_pc_audit_cust (customization_id, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  } else {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_config (
        id TEXT PRIMARY KEY,
        customization_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        ai_generation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        library_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        max_objects_per_activity INT NOT NULL DEFAULT 20,
        max_daily_ai_generations_per_parent INT NOT NULL DEFAULT 20,
        max_versions_per_customization INT NOT NULL DEFAULT 25,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_activity_customizations (
        id TEXT PRIMARY KEY,
        original_activity_id TEXT NOT NULL,
        parent_user_id TEXT NOT NULL,
        target_student_id TEXT NOT NULL,
        age_group TEXT NOT NULL DEFAULT 'early_years',
        name TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        version_number INT NOT NULL DEFAULT 1,
        published_version_number INT NOT NULL DEFAULT 0,
        approved_by TEXT,
        approved_at TEXT,
        published_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (parent_user_id, target_student_id, original_activity_id)
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_customization_items (
        id TEXT PRIMARY KEY,
        customization_id TEXT NOT NULL,
        version_number INT NOT NULL DEFAULT 1,
        original_activity_id TEXT NOT NULL,
        object_name TEXT NOT NULL,
        object_label TEXT NOT NULL,
        emoji TEXT NOT NULL DEFAULT '🌟',
        image_url TEXT,
        audio_text TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        matching_pair_id TEXT,
        counting_quantity INT,
        distractors_json TEXT,
        metadata_json TEXT,
        display_order INT NOT NULL DEFAULT 1,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_parent_libraries (
        id TEXT PRIMARY KEY,
        parent_user_id TEXT NOT NULL,
        collection_name TEXT NOT NULL,
        description TEXT,
        age_suitability TEXT NOT NULL DEFAULT 'Ages 3-5',
        status TEXT NOT NULL DEFAULT 'draft',
        version_number INT NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_library_items (
        id TEXT PRIMARY KEY,
        library_id TEXT NOT NULL,
        object_name TEXT NOT NULL,
        object_label TEXT NOT NULL,
        emoji TEXT NOT NULL DEFAULT '🌟',
        image_url TEXT,
        audio_text TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'general',
        language TEXT NOT NULL DEFAULT 'en',
        age_suitability TEXT NOT NULL DEFAULT 'Ages 3-5',
        metadata_json TEXT,
        display_order INT NOT NULL DEFAULT 1,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_library_usage (
        id TEXT PRIMARY KEY,
        library_id TEXT NOT NULL,
        library_version INT NOT NULL DEFAULT 1,
        original_activity_id TEXT NOT NULL,
        customization_id TEXT NOT NULL,
        target_student_id TEXT NOT NULL,
        applied_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_ai_generation_logs (
        id TEXT PRIMARY KEY,
        parent_user_id TEXT NOT NULL,
        target_student_id TEXT,
        original_activity_id TEXT,
        customization_id TEXT,
        library_id TEXT,
        prompt_summary TEXT NOT NULL,
        generated_count INT NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'success',
        created_at TEXT NOT NULL
      )
    `);
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS pc_audit_logs (
        id TEXT PRIMARY KEY,
        customization_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        previous_status TEXT,
        new_status TEXT,
        details TEXT,
        created_at TEXT NOT NULL
      )
    `);
  }

  const cfgRows = await sql.unsafe(`SELECT id FROM pc_config WHERE id = $1`, ['default']);
  if (!cfgRows || cfgRows.length === 0) {
    await sql.unsafe(
      `INSERT INTO pc_config (id, customization_enabled, ai_generation_enabled, library_enabled, max_objects_per_activity, max_daily_ai_generations_per_parent, max_versions_per_customization, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      ['default', true, true, true, 20, 20, 25, new Date().toISOString()]
    );
  }

  pcReady = true;
}

export async function getParentCustomizationConfig(): Promise<ParentCustomizationAdminConfig> {
  if (!isDbConfigured()) return DEFAULT_PC_ADMIN_CONFIG;
  await ensureParentCustomizationTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pc_config WHERE id = $1`, ['default']);
  const r = rows?.[0];
  if (!r) return DEFAULT_PC_ADMIN_CONFIG;
  return {
    id: r.id,
    customizationEnabled: Boolean(r.customization_enabled),
    aiGenerationEnabled: Boolean(r.ai_generation_enabled),
    libraryEnabled: Boolean(r.library_enabled),
    maxObjectsPerActivity: Number(r.max_objects_per_activity ?? 20),
    maxDailyAiGenerationsPerParent: Number(r.max_daily_ai_generations_per_parent ?? 20),
    maxVersionsPerCustomization: Number(r.max_versions_per_customization ?? 25),
    updatedAt: String(r.updated_at || '')
  };
}

export async function updateParentCustomizationConfig(
  patch: Partial<ParentCustomizationAdminConfig>
): Promise<ParentCustomizationAdminConfig> {
  const cur = await getParentCustomizationConfig();
  const next: ParentCustomizationAdminConfig = {
    ...cur,
    customizationEnabled: patch.customizationEnabled !== undefined ? Boolean(patch.customizationEnabled) : cur.customizationEnabled,
    aiGenerationEnabled: patch.aiGenerationEnabled !== undefined ? Boolean(patch.aiGenerationEnabled) : cur.aiGenerationEnabled,
    libraryEnabled: patch.libraryEnabled !== undefined ? Boolean(patch.libraryEnabled) : cur.libraryEnabled,
    maxObjectsPerActivity: Math.max(3, Math.min(50, Number(patch.maxObjectsPerActivity ?? cur.maxObjectsPerActivity))),
    maxDailyAiGenerationsPerParent: Math.max(1, Math.min(100, Number(patch.maxDailyAiGenerationsPerParent ?? cur.maxDailyAiGenerationsPerParent))),
    maxVersionsPerCustomization: Math.max(5, Math.min(100, Number(patch.maxVersionsPerCustomization ?? cur.maxVersionsPerCustomization))),
    updatedAt: new Date().toISOString()
  };
  if (isDbConfigured()) {
    await ensureParentCustomizationTables();
    const sql = getSql();
    await sql.unsafe(
      `UPDATE pc_config SET customization_enabled=$1, ai_generation_enabled=$2, library_enabled=$3, max_objects_per_activity=$4, max_daily_ai_generations_per_parent=$5, max_versions_per_customization=$6, updated_at=$7 WHERE id=$8`,
      [
        next.customizationEnabled, next.aiGenerationEnabled, next.libraryEnabled,
        next.maxObjectsPerActivity, next.maxDailyAiGenerationsPerParent, next.maxVersionsPerCustomization,
        next.updatedAt, 'default'
      ]
    );
  }
  return next;
}

/**
 * Child-safe, structured AI-assisted object generator.
 * Parses natural-language parent requests (e.g., "Add apples, bananas, mangoes, cars, buses and balls"
 * or "Add 8 farm animals") into validated, deduplicated DRAFT objects with emojis, audio labels & distractors.
 */
export function generateStructuredObjectsFromPrompt(
  prompt: string,
  requestedCount = 6,
  existingNames: string[] = []
): Array<{
  objectName: string;
  objectLabel: string;
  emoji: string;
  audioText: string;
  category: string;
  countingQuantity: number;
  distractors: Array<{ label: string; emoji: string }>;
}> {
  if (UNSAFE_WORDS.test(prompt)) {
    throw new Error('Your request contains content that is not appropriate for toddler learning activities.');
  }

  const lower = prompt.toLowerCase();
  const seen = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const countMatch = lower.match(/\b(\d{1,2})\b/);
  const targetCount = Math.max(1, Math.min(15, countMatch ? Number(countMatch[1]) : requestedCount));

  const picked: typeof VISUAL_OBJECT_DICTIONARY = [];

  // 1. Direct keyword matches in parent prompt (e.g. "apples, bananas, mangoes, cars, buses and balls")
  for (const entry of VISUAL_OBJECT_DICTIONARY) {
    const singular = entry.name.toLowerCase();
    const plural = singular.endsWith('s') ? singular : `${singular}s`;
    const pluralEs = `${singular}es`;
    if (lower.includes(singular) || lower.includes(plural) || lower.includes(pluralEs)) {
      if (!seen.has(singular)) {
        picked.push(entry);
        seen.add(singular);
      }
    }
  }

  // 2. Category theme matches (e.g. "farm animals", "fruits", "vehicles", "household objects", "toys")
  const categoryHints: Array<[RegExp, string]> = [
    [/fruit/i, 'fruits'],
    [/vegetable|veggie/i, 'vegetables'],
    [/animal|farm|zoo|pet/i, 'animals'],
    [/vehicle|transport|car|bus|truck/i, 'vehicles'],
    [/toy|play/i, 'toys'],
    [/house|home|room|kitchen/i, 'household'],
    [/nature|garden|flower|weather/i, 'nature'],
    [/colour|color|shape/i, 'shapes']
  ];
  for (const [rx, cat] of categoryHints) {
    if (rx.test(lower)) {
      for (const entry of VISUAL_OBJECT_DICTIONARY) {
        if (picked.length >= targetCount) break;
        if (entry.category === cat && !seen.has(entry.name.toLowerCase())) {
          picked.push(entry);
          seen.add(entry.name.toLowerCase());
        }
      }
    }
  }

  // 3. Fallback to friendly everyday objects if still under targetCount
  for (const entry of VISUAL_OBJECT_DICTIONARY) {
    if (picked.length >= targetCount) break;
    if (!seen.has(entry.name.toLowerCase())) {
      picked.push(entry);
      seen.add(entry.name.toLowerCase());
    }
  }

  return picked.slice(0, targetCount).map((entry, idx) => {
    const distractors = VISUAL_OBJECT_DICTIONARY.filter((d) => d.name !== entry.name)
      .slice((idx * 2) % 10, ((idx * 2) % 10) + 2)
      .map((d) => ({ label: d.name, emoji: d.emoji }));
    return {
      objectName: entry.name,
      objectLabel: entry.name,
      emoji: entry.emoji,
      audioText: entry.audio,
      category: entry.category,
      countingQuantity: (idx % 5) + 1,
      distractors
    };
  });
}

/**
 * Pure Activity-Specific Round Composer:
 * Merges Original Activity + Approved Child-Specific Custom Items WITHOUT mutating original activity.
 * Zero AI calls at load time!
 */
export function composeMergedEarlyYearsActivity(
  original: EarlyYearsActivity,
  approvedCustomItems: ParentCustomizationItem[]
): EarlyYearsActivity {
  if (!approvedCustomItems || approvedCustomItems.length === 0) {
    return original;
  }

  const extraRounds: EarlyYearsRound[] = [];
  const activeItems = approvedCustomItems.filter((it) => it.isActive);

  if (original.id === 'ey_num_a1' || original.category === 'number_fun') {
    activeItems.forEach((it, idx) => {
      const qty = Math.max(1, Math.min(9, Number(it.countingQuantity || ((idx % 5) + 1))));
      const d1 = qty === 1 ? 2 : qty - 1;
      const d2 = qty + 1;
      extraRounds.push({
        id: `pc_r_${it.id}`,
        prompt: `How many ${it.objectLabel}s can you count?`,
        audioPrompt: `Count the ${it.objectLabel}s! How many can you see?`,
        hint: `Tap each ${it.objectLabel} and count slowly!`,
        praise: `Wonderful counting! There are ${qty} ${it.objectLabel}s!`,
        visualDisplay: Array.from({ length: qty }).fill(it.emoji).join(' '),
        interactionType: 'tap_choice',
        options: [
          { id: `o_${it.id}_1`, label: String(qty), emoji: `${qty}`, isCorrect: true, audioText: String(qty) },
          { id: `o_${it.id}_2`, label: String(d1), emoji: `${d1}`, isCorrect: false, audioText: String(d1) },
          { id: `o_${it.id}_3`, label: String(d2), emoji: `${d2}`, isCorrect: false, audioText: String(d2) }
        ].sort((a, b) => Number(a.label) - Number(b.label))
      });
    });
  } else if (original.id === 'ey_match_b1' || original.category === 'memory_games') {
    const chunk = activeItems.slice(0, 4);
    if (chunk.length >= 2) {
      extraRounds.push({
        id: `pc_pair_${chunk[0].id}`,
        prompt: 'Match your family’s custom pictures with their twins!',
        audioPrompt: 'Tap two pictures that match!',
        hint: 'Look closely at each picture to find its twin.',
        praise: 'Awesome custom pair matching!',
        interactionType: original.category === 'memory_games' ? 'memory_flip' : 'pair_match',
        options: [
          ...chunk.map((it) => ({ id: `l_${it.id}`, label: it.objectLabel, emoji: it.emoji, matchKey: it.objectName.toLowerCase() })),
          ...[...chunk].reverse().map((it) => ({ id: `r_${it.id}`, label: it.objectLabel, emoji: it.emoji, matchKey: it.objectName.toLowerCase() }))
        ]
      });
    }
  } else if (original.category === 'sounds_words') {
    activeItems.forEach((it) => {
      const dists = it.distractors && it.distractors.length >= 2
        ? it.distractors.slice(0, 2)
        : [{ label: 'Star', emoji: '⭐' }, { label: 'Balloon', emoji: '🎈' }];
      extraRounds.push({
        id: `pc_r_${it.id}`,
        prompt: `Listen and tap the ${it.objectLabel}!`,
        audioPrompt: `Can you tap the ${it.audioText}?`,
        hint: `Look for the ${it.objectLabel}!`,
        praise: `Great listening! That is the ${it.objectLabel}!`,
        visualDisplay: '🔊',
        interactionType: 'tap_choice',
        options: [
          { id: `o_${it.id}_c`, label: it.objectLabel, emoji: it.emoji, isCorrect: true, audioText: it.audioText },
          { id: `o_${it.id}_d1`, label: dists[0].label, emoji: dists[0].emoji, isCorrect: false, audioText: dists[0].label },
          { id: `o_${it.id}_d2`, label: dists[1].label, emoji: dists[1].emoji, isCorrect: false, audioText: dists[1].label }
        ]
      });
    });
  } else {
    // Default tap_choice adapter (Find the Same Picture, Meet Friendly Animals, Bright Colours & Shapes, etc.)
    activeItems.forEach((it) => {
      const dists = it.distractors && it.distractors.length >= 2
        ? it.distractors.slice(0, 2)
        : [{ label: 'Star', emoji: '⭐' }, { label: 'Flower', emoji: '🌸' }];
      extraRounds.push({
        id: `pc_r_${it.id}`,
        prompt: `Can you find the same ${it.objectLabel}?`,
        audioPrompt: `Can you find the same ${it.audioText}?`,
        hint: `Look for the ${it.objectLabel}!`,
        praise: `Great job! You found the ${it.objectLabel}!`,
        visualDisplay: it.emoji,
        interactionType: 'tap_choice',
        options: [
          { id: `o_${it.id}_c`, label: it.objectLabel, emoji: it.emoji, isCorrect: true, audioText: it.audioText },
          { id: `o_${it.id}_d1`, label: dists[0].label, emoji: dists[0].emoji, isCorrect: false, audioText: dists[0].label },
          { id: `o_${it.id}_d2`, label: dists[1].label, emoji: dists[1].emoji, isCorrect: false, audioText: dists[1].label }
        ]
      });
    });
  }

  return {
    ...original,
    rounds: [...original.rounds, ...extraRounds]
  };
}

function mapItemRow(r: any): ParentCustomizationItem {
  return {
    id: r.id,
    customizationId: r.customization_id,
    versionNumber: Number(r.version_number ?? 1),
    originalActivityId: r.original_activity_id,
    objectName: r.object_name,
    objectLabel: r.object_label,
    emoji: r.emoji || '🌟',
    imageUrl: r.image_url || null,
    audioText: r.audio_text || r.object_label,
    category: r.category || 'general',
    matchingPairId: r.matching_pair_id || null,
    countingQuantity: r.counting_quantity != null ? Number(r.counting_quantity) : null,
    distractors: safeJson(r.distractors_json, []),
    metadata: safeJson(r.metadata_json, {}),
    displayOrder: Number(r.display_order ?? 1),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at)
  };
}

async function logAudit(
  customizationId: string,
  userId: string,
  action: string,
  prevStatus: string | null,
  newStatus: string | null,
  details?: string
) {
  if (!isDbConfigured()) return;
  const sql = getSql();
  await sql.unsafe(
    `INSERT INTO pc_audit_logs (id, customization_id, user_id, action, previous_status, new_status, details, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [`pcaud_${crypto.randomBytes(6).toString('hex')}`, customizationId, userId, action, prevStatus, newStatus, details || null, new Date().toISOString()]
  );
}

// ======================================================
// PARENT CUSTOMIZATION CRUD & APPROVAL WORKFLOW
// ======================================================

export async function listParentCustomizations(parentUserId: string): Promise<ParentActivityCustomization[]> {
  if (!isDbConfigured() || !parentUserId) return [];
  await ensureParentCustomizationTables();
  const sql = getSql();
  const rows = await sql.unsafe(
    `SELECT * FROM pc_activity_customizations WHERE parent_user_id = $1 AND status != $2 ORDER BY updated_at DESC`,
    [parentUserId, 'archived']
  );
  const actMap = new Map(SEED_EARLY_YEARS_ACTIVITIES.map((a) => [a.id, a.title]));
  const result: ParentActivityCustomization[] = [];

  for (const r of rows || []) {
    const itemRows = await sql.unsafe(
      `SELECT * FROM pc_customization_items WHERE customization_id = $1 AND version_number = $2 AND is_active = $3 ORDER BY display_order ASC`,
      [r.id, Number(r.version_number), true]
    );
    result.push({
      id: r.id,
      originalActivityId: r.original_activity_id,
      originalActivityTitle: actMap.get(r.original_activity_id) || r.original_activity_id,
      parentUserId: r.parent_user_id,
      targetStudentId: r.target_student_id,
      ageGroup: r.age_group,
      name: r.name,
      description: r.description || undefined,
      status: r.status as CustomizationLifecycleStatus,
      versionNumber: Number(r.version_number),
      publishedVersionNumber: Number(r.published_version_number ?? 0),
      approvedBy: r.approved_by || null,
      approvedAt: r.approved_at || null,
      publishedAt: r.published_at || null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      items: (itemRows || []).map(mapItemRow)
    });
  }
  return result;
}

export async function saveParentCustomizationDraft(input: {
  parentUserId: string;
  targetStudentId: string;
  originalActivityId: string;
  name?: string;
  description?: string;
  items: Array<{
    objectName: string;
    objectLabel?: string;
    emoji?: string;
    audioText?: string;
    category?: string;
    countingQuantity?: number;
    distractors?: Array<{ label: string; emoji: string }>;
  }>;
}): Promise<ParentActivityCustomization> {
  const cfg = await getParentCustomizationConfig();
  if (!cfg.customizationEnabled) {
    throw new Error('Parent Activity Customization is currently disabled by an administrator.');
  }

  const orig = SEED_EARLY_YEARS_ACTIVITIES.find((a) => a.id === input.originalActivityId);
  if (!orig) throw new Error('Selected original activity does not exist.');

  if (input.items.length > cfg.maxObjectsPerActivity) {
    throw new Error(`Maximum ${cfg.maxObjectsPerActivity} custom objects allowed per activity.`);
  }

  // Validate safety & deduplicate
  const deduped: typeof input.items = [];
  const seen = new Set<string>();
  for (const it of input.items) {
    const cleanName = String(it.objectName || '').trim();
    if (!cleanName || UNSAFE_WORDS.test(cleanName)) continue;
    const key = cleanName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(it);
  }

  await ensureParentCustomizationTables();
  const sql = getSql();
  const now = new Date().toISOString();

  const existing = await sql.unsafe(
    `SELECT * FROM pc_activity_customizations WHERE parent_user_id = $1 AND target_student_id = $2 AND original_activity_id = $3`,
    [input.parentUserId, input.targetStudentId, input.originalActivityId]
  );

  let custId: string;
  let nextVersion = 1;
  let publishedVersion = 0;

  if (existing && existing.length > 0) {
    const row = existing[0];
    custId = row.id;
    publishedVersion = Number(row.published_version_number ?? 0);
    // If previously published, increment versionNumber so publishedVersion stays untouched until new draft is approved!
    nextVersion = row.status === 'published' ? Number(row.version_number) + 1 : Number(row.version_number);
    await sql.unsafe(
      `UPDATE pc_activity_customizations SET name=$1, description=$2, status=$3, version_number=$4, updated_at=$5 WHERE id=$6`,
      [input.name || row.name, input.description || row.description || null, 'draft', nextVersion, now, custId]
    );
    await sql.unsafe(`DELETE FROM pc_customization_items WHERE customization_id = $1 AND version_number = $2`, [custId, nextVersion]);
    await logAudit(custId, input.parentUserId, 'SAVE_DRAFT', row.status, 'draft', `Version ${nextVersion} saved (${deduped.length} items)`);
  } else {
    custId = `pccust_${crypto.randomBytes(6).toString('hex')}`;
    await sql.unsafe(
      `INSERT INTO pc_activity_customizations (id, original_activity_id, parent_user_id, target_student_id, age_group, name, description, status, version_number, published_version_number, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        custId, input.originalActivityId, input.parentUserId, input.targetStudentId,
        'early_years', input.name || `${orig.title} (Custom)`, input.description || null,
        'draft', 1, 0, now, now
      ]
    );
    await logAudit(custId, input.parentUserId, 'CREATE_DRAFT', null, 'draft', `Created draft v1 (${deduped.length} items)`);
  }

  const savedItems: ParentCustomizationItem[] = [];
  for (let i = 0; i < deduped.length; i++) {
    const it = deduped[i];
    const itemId = `pcit_${crypto.randomBytes(5).toString('hex')}`;
    const rec: ParentCustomizationItem = {
      id: itemId,
      customizationId: custId,
      versionNumber: nextVersion,
      originalActivityId: input.originalActivityId,
      objectName: it.objectName.trim(),
      objectLabel: (it.objectLabel || it.objectName).trim(),
      emoji: it.emoji || '🌟',
      imageUrl: null,
      audioText: (it.audioText || it.objectName).trim(),
      category: it.category || 'custom',
      matchingPairId: `pair_${i + 1}`,
      countingQuantity: it.countingQuantity ?? ((i % 5) + 1),
      distractors: it.distractors || [],
      metadata: {},
      displayOrder: i + 1,
      isActive: true,
      createdAt: now,
      updatedAt: now
    };
    await sql.unsafe(
      `INSERT INTO pc_customization_items (id, customization_id, version_number, original_activity_id, object_name, object_label, emoji, image_url, audio_text, category, matching_pair_id, counting_quantity, distractors_json, metadata_json, display_order, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [
        rec.id, rec.customizationId, rec.versionNumber, rec.originalActivityId,
        rec.objectName, rec.objectLabel, rec.emoji, null, rec.audioText, rec.category,
        rec.matchingPairId ?? null, rec.countingQuantity ?? null, JSON.stringify(rec.distractors || []),
        JSON.stringify(rec.metadata), rec.displayOrder, true, now, now
      ]
    );
    savedItems.push(rec);
  }

  return {
    id: custId,
    originalActivityId: input.originalActivityId,
    originalActivityTitle: orig.title,
    parentUserId: input.parentUserId,
    targetStudentId: input.targetStudentId,
    ageGroup: 'early_years',
    name: input.name || `${orig.title} (Custom)`,
    description: input.description,
    status: 'draft',
    versionNumber: nextVersion,
    publishedVersionNumber: publishedVersion,
    createdAt: now,
    updatedAt: now,
    items: savedItems
  };
}

export async function approveAndPublishCustomization(
  parentUserId: string,
  customizationId: string,
  isAdmin = false
): Promise<{ id: string; status: 'published'; publishedVersionNumber: number }> {
  await ensureParentCustomizationTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pc_activity_customizations WHERE id = $1`, [customizationId]);
  const row = rows?.[0];
  if (!row) throw new Error('Customization not found.');
  if (!isAdmin && row.parent_user_id !== parentUserId) {
    throw new Error('Unauthorized: you can only approve and publish your own customizations.');
  }

  const now = new Date().toISOString();
  const ver = Number(row.version_number ?? 1);
  await sql.unsafe(
    `UPDATE pc_activity_customizations SET status=$1, published_version_number=$2, approved_by=$3, approved_at=$4, published_at=$5, updated_at=$6 WHERE id=$7`,
    ['published', ver, parentUserId, now, now, now, customizationId]
  );
  await logAudit(customizationId, parentUserId, 'APPROVE_AND_PUBLISH', row.status, 'published', `Published version ${ver}`);
  return { id: customizationId, status: 'published', publishedVersionNumber: ver };
}

export async function setCustomizationStatus(
  parentUserId: string,
  customizationId: string,
  nextStatus: 'disabled' | 'archived' | 'published',
  isAdmin = false
): Promise<boolean> {
  await ensureParentCustomizationTables();
  const sql = getSql();
  const rows = await sql.unsafe(`SELECT * FROM pc_activity_customizations WHERE id = $1`, [customizationId]);
  const row = rows?.[0];
  if (!row) throw new Error('Customization not found.');
  if (!isAdmin && row.parent_user_id !== parentUserId) {
    throw new Error('Unauthorized: cannot modify another parent’s customization.');
  }
  await sql.unsafe(`UPDATE pc_activity_customizations SET status=$1, updated_at=$2 WHERE id=$3`, [
    nextStatus,
    new Date().toISOString(),
    customizationId
  ]);
  await logAudit(customizationId, parentUserId, 'STATUS_CHANGE', row.status, nextStatus);
  return true;
}

/**
 * Retrieves ONLY published customization items for the authenticated student (never drafts, never another child's).
 * Called during normal activity loading — ZERO AI calls!
 */
export async function getPublishedMergedActivityForStudent(
  studentId: string,
  originalActivityId: string
): Promise<{ activity: EarlyYearsActivity; customItemCount: number }> {
  const original = SEED_EARLY_YEARS_ACTIVITIES.find((a) => a.id === originalActivityId);
  if (!original) throw new Error('Original activity not found.');
  if (!isDbConfigured() || !studentId) return { activity: original, customItemCount: 0 };

  const cfg = await getParentCustomizationConfig();
  if (!cfg.customizationEnabled) return { activity: original, customItemCount: 0 };

  await ensureParentCustomizationTables();
  const sql = getSql();
  const custRows = await sql.unsafe(
    `SELECT id, published_version_number FROM pc_activity_customizations
     WHERE (target_student_id = $1 OR parent_user_id = $1)
       AND original_activity_id = $2
       AND published_version_number > 0
       AND status IN ($3, $4)`,
    [studentId, originalActivityId, 'published', 'draft']
  );

  const customItems: ParentCustomizationItem[] = [];
  for (const cr of custRows || []) {
    const pubVer = Number(cr.published_version_number ?? 0);
    if (pubVer <= 0) continue;
    const itemRows = await sql.unsafe(
      `SELECT * FROM pc_customization_items WHERE customization_id = $1 AND version_number = $2 AND is_active = $3 ORDER BY display_order ASC`,
      [cr.id, pubVer, true]
    );
    customItems.push(...(itemRows || []).map(mapItemRow));
  }

  return {
    activity: composeMergedEarlyYearsActivity(original, customItems),
    customItemCount: customItems.length
  };
}

export async function generateParentAiDraftWithQuota(input: {
  parentUserId: string;
  targetStudentId?: string;
  originalActivityId?: string;
  prompt: string;
  count?: number;
}) {
  const cfg = await getParentCustomizationConfig();
  if (!cfg.aiGenerationEnabled) {
    throw new Error('AI-assisted generation is currently disabled by Admin. You can still add objects manually!');
  }

  let usedToday = 0;
  if (isDbConfigured()) {
    await ensureParentCustomizationTables();
    const sql = getSql();
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const rows = await sql.unsafe(
      `SELECT COUNT(*) AS cnt FROM pc_ai_generation_logs WHERE parent_user_id = $1 AND created_at LIKE $2`,
      [input.parentUserId, `${todayPrefix}%`]
    );
    usedToday = Number(rows?.[0]?.cnt ?? 0);
    if (usedToday >= cfg.maxDailyAiGenerationsPerParent) {
      throw new Error(`Daily AI generation quota reached (${usedToday}/${cfg.maxDailyAiGenerationsPerParent}). You can still add objects manually!`);
    }
  }

  const items = generateStructuredObjectsFromPrompt(input.prompt, input.count || 6);

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `INSERT INTO pc_ai_generation_logs (id, parent_user_id, target_student_id, original_activity_id, prompt_summary, generated_count, status, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        `pcai_${crypto.randomBytes(6).toString('hex')}`,
        input.parentUserId,
        input.targetStudentId || null,
        input.originalActivityId || null,
        input.prompt.slice(0, 240),
        items.length,
        'success',
        new Date().toISOString()
      ]
    );
  }

  return {
    items,
    quotaUsedToday: usedToday + 1,
    quotaLimit: cfg.maxDailyAiGenerationsPerParent
  };
}

// ======================================================
// REUSABLE PARENT CONTENT LIBRARY & COPY TO ANOTHER CHILD
// ======================================================

export async function listParentLibraries(parentUserId: string): Promise<ParentContentLibrary[]> {
  if (!isDbConfigured() || !parentUserId) return [];
  await ensureParentCustomizationTables();
  const sql = getSql();
  const rows = await sql.unsafe(
    `SELECT * FROM pc_parent_libraries WHERE parent_user_id = $1 AND status != $2 ORDER BY updated_at DESC`,
    [parentUserId, 'archived']
  );
  const out: ParentContentLibrary[] = [];
  for (const r of rows || []) {
    const [items, usage] = await Promise.all([
      sql.unsafe(`SELECT * FROM pc_library_items WHERE library_id = $1 AND is_active = $2 ORDER BY display_order ASC`, [r.id, true]),
      sql.unsafe(`SELECT COUNT(*) AS cnt FROM pc_library_usage WHERE library_id = $1`, [r.id])
    ]);
    out.push({
      id: r.id,
      parentUserId: r.parent_user_id,
      collectionName: r.collection_name,
      description: r.description || undefined,
      ageSuitability: r.age_suitability || 'Ages 3-5',
      status: r.status,
      versionNumber: Number(r.version_number ?? 1),
      usageCount: Number(usage?.[0]?.cnt ?? 0),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      items: (items || []).map((it: any): ParentLibraryItem => ({
        id: it.id,
        libraryId: it.library_id,
        objectName: it.object_name,
        objectLabel: it.object_label,
        emoji: it.emoji || '🌟',
        imageUrl: it.image_url || null,
        audioText: it.audio_text || it.object_label,
        category: it.category || 'general',
        language: it.language || 'en',
        ageSuitability: it.age_suitability || 'Ages 3-5',
        metadata: safeJson(it.metadata_json, {}),
        displayOrder: Number(it.display_order ?? 1),
        isActive: Boolean(it.is_active)
      }))
    });
  }
  return out;
}

export async function saveParentLibraryCollection(input: {
  parentUserId: string;
  collectionName: string;
  description?: string;
  ageSuitability?: string;
  approveImmediately?: boolean;
  items: Array<{ objectName: string; objectLabel?: string; emoji?: string; audioText?: string; category?: string }>;
}): Promise<ParentContentLibrary> {
  const cfg = await getParentCustomizationConfig();
  if (!cfg.libraryEnabled) throw new Error('Reusable Content Library is currently disabled by Admin.');

  await ensureParentCustomizationTables();
  const sql = getSql();
  const now = new Date().toISOString();
  const libId = `pclib_${crypto.randomBytes(6).toString('hex')}`;
  const status = input.approveImmediately ? 'approved' : 'draft';

  await sql.unsafe(
    `INSERT INTO pc_parent_libraries (id, parent_user_id, collection_name, description, age_suitability, status, version_number, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [libId, input.parentUserId, input.collectionName.trim(), input.description || null, input.ageSuitability || 'Ages 3-5', status, 1, now, now]
  );

  const saved: ParentLibraryItem[] = [];
  for (let i = 0; i < input.items.length; i++) {
    const it = input.items[i];
    if (!it.objectName?.trim() || UNSAFE_WORDS.test(it.objectName)) continue;
    const itemId = `pcli_${crypto.randomBytes(5).toString('hex')}`;
    await sql.unsafe(
      `INSERT INTO pc_library_items (id, library_id, object_name, object_label, emoji, audio_text, category, language, age_suitability, metadata_json, display_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [itemId, libId, it.objectName.trim(), (it.objectLabel || it.objectName).trim(), it.emoji || '🌟', (it.audioText || it.objectName).trim(), it.category || 'custom', 'en', input.ageSuitability || 'Ages 3-5', '{}', i + 1, true]
    );
    saved.push({
      id: itemId,
      libraryId: libId,
      objectName: it.objectName.trim(),
      objectLabel: (it.objectLabel || it.objectName).trim(),
      emoji: it.emoji || '🌟',
      audioText: (it.audioText || it.objectName).trim(),
      category: it.category || 'custom',
      language: 'en',
      ageSuitability: input.ageSuitability || 'Ages 3-5',
      displayOrder: i + 1,
      isActive: true
    });
  }

  return {
    id: libId,
    parentUserId: input.parentUserId,
    collectionName: input.collectionName.trim(),
    description: input.description,
    ageSuitability: input.ageSuitability || 'Ages 3-5',
    status,
    versionNumber: 1,
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
    items: saved
  };
}

export async function applyLibraryToActivity(input: {
  parentUserId: string;
  libraryId: string;
  targetStudentId: string;
  originalActivityId: string;
}): Promise<ParentActivityCustomization> {
  const libs = await listParentLibraries(input.parentUserId);
  const lib = libs.find((l) => l.id === input.libraryId);
  if (!lib) throw new Error('Library collection not found or not owned by your account.');
  if (lib.items.length === 0) throw new Error('This collection has no items to apply.');

  // Creates an independent DRAFT customization requiring parent review & approval
  const draft = await saveParentCustomizationDraft({
    parentUserId: input.parentUserId,
    targetStudentId: input.targetStudentId,
    originalActivityId: input.originalActivityId,
    name: `${lib.collectionName} (${input.originalActivityId})`,
    items: lib.items.map((it) => ({
      objectName: it.objectName,
      objectLabel: it.objectLabel,
      emoji: it.emoji,
      audioText: it.audioText,
      category: it.category
    }))
  });

  if (isDbConfigured()) {
    const sql = getSql();
    await sql.unsafe(
      `INSERT INTO pc_library_usage (id, library_id, library_version, original_activity_id, customization_id, target_student_id, applied_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [`pclu_${crypto.randomBytes(6).toString('hex')}`, lib.id, lib.versionNumber, input.originalActivityId, draft.id, input.targetStudentId, new Date().toISOString()]
    );
  }
  return draft;
}

export async function copyCustomizationToAnotherChild(input: {
  parentUserId: string;
  sourceCustomizationId: string;
  destinationStudentId: string;
}): Promise<ParentActivityCustomization> {
  const all = await listParentCustomizations(input.parentUserId);
  const source = all.find((c) => c.id === input.sourceCustomizationId);
  if (!source) throw new Error('Source customization not found or not owned by your account.');

  // Independent draft record for destination child — requires explicit parent approval!
  return saveParentCustomizationDraft({
    parentUserId: input.parentUserId,
    targetStudentId: input.destinationStudentId,
    originalActivityId: source.originalActivityId,
    name: `${source.name} (Copy)`,
    description: source.description,
    items: source.items.map((it) => ({
      objectName: it.objectName,
      objectLabel: it.objectLabel,
      emoji: it.emoji,
      audioText: it.audioText,
      category: it.category,
      countingQuantity: it.countingQuantity ?? undefined,
      distractors: it.distractors
    }))
  });
}
