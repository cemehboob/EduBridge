/**
 * EduBridge – AI Ustad Structured Textbook Registry & 7-Stage Page-Level Content Engine
 *
 * Implements:
 * - Stage 1: Textbook Registry with edition, permission/licence & non-destructive versioning
 * - Stages 3–4: Structured Page-Level Content Model (18 block types, illustrations & quantities)
 * - Stage 5: Deterministic Page Validation (page numbers, human-verified quantities, range boundary guard)
 * - Stages 6–7: Verified-Only Publishing to MySQL RAG + Deterministic Counting/Math Question Generation
 * - Canonical Reference Test Case: Class 1 Mathematics Page 6 ("Counting 1 to 9", visibly demonstrating 1–4 only)
 */

import crypto from 'node:crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import { logAiUstadAudit } from './aiUstadAccessService';
import { FEDERAL_CURRICULUM_ID, FEDERAL_TEXTBOOKS } from './aiUstadCurriculumSeed';
import {
  adminCreateContentChunk,
  adminCreateQuestion,
  adminUpdateChunkApproval,
  ensureAiUstadTables,
  getFederalCurriculumTree
} from './aiUstadService';
import type {
  AiUstadContentBlockType,
  AiUstadLanguageCode,
  AiUstadPageContentBlock,
  AiUstadPageValidationResult,
  AiUstadPageWorkflowStatus,
  AiUstadStructuredPage,
  AiUstadTextbookRecord
} from '../src/types/aiUstad';

