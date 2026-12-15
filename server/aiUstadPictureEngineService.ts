/**
 * EduBridge – AI Ustad Picture-to-Learning Conversion Engine
 *
 * Implements:
 * - 3-Level Media Asset Preservation (Original Page, Question Image, Normalized 0..1 Object Crops)
 * - Picture-Based Structured Questions (15 question types, worked-example vs unanswered separation)
 * - Reference Page 13 (Exercise 6: Match numbers 1–9 with objects, 1 Fish worked example)
 * - Deterministic Picture-to-Teaching-Explanation Converter (zero external LLM)
 * - Reusable Practice Question Generator with SHA-256 fingerprint deduplication & separate answer keys
 * - 2-Page Pilot Demonstration & Per-Book Category Approval Gate (Admin must approve each category before full book import)
 */

import crypto from 'node:crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import { logAiUstadAudit } from './aiUstadAccessService';
import { adminCreateQuestion } from './aiUstadService';
import { ensureStructuredTextbookTables, listRegisteredTextbooks, listStructuredPages } from './aiUstadStructuredService';
import type {
  AiUstadBookCategoryApproval,
  AiUstadBookCategoryKey,
  AiUstadGeneratedLessonExplanation,
  AiUstadLanguageCode,
  AiUstadMediaAsset,
  AiUstadMediaLevel,
  AiUstadNormalizedCropCoords,
  AiUstadObjectGroupRecord,
  AiUstadStructuredQuestion,
  AiUstadStructuredQuestionType
} from '../src/types/aiUstad';

