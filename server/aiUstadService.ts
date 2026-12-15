/**
 * EduBridge – AI Ustad Core Service
 *
 * Zero-cost, curriculum-grounded tutoring engine running strictly on Node.js + MySQL:
 * - MySQL FULLTEXT + metadata-filtered lexical RAG (with Urdu & Roman Urdu normalization)
 * - Deterministic Node.js Mathematics Validator (Classes 1–5 syllabus: counting, place value, +, -, ×, ÷, fractions)
 * - Foundational Placement Assessment (7 non-shaming diagnostic questions)
 * - Self-Paced Mastery Engine: LEARN -> UNDERSTAND -> PRACTICE -> CHECK -> ADVANCE
 * - Admin Curriculum, Chunk Approval/Versioning, Question Bank & Reporting
 */

import crypto from 'node:crypto';
import { getSql, isDbConfigured, isMysql } from './db';
import {
  getAiUstadSettings,
  getCountryEligibilityStats,
  listAiUstadAuditEvents,
  logAiUstadAudit
} from './aiUstadAccessService';
import {
  FEDERAL_CHAPTERS,
  FEDERAL_CLASSES,
  FEDERAL_CONTENT_CHUNKS,
  FEDERAL_CURRICULUM_ID,
  FEDERAL_OBJECTIVES,
  FEDERAL_SEED_QUESTIONS,
  FEDERAL_SUBJECTS,
  FEDERAL_TEXTBOOKS,
  FEDERAL_TOPIC_EXPLANATIONS,
  FEDERAL_TOPICS,
  ROMAN_URDU_KEYWORD_MAP,
  type SeedQuestionItem
} from './aiUstadCurriculumSeed';
import type {
  AiUstadAskAction,
  AiUstadAskResponse,
  AiUstadContentChunk,
  AiUstadLanguageCode,
  AiUstadPlacement,
  AiUstadQuestionPublic,
  AiUstadTopic,
  AiUstadTopicProgress,
  AiUstadTopicStatus
} from '../src/types/aiUstad';

const NO_VERIFIED_ANSWER_MSG =
  'I could not find a verified explanation for this question in your current lesson. Please select the topic again or ask your teacher.';

const UNSAFE_OR_OFFTOPIC_PATTERN =
  /\b(weapon|gun|bomb|hack|password|credit card|porn|sex|drugs|gambling|violence|politics|election|movie download|cheat)\b/i;

// In-memory working store (also synced with MySQL whenever DB is configured)
let tablesBootstrapped = false;
const dynamicTopics: AiUstadTopic[] = FEDERAL_TOPICS.map((t) => ({ ...t }));
const dynamicChunks: AiUstadContentChunk[] = FEDERAL_CONTENT_CHUNKS.map((c) => ({ ...c }));
const dynamicQuestions: SeedQuestionItem[] = FEDERAL_SEED_QUESTIONS.map((q) => ({ ...q }));
const memPlacements = new Map<string, AiUstadPlacement>();
const memProgress = new Map<string, AiUstadTopicProgress>();
const memSeenTopicQuestions = new Map<string, Set<string>>();
const memRagFailures: Array<{ query: string; topicId: string; createdAt: string }> = [];

interface ActiveCheckpoint {
  checkpointId: string;
  studentId: string;
  topicId: string;
  questions: SeedQuestionItem[];
  createdAtMs: number;
  submitted: boolean;
}
const activeCheckpoints = new Map<string, ActiveCheckpoint>();