function useLiveDb(): boolean {
  return process.env.AI_USTAD_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function gradeFromClassId(classId: string): string {
  const m = String(classId || '').match(/(\d+)/);
  const n = m ? Math.min(10, Math.max(1, Number(m[1]))) : 1;
  return `Grade ${n}`;
}

// Seeded Textbook Registry built from existing FEDERAL_TEXTBOOKS
const dynamicTextbooks: AiUstadTextbookRecord[] = FEDERAL_TEXTBOOKS.map((tb) => ({
  ...tb,
  languageCode: tb.subjectId === 'sub_urdu' ? 'ur' : 'en',
  permissionStatus: tb.missingContentFlag ? 'pending_verification' : 'authorized',
  totalPageCount: tb.id === 'tb_fed_c1_math' ? 98 : 0,
  importStatus: tb.missingContentFlag ? 'not_imported' : 'published',
  contentVersion: 1,
  verificationStatus: tb.missingContentFlag ? 'unverified' : 'verified'
}));

// Canonical Reference Test Case: Supplied Class 1 Mathematics Page 6 ("Counting 1 to 9")
const SEED_CLASS1_MATH_PAGE6: AiUstadStructuredPage = {
  id: 'pg_fed_c1_math_p6_v1',
  textbookId: 'tb_fed_c1_math',
  curriculumId: FEDERAL_CURRICULUM_ID,
  classId: 'cls_fed_1',
  subjectId: 'sub_math',
  chapterId: 'ch_c1_math_1',
  topicId: 'top_c1_math_counting',
  pageNumber: 6,
  pageHeading: 'Counting 1 to 9',
  pageLanguage: 'en',
  rawExtractedText:
    'Counting 1 to 9\nI have a lot of toys. Can you help me to count them?\nLet\'s count and read.\n1 (one teddy bear)\n2 (two aeroplanes)\n3 (three green building blocks)\n4 (four toy cars)',
  extractionMethod: 'manual',
  workflowStatus: 'published',
  contentVersion: 1,
  validationWarnings: [
    'Heading mentions range 1–9, but Page 6 visibly demonstrates numbers 1–4 only. Numbers 5–9 must be retrieved from Page 7+ before teaching them as textbook-derived examples.'
  ],
  reviewedBy: 'system_seed',
  approvedBy: 'system_seed',
  publishedAt: new Date().toISOString(),
  blocks: [
    {
      id: 'blk_c1_p6_1',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 1,
      blockType: 'page_heading',
      blockTitle: 'Counting 1 to 9',
      contentText: 'Counting 1 to 9',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_2',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 2,
      blockType: 'introduction',
      blockTitle: 'Toy Counting Introduction',
      contentText: 'I have a lot of toys. Can you help me to count them?',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_3',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 3,
      blockType: 'instruction',
      blockTitle: 'Student Activity Instruction',
      contentText: "Let's count and read.",
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_4',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 4,
      blockType: 'illustration_description',
      blockTitle: 'Number 1 — One Teddy Bear',
      contentText: 'Number 1: One teddy bear is shown with 1 raised finger for counting.',
      objectCategory: 'teddy bear',
      objectQuantity: 1,
      mathRelationship: '1 = one teddy bear (1 finger raised)',
      illustrationType: 'counting_object_and_fingers',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_5',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 5,
      blockType: 'illustration_description',
      blockTitle: 'Number 2 — Two Aeroplanes',
      contentText: 'Number 2: Two red aeroplanes are shown with 2 raised fingers for counting.',
      objectCategory: 'aeroplane',
      objectQuantity: 2,
      mathRelationship: '2 = two aeroplanes (2 fingers raised)',
      illustrationType: 'counting_object_and_fingers',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_6',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 6,
      blockType: 'illustration_description',
      blockTitle: 'Number 3 — Three Green Building Blocks',
      contentText:
        'Number 3: Three green building blocks are shown with 3 raised fingers (count whole building-block objects, not individual studs).',
      objectCategory: 'green building block',
      objectQuantity: 3,
      mathRelationship: '3 = three green building blocks (3 fingers raised)',
      illustrationType: 'counting_object_and_fingers',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_7',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 7,
      blockType: 'illustration_description',
      blockTitle: 'Number 4 — Four Toy Cars',
      contentText: 'Number 4: Four toy cars are shown with 4 raised fingers for counting.',
      objectCategory: 'toy car',
      objectQuantity: 4,
      mathRelationship: '4 = four toy cars (4 fingers raised)',
      illustrationType: 'counting_object_and_fingers',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p6_8',
      pageId: 'pg_fed_c1_math_p6_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 8,
      blockType: 'important_note',
      blockTitle: 'Page 6 Coverage Boundary (1–4 Only)',
      contentText:
        'Although the heading says "Counting 1 to 9", Page 6 visibly demonstrates numbers 1 to 4 only. Do not invent examples for numbers 5 to 9 from Page 6; use Page 7+ for numbers 5–9.',
      verifiedByHuman: true
    }
  ]
};

const SEED_CLASS1_MATH_PAGE13: AiUstadStructuredPage = {
  id: 'pg_fed_c1_math_p13_v1',
  textbookId: 'tb_fed_c1_math',
  curriculumId: FEDERAL_CURRICULUM_ID,
  classId: 'cls_fed_1',
  subjectId: 'sub_math',
  chapterId: 'ch_c1_math_1',
  topicId: 'top_c1_math_counting',
  pageNumber: 13,
  pageHeading: 'Exercise 6 — Match the numbers with objects',
  pageLanguage: 'en',
  rawExtractedText:
    'Exercise 6\nMatch the numbers with objects.\nNumbers: 1, 2, 3, 4, 5, 6, 7, 8, 9\nWorked Example: 1 -> 1 Fish\nObject Groups: 2 Desks, 3 Balls, 4 Bags, 5 Flies, 6 Books, 7 Ice creams, 8 Light bulbs, 9 Torches',
  extractionMethod: 'manual',
  workflowStatus: 'published',
  contentVersion: 1,
  validationWarnings: [],
  reviewedBy: 'system_seed',
  approvedBy: 'system_seed',
  publishedAt: new Date().toISOString(),
  blocks: [
    {
      id: 'blk_c1_p13_1',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 1,
      blockType: 'page_heading',
      blockTitle: 'Exercise 6 — Match the numbers with objects',
      contentText: 'Exercise 6: Match the numbers (1–9) with the matching groups of objects.',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_2',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 2,
      blockType: 'instruction',
      blockTitle: 'Matching Exercise Instruction',
      contentText: 'Match the numbers with objects. Count each object group one by one and match it to the correct number (1 to 9).',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_3',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 3,
      blockType: 'example',
      blockTitle: 'Worked Example — 1 Fish ↔ Number 1',
      contentText: 'Worked Example (already completed in textbook): There is 1 fish. A line is drawn from number 1 to the 1 fish.',
      objectCategory: 'fish',
      objectQuantity: 1,
      mathRelationship: '1 = one fish (worked example)',
      illustrationType: 'picture_matching_worked_example',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_4',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 4,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 2 Desks',
      contentText: 'There are 2 desks. Match the group of two desks with number 2.',
      objectCategory: 'desk',
      objectQuantity: 2,
      mathRelationship: '2 = two desks',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_5',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 5,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 3 Balls',
      contentText: 'There are 3 balls. Match the group of three balls with number 3.',
      objectCategory: 'ball',
      objectQuantity: 3,
      mathRelationship: '3 = three balls',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_6',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 6,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 4 Bags',
      contentText: 'There are 4 bags. Match the group of four bags with number 4.',
      objectCategory: 'bag',
      objectQuantity: 4,
      mathRelationship: '4 = four bags',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_7',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 7,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 5 Flies',
      contentText: 'There are 5 flies. Match the group of five flies with number 5.',
      objectCategory: 'fly',
      objectQuantity: 5,
      mathRelationship: '5 = five flies',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_8',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 8,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 6 Books',
      contentText: 'There are 6 books. Match the group of six books with number 6.',
      objectCategory: 'book',
      objectQuantity: 6,
      mathRelationship: '6 = six books',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_9',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 9,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 7 Ice Creams',
      contentText: 'There are 7 ice creams. Match the group of seven ice creams with number 7.',
      objectCategory: 'ice cream',
      objectQuantity: 7,
      mathRelationship: '7 = seven ice creams',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_10',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 10,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 8 Light Bulbs',
      contentText: 'There are 8 light bulbs. Match the group of eight light bulbs with number 8.',
      objectCategory: 'light bulb',
      objectQuantity: 8,
      mathRelationship: '8 = eight light bulbs',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    },
    {
      id: 'blk_c1_p13_11',
      pageId: 'pg_fed_c1_math_p13_v1',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      blockOrder: 11,
      blockType: 'illustration_description',
      blockTitle: 'Object Group — 9 Torches',
      contentText: 'There are 9 torches. Match the group of nine torches with number 9.',
      objectCategory: 'torch',
      objectQuantity: 9,
      mathRelationship: '9 = nine torches',
      illustrationType: 'picture_matching_group',
      verifiedByHuman: true
    }
  ]
};

const dynamicPages: AiUstadStructuredPage[] = [
  {
    ...SEED_CLASS1_MATH_PAGE6,
    blocks: SEED_CLASS1_MATH_PAGE6.blocks.map((b) => ({ ...b }))
  },
  {
    ...SEED_CLASS1_MATH_PAGE13,
    blocks: SEED_CLASS1_MATH_PAGE13.blocks.map((b) => ({ ...b }))
  }
];
const publishedPageChunkMap = new Map<string, string[]>();
let structuredTablesBootstrapped = false;

export async function ensureStructuredTextbookTables(): Promise<void> {
  await ensureAiUstadTables();
  if (structuredTablesBootstrapped || !useLiveDb()) {
    structuredTablesBootstrapped = true;
    return;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`CREATE TABLE IF NOT EXISTS edu_textbooks (
      id VARCHAR(64) PRIMARY KEY,
      curriculum_id VARCHAR(64) NOT NULL DEFAULT 'cur_fed_pk',
      class_id VARCHAR(64) NOT NULL,
      subject_id VARCHAR(64) NOT NULL,
      title VARCHAR(255) NOT NULL,
      publisher VARCHAR(255) NOT NULL,
      edition VARCHAR(128) NOT NULL DEFAULT 'NCP 2022–2024',
      publication_year INT NOT NULL DEFAULT 2024,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      isbn VARCHAR(64) NULL,
      source_url VARCHAR(512) NULL,
      usage_permission VARCHAR(128) NOT NULL DEFAULT 'Federal Textbook Board / NBF Educational Use',
      licence_reference VARCHAR(255) NOT NULL DEFAULT 'Authorized Government Federal Textbook',
      source_document_reference VARCHAR(255) NULL,
      permission_status VARCHAR(32) NOT NULL DEFAULT 'authorized',
      original_file_ref VARCHAR(255) NULL,
      total_page_count INT NOT NULL DEFAULT 0,
      import_status VARCHAR(32) NOT NULL DEFAULT 'not_imported',
      content_version INT NOT NULL DEFAULT 1,
      verification_status VARCHAR(32) NOT NULL DEFAULT 'unverified',
      approval_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      missing_content_flag TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_textbook_pages (
      id VARCHAR(64) PRIMARY KEY,
      textbook_id VARCHAR(64) NOT NULL,
      curriculum_id VARCHAR(64) NOT NULL DEFAULT 'cur_fed_pk',
      class_id VARCHAR(64) NOT NULL,
      subject_id VARCHAR(64) NOT NULL,
      chapter_id VARCHAR(64) NOT NULL,
      topic_id VARCHAR(64) NOT NULL,
      page_number INT NOT NULL,
      page_heading VARCHAR(255) NOT NULL,
      page_language VARCHAR(16) NOT NULL DEFAULT 'en',
      raw_extracted_text LONGTEXT NOT NULL,
      extraction_method VARCHAR(32) NOT NULL DEFAULT 'manual',
      workflow_status VARCHAR(32) NOT NULL DEFAULT 'draft',
      content_version INT NOT NULL DEFAULT 1,
      validation_warnings_json TEXT NULL,
      reviewed_by VARCHAR(128) NULL,
      approved_by VARCHAR(128) NULL,
      published_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_page_content_blocks (
      id VARCHAR(64) PRIMARY KEY,
      page_id VARCHAR(64) NOT NULL,
      textbook_id VARCHAR(64) NOT NULL,
      topic_id VARCHAR(64) NOT NULL,
      block_order INT NOT NULL DEFAULT 1,
      block_type VARCHAR(48) NOT NULL DEFAULT 'paragraph',
      block_title VARCHAR(255) NOT NULL,
      content_text LONGTEXT NOT NULL,
      object_category VARCHAR(128) NULL,
      object_quantity INT NULL,
      math_relationship VARCHAR(255) NULL,
      illustration_type VARCHAR(64) NULL,
      verified_by_human TINYINT(1) NOT NULL DEFAULT 0,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS edu_textbooks (
      id TEXT PRIMARY KEY,
      curriculum_id TEXT NOT NULL DEFAULT 'cur_fed_pk',
      class_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      title TEXT NOT NULL,
      publisher TEXT NOT NULL,
      edition TEXT NOT NULL DEFAULT 'NCP 2022–2024',
      publication_year INTEGER NOT NULL DEFAULT 2024,
      language_code TEXT NOT NULL DEFAULT 'en',
      isbn TEXT NULL,
      source_url TEXT NULL,
      usage_permission TEXT NOT NULL DEFAULT 'Federal Textbook Board / NBF Educational Use',
      licence_reference TEXT NOT NULL DEFAULT 'Authorized Government Federal Textbook',
      source_document_reference TEXT NULL,
      permission_status TEXT NOT NULL DEFAULT 'authorized',
      original_file_ref TEXT NULL,
      total_page_count INTEGER NOT NULL DEFAULT 0,
      import_status TEXT NOT NULL DEFAULT 'not_imported',
      content_version INTEGER NOT NULL DEFAULT 1,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      approval_status TEXT NOT NULL DEFAULT 'draft',
      missing_content_flag BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_textbook_pages (
      id TEXT PRIMARY KEY,
      textbook_id TEXT NOT NULL,
      curriculum_id TEXT NOT NULL DEFAULT 'cur_fed_pk',
      class_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      chapter_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      page_number INTEGER NOT NULL,
      page_heading TEXT NOT NULL,
      page_language TEXT NOT NULL DEFAULT 'en',
      raw_extracted_text TEXT NOT NULL,
      extraction_method TEXT NOT NULL DEFAULT 'manual',
      workflow_status TEXT NOT NULL DEFAULT 'draft',
      content_version INTEGER NOT NULL DEFAULT 1,
      validation_warnings_json TEXT NULL,
      reviewed_by TEXT NULL,
      approved_by TEXT NULL,
      published_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_page_content_blocks (
      id TEXT PRIMARY KEY,
      page_id TEXT NOT NULL,
      textbook_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      block_order INTEGER NOT NULL DEFAULT 1,
      block_type TEXT NOT NULL DEFAULT 'paragraph',
      block_title TEXT NOT NULL,
      content_text TEXT NOT NULL,
      object_category TEXT NULL,
      object_quantity INTEGER NULL,
      math_relationship TEXT NULL,
      illustration_type TEXT NULL,
      verified_by_human BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }

  // Load persisted textbooks & pages from DB
  try {
    const dbBooks: any[] = await sql`SELECT * FROM edu_textbooks ORDER BY created_at DESC`;
    for (const r of dbBooks || []) {
      if (!dynamicTextbooks.some((t) => t.id === String(r.id))) {
        dynamicTextbooks.unshift({
          id: String(r.id),
          curriculumId: String(r.curriculum_id || FEDERAL_CURRICULUM_ID),
          classId: String(r.class_id || 'cls_fed_1'),
          subjectId: String(r.subject_id || 'sub_math'),
          title: String(r.title || 'Federal Textbook'),
          publisher: String(r.publisher || 'National Book Foundation'),
          edition: String(r.edition || 'NCP 2022–2024'),
          publicationYear: Number(r.publication_year || 2024),
          languageCode: r.language_code === 'ur' ? 'ur' : 'en',
          isbn: r.isbn ? String(r.isbn) : undefined,
          sourceUrl: String(r.source_url || ''),
          usagePermission: String(r.usage_permission || ''),
          licenceReference: String(r.licence_reference || ''),
          sourceDocumentReference: String(r.source_document_reference || ''),
          permissionStatus: (r.permission_status || 'authorized') as any,
          originalFileRef: r.original_file_ref ? String(r.original_file_ref) : undefined,
          totalPageCount: Number(r.total_page_count || 0),
          importStatus: (r.import_status || 'not_imported') as any,
          contentVersion: Number(r.content_version || 1),
          verificationStatus: (r.verification_status || 'unverified') as any,
          approvalStatus: (r.approval_status || 'draft') as any,
          missingContentFlag: Boolean(r.missing_content_flag)
        });
      }
    }

    const dbPages: any[] = await sql`SELECT * FROM edu_textbook_pages ORDER BY page_number ASC`;
    const dbBlocks: any[] = await sql`SELECT * FROM edu_page_content_blocks ORDER BY block_order ASC`;
    for (const p of dbPages || []) {
      if (!dynamicPages.some((x) => x.id === String(p.id))) {
        const blocks: AiUstadPageContentBlock[] = (dbBlocks || [])
          .filter((b) => String(b.page_id) === String(p.id))
          .map((b) => ({
            id: String(b.id),
            pageId: String(b.page_id),
            textbookId: String(b.textbook_id),
            topicId: String(b.topic_id),
            blockOrder: Number(b.block_order || 1),
            blockType: String(b.block_type || 'paragraph') as AiUstadContentBlockType,
            blockTitle: String(b.block_title || ''),
            contentText: String(b.content_text || ''),
            objectCategory: b.object_category ? String(b.object_category) : undefined,
            objectQuantity: b.object_quantity !== null && b.object_quantity !== undefined ? Number(b.object_quantity) : null,
            mathRelationship: b.math_relationship ? String(b.math_relationship) : undefined,
            illustrationType: b.illustration_type ? String(b.illustration_type) : undefined,
            verifiedByHuman: Boolean(b.verified_by_human)
          }));
        let warnings: string[] = [];
        try {
          warnings = JSON.parse(String(p.validation_warnings_json || '[]'));
        } catch {}
        dynamicPages.push({
          id: String(p.id),
          textbookId: String(p.textbook_id),
          curriculumId: String(p.curriculum_id || FEDERAL_CURRICULUM_ID),
          classId: String(p.class_id || 'cls_fed_1'),
          subjectId: String(p.subject_id || 'sub_math'),
          chapterId: String(p.chapter_id || 'ch_c1_math_1'),
          topicId: String(p.topic_id || 'top_c1_math_counting'),
          pageNumber: Number(p.page_number || 1),
          pageHeading: String(p.page_heading || ''),
          pageLanguage: p.page_language === 'ur' ? 'ur' : 'en',
          rawExtractedText: String(p.raw_extracted_text || ''),
          extractionMethod: (p.extraction_method || 'manual') as any,
          workflowStatus: (p.workflow_status || 'draft') as AiUstadPageWorkflowStatus,
          contentVersion: Number(p.content_version || 1),
          validationWarnings: warnings,
          blocks,
          reviewedBy: p.reviewed_by ? String(p.reviewed_by) : null,
          approvedBy: p.approved_by ? String(p.approved_by) : null,
          publishedAt: p.published_at ? new Date(p.published_at).toISOString() : null
        });
      }
    }
  } catch {
    // Graceful fallback to seeded in-memory records
  }

  structuredTablesBootstrapped = true;
}

/* ============================================================================
 * STAGE 1 – TEXTBOOK REGISTRY & NON-DESTRUCTIVE VERSIONING
 * ========================================================================== */

export async function listRegisteredTextbooks(): Promise<AiUstadTextbookRecord[]> {
  await ensureStructuredTextbookTables();
  return dynamicTextbooks;
}

export async function adminRegisterTextbook(params: {
  adminUserId: string;
  classId: string;
  subjectId: string;
  title: string;
  publisher: string;
  edition?: string;
  publicationYear?: number;
  languageCode?: AiUstadLanguageCode;
  isbn?: string;
  sourceUrl?: string;
  licenceReference?: string;
  permissionStatus?: 'authorized' | 'open_licensed' | 'pending_verification' | 'restricted';
  originalFileRef?: string;
  totalPageCount?: number;
  contentVersion?: number;
}): Promise<AiUstadTextbookRecord> {
  await ensureStructuredTextbookTables();
  const title = String(params.title || '').trim();
  const publisher = String(params.publisher || '').trim() || 'National Book Foundation (NBF)';
  if (!title) throw new Error('Official textbook title is required.');

  const existingVersions = dynamicTextbooks.filter(
    (t) =>
      t.classId === params.classId &&
      t.subjectId === params.subjectId &&
      t.title.trim().toLowerCase() === title.toLowerCase()
  );
  const nextVersion =
    params.contentVersion && params.contentVersion > 0
      ? params.contentVersion
      : existingVersions.length > 0
        ? Math.max(...existingVersions.map((v) => v.contentVersion)) + 1
        : 1;

  const record: AiUstadTextbookRecord = {
    id: makeId('tb_fed'),
    curriculumId: FEDERAL_CURRICULUM_ID,
    classId: params.classId || 'cls_fed_1',
    subjectId: params.subjectId || 'sub_math',
    title,
    publisher,
    edition: String(params.edition || 'NCP 2022–2024').trim(),
    publicationYear: Number(params.publicationYear || 2024),
    languageCode: params.languageCode === 'ur' ? 'ur' : 'en',
    isbn: params.isbn ? String(params.isbn).trim() : undefined,
    sourceUrl: String(params.sourceUrl || '').trim(),
    usagePermission: 'Authorized Educational Use',
    licenceReference: String(params.licenceReference || 'Federal Textbook Board / NBF Official Edition').trim(),
    sourceDocumentReference: String(params.originalFileRef || title).trim(),
    permissionStatus: params.permissionStatus || 'authorized',
    originalFileRef: params.originalFileRef ? String(params.originalFileRef).trim() : undefined,
    totalPageCount: Math.max(0, Number(params.totalPageCount || 0)),
    importStatus: 'not_imported',
    contentVersion: nextVersion,
    verificationStatus: 'unverified',
    approvalStatus: 'draft',
    missingContentFlag: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  dynamicTextbooks.unshift(record);

  if (useLiveDb()) {
    const sql = getSql();
    await sql`
      INSERT INTO edu_textbooks (
        id, curriculum_id, class_id, subject_id, title, publisher, edition, publication_year,
        language_code, isbn, source_url, usage_permission, licence_reference, source_document_reference,
        permission_status, original_file_ref, total_page_count, import_status, content_version,
        verification_status, approval_status
      ) VALUES (
        ${record.id}, ${record.curriculumId}, ${record.classId}, ${record.subjectId}, ${record.title},
        ${record.publisher}, ${record.edition}, ${record.publicationYear}, ${record.languageCode},
        ${record.isbn || null}, ${record.sourceUrl || null}, ${record.usagePermission},
        ${record.licenceReference}, ${record.sourceDocumentReference}, ${record.permissionStatus},
        ${record.originalFileRef || null}, ${record.totalPageCount}, ${record.importStatus},
        ${record.contentVersion}, ${record.verificationStatus}, ${record.approvalStatus}
      )
    `;
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'REGISTER_TEXTBOOK',
    outcome: 'admin_change',
    reasonCode: 'textbook_registered',
    detail: `Registered textbook "${record.title}" v${record.contentVersion} (${record.permissionStatus})`
  });

  return record;
}

/* ============================================================================
 * STAGES 3, 4 & 5 – STRUCTURED PAGE MODEL & VALIDATION ENGINE
 * ========================================================================== */

export async function listStructuredPages(textbookId?: string): Promise<AiUstadStructuredPage[]> {
  await ensureStructuredTextbookTables();
  if (textbookId) {
    return dynamicPages
      .filter((p) => p.textbookId === textbookId)
      .sort((a, b) => a.pageNumber - b.pageNumber);
  }
  return [...dynamicPages].sort((a, b) => a.pageNumber - b.pageNumber);
}

export function validateStructuredPageData(page: AiUstadStructuredPage): AiUstadPageValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Number.isInteger(page.pageNumber) || page.pageNumber < 1) {
    errors.push('Page number must be a valid positive integer (>= 1).');
  }
  const textbook = dynamicTextbooks.find((t) => t.id === page.textbookId);
  if (!textbook) {
    errors.push(`Textbook "${page.textbookId}" is not registered in the Federal Textbook Registry.`);
  } else if (textbook.permissionStatus === 'restricted') {
    errors.push('Textbook permission status is "restricted". Only authorized or open-licensed textbooks may be published.');
  }

  const tree = getFederalCurriculumTree();
  const topic = tree.topics.find((t) => t.id === page.topicId);
  if (!topic) {
    errors.push(`Topic "${page.topicId}" does not exist in the active Federal curriculum.`);
  }

  if (!page.pageHeading.trim()) {
    errors.push('Page heading is required.');
  }

  if (!page.blocks || page.blocks.length === 0) {
    errors.push('At least one structured content block is required before validation.');
  }

  let verifiedBlockCount = 0;
  let unverifiedIllustrationCount = 0;
  const seenTexts = new Set<string>();
  const verifiedQuantities: number[] = [];

  for (const blk of page.blocks || []) {
    const norm = `${blk.blockType}|${blk.contentText.trim().toLowerCase()}`;
    if (seenTexts.has(norm)) {
      warnings.push(`Duplicate content block detected: "${blk.blockTitle || blk.contentText.slice(0, 40)}".`);
    }
    seenTexts.add(norm);

    if (blk.verifiedByHuman) verifiedBlockCount += 1;

    const isVisualOrQuant =
      blk.blockType === 'illustration_description' ||
      blk.blockType === 'diagram_description' ||
      (blk.objectQuantity !== null && blk.objectQuantity !== undefined);

    if (isVisualOrQuant && !blk.verifiedByHuman) {
      unverifiedIllustrationCount += 1;
      errors.push(
        `Visual/quantity block "${blk.blockTitle || blk.id}" requires explicit human verification before publication.`
      );
    }

    if (blk.objectQuantity !== null && blk.objectQuantity !== undefined) {
      if (!Number.isFinite(blk.objectQuantity) || blk.objectQuantity < 0) {
        errors.push(`Invalid object quantity (${blk.objectQuantity}) in block "${blk.blockTitle}".`);
      } else if (blk.verifiedByHuman) {
        verifiedQuantities.push(blk.objectQuantity);
      }
    }
  }

  // Range-boundary check (e.g., heading "Counting 1 to 9" when page only demonstrates 1–4)
  const rangeMatch = page.pageHeading.match(/\b(\d+)\s*(?:to|-|–)\s*(\d+)\b/i);
  if (rangeMatch && verifiedQuantities.length > 0) {
    const startN = Number(rangeMatch[1]);
    const endN = Number(rangeMatch[2]);
    const maxFound = Math.max(...verifiedQuantities);
    if (endN > maxFound) {
      warnings.push(
        `Heading mentions range ${startN}–${endN}, but Page ${page.pageNumber} visibly demonstrates numbers up to ${maxFound} only. Do not fabricate examples for ${maxFound + 1}–${endN} from this page.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    verifiedBlockCount,
    unverifiedIllustrationCount
  };
}

export async function adminSaveStructuredPage(params: {
  adminUserId: string;
  pageId?: string;
  textbookId: string;
  topicId: string;
  pageNumber: number;
  pageHeading: string;
  pageLanguage?: AiUstadLanguageCode;
  rawExtractedText?: string;
  extractionMethod?: 'digital_pdf' | 'browser_ocr' | 'manual';
  workflowStatus?: AiUstadPageWorkflowStatus;
  blocks: Array<{
    id?: string;
    blockOrder?: number;
    blockType: AiUstadContentBlockType;
    blockTitle: string;
    contentText: string;
    objectCategory?: string;
    objectQuantity?: number | null;
    mathRelationship?: string;
    illustrationType?: string;
    verifiedByHuman?: boolean;
  }>;
}): Promise<{ page: AiUstadStructuredPage; validation: AiUstadPageValidationResult }> {
  await ensureStructuredTextbookTables();
  const textbook = dynamicTextbooks.find((t) => t.id === params.textbookId);
  if (!textbook) throw new Error('Selected textbook not found in registry.');

  const tree = getFederalCurriculumTree();
  const topic = tree.topics.find((t) => t.id === params.topicId);
  if (!topic) throw new Error('Selected topic not found in Federal curriculum.');

  const existing = params.pageId ? dynamicPages.find((p) => p.id === params.pageId) : undefined;
  const pageId = existing?.id || makeId('pg_fed');

  const normalizedBlocks: AiUstadPageContentBlock[] = (params.blocks || []).map((b, idx) => ({
    id: b.id || makeId('blk'),
    pageId,
    textbookId: textbook.id,
    topicId: topic.id,
    blockOrder: b.blockOrder ?? idx + 1,
    blockType: b.blockType || 'paragraph',
    blockTitle: String(b.blockTitle || `Block ${idx + 1}`).trim(),
    contentText: String(b.contentText || '').trim(),
    objectCategory: b.objectCategory ? String(b.objectCategory).trim() : undefined,
    objectQuantity:
      b.objectQuantity !== null && b.objectQuantity !== undefined && String(b.objectQuantity) !== ''
        ? Number(b.objectQuantity)
        : null,
    mathRelationship: b.mathRelationship ? String(b.mathRelationship).trim() : undefined,
    illustrationType: b.illustrationType ? String(b.illustrationType).trim() : undefined,
    verifiedByHuman: Boolean(b.verifiedByHuman)
  }));

  // Never allow unverified OCR/manual creation to jump directly to 'published'
  const requestedStatus = params.workflowStatus || (existing?.workflowStatus === 'published' ? 'under_review' : 'draft');
  const safeStatus: AiUstadPageWorkflowStatus = requestedStatus === 'published' ? 'under_review' : requestedStatus;

  const page: AiUstadStructuredPage = {
    id: pageId,
    textbookId: textbook.id,
    curriculumId: FEDERAL_CURRICULUM_ID,
    classId: topic.classId || textbook.classId,
    subjectId: topic.subjectId || textbook.subjectId,
    chapterId: topic.chapterId || 'ch_c1_math_1',
    topicId: topic.id,
    pageNumber: Number(params.pageNumber),
    pageHeading: String(params.pageHeading || '').trim(),
    pageLanguage: params.pageLanguage === 'ur' ? 'ur' : 'en',
    rawExtractedText: String(params.rawExtractedText || normalizedBlocks.map((b) => b.contentText).join('\n')).trim(),
    extractionMethod: params.extractionMethod || 'manual',
    workflowStatus: safeStatus,
    contentVersion: existing ? existing.contentVersion : textbook.contentVersion,
    validationWarnings: [],
    blocks: normalizedBlocks,
    reviewedBy: params.adminUserId,
    approvedBy: existing?.approvedBy || null,
    publishedAt: existing?.publishedAt || null,
    createdAt: existing?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const validation = validateStructuredPageData(page);
  page.validationWarnings = validation.warnings;

  if (existing) {
    const idx = dynamicPages.findIndex((p) => p.id === existing.id);
    if (idx >= 0) dynamicPages[idx] = page;
  } else {
    dynamicPages.push(page);
  }

  if (useLiveDb()) {
    const sql = getSql();
    const warnJson = JSON.stringify(page.validationWarnings);
    if (isMysql()) {
      await sql`
        INSERT INTO edu_textbook_pages (
          id, textbook_id, curriculum_id, class_id, subject_id, chapter_id, topic_id,
          page_number, page_heading, page_language, raw_extracted_text, extraction_method,
          workflow_status, content_version, validation_warnings_json, reviewed_by
        ) VALUES (
          ${page.id}, ${page.textbookId}, ${page.curriculumId}, ${page.classId}, ${page.subjectId},
          ${page.chapterId}, ${page.topicId}, ${page.pageNumber}, ${page.pageHeading}, ${page.pageLanguage},
          ${page.rawExtractedText}, ${page.extractionMethod}, ${page.workflowStatus}, ${page.contentVersion},
          ${warnJson}, ${params.adminUserId}
        )
        ON DUPLICATE KEY UPDATE
          topic_id = VALUES(topic_id),
          page_heading = VALUES(page_heading),
          page_language = VALUES(page_language),
          raw_extracted_text = VALUES(raw_extracted_text),
          workflow_status = VALUES(workflow_status),
          validation_warnings_json = VALUES(validation_warnings_json),
          reviewed_by = VALUES(reviewed_by)
      `;
    } else {
      await sql`
        INSERT INTO edu_textbook_pages (
          id, textbook_id, curriculum_id, class_id, subject_id, chapter_id, topic_id,
          page_number, page_heading, page_language, raw_extracted_text, extraction_method,
          workflow_status, content_version, validation_warnings_json, reviewed_by
        ) VALUES (
          ${page.id}, ${page.textbookId}, ${page.curriculumId}, ${page.classId}, ${page.subjectId},
          ${page.chapterId}, ${page.topicId}, ${page.pageNumber}, ${page.pageHeading}, ${page.pageLanguage},
          ${page.rawExtractedText}, ${page.extractionMethod}, ${page.workflowStatus}, ${page.contentVersion},
          ${warnJson}, ${params.adminUserId}
        )
        ON CONFLICT (id) DO UPDATE SET
          topic_id = EXCLUDED.topic_id,
          page_heading = EXCLUDED.page_heading,
          page_language = EXCLUDED.page_language,
          raw_extracted_text = EXCLUDED.raw_extracted_text,
          workflow_status = EXCLUDED.workflow_status,
          validation_warnings_json = EXCLUDED.validation_warnings_json,
          reviewed_by = EXCLUDED.reviewed_by
      `;
    }

    await sql`DELETE FROM edu_page_content_blocks WHERE page_id = ${page.id}`;
    for (const blk of page.blocks) {
      await sql`
        INSERT INTO edu_page_content_blocks (
          id, page_id, textbook_id, topic_id, block_order, block_type, block_title, content_text,
          object_category, object_quantity, math_relationship, illustration_type, verified_by_human
        ) VALUES (
          ${blk.id}, ${page.id}, ${page.textbookId}, ${page.topicId}, ${blk.blockOrder},
          ${blk.blockType}, ${blk.blockTitle}, ${blk.contentText}, ${blk.objectCategory || null},
          ${blk.objectQuantity ?? null}, ${blk.mathRelationship || null}, ${blk.illustrationType || null},
          ${blk.verifiedByHuman ? 1 : 0}
        )
      `;
    }
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'SAVE_STRUCTURED_PAGE',
    outcome: 'admin_change',
    reasonCode: 'page_saved',
    detail: `Saved Page ${page.pageNumber} ("${page.pageHeading}") with ${page.blocks.length} structured blocks [${page.workflowStatus}]`
  });

  return { page, validation };
}

export async function adminUpdatePageWorkflowStatus(params: {
  pageId: string;
  workflowStatus: AiUstadPageWorkflowStatus;
  adminUserId: string;
}): Promise<{ page: AiUstadStructuredPage; validation: AiUstadPageValidationResult }> {
  await ensureStructuredTextbookTables();
  const page = dynamicPages.find((p) => p.id === params.pageId);
  if (!page) throw new Error('Structured page not found.');

  const validation = validateStructuredPageData(page);
  if ((params.workflowStatus === 'approved' || params.workflowStatus === 'published') && !validation.valid) {
    throw new Error(`Page failed Stage 5 validation: ${validation.errors.join(' ')}`);
  }

  page.workflowStatus = params.workflowStatus;
  page.validationWarnings = validation.warnings;
  page.updatedAt = new Date().toISOString();
  if (params.workflowStatus === 'approved') {
    page.approvedBy = params.adminUserId;
  }

  // If rejected or archived, retract any chunks previously published from this page
  if (params.workflowStatus === 'rejected' || params.workflowStatus === 'archived') {
    const chunkIds = publishedPageChunkMap.get(page.id) || [];
    for (const cid of chunkIds) {
      await adminUpdateChunkApproval(cid, 'rejected', params.adminUserId);
    }
  }

  if (useLiveDb()) {
    const sql = getSql();
    await sql`
      UPDATE edu_textbook_pages
      SET workflow_status = ${page.workflowStatus},
          approved_by = ${page.approvedBy || null}
      WHERE id = ${page.id}
    `;
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'UPDATE_PAGE_STATUS',
    outcome: 'admin_change',
    reasonCode: `page_${params.workflowStatus}`,
    detail: `Set Page ${page.pageNumber} (${page.id}) status -> ${params.workflowStatus}`
  });

  return { page, validation };
}