function useLiveDb(): boolean {
  return process.env.AI_USTAD_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function makeFingerprint(topicId: string, text: string): string {
  return crypto
    .createHash('sha256')
    .update(`${topicId}|${text.trim().toLowerCase().replace(/\s+/g, ' ')}`)
    .digest('hex')
    .slice(0, 32);
}

const DEFAULT_BOOK_CATEGORIES: Array<{
  key: AiUstadBookCategoryKey;
  label: string;
  pilotPages: number[];
}> = [
  { key: 'counting_examples', label: 'Ordinary Counting Examples (Pilot Page 6)', pilotPages: [6] },
  { key: 'picture_matching', label: 'Picture-Matching Exercises (Pilot Page 13)', pilotPages: [13] },
  { key: 'worked_examples', label: 'Worked Examples vs Student Exercises', pilotPages: [6, 13] },
  { key: 'text_lessons', label: 'Text Explanations & Learning Objectives', pilotPages: [6, 13] },
  { key: 'exercises_assessment', label: 'Reusable Practice & Answer Keys', pilotPages: [6, 13] },
  { key: 'full_book_import', label: 'Full Textbook Batch Import Authorization', pilotPages: [6, 13] }
];

// Pre-seeded 3-Level Media Assets for Pilot Pages 6 & 13 (references only — never binary in FULLTEXT)
const SEED_MEDIA_ASSETS: AiUstadMediaAsset[] = [
  {
    id: 'med_c1_p6_l1',
    textbookId: 'tb_fed_c1_math',
    pageId: 'pg_fed_c1_math_p6_v1',
    pageNumber: 6,
    mediaLevel: 'level1_original_page',
    parentAssetId: null,
    fileRef: 'textbooks/nbf_math_g1/page_006_original.png',
    fileFormat: 'png',
    widthPx: 794,
    heightPx: 1123,
    fileSizeBytes: 245000,
    cropCoords: null,
    label: 'Class 1 Mathematics — Page 6 Original (Counting 1 to 9)',
    isDecorative: false,
    verificationStatus: 'verified',
    createdAt: new Date().toISOString()
  },
  {
    id: 'med_c1_p6_l3_teddy',
    textbookId: 'tb_fed_c1_math',
    pageId: 'pg_fed_c1_math_p6_v1',
    pageNumber: 6,
    mediaLevel: 'level3_object_crop',
    parentAssetId: 'med_c1_p6_l1',
    fileRef: 'textbooks/nbf_math_g1/crops/p6_teddy_bear_1.png',
    fileFormat: 'png',
    widthPx: 180,
    heightPx: 130,
    fileSizeBytes: 24000,
    cropCoords: { x: 0.42, y: 0.43, w: 0.25, h: 0.11 },
    cropType: 'counting_object',
    label: 'Crop: 1 Teddy Bear (Page 6)',
    isDecorative: false,
    verificationStatus: 'verified',
    createdAt: new Date().toISOString()
  },
  {
    id: 'med_c1_p13_l1',
    textbookId: 'tb_fed_c1_math',
    pageId: 'pg_fed_c1_math_p13_v1',
    pageNumber: 13,
    mediaLevel: 'level1_original_page',
    parentAssetId: null,
    fileRef: 'textbooks/nbf_math_g1/page_013_original.png',
    fileFormat: 'png',
    widthPx: 794,
    heightPx: 1123,
    fileSizeBytes: 268000,
    cropCoords: null,
    label: 'Class 1 Mathematics — Page 13 Original (Exercise 6 Picture Matching)',
    isDecorative: false,
    verificationStatus: 'verified',
    createdAt: new Date().toISOString()
  },
  {
    id: 'med_c1_p13_l2_ex6',
    textbookId: 'tb_fed_c1_math',
    pageId: 'pg_fed_c1_math_p13_v1',
    pageNumber: 13,
    mediaLevel: 'level2_question_image',
    parentAssetId: 'med_c1_p13_l1',
    questionId: 'q_struct_c1_p13_ex6',
    fileRef: 'textbooks/nbf_math_g1/questions/p13_exercise_6_matching.png',
    fileFormat: 'png',
    widthPx: 740,
    heightPx: 890,
    fileSizeBytes: 192000,
    cropCoords: { x: 0.04, y: 0.12, w: 0.92, h: 0.79 },
    cropType: 'question_exercise',
    label: 'Exercise 6 Complete Question Image (Match numbers 1–9 with objects)',
    isDecorative: false,
    verificationStatus: 'verified',
    createdAt: new Date().toISOString()
  },
  {
    id: 'med_c1_p13_l3_fish',
    textbookId: 'tb_fed_c1_math',
    pageId: 'pg_fed_c1_math_p13_v1',
    pageNumber: 13,
    mediaLevel: 'level3_object_crop',
    parentAssetId: 'med_c1_p13_l1',
    questionId: 'q_struct_c1_p13_ex6',
    itemId: 'og_p13_fish',
    fileRef: 'textbooks/nbf_math_g1/crops/p13_fish_1.png',
    fileFormat: 'png',
    widthPx: 160,
    heightPx: 100,
    fileSizeBytes: 18500,
    cropCoords: { x: 0.06, y: 0.18, w: 0.24, h: 0.09 },
    cropType: 'object_group_worked_example',
    label: 'Crop: 1 Fish (Worked Example -> Number 1)',
    isDecorative: false,
    verificationStatus: 'verified',
    createdAt: new Date().toISOString()
  }
];

// Pre-seeded Page 13 Exercise 6 Structured Picture-Matching Question
const SEED_PAGE13_OBJECT_GROUPS: AiUstadObjectGroupRecord[] = [
  { id: 'og_p13_fish', questionId: 'q_struct_c1_p13_ex6', objectName: 'fish', objectDescription: 'One fish (printed worked example matched to 1)', quantity: 1, matchingValue: '1', isWorkedExample: true, cropAssetId: 'med_c1_p13_l3_fish', cropCoords: { x: 0.06, y: 0.18, w: 0.24, h: 0.09 }, verifiedByHuman: true },
  { id: 'og_p13_desks', questionId: 'q_struct_c1_p13_ex6', objectName: 'desks', objectDescription: 'Two classroom desks', quantity: 2, matchingValue: '2', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_balls', questionId: 'q_struct_c1_p13_ex6', objectName: 'balls', objectDescription: 'Three balls', quantity: 3, matchingValue: '3', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_bags', questionId: 'q_struct_c1_p13_ex6', objectName: 'bags', objectDescription: 'Four school bags', quantity: 4, matchingValue: '4', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_flies', questionId: 'q_struct_c1_p13_ex6', objectName: 'flies', objectDescription: 'Five flies', quantity: 5, matchingValue: '5', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_books', questionId: 'q_struct_c1_p13_ex6', objectName: 'books', objectDescription: 'Six books', quantity: 6, matchingValue: '6', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_icecreams', questionId: 'q_struct_c1_p13_ex6', objectName: 'ice creams', objectDescription: 'Seven ice creams', quantity: 7, matchingValue: '7', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_bulbs', questionId: 'q_struct_c1_p13_ex6', objectName: 'light bulbs', objectDescription: 'Eight light bulbs', quantity: 8, matchingValue: '8', isWorkedExample: false, verifiedByHuman: true },
  { id: 'og_p13_torches', questionId: 'q_struct_c1_p13_ex6', objectName: 'torches', objectDescription: 'Nine torches', quantity: 9, matchingValue: '9', isWorkedExample: false, verifiedByHuman: true }
];

const SEED_STRUCTURED_QUESTIONS: AiUstadStructuredQuestion[] = [
  {
    id: 'q_struct_c1_p13_ex6',
    textbookId: 'tb_fed_c1_math',
    pageId: 'pg_fed_c1_math_p13_v1',
    pageNumber: 13,
    topicId: 'top_c1_math_counting',
    questionType: 'MATCH_NUMBER_TO_OBJECT_GROUP',
    exerciseNumber: '6',
    instruction: 'Match the numbers with objects.',
    numberChoices: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    questionMediaAssetId: 'med_c1_p13_l2_ex6',
    languageCode: 'en',
    isWorkedExample: false,
    generationMethod: 'textbook_original',
    fingerprint: makeFingerprint('top_c1_math_counting', 'page13_ex6_match_numbers_with_objects'),
    objectGroups: SEED_PAGE13_OBJECT_GROUPS.map((g) => ({ ...g })),
    // Expected answers strictly for unanswered student exercises (excludes 1 Fish worked example!)
    expectedAnswerMap: {
      desks: '2',
      balls: '3',
      bags: '4',
      flies: '5',
      books: '6',
      'ice creams': '7',
      'light bulbs': '8',
      torches: '9'
    },
    explanation:
      'Class 1 Mathematics, Page 13, Exercise 6: Count each group of objects carefully one by one and match the total count to its number (1–9). 1 Fish -> 1 is the printed worked example.',
    hints: [
      'Count the objects in each box one by one without skipping any.',
      'Number 1 is already matched to 1 fish as a worked example. Start with 2 desks!'
    ],
    difficultyLevel: 'foundational',
    approvalStatus: 'approved',
    createdAt: new Date().toISOString()
  }
];

const dynamicMediaAssets: AiUstadMediaAsset[] = SEED_MEDIA_ASSETS.map((m) => ({ ...m }));
const dynamicStructuredQuestions: AiUstadStructuredQuestion[] = SEED_STRUCTURED_QUESTIONS.map((q) => ({
  ...q,
  objectGroups: q.objectGroups.map((g) => ({ ...g })),
  expectedAnswerMap: { ...q.expectedAnswerMap }
}));
const dynamicCategoryApprovals = new Map<string, AiUstadBookCategoryApproval>();
let pictureTablesReady = false;

export async function ensurePictureEngineTables(): Promise<void> {
  await ensureStructuredTextbookTables();
  if (pictureTablesReady || !useLiveDb()) {
    pictureTablesReady = true;
    return;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`CREATE TABLE IF NOT EXISTS edu_media_assets (
      id VARCHAR(64) PRIMARY KEY,
      textbook_id VARCHAR(64) NOT NULL,
      page_id VARCHAR(64) NOT NULL,
      page_number INT NOT NULL,
      media_level VARCHAR(32) NOT NULL DEFAULT 'level1_original_page',
      parent_asset_id VARCHAR(64) NULL,
      question_id VARCHAR(64) NULL,
      item_id VARCHAR(64) NULL,
      file_ref VARCHAR(512) NOT NULL,
      file_format VARCHAR(16) NOT NULL DEFAULT 'png',
      width_px INT NOT NULL DEFAULT 0,
      height_px INT NOT NULL DEFAULT 0,
      file_size_bytes INT NOT NULL DEFAULT 0,
      crop_coords_json TEXT NULL,
      crop_type VARCHAR(64) NULL,
      label VARCHAR(255) NOT NULL,
      is_decorative TINYINT(1) NOT NULL DEFAULT 0,
      verification_status VARCHAR(32) NOT NULL DEFAULT 'unverified',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_structured_questions (
      id VARCHAR(64) PRIMARY KEY,
      textbook_id VARCHAR(64) NOT NULL,
      page_id VARCHAR(64) NOT NULL,
      page_number INT NOT NULL,
      topic_id VARCHAR(64) NOT NULL,
      question_type VARCHAR(48) NOT NULL DEFAULT 'COUNT_OBJECTS',
      exercise_number VARCHAR(32) NULL,
      instruction TEXT NOT NULL,
      number_choices_json TEXT NULL,
      question_media_asset_id VARCHAR(64) NULL,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      is_worked_example TINYINT(1) NOT NULL DEFAULT 0,
      generation_method VARCHAR(32) NOT NULL DEFAULT 'textbook_original',
      fingerprint VARCHAR(128) NOT NULL,
      expected_answer_json LONGTEXT NOT NULL,
      explanation TEXT NOT NULL,
      hints_json TEXT NULL,
      difficulty_level VARCHAR(32) NOT NULL DEFAULT 'foundational',
      approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_question_object_groups (
      id VARCHAR(64) PRIMARY KEY,
      question_id VARCHAR(64) NOT NULL,
      object_name VARCHAR(128) NOT NULL,
      object_description TEXT NOT NULL,
      quantity INT NOT NULL,
      matching_value VARCHAR(64) NOT NULL,
      is_worked_example TINYINT(1) NOT NULL DEFAULT 0,
      crop_asset_id VARCHAR(64) NULL,
      crop_coords_json TEXT NULL,
      verified_by_human TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_book_category_approvals (
      id VARCHAR(64) PRIMARY KEY,
      textbook_id VARCHAR(64) NOT NULL,
      book_title VARCHAR(255) NOT NULL,
      category_key VARCHAR(64) NOT NULL,
      category_label VARCHAR(128) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'pending_demo',
      pilot_page_numbers_json TEXT NULL,
      notes TEXT NULL,
      approved_by VARCHAR(128) NULL,
      approved_at DATETIME NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS edu_media_assets (
      id TEXT PRIMARY KEY,
      textbook_id TEXT NOT NULL,
      page_id TEXT NOT NULL,
      page_number INTEGER NOT NULL,
      media_level TEXT NOT NULL DEFAULT 'level1_original_page',
      parent_asset_id TEXT NULL,
      question_id TEXT NULL,
      item_id TEXT NULL,
      file_ref TEXT NOT NULL,
      file_format TEXT NOT NULL DEFAULT 'png',
      width_px INTEGER NOT NULL DEFAULT 0,
      height_px INTEGER NOT NULL DEFAULT 0,
      file_size_bytes INTEGER NOT NULL DEFAULT 0,
      crop_coords_json TEXT NULL,
      crop_type TEXT NULL,
      label TEXT NOT NULL,
      is_decorative BOOLEAN NOT NULL DEFAULT FALSE,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_book_category_approvals (
      id TEXT PRIMARY KEY,
      textbook_id TEXT NOT NULL,
      book_title TEXT NOT NULL,
      category_key TEXT NOT NULL,
      category_label TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_demo',
      pilot_page_numbers_json TEXT NULL,
      notes TEXT NULL,
      approved_by TEXT NULL,
      approved_at TIMESTAMPTZ NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }

  // Load persisted category approvals from DB
  try {
    const rows: any[] = await sql`SELECT * FROM edu_book_category_approvals`;
    for (const r of rows || []) {
      const k = `${r.textbook_id}::${r.category_key}`;
      let pages: number[] = [6, 13];
      try {
        pages = JSON.parse(String(r.pilot_page_numbers_json || '[6,13]'));
      } catch {}
      dynamicCategoryApprovals.set(k, {
        id: String(r.id),
        textbookId: String(r.textbook_id),
        bookTitle: String(r.book_title),
        categoryKey: String(r.category_key) as AiUstadBookCategoryKey,
        categoryLabel: String(r.category_label),
        status: (r.status || 'pending_demo') as any,
        pilotPageNumbers: pages,
        notes: r.notes ? String(r.notes) : undefined,
        approvedBy: r.approved_by ? String(r.approved_by) : null,
        approvedAt: r.approved_at ? new Date(r.approved_at).toISOString() : null
      });
    }
  } catch {}

  pictureTablesReady = true;
}

/* ============================================================================
 * 1. 3-LEVEL MEDIA ASSET & NORMALIZED CROP ENGINE
 * ========================================================================== */

export async function listMediaAssets(filter?: { textbookId?: string; pageId?: string }): Promise<AiUstadMediaAsset[]> {
  await ensurePictureEngineTables();
  return dynamicMediaAssets.filter((m) => {
    if (filter?.textbookId && m.textbookId !== filter.textbookId) return false;
    if (filter?.pageId && m.pageId !== filter.pageId) return false;
    return true;
  });
}

export function validateNormalizedCropCoords(coords: AiUstadNormalizedCropCoords): void {
  const { x, y, w, h } = coords;
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(w) ||
    !Number.isFinite(h) ||
    x < 0 ||
    y < 0 ||
    w <= 0 ||
    h <= 0 ||
    x + w > 1.001 ||
    y + h > 1.001
  ) {
    throw new Error('Normalized crop coordinates must be within [0..1] with w > 0, h > 0, x+w <= 1, y+h <= 1.');
  }
}

export async function adminCreateMediaAsset(params: {
  adminUserId: string;
  textbookId: string;
  pageId: string;
  pageNumber: number;
  mediaLevel: AiUstadMediaLevel;
  parentAssetId?: string | null;
  questionId?: string | null;
  itemId?: string | null;
  fileRef: string;
  fileFormat?: string;
  widthPx?: number;
  heightPx?: number;
  fileSizeBytes?: number;
  cropCoords?: AiUstadNormalizedCropCoords | null;
  cropType?: string;
  label: string;
  isDecorative?: boolean;
  verificationStatus?: 'unverified' | 'verified' | 'rejected';
}): Promise<AiUstadMediaAsset> {
  await ensurePictureEngineTables();
  if (!params.fileRef.trim()) throw new Error('File reference path is required (never store raw binaries in FULLTEXT).');
  if (params.mediaLevel === 'level3_object_crop' || params.mediaLevel === 'level2_question_image') {
    if (!params.parentAssetId) {
      throw new Error('Question-level images and object crops must reference their Level 1 original page parentAssetId.');
    }
    const parent = dynamicMediaAssets.find((a) => a.id === params.parentAssetId);
    if (!parent) throw new Error('Parent original page media asset not found.');
    if (params.cropCoords) validateNormalizedCropCoords(params.cropCoords);
  }

  const asset: AiUstadMediaAsset = {
    id: makeId('med'),
    textbookId: params.textbookId,
    pageId: params.pageId,
    pageNumber: Number(params.pageNumber),
    mediaLevel: params.mediaLevel,
    parentAssetId: params.parentAssetId || null,
    questionId: params.questionId || null,
    itemId: params.itemId || null,
    fileRef: params.fileRef.trim(),
    fileFormat: (params.fileFormat || 'png').toLowerCase(),
    widthPx: Math.max(0, Number(params.widthPx || 0)),
    heightPx: Math.max(0, Number(params.heightPx || 0)),
    fileSizeBytes: Math.max(0, Number(params.fileSizeBytes || 0)),
    cropCoords: params.cropCoords || null,
    cropType: params.cropType,
    label: params.label.trim(),
    isDecorative: Boolean(params.isDecorative),
    verificationStatus: params.verificationStatus || 'unverified',
    createdAt: new Date().toISOString()
  };

  dynamicMediaAssets.push(asset);

  if (useLiveDb()) {
    const sql = getSql();
    await sql`
      INSERT INTO edu_media_assets (
        id, textbook_id, page_id, page_number, media_level, parent_asset_id, question_id, item_id,
        file_ref, file_format, width_px, height_px, file_size_bytes, crop_coords_json, crop_type,
        label, is_decorative, verification_status
      ) VALUES (
        ${asset.id}, ${asset.textbookId}, ${asset.pageId}, ${asset.pageNumber}, ${asset.mediaLevel},
        ${asset.parentAssetId ?? null}, ${asset.questionId ?? null}, ${asset.itemId ?? null}, ${asset.fileRef}, ${asset.fileFormat},
        ${asset.widthPx}, ${asset.heightPx}, ${asset.fileSizeBytes},
        ${asset.cropCoords ? JSON.stringify(asset.cropCoords) : null}, ${asset.cropType || null},
        ${asset.label}, ${asset.isDecorative ? 1 : 0}, ${asset.verificationStatus}
      )
    `;
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'CREATE_MEDIA_ASSET',
    outcome: 'admin_change',
    reasonCode: 'media_asset_created',
    detail: `Created ${asset.mediaLevel} asset "${asset.label}" for Page ${asset.pageNumber}`
  });

  return asset;
}

/* ============================================================================
 * 2. STRUCTURED PICTURE-BASED QUESTIONS, EXPLANATIONS & DETERMINISTIC VALIDATION
 * ========================================================================== */

export async function listStructuredQuestions(filter?: {
  textbookId?: string;
  pageId?: string;
  includeAnswers?: boolean;
}): Promise<Array<Omit<AiUstadStructuredQuestion, 'expectedAnswerMap'> & { expectedAnswerMap?: Record<string, string> }>> {
  await ensurePictureEngineTables();
  return dynamicStructuredQuestions
    .filter((q) => {
      if (filter?.textbookId && q.textbookId !== filter.textbookId) return false;
      if (filter?.pageId && q.pageId !== filter.pageId) return false;
      return true;
    })
    .map((q) => {
      if (filter?.includeAnswers) return q;
      const { expectedAnswerMap: _hidden, ...publicPart } = q;
      return publicPart;
    });
}

export async function validateStudentStructuredAnswer(params: {
  questionId: string;
  studentAnswers: Record<string, string>;
}): Promise<{
  correct: boolean;
  scorePercent: number;
  correctCount: number;
  totalItems: number;
  itemFeedback: Array<{ item: string; expected: string; submitted: string; isCorrect: boolean }>;
  explanation: string;
}> {
  await ensurePictureEngineTables();
  const q = dynamicStructuredQuestions.find((x) => x.id === params.questionId);
  if (!q) throw new Error('Structured question not found.');

  const entries = Object.entries(q.expectedAnswerMap);
  const itemFeedback: Array<{ item: string; expected: string; submitted: string; isCorrect: boolean }> = [];
  let correctCount = 0;

  for (const [key, expected] of entries) {
    const submitted = String(params.studentAnswers?.[key] ?? '').trim();
    const isCorrect = submitted.toLowerCase() === String(expected).trim().toLowerCase();
    if (isCorrect) correctCount += 1;
    itemFeedback.push({ item: key, expected, submitted, isCorrect });
  }

  const totalItems = entries.length || 1;
  const scorePercent = Math.round((correctCount / totalItems) * 100);
  return {
    correct: correctCount === totalItems,
    scorePercent,
    correctCount,
    totalItems,
    itemFeedback,
    explanation: q.explanation
  };
}

export async function generateTeachingExplanationFromPage(pageId: string): Promise<AiUstadGeneratedLessonExplanation> {
  await ensurePictureEngineTables();
  const pages = await listStructuredPages();
  const page = pages.find((p) => p.id === pageId);
  if (!page) throw new Error('Structured page not found.');

  const textbooks = await listRegisteredTextbooks();
  const tb = textbooks.find((t) => t.id === page.textbookId);
  const verifiedBlocks = page.blocks.filter((b) => b.verifiedByHuman);
  const introBlock = verifiedBlocks.find((b) => b.blockType === 'introduction');
  const workedBlocks = verifiedBlocks.filter((b) => b.blockType === 'example' || /worked example/i.test(b.blockTitle));
  const objectBlocks = verifiedBlocks.filter((b) => b.objectCategory && b.objectQuantity != null);

  const isMatching = /match/i.test(page.pageHeading);
  const simpleExplanationSteps = isMatching
    ? [
        'Look carefully at each group of objects.',
        'Count the objects one by one without skipping any.',
        'Remember the final number you counted.',
        'Find the same number in the number choices.',
        'Match the object group to that exact number.'
      ]
    : [
        'Look at each object picture carefully.',
        'Point and count each whole object one by one.',
        'Say the number aloud and match it with your fingers.',
        'Check your count again before moving to the next number.'
      ];

  const workedExamples = (workedBlocks.length > 0 ? workedBlocks : objectBlocks.slice(0, 4)).map(
    (b) =>
      b.objectQuantity != null && b.objectCategory
        ? `There ${b.objectQuantity === 1 ? 'is' : 'are'} ${b.objectQuantity} ${b.objectCategory}${b.objectQuantity === 1 ? '' : 's'}. Match/read it as number ${b.objectQuantity}.`
        : b.contentText
  );

  const independentPracticePrompts = objectBlocks
    .filter((b) => !/worked example/i.test(b.blockTitle))
    .slice(0, 5)
    .map((b) => `Count the ${b.objectCategory}${b.objectQuantity === 1 ? '' : 's'} shown on Page ${page.pageNumber} and state the number.`);

  return {
    pageId: page.id,
    textbookId: page.textbookId,
    pageNumber: page.pageNumber,
    learningTopic: page.pageHeading,
    learningObjective: isMatching
      ? 'Learn to count groups of objects accurately and match each total quantity with the correct number.'
      : `Learn to recognize and count numbers demonstrated on Page ${page.pageNumber} (${page.pageHeading}).`,
    introduction: introBlock?.contentText || `Let us learn "${page.pageHeading}" step by step using your verified Federal textbook.`,
    simpleExplanationSteps,
    workedExamples,
    independentPracticePrompts,
    summary: `On Page ${page.pageNumber}, you practiced ${page.pageHeading} using ${objectBlocks.length} verified textbook object group(s).`,
    revisionActivity: `Review each verified example from Page ${page.pageNumber} and count aloud from 1 to ${
      objectBlocks.length > 0 ? Math.max(...objectBlocks.map((b) => Number(b.objectQuantity || 1))) : 4
    }.`,
    sourceTraceability: `${tb?.title || page.textbookId} (${tb?.edition || 'Federal Edition'}) · Page ${page.pageNumber} · ${page.pageHeading}`
  };
}

export async function generateReusablePracticeFromStructuredQuestion(params: {
  questionId: string;
  adminUserId: string;
}): Promise<{
  createdCount: number;
  skippedDuplicates: number;
  generatedQuestions: Array<{ questionText: string; answerKey: string; questionType: AiUstadStructuredQuestionType }>;
}> {
  await ensurePictureEngineTables();
  const q = dynamicStructuredQuestions.find((x) => x.id === params.questionId);
  if (!q) throw new Error('Structured question not found.');

  // Strictly use ONLY verified, non-worked-example object groups for student practice!
  const studentGroups = q.objectGroups.filter((g) => g.verifiedByHuman && !g.isWorkedExample);
  if (studentGroups.length === 0) {
    throw new Error('No verified student-exercise object groups available.');
  }

  const candidates: Array<{ questionText: string; answerKey: string; options: string[]; questionType: AiUstadStructuredQuestionType; explanation: string }> = [];

  for (const grp of studentGroups.slice(0, 5)) {
    const qty = grp.quantity;
    const opts = Array.from(new Set([qty, Math.max(1, qty - 1), qty + 1, qty === 9 ? 7 : qty + 2]))
      .slice(0, 4)
      .sort((a, b) => a - b)
      .map(String);
    candidates.push({
      questionText: `[Generated Practice · Page ${q.pageNumber}] How many ${grp.objectName} are shown?`,
      answerKey: String(qty),
      options: opts,
      questionType: 'COUNT_OBJECTS',
      explanation: `Verified from Page ${q.pageNumber} Exercise ${q.exerciseNumber || ''}: There are ${qty} ${grp.objectName}.`
    });
  }

  const fiveGroup = studentGroups.find((g) => g.quantity === 5);
  if (fiveGroup) {
    candidates.push({
      questionText: `[Generated Practice · Page ${q.pageNumber}] Which object group contains 5 objects?`,
      answerKey: fiveGroup.objectName,
      options: studentGroups.slice(0, 4).map((g) => g.objectName).includes(fiveGroup.objectName)
        ? studentGroups.slice(0, 4).map((g) => g.objectName)
        : [fiveGroup.objectName, ...studentGroups.filter((g) => g.objectName !== fiveGroup.objectName).slice(0, 3).map((g) => g.objectName)],
      questionType: 'MULTIPLE_CHOICE',
      explanation: `Verified from Page ${q.pageNumber}: The group of ${fiveGroup.objectName} contains 5 objects.`
    });
  }

  candidates.push({
    questionText: `[Generated Practice · Page ${q.pageNumber}] What number comes right after 4?`,
    answerKey: '5',
    options: ['3', '5', '6', '7'],
    questionType: 'FILL_IN_THE_BLANK',
    explanation: 'Counting in order: 1, 2, 3, 4, 5 — so 5 comes right after 4.'
  });

  const generatedQuestions: Array<{ questionText: string; answerKey: string; questionType: AiUstadStructuredQuestionType }> = [];
  let skippedDuplicates = 0;

  for (const c of candidates) {
    try {
      await adminCreateQuestion({
        adminUserId: params.adminUserId,
        topicId: q.topicId,
        questionType: c.questionType === 'FILL_IN_THE_BLANK' ? 'fill_blank' : 'mcq',
        questionText: c.questionText,
        options: c.options,
        answerKey: c.answerKey,
        explanation: c.explanation,
        languageCode: q.languageCode as AiUstadLanguageCode
      });
      generatedQuestions.push({ questionText: c.questionText, answerKey: c.answerKey, questionType: c.questionType });
    } catch {
      skippedDuplicates += 1;
    }
  }

  return {
    createdCount: generatedQuestions.length,
    skippedDuplicates,
    generatedQuestions
  };
}

/* ============================================================================
 * 3. 2-PAGE PILOT DEMONSTRATION & PER-BOOK CATEGORY APPROVAL GATE
 * ========================================================================== */

export async function listBookCategoryApprovals(
  textbookId: string,
  bookTitle?: string
): Promise<AiUstadBookCategoryApproval[]> {
  await ensurePictureEngineTables();
  const cleanId = String(textbookId || 'tb_fed_c1_math').trim();
  const textbooks = await listRegisteredTextbooks();
  const tb = textbooks.find((t) => t.id === cleanId);
  const resolvedTitle = String(bookTitle || tb?.title || cleanId).trim();

  return DEFAULT_BOOK_CATEGORIES.map((def) => {
    const k = `${cleanId}::${def.key}`;
    const existing = dynamicCategoryApprovals.get(k);
    if (existing) return existing;
    return {
      id: `bcat_${cleanId}_${def.key}`.slice(0, 64),
      textbookId: cleanId,
      bookTitle: resolvedTitle,
      categoryKey: def.key,
      categoryLabel: def.label,
      status: 'pending_demo',
      pilotPageNumbers: def.pilotPages,
      approvedBy: null,
      approvedAt: null
    };
  });
}

export async function adminUpdateBookCategoryApproval(params: {
  textbookId: string;
  bookTitle?: string;
  categoryKey: AiUstadBookCategoryKey;
  status: 'pending_demo' | 'approved' | 'rejected';
  notes?: string;
  adminUserId: string;
}): Promise<AiUstadBookCategoryApproval> {
  await ensurePictureEngineTables();
  const cleanId = String(params.textbookId || 'tb_fed_c1_math').trim();
  const def = DEFAULT_BOOK_CATEGORIES.find((d) => d.key === params.categoryKey);
  if (!def) throw new Error(`Invalid book approval category: ${params.categoryKey}`);

  const textbooks = await listRegisteredTextbooks();
  const tb = textbooks.find((t) => t.id === cleanId);
  const resolvedTitle = String(params.bookTitle || tb?.title || cleanId).trim();

  const record: AiUstadBookCategoryApproval = {
    id: `bcat_${cleanId}_${def.key}`.slice(0, 64),
    textbookId: cleanId,
    bookTitle: resolvedTitle,
    categoryKey: def.key,
    categoryLabel: def.label,
    status: params.status,
    pilotPageNumbers: def.pilotPages,
    notes: params.notes,
    approvedBy: params.status === 'approved' ? params.adminUserId : null,
    approvedAt: params.status === 'approved' ? new Date().toISOString() : null
  };

  dynamicCategoryApprovals.set(`${cleanId}::${def.key}`, record);

  if (useLiveDb()) {
    const sql = getSql();
    const pagesJson = JSON.stringify(record.pilotPageNumbers);
    if (isMysql()) {
      await sql`
        INSERT INTO edu_book_category_approvals (
          id, textbook_id, book_title, category_key, category_label, status,
          pilot_page_numbers_json, notes, approved_by, approved_at
        ) VALUES (
          ${record.id}, ${record.textbookId}, ${record.bookTitle}, ${record.categoryKey},
          ${record.categoryLabel}, ${record.status}, ${pagesJson}, ${record.notes || null},
          ${record.approvedBy || null}, ${record.approvedAt ? new Date(record.approvedAt) : null}
        )
        ON DUPLICATE KEY UPDATE
          status = VALUES(status),
          notes = VALUES(notes),
          approved_by = VALUES(approved_by),
          approved_at = VALUES(approved_at)
      `;
    } else {
      await sql`
        INSERT INTO edu_book_category_approvals (
          id, textbook_id, book_title, category_key, category_label, status,
          pilot_page_numbers_json, notes, approved_by, approved_at
        ) VALUES (
          ${record.id}, ${record.textbookId}, ${record.bookTitle}, ${record.categoryKey},
          ${record.categoryLabel}, ${record.status}, ${pagesJson}, ${record.notes || null},
          ${record.approvedBy || null}, ${record.approvedAt ? new Date(record.approvedAt) : null}
        )
        ON CONFLICT (id) DO UPDATE SET
          status = EXCLUDED.status,
          notes = EXCLUDED.notes,
          approved_by = EXCLUDED.approved_by,
          approved_at = EXCLUDED.approved_at
      `;
    }
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'BOOK_CATEGORY_APPROVAL',
    outcome: 'admin_change',
    reasonCode: `category_${params.status}`,
    detail: `Book "${record.bookTitle}" category "${record.categoryLabel}" -> ${record.status}`
  });

  return record;
}

export async function checkFullBookImportGate(
  textbookId: string,
  bookTitle?: string
): Promise<{
  allowed: boolean;
  allCategories: AiUstadBookCategoryApproval[];
  unapprovedCategories: AiUstadBookCategoryApproval[];
  message: string;
}> {
  const allCategories = await listBookCategoryApprovals(textbookId, bookTitle);
  const unapprovedCategories = allCategories.filter((c) => c.status !== 'approved');
  const allowed = unapprovedCategories.length === 0;
  return {
    allowed,
    allCategories,
    unapprovedCategories,
    message: allowed
      ? 'All pilot demonstration categories are approved by Admin. Full textbook import is authorized.'
      : `Full book import paused: ${unapprovedCategories.length} category(ies) require Admin approval after reviewing the 2-page pilot demonstration (${unapprovedCategories.map((u) => u.categoryLabel).join(', ')}).`
  };
}