function useLiveDb(): boolean {
  return process.env.AI_USTAD_IN_MEMORY_TEST !== '1' && isDbConfigured();
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export async function ensureAiUstadTables(): Promise<void> {
  if (tablesBootstrapped || !useLiveDb()) {
    tablesBootstrapped = true;
    return;
  }
  const sql = getSql();
  if (isMysql()) {
    await sql`CREATE TABLE IF NOT EXISTS edu_curriculum_settings (
      id VARCHAR(64) PRIMARY KEY,
      config_json LONGTEXT NOT NULL,
      updated_by VARCHAR(128) NOT NULL DEFAULT 'system',
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_content_audit (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(191) NOT NULL,
      user_role VARCHAR(32) NOT NULL,
      registered_country VARCHAR(128) NULL,
      action VARCHAR(64) NOT NULL,
      outcome VARCHAR(32) NOT NULL DEFAULT 'allowed',
      reason_code VARCHAR(64) NOT NULL,
      detail TEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_edu_audit_outcome (outcome, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_student_placement (
      id VARCHAR(64) PRIMARY KEY,
      student_id VARCHAR(191) NOT NULL,
      curriculum_id VARCHAR(64) NOT NULL DEFAULT 'cur_fed_pk',
      selected_class_id VARCHAR(64) NOT NULL,
      recommended_class_id VARCHAR(64) NOT NULL,
      language_preference VARCHAR(16) NOT NULL DEFAULT 'en',
      placement_status VARCHAR(32) NOT NULL DEFAULT 'completed',
      assessment_completed_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_edu_placement_student (student_id, curriculum_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_student_topic_progress (
      id VARCHAR(64) PRIMARY KEY,
      student_id VARCHAR(191) NOT NULL,
      topic_id VARCHAR(64) NOT NULL,
      status VARCHAR(32) NOT NULL DEFAULT 'available',
      attempts INT NOT NULL DEFAULT 0,
      correct_answers INT NOT NULL DEFAULT 0,
      incorrect_answers INT NOT NULL DEFAULT 0,
      best_score INT NOT NULL DEFAULT 0,
      latest_score INT NOT NULL DEFAULT 0,
      mastery_percentage INT NOT NULL DEFAULT 0,
      started_at DATETIME NULL,
      mastered_at DATETIME NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_edu_progress_student_topic (student_id, topic_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    await sql`CREATE TABLE IF NOT EXISTS edu_content_chunks (
      id VARCHAR(64) PRIMARY KEY,
      curriculum_id VARCHAR(64) NOT NULL,
      class_id VARCHAR(64) NOT NULL,
      subject_id VARCHAR(64) NOT NULL,
      textbook_id VARCHAR(64) NOT NULL,
      chapter_id VARCHAR(64) NOT NULL,
      topic_id VARCHAR(64) NOT NULL,
      objective_id VARCHAR(64) NULL,
      language_code VARCHAR(16) NOT NULL DEFAULT 'en',
      content_type VARCHAR(48) NOT NULL DEFAULT 'explanation',
      chunk_title VARCHAR(255) NOT NULL,
      original_content LONGTEXT NOT NULL,
      normalized_content LONGTEXT NOT NULL,
      source_page VARCHAR(64) NULL,
      source_section VARCHAR(128) NULL,
      content_version INT NOT NULL DEFAULT 1,
      approval_status VARCHAR(32) NOT NULL DEFAULT 'approved',
      approved_by VARCHAR(128) NULL,
      approved_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_edu_chunks_scope (curriculum_id, class_id, subject_id, chapter_id, topic_id, language_code, approval_status),
      FULLTEXT INDEX ft_edu_chunks_search (chunk_title, original_content, normalized_content)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

    try {
      await sql`ALTER TABLE edu_content_chunks ADD COLUMN book_reference VARCHAR(255) NULL AFTER textbook_id`;
    } catch {}
    try {
      await sql`ALTER TABLE edu_content_chunks ADD COLUMN grade_level VARCHAR(32) NOT NULL DEFAULT 'Grade 1' AFTER book_reference`;
    } catch {}

    await sql`CREATE TABLE IF NOT EXISTS edu_topics (
      id VARCHAR(64) PRIMARY KEY,
      chapter_id VARCHAR(64) NOT NULL,
      class_id VARCHAR(64) NOT NULL,
      subject_id VARCHAR(64) NOT NULL,
      parent_topic_id VARCHAR(64) NULL,
      topic_title VARCHAR(255) NOT NULL,
      topic_title_ur VARCHAR(255) NULL,
      topic_description TEXT NOT NULL,
      display_order INT NOT NULL DEFAULT 1,
      estimated_duration INT NOT NULL DEFAULT 15,
      status VARCHAR(32) NOT NULL DEFAULT 'active',
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;
  } else {
    await sql`CREATE TABLE IF NOT EXISTS edu_curriculum_settings (
      id TEXT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_by TEXT NOT NULL DEFAULT 'system',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_content_audit (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_role TEXT NOT NULL,
      registered_country TEXT NULL,
      action TEXT NOT NULL,
      outcome TEXT NOT NULL DEFAULT 'allowed',
      reason_code TEXT NOT NULL,
      detail TEXT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_student_placement (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      curriculum_id TEXT NOT NULL DEFAULT 'cur_fed_pk',
      selected_class_id TEXT NOT NULL,
      recommended_class_id TEXT NOT NULL,
      language_preference TEXT NOT NULL DEFAULT 'en',
      placement_status TEXT NOT NULL DEFAULT 'completed',
      assessment_completed_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (student_id, curriculum_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_student_topic_progress (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'available',
      attempts INTEGER NOT NULL DEFAULT 0,
      correct_answers INTEGER NOT NULL DEFAULT 0,
      incorrect_answers INTEGER NOT NULL DEFAULT 0,
      best_score INTEGER NOT NULL DEFAULT 0,
      latest_score INTEGER NOT NULL DEFAULT 0,
      mastery_percentage INTEGER NOT NULL DEFAULT 0,
      started_at TIMESTAMPTZ NULL,
      mastered_at TIMESTAMPTZ NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (student_id, topic_id)
    )`;
    await sql`CREATE TABLE IF NOT EXISTS edu_content_chunks (
      id TEXT PRIMARY KEY,
      curriculum_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      textbook_id TEXT NOT NULL,
      chapter_id TEXT NOT NULL,
      topic_id TEXT NOT NULL,
      objective_id TEXT NULL,
      language_code TEXT NOT NULL DEFAULT 'en',
      content_type TEXT NOT NULL DEFAULT 'explanation',
      chunk_title TEXT NOT NULL,
      original_content TEXT NOT NULL,
      normalized_content TEXT NOT NULL,
      source_page TEXT NULL,
      source_section TEXT NULL,
      content_version INTEGER NOT NULL DEFAULT 1,
      approval_status TEXT NOT NULL DEFAULT 'approved',
      approved_by TEXT NULL,
      approved_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;

    try {
      await sql`ALTER TABLE edu_content_chunks ADD COLUMN IF NOT EXISTS book_reference TEXT NULL`;
    } catch {}
    try {
      await sql`ALTER TABLE edu_content_chunks ADD COLUMN IF NOT EXISTS grade_level TEXT NOT NULL DEFAULT 'Grade 1'`;
    } catch {}

    await sql`CREATE TABLE IF NOT EXISTS edu_topics (
      id TEXT PRIMARY KEY,
      chapter_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      subject_id TEXT NOT NULL,
      parent_topic_id TEXT NULL,
      topic_title TEXT NOT NULL,
      topic_title_ur TEXT NULL,
      topic_description TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 1,
      estimated_duration INTEGER NOT NULL DEFAULT 15,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  }

  // Load any previously imported/custom topics from edu_topics
  try {
    const dbTopics: any[] = await sql`
      SELECT id, chapter_id, class_id, subject_id, parent_topic_id,
             topic_title, topic_title_ur, topic_description,
             display_order, estimated_duration, status
      FROM edu_topics
      WHERE status = 'active'
      ORDER BY display_order ASC
    `;
    for (const r of dbTopics || []) {
      if (!dynamicTopics.some((t) => t.id === String(r.id))) {
        dynamicTopics.push({
          id: String(r.id),
          chapterId: String(r.chapter_id || 'ch_imported'),
          classId: String(r.class_id || 'cls_fed_1'),
          subjectId: String(r.subject_id || 'sub_eng'),
          parentTopicId: r.parent_topic_id ? String(r.parent_topic_id) : null,
          topicTitle: String(r.topic_title || 'Imported Topic'),
          topicTitleUr: r.topic_title_ur ? String(r.topic_title_ur) : undefined,
          topicDescription: String(r.topic_description || ''),
          displayOrder: Number(r.display_order || dynamicTopics.length + 1),
          estimatedDuration: Number(r.estimated_duration || 15),
          status: r.status === 'inactive' ? 'inactive' : 'active'
        });
      }
    }
  } catch {
    // Fallback to seeded topics if table is not yet populated
  }

  // Seed approved Federal chunks into edu_content_chunks if empty
  try {
    const countRows: any[] = await sql`SELECT COUNT(*) AS cnt FROM edu_content_chunks`;
    const cnt = Number(countRows?.[0]?.cnt || 0);
    if (cnt === 0) {
      for (const ch of FEDERAL_CONTENT_CHUNKS) {
        if (isMysql()) {
          await sql`
            INSERT IGNORE INTO edu_content_chunks (
              id, curriculum_id, class_id, subject_id, textbook_id, chapter_id, topic_id, objective_id,
              language_code, content_type, chunk_title, original_content, normalized_content,
              source_page, source_section, content_version, approval_status, approved_by
            ) VALUES (
              ${ch.id}, ${ch.curriculumId}, ${ch.classId}, ${ch.subjectId}, ${ch.textbookId}, ${ch.chapterId}, ${ch.topicId}, ${ch.objectiveId},
              ${ch.languageCode}, ${ch.contentType}, ${ch.chunkTitle}, ${ch.originalContent}, ${ch.normalizedContent},
              ${ch.sourcePage}, ${ch.sourceSection}, ${ch.contentVersion}, ${ch.approvalStatus}, 'system_seed'
            )
          `;
        } else {
          await sql`
            INSERT INTO edu_content_chunks (
              id, curriculum_id, class_id, subject_id, textbook_id, chapter_id, topic_id, objective_id,
              language_code, content_type, chunk_title, original_content, normalized_content,
              source_page, source_section, content_version, approval_status, approved_by
            ) VALUES (
              ${ch.id}, ${ch.curriculumId}, ${ch.classId}, ${ch.subjectId}, ${ch.textbookId}, ${ch.chapterId}, ${ch.topicId}, ${ch.objectiveId},
              ${ch.languageCode}, ${ch.contentType}, ${ch.chunkTitle}, ${ch.originalContent}, ${ch.normalizedContent},
              ${ch.sourcePage}, ${ch.sourceSection}, ${ch.contentVersion}, ${ch.approvalStatus}, 'system_seed'
            ) ON CONFLICT (id) DO NOTHING
          `;
        }
      }
    }
  } catch {
    // Fallback to in-memory seed seamlessly
  }

  tablesBootstrapped = true;
}

/* ============================================================================
 * ROMAN URDU / URDU / ENGLISH QUERY NORMALIZATION & MYSQL LEXICAL RAG ENGINE
 * ========================================================================== */

export function normalizeQueryAndDetectRomanUrdu(rawQuery: string): {
  normalizedText: string;
  expandedTokens: string[];
  detectedRomanUrdu: boolean;
  inferredAction: AiUstadAskAction;
} {
  const clean = String(rawQuery || '').trim();
  const lower = clean.toLowerCase().replace(/[^\p{L}\p{N}\s+\-*/÷×=]/gu, ' ').replace(/\s+/g, ' ').trim();
  const rawTokens = lower.split(' ').filter((t) => t.length >= 2);

  let detectedRomanUrdu = false;
  const expanded = new Set<string>(rawTokens);

  for (const tok of rawTokens) {
    if (ROMAN_URDU_KEYWORD_MAP[tok]) {
      detectedRomanUrdu = true;
      for (const alias of ROMAN_URDU_KEYWORD_MAP[tok]) {
        expanded.add(alias.toLowerCase());
      }
    }
  }

  // Infer tutoring action from English / Roman Urdu / Urdu phrasing
  let inferredAction: AiUstadAskAction = 'question';
  if (/\b(again|dobara|repeat)\b|دوبارہ/i.test(lower)) inferredAction = 'explain_again';
  else if (/\b(easier|easy|simple|asaan)\b|آسان/i.test(lower)) inferredAction = 'easier_words';
  else if (/\b(example|misaal)\b|مثال/i.test(lower)) inferredAction = 'another_example';
  else if (/\b(hint|clue|ishara)\b|اشارہ/i.test(lower)) inferredAction = 'give_hint';
  else if (/\b(step|steps|qadam)\b|مرحلہ/i.test(lower)) inferredAction = 'show_steps';
  else if (/\b(revision|summary|revise|dohrai)\b|دہرائی/i.test(lower)) inferredAction = 'short_revision';
  else if (/\b(practice|question|sawal|mashq)\b|مشق|سوال/i.test(lower)) inferredAction = 'another_practice';
  else if (/\b(meaning|define|matlab)\b|مطلب/i.test(lower)) inferredAction = 'explain_word';

  return {
    normalizedText: Array.from(expanded).join(' '),
    expandedTokens: Array.from(expanded),
    detectedRomanUrdu,
    inferredAction
  };
}

function getTextbookTitle(textbookId: string): string {
  return FEDERAL_TEXTBOOKS.find((t) => t.id === textbookId)?.title || 'Federal Curriculum Reference (Classes 1–5)';
}

/**
 * MySQL FULLTEXT + Metadata-Filtered Lexical RAG Retrieval Pipeline.
 * Strictly returns ONLY approved Federal Curriculum (Classes 1–5) chunks with traceable sources.
 */
export async function retrieveApprovedFederalChunks(params: {
  query: string;
  classId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  languageCode?: AiUstadLanguageCode;
  limit?: number;
}): Promise<{
  chunks: Array<AiUstadContentChunk & { textbookTitle: string; relevanceScore: number }>;
  detectedRomanUrdu: boolean;
  normalizedQuery: string;
}> {
  await ensureAiUstadTables();
  const { normalizedText, expandedTokens, detectedRomanUrdu } = normalizeQueryAndDetectRomanUrdu(params.query);
  const limit = Math.max(1, Math.min(8, Number(params.limit || 4)));

  // 1. Gather candidate approved Federal chunks (prefer MySQL FULLTEXT + metadata filter when DB is live)
  let candidates: AiUstadContentChunk[] = [];
  if (useLiveDb()) {
    try {
      const sql = getSql();
      const rows: any[] = isMysql()
        ? await sql`
            SELECT id, curriculum_id, class_id, subject_id, textbook_id, book_reference, grade_level, chapter_id, topic_id, objective_id,
                   language_code, content_type, chunk_title, original_content, normalized_content,
                   source_page, source_section, content_version, approval_status
            FROM edu_content_chunks
            WHERE curriculum_id = ${FEDERAL_CURRICULUM_ID}
              AND approval_status = 'approved'
              AND (${params.classId || ''} = '' OR class_id = ${params.classId || ''})
              AND (${params.subjectId || ''} = '' OR subject_id = ${params.subjectId || ''})
            LIMIT 60
          `
        : await sql`
            SELECT id, curriculum_id, class_id, subject_id, textbook_id, book_reference, grade_level, chapter_id, topic_id, objective_id,
                   language_code, content_type, chunk_title, original_content, normalized_content,
                   source_page, source_section, content_version, approval_status
            FROM edu_content_chunks
            WHERE curriculum_id = ${FEDERAL_CURRICULUM_ID}
              AND approval_status = 'approved'
              AND (${params.classId || ''} = '' OR class_id = ${params.classId || ''})
              AND (${params.subjectId || ''} = '' OR subject_id = ${params.subjectId || ''})
            LIMIT 60
          `;
      if (rows.length > 0) {
        candidates = rows.map((r) => ({
          id: String(r.id),
          curriculumId: String(r.curriculum_id),
          classId: String(r.class_id),
          subjectId: String(r.subject_id),
          textbookId: String(r.textbook_id),
          bookReference: r.book_reference ? String(r.book_reference) : undefined,
          gradeLevel: r.grade_level ? String(r.grade_level) : undefined,
          chapterId: String(r.chapter_id),
          topicId: String(r.topic_id),
          objectiveId: r.objective_id ? String(r.objective_id) : null,
          languageCode: r.language_code === 'ur' ? 'ur' : 'en',
          contentType: String(r.content_type || 'explanation'),
          chunkTitle: String(r.chunk_title),
          originalContent: String(r.original_content),
          normalizedContent: String(r.normalized_content),
          sourcePage: String(r.source_page || ''),
          sourceSection: String(r.source_section || ''),
          contentVersion: Number(r.content_version || 1),
          approvalStatus: 'approved',
          keywords: []
        }));
      }
    } catch {
      // Fall back smoothly to approved in-memory Federal chunks
    }
  }

  if (candidates.length === 0) {
    candidates = dynamicChunks.filter(
      (c) =>
        c.curriculumId === FEDERAL_CURRICULUM_ID &&
        c.approvalStatus === 'approved' &&
        (!params.classId || c.classId === params.classId) &&
        (!params.subjectId || c.subjectId === params.subjectId)
    );
  }

  // 2. Node.js lexical + metadata relevance scoring (handles English, Urdu script, Roman Urdu & minor typos)
  const scored: Array<AiUstadContentChunk & { textbookTitle: string; relevanceScore: number }> = [];
  for (const chunk of candidates) {
    const rawHaystack = `${chunk.chunkTitle} ${chunk.originalContent} ${chunk.normalizedContent} ${(chunk.keywords || []).join(' ')}`
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ');
    const paddedHaystack = ` ${rawHaystack} `;
    const paddedTitle = ` ${chunk.chunkTitle.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ')} `;
    let score = 0;

    // Metadata boosts (selected topic & chapter ALWAYS get priority)
    if (params.topicId && chunk.topicId === params.topicId) score += 28;
    if (params.chapterId && chunk.chapterId === params.chapterId) score += 12;
    if (params.languageCode && chunk.languageCode === params.languageCode) score += 8;

    let lexicalHits = 0;
    for (const tok of expandedTokens) {
      if (tok.length < 2) continue;
      if (paddedHaystack.includes(` ${tok} `)) {
        lexicalHits += 1;
        score += paddedTitle.includes(` ${tok} `) ? 18 : 10;
      } else if (tok.length >= 6) {
        // Prefix match at word start for minor misspellings (e.g., "multplication" / "fracton")
        const prefix = tok.slice(0, 5);
        if (paddedHaystack.includes(` ${prefix}`)) {
          lexicalHits += 0.5;
          score += 5;
        }
      }
    }

    // Require genuine lexical relevance unless query is empty (browsing topic directly)
    if (expandedTokens.length === 0 && params.topicId && chunk.topicId === params.topicId) {
      scored.push({ ...chunk, textbookTitle: getTextbookTitle(chunk.textbookId), relevanceScore: score });
    } else if (lexicalHits >= 1 || (params.topicId && chunk.topicId === params.topicId && lexicalHits >= 0.5)) {
      scored.push({ ...chunk, textbookTitle: getTextbookTitle(chunk.textbookId), relevanceScore: Math.round(score) });
    }
  }

  // Deduplicate by chunk ID and sort descending by score
  const seen = new Set<string>();
  const unique = scored
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .filter((c) => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    })
    .slice(0, limit);

  return {
    chunks: unique,
    detectedRomanUrdu,
    normalizedQuery: normalizedText
  };
}

/* ============================================================================
 * DETERMINISTIC NODE.JS MATHEMATICS TUTOR (CLASSES 1–5 SYLLABUS, ZERO EVAL)
 * ========================================================================== */

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function tryDeterministicPrimaryMathTutor(
  query: string,
  lang: AiUstadLanguageCode
): { answer: string; steps: string } | null {
  const q = String(query || '').replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-');

  // 1. Fraction addition/subtraction: a/b + c/d or a/b - c/d
  const fracM = q.match(/(\d+)\s*\/\s*(\d+)\s*([+-])\s*(\d+)\s*\/\s*(\d+)/);
  if (fracM) {
    const n1 = Number(fracM[1]);
    const d1 = Number(fracM[2]);
    const op = fracM[3];
    const n2 = Number(fracM[4]);
    const d2 = Number(fracM[5]);
    if (d1 > 0 && d2 > 0) {
      const lcm = (d1 * d2) / gcd(d1, d2);
      const eq1 = n1 * (lcm / d1);
      const eq2 = n2 * (lcm / d2);
      const rawNum = op === '+' ? eq1 + eq2 : eq1 - eq2;
      const g = gcd(rawNum, lcm);
      const simpN = rawNum / g;
      const simpD = lcm / g;
      const ans = simpD === 1 ? String(simpN) : `${simpN}/${simpD}`;
      const steps =
        lang === 'ur'
          ? `مرحلہ 1: مخرج ${d1} اور ${d2} کا ذو اضعافِ اقل (LCM) = ${lcm}۔\nمرحلہ 2: ہم مخرج بنائیں: ${n1}/${d1} = ${eq1}/${lcm} اور ${n2}/${d2} = ${eq2}/${lcm}۔\nمرحلہ 3: شمار کنندہ ${op === '+' ? 'جمع' : 'تفریق'} کریں: (${eq1} ${op} ${eq2}) / ${lcm} = ${rawNum}/${lcm}${g > 1 ? ` = ${ans}` : ''}۔`
          : `Step 1: Find LCM of denominators ${d1} and ${d2} → LCM = ${lcm}.\nStep 2: Convert to equivalent fractions: ${n1}/${d1} = ${eq1}/${lcm} and ${n2}/${d2} = ${eq2}/${lcm}.\nStep 3: ${op === '+' ? 'Add' : 'Subtract'} numerators only: (${eq1} ${op} ${eq2}) / ${lcm} = ${rawNum}/${lcm}${g > 1 ? ` = ${ans}` : ''}.`;
      return { answer: ans, steps };
    }
  }

  // 2. Basic arithmetic: a + b, a - b, a * b, a / b
  const arithM = q.match(/\b(\d{1,5})\s*([+\-*/])\s*(\d{1,5})\b/);
  if (arithM) {
    const a = Number(arithM[1]);
    const op = arithM[2];
    const b = Number(arithM[3]);
    if (op === '/' && b === 0) return null;
    const res =
      op === '+' ? a + b : op === '-' ? a - b : op === '*' ? a * b : Number((a / b).toFixed(4));
    const sym = op === '*' ? '×' : op === '/' ? '÷' : op;
    const steps =
      lang === 'ur'
        ? `حساب: ${a} ${sym} ${b} = ${res}۔`
        : `Step-by-Step Calculation: ${a} ${sym} ${b} = ${res}.`;
    return { answer: String(res), steps };
  }

  // 3. Place value question: "place value of 45" or "tens and ones in 35"
  const pvM = q.match(/(?:place\s*value|tens\s*and\s*ones|maqaam|مقامی\s*قیمت).*?(\d{2,3})/i);
  if (pvM) {
    const num = Number(pvM[1]);
    const hundreds = Math.floor(num / 100);
    const tens = Math.floor((num % 100) / 10);
    const ones = num % 10;
    const steps =
      hundreds > 0
        ? `${num} = ${hundreds} Hundreds (${hundreds * 100}) + ${tens} Tens (${tens * 10}) + ${ones} Ones (${ones}).`
        : `${num} = ${tens} Tens (${tens * 10}) + ${ones} Ones (${ones}).`;
    return { answer: steps, steps };
  }

  return null;
}

/* ============================================================================
 * ASK USTAD — STRUCTURED CURRICULUM-GROUNDED TUTOR (NO EXTERNAL LLM)
 * ========================================================================== */

export async function askAiUstad(params: {
  studentId: string;
  topicId?: string;
  classId?: string;
  subjectId?: string;
  languageCode?: AiUstadLanguageCode;
  action?: AiUstadAskAction;
  questionText?: string;
}): Promise<AiUstadAskResponse> {
  await ensureAiUstadTables();
  const lang: AiUstadLanguageCode = params.languageCode === 'ur' ? 'ur' : 'en';
  const rawQ = String(params.questionText || '').trim();

  // Safety guard: politely redirect unrelated/unsafe queries to current Federal curriculum topic
  if (rawQ && UNSAFE_OR_OFFTOPIC_PATTERN.test(rawQ)) {
    return {
      answered: false,
      redirected: true,
      responseText:
        lang === 'ur'
          ? 'میں صرف آپ کے وفاقی نصاب (جماعت 1 تا 5) کے سبق میں مدد کر سکتا ہوں۔ براہِ کرم اپنے موجودہ سبق سے متعلق سوال پوچھیں۔'
          : 'I am AI Ustad for your Pakistan Federal Curriculum (Classes 1–5). Let us stay focused on your current lesson! Please ask a question about your topic.',
      languageCode: lang,
      detectedRomanUrdu: false,
      normalizedQuery: '',
      sources: [],
      suggestedFollowUps: [
        { action: 'easier_words', label: 'Explain in easier words' },
        { action: 'another_example', label: 'Give another example' },
        { action: 'short_revision', label: 'Give a short revision' }
      ]
    };
  }

  const parsed = normalizeQueryAndDetectRomanUrdu(rawQ);
  const action: AiUstadAskAction =
    params.action && params.action !== 'question' ? params.action : parsed.inferredAction;

  const topic = params.topicId ? dynamicTopics.find((t) => t.id === params.topicId) : undefined;
  const effClassId = params.classId || topic?.classId;
  const effSubjectId = params.subjectId || topic?.subjectId;

  // Deterministic Math Tutor check if student typed a math calculation
  const mathCalc = rawQ ? tryDeterministicPrimaryMathTutor(rawQ, lang) : null;

  // Check structured pre-approved topic explanations for guided actions
  const topicExps = topic
    ? FEDERAL_TOPIC_EXPLANATIONS.filter((e) => e.topicId === topic.id && e.approvalStatus === 'approved')
    : [];
  const pickExp = (type: string) =>
    topicExps.find((e) => e.explanationType === type && e.languageCode === lang) ||
    topicExps.find((e) => e.explanationType === type);

  // Retrieve verified Federal RAG chunks from MySQL
  const rag = await retrieveApprovedFederalChunks({
    query: rawQ || topic?.topicTitle || '',
    classId: effClassId,
    subjectId: effSubjectId,
    chapterId: topic?.chapterId,
    topicId: topic?.id,
    languageCode: lang,
    limit: 3
  });

  const sources = rag.chunks.map((c) => ({
    chunkId: c.id,
    chunkTitle: c.chunkTitle,
    sourcePage: c.sourcePage,
    sourceSection: c.sourceSection,
    textbookTitle: c.textbookTitle,
    relevanceScore: c.relevanceScore
  }));

  const defaultFollowUps: Array<{ action: AiUstadAskAction; label: string }> = [
    { action: 'easier_words', label: lang === 'ur' ? 'آسان الفاظ میں سمجھائیں' : 'Explain in easier words' },
    { action: 'another_example', label: lang === 'ur' ? 'ایک اور مثال دیں' : 'Give another example' },
    { action: 'show_steps', label: lang === 'ur' ? 'مرحلہ وار دکھائیں' : 'Show the steps' },
    { action: 'short_revision', label: lang === 'ur' ? 'مختصر دہرائی' : 'Give a short revision' }
  ];

  // Handle explicit guided actions using approved explanations + retrieved chunks
  if (action !== 'question' && topic) {
    const expTypeMap: Record<string, string> = {
      explain_again: 'detailed_explanation',
      easier_words: 'simple_explanation',
      another_example: 'example',
      give_hint: 'hint',
      show_steps: 'example',
      short_revision: 'revision_summary',
      explain_word: 'simple_explanation',
      another_practice: 'hint'
    };
    const matchedExp = pickExp(expTypeMap[action] || 'simple_explanation');
    if (matchedExp || rag.chunks.length > 0) {
      const baseText = matchedExp
        ? matchedExp.explanationContent
        : rag.chunks[0].originalContent;
      return {
        answered: true,
        redirected: false,
        responseText: mathCalc ? `${mathCalc.steps}\n\n${baseText}` : baseText,
        languageCode: lang,
        detectedRomanUrdu: parsed.detectedRomanUrdu,
        normalizedQuery: parsed.normalizedText,
        mathCalculationDetail: mathCalc?.steps,
        sources,
        suggestedFollowUps: defaultFollowUps
      };
    }
  }

  // If math calculation succeeded deterministically, return verified calculation + curriculum source
  if (mathCalc) {
    const refNote = rag.chunks[0] ? `\n\nCurriculum Reference (${rag.chunks[0].chunkTitle}): ${rag.chunks[0].originalContent}` : '';
    return {
      answered: true,
      redirected: false,
      responseText: `${mathCalc.steps}${refNote}`,
      languageCode: lang,
      detectedRomanUrdu: parsed.detectedRomanUrdu,
      normalizedQuery: parsed.normalizedText,
      mathCalculationDetail: mathCalc.steps,
      sources,
      suggestedFollowUps: defaultFollowUps
    };
  }

  // Grounded RAG answer ONLY when verified Federal chunks match with sufficient confidence
  if (rag.chunks.length > 0 && rag.chunks[0].relevanceScore >= 18) {
    const top = rag.chunks[0];
    return {
      answered: true,
      redirected: false,
      responseText: `${top.chunkTitle}\n\n${top.originalContent}`,
      languageCode: top.languageCode,
      detectedRomanUrdu: parsed.detectedRomanUrdu,
      normalizedQuery: parsed.normalizedText,
      sources,
      suggestedFollowUps: defaultFollowUps
    };
  }

  // Insufficient retrieval confidence -> NEVER hallucinate; log RAG miss and return exact required message
  memRagFailures.unshift({
    query: rawQ,
    topicId: topic?.id || 'none',
    createdAt: new Date().toISOString()
  });
  if (memRagFailures.length > 100) memRagFailures.length = 100;

  return {
    answered: false,
    redirected: false,
    responseText: NO_VERIFIED_ANSWER_MSG,
    languageCode: lang,
    detectedRomanUrdu: parsed.detectedRomanUrdu,
    normalizedQuery: parsed.normalizedText,
    sources: [],
    suggestedFollowUps: defaultFollowUps
  };
}

/* ============================================================================
 * FOUNDATIONAL PLACEMENT ASSESSMENT (OUT-OF-SCHOOL CHILDREN, NON-SHAMING)
 * ========================================================================== */

const PLACEMENT_QUESTIONS = [
  {
    id: 'pl_1',
    skill: 'Number Recognition',
    question: 'Which number comes right after 19?',
    options: ['18', '20', '21', '10'],
    correct: '20',
    weightClass: 1
  },
  {
    id: 'pl_2',
    skill: 'Basic Addition & Subtraction',
    question: 'What is 8 + 5?',
    options: ['12', '13', '14', '11'],
    correct: '13',
    weightClass: 1
  },
  {
    id: 'pl_3',
    skill: 'English Letters & Words',
    question: 'Which of these is a Vowel in English?',
    options: ['B', 'A', 'T', 'K'],
    correct: 'A',
    weightClass: 1
  },
  {
    id: 'pl_4',
    skill: 'Urdu Reading (اردو پڑھائی)',
    question: 'ب + ا مل کر کون سا لفظ/آواز بنتی ہے؟',
    options: ['با', 'بو', 'بی', 'بے'],
    correct: 'با',
    weightClass: 2
  },
  {
    id: 'pl_5',
    skill: 'Multiplication & Division',
    question: 'If 12 mangoes are shared equally among 3 children, how many does each child get?',
    options: ['3', '4', '6', '9'],
    correct: '4',
    weightClass: 3
  },
  {
    id: 'pl_6',
    skill: 'Reading Comprehension',
    question: '"Amina reads a story book every evening." Which word is the action word (Verb)?',
    options: ['Amina', 'reads', 'book', 'evening'],
    correct: 'reads',
    weightClass: 3
  },
  {
    id: 'pl_7',
    skill: 'Fractions (Class 4–5)',
    question: 'What is 2/7 + 3/7?',
    options: ['5/14', '5/7', '6/7', '1/7'],
    correct: '5/7',
    weightClass: 4
  }
];

export function getFoundationalPlacementQuestions() {
  return PLACEMENT_QUESTIONS.map((q) => ({
    id: q.id,
    skill: q.skill,
    question: q.question,
    options: q.options
  }));
}

export async function getStudentPlacement(studentId: string): Promise<AiUstadPlacement | null> {
  await ensureAiUstadTables();
  if (!useLiveDb()) return memPlacements.get(studentId) || null;
  try {
    const sql = getSql();
    const rows: any[] = await sql`
      SELECT student_id, curriculum_id, selected_class_id, recommended_class_id,
             language_preference, placement_status, assessment_completed_at
      FROM edu_student_placement
      WHERE student_id = ${studentId} AND curriculum_id = ${FEDERAL_CURRICULUM_ID}
      LIMIT 1
    `;
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      studentId: String(r.student_id),
      curriculumId: String(r.curriculum_id),
      selectedClassId: String(r.selected_class_id),
      recommendedClassId: String(r.recommended_class_id),
      languagePreference: r.language_preference === 'ur' ? 'ur' : 'en',
      placementStatus: r.placement_status === 'completed' ? 'completed' : 'not_started',
      assessmentCompletedAt: r.assessment_completed_at ? new Date(r.assessment_completed_at).toISOString() : null
    };
  } catch {
    return memPlacements.get(studentId) || null;
  }
}

export async function submitFoundationalPlacement(params: {
  studentId: string;
  answers: Record<string, string>;
  languagePreference?: AiUstadLanguageCode;
  chosenClassId?: string;
}): Promise<{
  score: number;
  total: number;
  recommendedClassId: string;
  recommendedClassName: string;
  encouragementMessage: string;
  placement: AiUstadPlacement;
}> {
  await ensureAiUstadTables();
  let score = 0;
  for (const q of PLACEMENT_QUESTIONS) {
    if (String(params.answers?.[q.id] || '').trim() === q.correct) score += 1;
  }

  const recommendedClassId =
    score <= 2
      ? 'cls_fed_1'
      : score <= 4
        ? 'cls_fed_2'
        : score === 5
          ? 'cls_fed_3'
          : score === 6
            ? 'cls_fed_4'
            : 'cls_fed_5';

  const validChosen =
    params.chosenClassId && FEDERAL_CLASSES.some((c) => c.id === params.chosenClassId)
      ? params.chosenClassId
      : recommendedClassId;

  const lang: AiUstadLanguageCode = params.languagePreference === 'ur' ? 'ur' : 'en';
  const now = new Date().toISOString();
  const placement: AiUstadPlacement = {
    studentId: params.studentId,
    curriculumId: FEDERAL_CURRICULUM_ID,
    selectedClassId: validChosen,
    recommendedClassId,
    languagePreference: lang,
    placementStatus: 'completed',
    assessmentCompletedAt: now
  };
  memPlacements.set(params.studentId, placement);

  if (useLiveDb()) {
    const sql = getSql();
    const id = makeId('edupl');
    if (isMysql()) {
      await sql`
        INSERT INTO edu_student_placement (id, student_id, curriculum_id, selected_class_id, recommended_class_id, language_preference, placement_status, assessment_completed_at)
        VALUES (${id}, ${params.studentId}, ${FEDERAL_CURRICULUM_ID}, ${validChosen}, ${recommendedClassId}, ${lang}, 'completed', NOW())
        ON DUPLICATE KEY UPDATE
          selected_class_id = VALUES(selected_class_id),
          recommended_class_id = VALUES(recommended_class_id),
          language_preference = VALUES(language_preference),
          placement_status = 'completed',
          assessment_completed_at = NOW()
      `;
    } else {
      await sql`
        INSERT INTO edu_student_placement (id, student_id, curriculum_id, selected_class_id, recommended_class_id, language_preference, placement_status, assessment_completed_at)
        VALUES (${id}, ${params.studentId}, ${FEDERAL_CURRICULUM_ID}, ${validChosen}, ${recommendedClassId}, ${lang}, 'completed', NOW())
        ON CONFLICT (student_id, curriculum_id) DO UPDATE SET
          selected_class_id = EXCLUDED.selected_class_id,
          recommended_class_id = EXCLUDED.recommended_class_id,
          language_preference = EXCLUDED.language_preference,
          placement_status = 'completed',
          assessment_completed_at = NOW()
      `;
    }
  }

  const clsName = FEDERAL_CLASSES.find((c) => c.id === recommendedClassId)?.className || 'Class 1';
  return {
    score,
    total: PLACEMENT_QUESTIONS.length,
    recommendedClassId,
    recommendedClassName: clsName,
    encouragementMessage: `Well done for completing the warm-up! We recommend starting at ${clsName} (Federal Curriculum) so every concept feels clear and comfortable. You can learn at your own pace!`,
    placement
  };
}

/* ============================================================================
 * STUDENT PROGRESS, CHECKPOINT ASSESSMENTS & CONTROLLED MASTERY PROGRESSION
 * ========================================================================== */

export async function listStudentTopicProgress(studentId: string): Promise<AiUstadTopicProgress[]> {
  await ensureAiUstadTables();
  const map = new Map<string, AiUstadTopicProgress>();

  if (useLiveDb()) {
    try {
      const sql = getSql();
      const rows: any[] = await sql`
        SELECT student_id, topic_id, status, attempts, correct_answers, incorrect_answers,
               best_score, latest_score, mastery_percentage, started_at, mastered_at, updated_at
        FROM edu_student_topic_progress
        WHERE student_id = ${studentId}
      `;
      for (const r of rows) {
        map.set(String(r.topic_id), {
          studentId: String(r.student_id),
          topicId: String(r.topic_id),
          status: (r.status as AiUstadTopicStatus) || 'available',
          attempts: Number(r.attempts || 0),
          correctAnswers: Number(r.correct_answers || 0),
          incorrectAnswers: Number(r.incorrect_answers || 0),
          bestScore: Number(r.best_score || 0),
          latestScore: Number(r.latest_score || 0),
          masteryPercentage: Number(r.mastery_percentage || 0),
          startedAt: r.started_at ? new Date(r.started_at).toISOString() : null,
          masteredAt: r.mastered_at ? new Date(r.mastered_at).toISOString() : null,
          updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString()
        });
      }
    } catch {}
  } else {
    for (const [k, v] of memProgress.entries()) {
      if (k.startsWith(`${studentId}:`)) map.set(v.topicId, v);
    }
  }

  // Ensure every Federal topic has a deterministic unlocked/locked status
  const settings = await getAiUstadSettings();
  const result: AiUstadTopicProgress[] = [];

  for (const cls of FEDERAL_CLASSES) {
    for (const subj of FEDERAL_SUBJECTS) {
      const topics = dynamicTopics.filter((t) => t.classId === cls.id && t.subjectId === subj.id).sort(
        (a, b) => a.displayOrder - b.displayOrder
      );
      let prevMastered = true;
      for (let i = 0; i < topics.length; i++) {
        const top = topics[i];
        const existing = map.get(top.id);
        if (existing) {
          result.push(existing);
          prevMastered = existing.status === 'mastered';
        } else {
          const unlocked = !settings.enforceSequentialUnlock || i === 0 || prevMastered;
          result.push({
            studentId,
            topicId: top.id,
            status: unlocked ? 'available' : 'locked',
            attempts: 0,
            correctAnswers: 0,
            incorrectAnswers: 0,
            bestScore: 0,
            latestScore: 0,
            masteryPercentage: 0,
            startedAt: null,
            masteredAt: null,
            updatedAt: new Date().toISOString()
          });
          prevMastered = false;
        }
      }
    }
  }

  return result;
}

async function upsertTopicProgress(rec: AiUstadTopicProgress): Promise<void> {
  memProgress.set(`${rec.studentId}:${rec.topicId}`, rec);
  if (!useLiveDb()) return;
  const sql = getSql();
  const id = makeId('edupr');
  if (isMysql()) {
    await sql`
      INSERT INTO edu_student_topic_progress (
        id, student_id, topic_id, status, attempts, correct_answers, incorrect_answers,
        best_score, latest_score, mastery_percentage, started_at, mastered_at
      ) VALUES (
        ${id}, ${rec.studentId}, ${rec.topicId}, ${rec.status}, ${rec.attempts}, ${rec.correctAnswers},
        ${rec.incorrectAnswers}, ${rec.bestScore}, ${rec.latestScore}, ${rec.masteryPercentage},
        NOW(), ${rec.status === 'mastered' ? new Date() : null}
      )
      ON DUPLICATE KEY UPDATE
        status = VALUES(status),
        attempts = VALUES(attempts),
        correct_answers = VALUES(correct_answers),
        incorrect_answers = VALUES(incorrect_answers),
        best_score = VALUES(best_score),
        latest_score = VALUES(latest_score),
        mastery_percentage = VALUES(mastery_percentage),
        mastered_at = IF(VALUES(status) = 'mastered', COALESCE(mastered_at, NOW()), mastered_at)
    `;
  } else {
    await sql`
      INSERT INTO edu_student_topic_progress (
        id, student_id, topic_id, status, attempts, correct_answers, incorrect_answers,
        best_score, latest_score, mastery_percentage, started_at, mastered_at
      ) VALUES (
        ${id}, ${rec.studentId}, ${rec.topicId}, ${rec.status}, ${rec.attempts}, ${rec.correctAnswers},
        ${rec.incorrectAnswers}, ${rec.bestScore}, ${rec.latestScore}, ${rec.masteryPercentage},
        NOW(), ${rec.status === 'mastered' ? new Date() : null}
      )
      ON CONFLICT (student_id, topic_id) DO UPDATE SET
        status = EXCLUDED.status,
        attempts = EXCLUDED.attempts,
        correct_answers = EXCLUDED.correct_answers,
        incorrect_answers = EXCLUDED.incorrect_answers,
        best_score = EXCLUDED.best_score,
        latest_score = EXCLUDED.latest_score,
        mastery_percentage = EXCLUDED.mastery_percentage,
        mastered_at = CASE WHEN EXCLUDED.status = 'mastered' THEN COALESCE(edu_student_topic_progress.mastered_at, NOW()) ELSE edu_student_topic_progress.mastered_at END
    `;
  }
}

export async function startTopicCheckpoint(params: {
  studentId: string;
  topicId: string;
}): Promise<{
  checkpointId: string;
  topicId: string;
  passPercentage: number;
  questions: AiUstadQuestionPublic[];
}> {
  await ensureAiUstadTables();
  const settings = await getAiUstadSettings();
  const pool = dynamicQuestions.filter((q) => q.topicId === params.topicId);
  if (pool.length === 0) {
    throw new Error('No approved checkpoint questions are currently available for this topic.');
  }

  const seenKey = `${params.studentId}:${params.topicId}`;
  let seen = memSeenTopicQuestions.get(seenKey);
  if (!seen) {
    seen = new Set<string>();
    memSeenTopicQuestions.set(seenKey, seen);
  }

  // Prefer unseen questions on repeated attempts so student gets different questions
  let unseen = pool.filter((q) => !seen!.has(q.id));
  if (unseen.length < Math.min(3, pool.length)) {
    seen.clear();
    unseen = [...pool];
  }
  const shuffled = [...unseen].sort(() => Math.random() - 0.5);
  const chosen = shuffled.slice(0, Math.min(settings.checkpointQuestionCount, pool.length));
  for (const q of chosen) seen.add(q.id);

  const checkpointId = makeId('educhk');
  activeCheckpoints.set(checkpointId, {
    checkpointId,
    studentId: params.studentId,
    topicId: params.topicId,
    questions: chosen,
    createdAtMs: Date.now(),
    submitted: false
  });

  // Never expose answer keys or isCorrect flags to the client!
  return {
    checkpointId,
    topicId: params.topicId,
    passPercentage: settings.masteryPassPercentage,
    questions: chosen.map((q) => ({
      id: q.id,
      topicId: q.topicId,
      questionType: q.questionType,
      questionText: q.questionText,
      languageCode: q.languageCode,
      difficultyLevel: q.difficultyLevel,
      options: (q.options || []).map((o, idx) => ({
        id: `${q.id}_opt_${idx}`,
        optionCode: o.code,
        optionText: o.text,
        displayOrder: idx + 1
      }))
    }))
  };
}

export async function submitTopicCheckpoint(params: {
  studentId: string;
  topicId: string;
  checkpointId: string;
  answers: Record<string, string>;
}): Promise<{
  passed: boolean;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  newStatus: AiUstadTopicStatus;
  unlockedNextTopicId: string | null;
  feedbackSummary: string;
  review: Array<{ questionId: string; correct: boolean; correctAnswer: string; explanation: string }>;
}> {
  const cp = activeCheckpoints.get(params.checkpointId);
  if (!cp || cp.studentId !== params.studentId || cp.topicId !== params.topicId) {
    throw new Error('Checkpoint session not found or does not belong to this student.');
  }
  if (cp.submitted) {
    throw new Error('This checkpoint attempt has already been submitted.');
  }
  cp.submitted = true;

  const settings = await getAiUstadSettings();
  let correctCount = 0;

  const review = cp.questions.map((q) => {
    const submitted = String(params.answers?.[q.id] || '').trim().toLowerCase();
    const accepted = [q.answerKey, ...(q.acceptedAliases || [])].map((a) => a.trim().toLowerCase());
    const ok = accepted.includes(submitted);
    if (ok) correctCount += 1;
    return {
      questionId: q.id,
      correct: ok,
      correctAnswer: q.answerKey,
      explanation: q.explanation
    };
  });

  const totalQuestions = cp.questions.length;
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const passed = scorePercent >= settings.masteryPassPercentage;

  const allProgress = await listStudentTopicProgress(params.studentId);
  const prev = allProgress.find((p) => p.topicId === params.topicId);
  const newStatus: AiUstadTopicStatus = passed
    ? 'mastered'
    : prev?.status === 'mastered'
      ? 'mastered'
      : 'needs_revision';

  const now = new Date().toISOString();
  await upsertTopicProgress({
    studentId: params.studentId,
    topicId: params.topicId,
    status: newStatus,
    attempts: (prev?.attempts || 0) + 1,
    correctAnswers: (prev?.correctAnswers || 0) + correctCount,
    incorrectAnswers: (prev?.incorrectAnswers || 0) + (totalQuestions - correctCount),
    bestScore: Math.max(prev?.bestScore || 0, scorePercent),
    latestScore: scorePercent,
    masteryPercentage: Math.max(prev?.masteryPercentage || 0, scorePercent),
    startedAt: prev?.startedAt || now,
    masteredAt: newStatus === 'mastered' ? prev?.masteredAt || now : null,
    updatedAt: now
  });

  // Unlock next topic in same class & subject when mastered
  let unlockedNextTopicId: string | null = null;
  if (passed) {
    const curTopic = dynamicTopics.find((t) => t.id === params.topicId);
    if (curTopic) {
      const siblings = dynamicTopics.filter(
        (t) => t.classId === curTopic.classId && t.subjectId === curTopic.subjectId
      ).sort((a, b) => a.displayOrder - b.displayOrder);
      const idx = siblings.findIndex((t) => t.id === curTopic.id);
      if (idx >= 0 && idx + 1 < siblings.length) {
        const nextTopic = siblings[idx + 1];
        const nextPrev = allProgress.find((p) => p.topicId === nextTopic.id);
        if (!nextPrev || nextPrev.status === 'locked') {
          unlockedNextTopicId = nextTopic.id;
          await upsertTopicProgress({
            studentId: params.studentId,
            topicId: nextTopic.id,
            status: 'available',
            attempts: 0,
            correctAnswers: 0,
            incorrectAnswers: 0,
            bestScore: 0,
            latestScore: 0,
            masteryPercentage: 0,
            startedAt: null,
            masteredAt: null,
            updatedAt: now
          });
        }
      }
    }
  }

  return {
    passed,
    scorePercent,
    correctCount,
    totalQuestions,
    newStatus,
    unlockedNextTopicId,
    feedbackSummary: passed
      ? `Shabash! You scored ${scorePercent}% (${correctCount}/${totalQuestions}) and mastered this topic!${unlockedNextTopicId ? ' The next topic is now unlocked.' : ''}`
      : `Good effort! You scored ${scorePercent}% (${correctCount}/${totalQuestions}). Review the explanations below, ask AI Ustad for a simpler explanation, and try another fresh set whenever you are ready.`,
    review
  };
}

/* ============================================================================
 * CURRICULUM & LESSON RETRIEVAL FOR STUDENT + ADMIN MANAGEMENT
 * ========================================================================== */

export function getFederalCurriculumTree() {
  return {
    curriculum: {
      id: FEDERAL_CURRICULUM_ID,
      code: 'FED_PK_2022',
      name: 'Pakistan Federal Curriculum (NCP / Federal Directorate of Education)',
      boardName: 'Federal Board / National Book Foundation (Islamabad)',
      countryCode: 'PK',
      classesRange: 'Classes 1–5 Only',
      provincialBoardsDisabled: true
    },
    classes: FEDERAL_CLASSES,
    subjects: FEDERAL_SUBJECTS,
    textbooks: FEDERAL_TEXTBOOKS,
    chapters: FEDERAL_CHAPTERS,
    topics: dynamicTopics,
    objectives: FEDERAL_OBJECTIVES
  };
}

export async function getTopicLessonBundle(params: {
  studentId: string;
  topicId: string;
  languageCode?: AiUstadLanguageCode;
}) {
  await ensureAiUstadTables();
  const topic = dynamicTopics.find((t) => t.id === params.topicId);
  if (!topic) throw new Error('Topic not found in the Federal Curriculum (Classes 1–5).');

  const chapter = FEDERAL_CHAPTERS.find((c) => c.id === topic.chapterId) || null;
  const textbook = chapter ? FEDERAL_TEXTBOOKS.find((t) => t.id === chapter.textbookId) || null : null;
  const objectives = FEDERAL_OBJECTIVES.filter((o) => o.topicId === topic.id);
  const explanations = FEDERAL_TOPIC_EXPLANATIONS.filter(
    (e) => e.topicId === topic.id && e.approvalStatus === 'approved'
  );
  const rag = await retrieveApprovedFederalChunks({
    query: '',
    classId: topic.classId,
    subjectId: topic.subjectId,
    chapterId: topic.chapterId,
    topicId: topic.id,
    languageCode: params.languageCode,
    limit: 6
  });
  const allProgress = await listStudentTopicProgress(params.studentId);
  const progress = allProgress.find((p) => p.topicId === topic.id) || null;

  return {
    topic,
    chapter,
    textbook,
    objectives,
    explanations,
    approvedChunks: rag.chunks,
    progress
  };
}

export async function adminCreateContentChunk(params: {
  adminUserId: string;
  classId: string;
  subjectId: string;
  chapterId: string;
  topicId: string;
  languageCode: AiUstadLanguageCode;
  contentType: string;
  chunkTitle: string;
  originalContent: string;
  sourcePage?: string;
  sourceSection?: string;
  bookReference?: string;
  gradeLevel?: string;
  approvalStatus?: 'draft' | 'pending_review' | 'approved';
}): Promise<AiUstadContentChunk> {
  await ensureAiUstadTables();
  const chapter = FEDERAL_CHAPTERS.find((c) => c.id === params.chapterId);
  const resolvedBookRef = String(params.bookReference || '').trim() || getTextbookTitle(chapter?.textbookId || 'tb_fed_c1_math');
  const resolvedGrade = String(params.gradeLevel || '').trim() || 'Grade 1';
  const chunk: AiUstadContentChunk = {
    id: makeId('chk'),
    curriculumId: FEDERAL_CURRICULUM_ID,
    classId: params.classId,
    subjectId: params.subjectId,
    textbookId: chapter?.textbookId || 'tb_fed_c1_math',
    bookReference: resolvedBookRef,
    gradeLevel: resolvedGrade,
    chapterId: params.chapterId,
    topicId: params.topicId,
    objectiveId: null,
    languageCode: params.languageCode === 'ur' ? 'ur' : 'en',
    contentType: params.contentType || 'explanation',
    chunkTitle: params.chunkTitle.trim(),
    originalContent: params.originalContent.trim(),
    normalizedContent: `${params.chunkTitle} ${params.originalContent}`.toLowerCase(),
    sourcePage: params.sourcePage || 'Admin Entry',
    sourceSection: params.sourceSection || 'Federal Syllabus',
    contentVersion: 1,
    approvalStatus: params.approvalStatus || 'pending_review',
    keywords: []
  };
  dynamicChunks.unshift(chunk);

  if (useLiveDb()) {
    const sql = getSql();
    await sql`
      INSERT INTO edu_content_chunks (
        id, curriculum_id, class_id, subject_id, textbook_id, book_reference, grade_level, chapter_id, topic_id,
        language_code, content_type, chunk_title, original_content, normalized_content,
        source_page, source_section, content_version, approval_status, approved_by
      ) VALUES (
        ${chunk.id}, ${chunk.curriculumId}, ${chunk.classId}, ${chunk.subjectId}, ${chunk.textbookId}, ${resolvedBookRef}, ${resolvedGrade}, ${chunk.chapterId}, ${chunk.topicId},
        ${chunk.languageCode}, ${chunk.contentType}, ${chunk.chunkTitle}, ${chunk.originalContent}, ${chunk.normalizedContent},
        ${chunk.sourcePage}, ${chunk.sourceSection}, 1, ${chunk.approvalStatus}, ${chunk.approvalStatus === 'approved' ? params.adminUserId : null}
      )
    `;
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'CREATE_CONTENT_CHUNK',
    outcome: 'admin_change',
    reasonCode: 'content_created',
    detail: `Created chunk "${chunk.chunkTitle}" (${chunk.approvalStatus}) for topic ${chunk.topicId}`
  });

  return chunk;
}

export async function adminUpdateChunkApproval(
  chunkId: string,
  approvalStatus: 'approved' | 'rejected' | 'pending_review',
  adminUserId: string
): Promise<AiUstadContentChunk | null> {
  await ensureAiUstadTables();
  const local = dynamicChunks.find((c) => c.id === chunkId);
  if (local) local.approvalStatus = approvalStatus;

  if (useLiveDb()) {
    const sql = getSql();
    await sql`
      UPDATE edu_content_chunks
      SET approval_status = ${approvalStatus},
          approved_by = ${approvalStatus === 'approved' ? adminUserId : null},
          approved_at = ${approvalStatus === 'approved' ? new Date() : null}
      WHERE id = ${chunkId}
    `;
  }

  await logAiUstadAudit({
    userId: adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'APPROVE_CONTENT_CHUNK',
    outcome: 'admin_change',
    reasonCode: 'content_approval_updated',
    detail: `Set chunk ${chunkId} status -> ${approvalStatus}`
  });

  return local || null;
}

function inferClassIdFromGrade(gradeLevel?: string): string {
  const m = String(gradeLevel || '').match(/(\d+)/);
  const num = m ? Math.min(10, Math.max(1, Number(m[1]))) : 1;
  return `cls_fed_${num}`;
}

function inferSubjectIdFromTitle(title: string, languageCode?: AiUstadLanguageCode): string {
  const lower = title.toLowerCase();
  if (/\b(math|mathematics|algebra|geometry|arithmetic|number|fraction|hisab)\b/.test(lower)) return 'sub_math';
  if (/\b(urdu|اردو|nazm|qawaid|kahani)\b/.test(lower)) return 'sub_urdu';
  if (/\b(english|grammar|phonics|reading|vocabulary|essay)\b/.test(lower)) return 'sub_eng';
  if (/\b(science|physics|chemistry|biology|plant|animal|matter|energy)\b/.test(lower)) return 'sub_sci';
  if (/\b(islamiat|islamic|quran|deen|seerat)\b/.test(lower)) return 'sub_isl';
  if (/\b(general knowledge|social|pakistan|geography|history|civics)\b/.test(lower)) return 'sub_gk';
  return languageCode === 'ur' ? 'sub_urdu' : 'sub_eng';
}

export async function findOrCreateTopicFromImport(params: {
  topicTitle: string;
  gradeLevel?: string;
  languageCode?: AiUstadLanguageCode;
  adminUserId: string;
}): Promise<{ topic: AiUstadTopic; created: boolean }> {
  await ensureAiUstadTables();
  const cleanTitle = String(params.topicTitle || '').trim().slice(0, 220) || 'Imported Federal Book Topic';
  const classId = inferClassIdFromGrade(params.gradeLevel);
  const subjectId = inferSubjectIdFromTitle(cleanTitle, params.languageCode);
  const norm = cleanTitle.toLowerCase().replace(/\s+/g, ' ');

  const existing = dynamicTopics.find(
    (t) => t.classId === classId && t.topicTitle.trim().toLowerCase().replace(/\s+/g, ' ') === norm
  );
  if (existing) {
    return { topic: existing, created: false };
  }

  const chapterMatch = FEDERAL_CHAPTERS.find((c) => c.classId === classId && c.subjectId === subjectId);
  const chapterId = chapterMatch?.id || `ch_${classId}_${subjectId}_imported`;
  const topic: AiUstadTopic = {
    id: makeId('top_imp'),
    chapterId,
    classId,
    subjectId,
    parentTopicId: null,
    topicTitle: cleanTitle,
    topicTitleUr: params.languageCode === 'ur' ? cleanTitle : undefined,
    topicDescription: `Auto-created from Federal book import (${params.gradeLevel || 'Grade 1'}).`,
    displayOrder: dynamicTopics.length + 1,
    estimatedDuration: 20,
    status: 'active'
  };

  dynamicTopics.push(topic);

  if (useLiveDb()) {
    const sql = getSql();
    if (isMysql()) {
      await sql`
        INSERT IGNORE INTO edu_topics (
          id, chapter_id, class_id, subject_id, parent_topic_id,
          topic_title, topic_title_ur, topic_description,
          display_order, estimated_duration, status
        ) VALUES (
          ${topic.id}, ${topic.chapterId}, ${topic.classId}, ${topic.subjectId}, ${topic.parentTopicId},
          ${topic.topicTitle}, ${topic.topicTitleUr || null}, ${topic.topicDescription},
          ${topic.displayOrder}, ${topic.estimatedDuration}, ${topic.status}
        )
      `;
    } else {
      await sql`
        INSERT INTO edu_topics (
          id, chapter_id, class_id, subject_id, parent_topic_id,
          topic_title, topic_title_ur, topic_description,
          display_order, estimated_duration, status
        ) VALUES (
          ${topic.id}, ${topic.chapterId}, ${topic.classId}, ${topic.subjectId}, ${topic.parentTopicId},
          ${topic.topicTitle}, ${topic.topicTitleUr || null}, ${topic.topicDescription},
          ${topic.displayOrder}, ${topic.estimatedDuration}, ${topic.status}
        ) ON CONFLICT (id) DO NOTHING
      `;
    }
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'AUTO_CREATE_TOPIC_FROM_IMPORT',
    outcome: 'admin_change',
    reasonCode: 'topic_created_from_import',
    detail: `Auto-created topic "${topic.topicTitle}" (${topic.id}, ${params.gradeLevel || 'Grade 1'}) from book import.`
  });

  return { topic, created: true };
}

export async function adminBulkImportChunks(params: {
  adminUserId: string;
  chunks: Array<{
    classId?: string;
    subjectId?: string;
    chapterId?: string;
    topicId?: string;
    languageCode: AiUstadLanguageCode;
    contentType?: string;
    chunkTitle: string;
    originalContent: string;
    sourcePage?: string;
    sourceSection?: string;
    bookReference?: string;
    gradeLevel?: string;
  }>;
  autoApprove?: boolean;
}): Promise<{
  importedCount: number;
  skippedDuplicates: number;
  importedIds: string[];
  resolvedTopicId: string | null;
  createdTopic: { id: string; topicTitle: string } | null;
}> {
  await ensureAiUstadTables();
  const batch = (params.chunks || []).slice(0, 50); // Hostinger-safe max 50 chunks per batch
  const approvalStatus: 'approved' | 'pending_review' = params.autoApprove ? 'approved' : 'pending_review';
  const importedIds: string[] = [];
  let skippedDuplicates = 0;
  let batchAutoTopic: AiUstadTopic | null = null;
  let createdTopic: { id: string; topicTitle: string } | null = null;
  let resolvedTopicId: string | null = null;

  for (const item of batch) {
    const title = String(item.chunkTitle || '').trim();
    const body = String(item.originalContent || '').trim();
    if (!title || !body) continue;

    const requestedTopicId = String(item.topicId || '').trim();
    let topic = requestedTopicId ? dynamicTopics.find((t) => t.id === requestedTopicId) : undefined;
    if (!topic) {
      if (!batchAutoTopic) {
        const inferredTitle =
          String(item.bookReference || '').trim() ||
          String(item.sourceSection || '').trim() ||
          title;
        const autoRes = await findOrCreateTopicFromImport({
          topicTitle: inferredTitle,
          gradeLevel: item.gradeLevel,
          languageCode: item.languageCode,
          adminUserId: params.adminUserId
        });
        batchAutoTopic = autoRes.topic;
        if (autoRes.created) {
          createdTopic = { id: autoRes.topic.id, topicTitle: autoRes.topic.topicTitle };
        }
      }
      topic = batchAutoTopic;
    }
    resolvedTopicId = topic.id;

    const normBody = body.toLowerCase().replace(/\s+/g, ' ');
    const isDup = dynamicChunks.some(
      (existing) =>
        existing.topicId === topic.id &&
        existing.originalContent.toLowerCase().replace(/\s+/g, ' ') === normBody
    );
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }

    const chapter = FEDERAL_CHAPTERS.find((c) => c.id === (item.chapterId || topic.chapterId));
    const resolvedBookRef = String(item.bookReference || '').trim().slice(0, 250) || getTextbookTitle(chapter?.textbookId || 'tb_fed_c1_math');
    const resolvedGrade = String(item.gradeLevel || '').trim().slice(0, 32) || 'Grade 1';
    const chunk: AiUstadContentChunk = {
      id: makeId('chk'),
      curriculumId: FEDERAL_CURRICULUM_ID,
      classId: item.classId || topic.classId,
      subjectId: item.subjectId || topic.subjectId,
      textbookId: chapter?.textbookId || 'tb_fed_c1_math',
      bookReference: resolvedBookRef,
      gradeLevel: resolvedGrade,
      chapterId: item.chapterId || topic.chapterId,
      topicId: topic.id,
      objectiveId: FEDERAL_OBJECTIVES.find((o) => o.topicId === topic.id)?.id || null,
      languageCode: item.languageCode === 'ur' ? 'ur' : 'en',
      contentType: item.contentType || 'explanation',
      chunkTitle: title.slice(0, 240),
      originalContent: body,
      normalizedContent: `${title} ${body}`.toLowerCase(),
      sourcePage: String(item.sourcePage || 'Book Import').slice(0, 60),
      sourceSection: String(item.sourceSection || chapter?.chapterTitle || 'Federal Syllabus').slice(0, 120),
      contentVersion: 1,
      approvalStatus,
      keywords: []
    };

    dynamicChunks.unshift(chunk);
    importedIds.push(chunk.id);

    if (useLiveDb()) {
      const sql = getSql();
      await sql`
        INSERT INTO edu_content_chunks (
          id, curriculum_id, class_id, subject_id, textbook_id, book_reference, grade_level, chapter_id, topic_id, objective_id,
          language_code, content_type, chunk_title, original_content, normalized_content,
          source_page, source_section, content_version, approval_status, approved_by, approved_at
        ) VALUES (
          ${chunk.id}, ${chunk.curriculumId}, ${chunk.classId}, ${chunk.subjectId}, ${chunk.textbookId}, ${resolvedBookRef}, ${resolvedGrade}, ${chunk.chapterId}, ${chunk.topicId}, ${chunk.objectiveId},
          ${chunk.languageCode}, ${chunk.contentType}, ${chunk.chunkTitle}, ${chunk.originalContent}, ${chunk.normalizedContent},
          ${chunk.sourcePage}, ${chunk.sourceSection}, 1, ${chunk.approvalStatus},
          ${approvalStatus === 'approved' ? params.adminUserId : null},
          ${approvalStatus === 'approved' ? new Date() : null}
        )
      `;
    }
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'BULK_IMPORT_CONTENT_CHUNKS',
    outcome: 'admin_change',
    reasonCode: 'book_chunks_imported',
    detail: `Imported ${importedIds.length} Federal chunks (${approvalStatus}), skipped ${skippedDuplicates} duplicates.`
  });

  return {
    importedCount: importedIds.length,
    skippedDuplicates,
    importedIds,
    resolvedTopicId,
    createdTopic
  };
}

export async function adminBulkApproveChunks(params: {
  adminUserId: string;
  chunkIds?: string[];
  approvalStatus: 'approved' | 'rejected';
}): Promise<{ updatedCount: number }> {
  await ensureAiUstadTables();
  const targetIds =
    params.chunkIds && params.chunkIds.length > 0
      ? params.chunkIds
      : dynamicChunks.filter((c) => c.approvalStatus !== 'approved').map((c) => c.id);

  let updatedCount = 0;
  for (const id of targetIds) {
    const local = dynamicChunks.find((c) => c.id === id);
    if (local) {
      local.approvalStatus = params.approvalStatus;
      updatedCount += 1;
    }
    if (useLiveDb()) {
      const sql = getSql();
      await sql`
        UPDATE edu_content_chunks
        SET approval_status = ${params.approvalStatus},
            approved_by = ${params.approvalStatus === 'approved' ? params.adminUserId : null},
            approved_at = ${params.approvalStatus === 'approved' ? new Date() : null}
        WHERE id = ${id}
      `;
    }
  }

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'BULK_APPROVE_CHUNKS',
    outcome: 'admin_change',
    reasonCode: 'bulk_approval_updated',
    detail: `Bulk set ${updatedCount} chunks -> ${params.approvalStatus}`
  });

  return { updatedCount };
}