/* ============================================================================
 * STAGES 6 & 7 – PUBLISH VERIFIED PAGE BLOCKS TO MYSQL RAG + VERIFIED QUESTIONS
 * ========================================================================== */

export async function publishStructuredPageToRag(params: {
  pageId: string;
  adminUserId: string;
}): Promise<{
  page: AiUstadStructuredPage;
  publishedChunkIds: string[];
  validation: AiUstadPageValidationResult;
}> {
  await ensureStructuredTextbookTables();
  const page = dynamicPages.find((p) => p.id === params.pageId);
  if (!page) throw new Error('Structured page not found.');

  const validation = validateStructuredPageData(page);
  if (!validation.valid) {
    throw new Error(`Cannot publish page to RAG — validation failed: ${validation.errors.join(' ')}`);
  }
  if (page.workflowStatus !== 'approved' && page.workflowStatus !== 'published') {
    throw new Error('Only Approved pages may be published to student-facing MySQL RAG. Please approve the page first.');
  }

  const textbook = dynamicTextbooks.find((t) => t.id === page.textbookId);
  const bookRef = textbook ? `${textbook.title} (${textbook.edition})` : page.textbookId;
  const gradeLevel = gradeFromClassId(page.classId);

  const publishedChunkIds: string[] = [];
  for (const blk of page.blocks) {
    if (!blk.verifiedByHuman) continue;
    if (blk.blockType === 'answer') continue; // Never publish raw answer keys into student RAG!
    if (!blk.contentText.trim()) continue;

    const chunk = await adminCreateContentChunk({
      adminUserId: params.adminUserId,
      classId: page.classId,
      subjectId: page.subjectId,
      chapterId: page.chapterId,
      topicId: page.topicId,
      languageCode: page.pageLanguage,
      contentType: blk.blockType === 'example' || blk.blockType === 'illustration_description' ? 'worked_example' : 'explanation',
      chunkTitle: `${page.pageHeading} — ${blk.blockTitle}`,
      originalContent: blk.mathRelationship
        ? `${blk.contentText}\nMathematical relationship: ${blk.mathRelationship}`
        : blk.contentText,
      sourcePage: `Page ${page.pageNumber}`,
      sourceSection: page.pageHeading,
      bookReference: bookRef,
      gradeLevel,
      approvalStatus: 'approved'
    });
    publishedChunkIds.push(chunk.id);
  }

  publishedPageChunkMap.set(page.id, publishedChunkIds);
  page.workflowStatus = 'published';
  page.publishedAt = new Date().toISOString();
  page.updatedAt = page.publishedAt;

  if (textbook) {
    textbook.importStatus = 'published';
    textbook.verificationStatus = 'verified';
    textbook.approvalStatus = 'approved';
  }

  if (useLiveDb()) {
    const sql = getSql();
    await sql`
      UPDATE edu_textbook_pages
      SET workflow_status = 'published', published_at = ${new Date()}
      WHERE id = ${page.id}
    `;
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'PUBLISH_STRUCTURED_PAGE_RAG',
    outcome: 'admin_change',
    reasonCode: 'page_published_to_rag',
    detail: `Published Page ${page.pageNumber} ("${page.pageHeading}") -> ${publishedChunkIds.length} verified RAG chunks.`
  });

  return { page, publishedChunkIds, validation };
}