export async function adminCreateQuestion(params: {
  adminUserId: string;
  topicId: string;
  questionType: 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';
  questionText: string;
  options?: string[];
  answerKey: string;
  explanation: string;
  languageCode: AiUstadLanguageCode;
}): Promise<SeedQuestionItem> {
  const topic = dynamicTopics.find((t) => t.id === params.topicId);
  if (!topic) throw new Error('Invalid Federal curriculum topicId.');
  // Duplicate prevention check
  const norm = params.questionText.trim().toLowerCase();
  if (dynamicQuestions.some((q) => q.topicId === params.topicId && q.questionText.trim().toLowerCase() === norm)) {
    throw new Error('A duplicate question with the same text already exists in this topic.');
  }

  const item: SeedQuestionItem = {
    id: makeId('q_adm'),
    classId: topic.classId,
    subjectId: topic.subjectId,
    chapterId: topic.chapterId,
    topicId: topic.id,
    objectiveId: FEDERAL_OBJECTIVES.find((o) => o.topicId === topic.id)?.id || 'obj_custom',
    questionType: params.questionType,
    questionText: params.questionText.trim(),
    options: (params.options || []).map((txt, idx) => ({
      code: String.fromCharCode(65 + idx),
      text: txt.trim(),
      isCorrect: txt.trim().toLowerCase() === params.answerKey.trim().toLowerCase()
    })),
    answerKey: params.answerKey.trim(),
    acceptedAliases: [params.answerKey.trim()],
    explanation: params.explanation.trim(),
    languageCode: params.languageCode === 'ur' ? 'ur' : 'en',
    difficultyLevel: 'standard'
  };
  dynamicQuestions.unshift(item);

  await logAiUstadAudit({
    userId: params.adminUserId,
    userRole: 'admin',
    registeredCountry: 'ANY',
    action: 'CREATE_QUESTION',
    outcome: 'admin_change',
    reasonCode: 'question_created',
    detail: `Added verified ${item.questionType} question to topic ${item.topicId}`
  });

  return item;
}

export async function getAdminAiUstadOverview() {
  await ensureAiUstadTables();
  const [settings, countryStats, recentAudits] = await Promise.all([
    getAiUstadSettings(),
    getCountryEligibilityStats(),
    listAiUstadAuditEvents(40)
  ]);

  const missingContentTextbooks = FEDERAL_TEXTBOOKS.filter((t) => t.missingContentFlag || t.approvalStatus !== 'approved');
  const pendingChunks = dynamicChunks.filter((c) => c.approvalStatus !== 'approved');

  return {
    settings,
    curriculumTree: getFederalCurriculumTree(),
    chunks: dynamicChunks,
    questions: dynamicQuestions.map((q) => ({
      id: q.id,
      topicId: q.topicId,
      classId: q.classId,
      subjectId: q.subjectId,
      questionType: q.questionType,
      questionText: q.questionText,
      answerKey: q.answerKey,
      languageCode: q.languageCode,
      difficultyLevel: q.difficultyLevel
    })),
    countryStats,
    recentAudits,
    reporting: {
      totalClassesEnabled: FEDERAL_CLASSES.length,
      totalTopics: dynamicTopics.length,
      totalApprovedChunks: dynamicChunks.filter((c) => c.approvalStatus === 'approved').length,
      chunksAwaitingApproval: pendingChunks.length,
      totalValidatedQuestions: dynamicQuestions.length,
      missingContentTextbooksCount: missingContentTextbooks.length,
      missingContentTextbooks,
      recentRagFailures: memRagFailures.slice(0, 15)
    }
  };
}