function pluralizeCategory(cat: string): string {
  const c = cat.trim();
  if (/s$/i.test(c)) return c;
  return `${c}s`;
}

export async function generateVerifiedQuestionsFromPage(params: {
  pageId: string;
  adminUserId: string;
}): Promise<{ createdCount: number; skippedCount: number; questions: Array<{ questionText: string; answerKey: string }> }> {
  await ensureStructuredTextbookTables();
  const page = dynamicPages.find((p) => p.id === params.pageId);
  if (!page) throw new Error('Structured page not found.');

  const verifiedQuantBlocks = page.blocks.filter(
    (b) => b.verifiedByHuman && b.objectCategory && b.objectQuantity !== null && b.objectQuantity !== undefined
  );
  if (verifiedQuantBlocks.length === 0) {
    throw new Error('No human-verified counting/quantity blocks found on this page.');
  }

  const created: Array<{ questionText: string; answerKey: string }> = [];
  let skippedCount = 0;

  for (const blk of verifiedQuantBlocks) {
    const qty = Number(blk.objectQuantity);
    const catPlural = pluralizeCategory(blk.objectCategory!);
    const questionText = `On Page ${page.pageNumber} (${page.pageHeading}), how many ${catPlural} are shown?`;
    const answerKey = String(qty);
    const optionSet = Array.from(new Set([qty, Math.max(1, qty + 1), qty + 2, qty === 1 ? 4 : Math.max(1, qty - 1)]))
      .slice(0, 4)
      .sort((a, b) => a - b)
      .map(String);

    try {
      await adminCreateQuestion({
        adminUserId: params.adminUserId,
        topicId: page.topicId,
        questionType: 'mcq',
        questionText,
        options: optionSet,
        answerKey,
        explanation: `Verified from Federal Textbook Page ${page.pageNumber}: ${blk.contentText}`,
        languageCode: page.pageLanguage
      });
      created.push({ questionText, answerKey });
    } catch {
      skippedCount += 1;
    }
  }

  return { createdCount: created.length, skippedCount, questions: created };
}
