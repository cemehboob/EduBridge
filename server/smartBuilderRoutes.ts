import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DbStorage, getSql, isDbConfigured } from './db';
import { ELearningStorage } from './elearningStorage';
import { SmartBuilderStorage } from './smartBuilderStorage';
import {
  getSmartBuilderProvidersConfig,
  getSmartBuilderUsageLimitsConfig,
  invokeAiSolverText,
  invokeFreeAiText,
  invokeHuggingFaceOcr
} from './aiProviderAdapter';
import { QuestionSolverService } from '../src/services/questionSolverService';
import { deduplicateQuestionList } from '../src/utils/questionDeduplicator';

export interface SmartBuilderDeps {
  resolveActor: (req: any) => Promise<{ id: string; name: string; role: string } | null>;
  withScopeLock: <T>(scopeKey: string, fn: () => Promise<T>) => Promise<T>;
}

const AI_OPERATION_TYPES = ['paragraph_gen', 'question_gen', 'question_regen', 'ocr_question_gen', 'ai_validation'];
const OCR_OPERATION_TYPES = ['ocr_document'];

function sanitizeFilename(name: string): string {
  const base = path.basename(String(name || 'document')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || `doc_${Date.now()}`;
}

function verifyMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 4) return false;
  if (ext === 'pdf') {
    return buffer.slice(0, 4).toString('ascii') === '%PDF';
  }
  if (ext === 'png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return false;
}

export function createSmartBuilderRouter(deps: SmartBuilderDeps): Router {
  const router = Router();

  async function requireCreator(req: Request, res: Response) {
    const actor = await deps.resolveActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return null;
    }
    if (!['teacher', 'parent', 'admin'].includes(actor.role)) {
      res.status(403).json({ success: false, error: 'Only Teachers, Parents, or Administrators can use the Smart Assessment Builder.' });
      return null;
    }
    return actor;
  }

  // ── 1. Public Provider Status (never exposes API keys) & Current User Usage ──
  router.get('/providers/public', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const cfg = await getSmartBuilderProvidersConfig();
      res.json({
        success: true,
        aiEnabled: cfg.aiEnabled,
        ocrEnabled: cfg.ocrEnabled,
        allowPaidFallback: false,
        defaultAiProvider: cfg.defaultAiProvider,
        defaultModel: cfg.providers[cfg.defaultAiProvider]?.model || '',
        ocr: cfg.ocr
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load provider status.' });
    }
  });

  router.get('/usage/me', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const limits = await getSmartBuilderUsageLimitsConfig();
      const userOverride = limits.userOverrides?.[actor.id];
      const aiLimit =
        actor.role === 'admin'
          ? 9999
          : userOverride?.dailyAiOps ??
            (actor.role === 'parent' ? limits.parentDailyAiOps : limits.teacherDailyAiOps);
      const ocrLimit =
        actor.role === 'admin'
          ? 9999
          : userOverride?.dailyOcrOps ??
            (actor.role === 'parent' ? limits.parentDailyOcrOps : limits.teacherDailyOcrOps);

      const aiUsed = await SmartBuilderStorage.countTodayOperations(actor.id, AI_OPERATION_TYPES, limits.timezone);
      const ocrUsed = await SmartBuilderStorage.countTodayOperations(actor.id, OCR_OPERATION_TYPES, limits.timezone);

      res.json({
        success: true,
        enabled: limits.enabled,
        timezone: limits.timezone,
        ai: { used: aiUsed, limit: aiLimit, remaining: Math.max(0, aiLimit - aiUsed) },
        ocr: { used: ocrUsed, limit: ocrLimit, remaining: Math.max(0, ocrLimit - ocrUsed) }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load usage stats.' });
    }
  });

  // ── 1b. Historical Field Autocomplete (Type-Ahead from elearning_assessments) ──
  router.get('/field-history', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;

      const sets = {
        titles: new Set<string>(),
        subjects: new Set<string>(['Mathematics', 'English', 'Science', 'Computer Science', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography']),
        topics: new Set<string>(['Algebra', 'Reading Comprehension', 'Grammar', 'Essay Writing', 'Fractions', 'Geometry', 'Programming Basics']),
        subtopics: new Set<string>(),
        gradeLevels: new Set<string>(['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12']),
        ageGroups: new Set<string>(['5-8 years', '9-11 years', '12-14 years', '13-14 years', '15-18 years', 'Adult']),
        languages: new Set<string>(['English', 'Spanish', 'French', 'Arabic', 'Urdu']),
        learningObjectives: new Set<string>(),
        instructions: new Set<string>(['Read each question carefully before answering.']),
        referenceMaterials: new Set<string>()
      };

      const addVal = (set: Set<string>, v: any) => {
        const s = String(v || '').trim();
        if (s && s.length <= 200) set.add(s);
      };

      if (isDbConfigured()) {
        const sql = getSql();
        const rows = await sql`
          SELECT a.title, a.subject, a.topic, a.grade_level, a.settings_json,
                 v.instructions
          FROM elearning_assessments a
          LEFT JOIN elearning_assessment_versions v
            ON v.assessment_id = a.id AND v.version_number = a.current_version
          WHERE a.owner_id = ${actor.id} OR ${actor.role === 'admin'}
          ORDER BY a.updated_at DESC
          LIMIT 200
        `;
        for (const r of rows) {
          addVal(sets.titles, r.title);
          addVal(sets.subjects, r.subject);
          addVal(sets.topics, r.topic);
          addVal(sets.gradeLevels, r.grade_level);
          addVal(sets.instructions, r.instructions);
          if (r.settings_json) {
            try {
              const s = JSON.parse(String(r.settings_json));
              addVal(sets.subtopics, s.subtopic);
              addVal(sets.ageGroups, s.ageGroup);
              addVal(sets.languages, s.language);
              addVal(sets.learningObjectives, s.learningObjectives);
              addVal(sets.referenceMaterials, s.referenceMaterial);
            } catch {}
          }
        }
      }

      res.json({
        success: true,
        history: {
          titles: Array.from(sets.titles),
          subjects: Array.from(sets.subjects),
          topics: Array.from(sets.topics),
          subtopics: Array.from(sets.subtopics),
          gradeLevels: Array.from(sets.gradeLevels),
          ageGroups: Array.from(sets.ageGroups),
          languages: Array.from(sets.languages),
          learningObjectives: Array.from(sets.learningObjectives),
          instructions: Array.from(sets.instructions),
          referenceMaterials: Array.from(sets.referenceMaterials)
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load field history.' });
    }
  });

  // ── 2. Admin Provider Configuration & Usage Limits ──
  router.get('/admin/config', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin privileges required.' });
        return;
      }
      const [providers, limits, logs] = await Promise.all([
        getSmartBuilderProvidersConfig(),
        getSmartBuilderUsageLimitsConfig(),
        SmartBuilderStorage.listRecentGenerationLogs(60)
      ]);
      res.json({ success: true, providers, limits, logs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load admin Smart Builder config.' });
    }
  });

  router.put('/admin/config', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin privileges required.' });
        return;
      }
      const { providers, limits } = req.body || {};
      if (providers) {
        const sanitizedProviders = { ...providers, allowPaidFallback: false };
        await DbStorage.setConfiguration(
          'smart_builder_providers',
          sanitizedProviders,
          'ai_providers',
          'Free AI & OCR provider configuration (no automatic paid fallback)',
          actor.id
        );
      }
      if (limits) {
        await DbStorage.setConfiguration(
          'smart_builder_usage_limits',
          limits,
          'ai_limits',
          'Daily AI & OCR operation limits for Smart Assessment Builder',
          actor.id
        );
      }
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'UPDATE_SMART_BUILDER_CONFIG',
        entityType: 'configuration',
        entityId: 'smart_builder',
        details: { updatedProviders: Boolean(providers), updatedLimits: Boolean(limits) }
      });
      res.json({
        success: true,
        providers: await getSmartBuilderProvidersConfig(),
        limits: await getSmartBuilderUsageLimitsConfig()
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save admin Smart Builder config.' });
    }
  });

  router.post('/admin/test-provider', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin privileges required.' });
        return;
      }
      const aiRes = await invokeAiSolverText(
        'Reply with exactly two words: Connection OK',
        'You are a health check responder.'
      );
      res.json({
        success: aiRes.ok,
        providerUsed: aiRes.providerUsed,
        modelUsed: aiRes.modelUsed,
        durationMs: aiRes.durationMs,
        reply: aiRes.data || '',
        error: aiRes.error || ''
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Provider test failed.' });
    }
  });

  // ── 3. Free AI Paragraph Generation (1 AI op, editable draft, never auto-published) ──
  router.post('/ai/generate-paragraph', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const b = req.body || {};
      const idempotencyKey = b.idempotencyKey ? String(b.idempotencyKey).slice(0, 180) : '';
      if (idempotencyKey) {
        const existingLog = await SmartBuilderStorage.getLogByIdempotencyKey(idempotencyKey);
        if (existingLog && existingLog.status === 'success') {
          res.status(409).json({
            success: false,
            duplicate: true,
            error: 'Duplicate generation request ignored to protect your daily allowance.'
          });
          return;
        }
      }

      const limits = await getSmartBuilderUsageLimitsConfig();
      const userOverride = limits.userOverrides?.[actor.id];
      const dailyLimit =
        actor.role === 'admin'
          ? 9999
          : userOverride?.dailyAiOps ??
            (actor.role === 'parent' ? limits.parentDailyAiOps : limits.teacherDailyAiOps);
      const lockScope = `sb_ai:${actor.id}:${new Date().toISOString().slice(0, 10)}`;

      const outcome = await deps.withScopeLock(lockScope, async () => {
        const usedToday = await SmartBuilderStorage.countTodayOperations(actor.id, AI_OPERATION_TYPES, limits.timezone);
        if (limits.enabled && actor.role !== 'admin' && usedToday >= dailyLimit) {
          return { exhausted: true, usedToday, dailyLimit };
        }

        const subject = String(b.subject || 'General').trim();
        const topic = String(b.topic || 'Core Concepts').trim();
        const gradeLevel = String(b.gradeLevel || 'Grade 8').trim();
        const ageGroup = String(b.ageGroup || '13-14 years').trim();
        const difficulty = String(b.difficulty || 'Intermediate').trim();
        const language = String(b.language || 'English').trim();
        const lengthHint = String(b.paragraphLength || '150-220 words').trim();
        const objectives = String(b.learningObjectives || '').trim();
        const extra = String(b.instructions || '').trim();
        const customPrompt = String(b.customPrompt || '').trim();

        const systemInstruction =
          'You are an educational content author. Write accurate, age-appropriate, clear instructional paragraphs in plain prose. Do not include questions or answer keys.';
        const prompt = customPrompt
          ? `Write a ${lengthHint} educational reading paragraph in ${language} fulfilling this request: "${customPrompt}". Context — Subject: "${subject}", Topic: "${topic}", Grade: "${gradeLevel}", Age Group: "${ageGroup}", Difficulty: "${difficulty}".${objectives ? ` Learning objectives: ${objectives}.` : ''} Return ONLY the paragraph text.`
          : `Write one ${lengthHint} educational reading paragraph in ${language} for Subject: "${subject}", Topic: "${topic}", Grade: "${gradeLevel}", Age Group: "${ageGroup}", Difficulty: "${difficulty}".${objectives ? ` Learning objectives: ${objectives}.` : ''}${extra ? ` Additional instructions: ${extra}.` : ''} Return ONLY the paragraph text.`;

        let aiRes = await invokeAiSolverText(prompt, systemInstruction);
        if (!aiRes.ok) {
          const provCfg = await getSmartBuilderProvidersConfig();
          if (provCfg.aiEnabled) {
            try {
              const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
              const solverPrompt = customPrompt || `Write a ${lengthHint} educational paragraph on ${topic} (${subject}) for ${gradeLevel} (${ageGroup}).`;
              const solved = await QuestionSolverService.solveQuestion(
                solverPrompt,
                'keyboard',
                apiKey && apiKey !== 'MY_GEMINI_API_KEY' ? apiKey : undefined,
                'en-US'
              );
              const text = String(solved?.finalAnswer || '').trim();
              if (text && text.length > 40) {
                aiRes = {
                  ok: true,
                  data: text,
                  providerUsed: apiKey ? 'gemini_free_solver' : 'edubridge_local_solver',
                  modelUsed: apiKey ? 'question-solver-gemini' : 'local-educational-synthesizer',
                  tokensUsed: Math.ceil((solverPrompt.length + text.length) / 4),
                  durationMs: aiRes.durationMs
                };
              }
            } catch {}
          }
        }
        await SmartBuilderStorage.recordGenerationLog({
          idempotencyKey: idempotencyKey || undefined,
          userId: actor.id,
          userRole: actor.role,
          assessmentId: b.assessmentId || undefined,
          operationType: 'paragraph_gen',
          providerName: aiRes.providerUsed,
          modelName: aiRes.modelUsed,
          status: aiRes.ok ? 'success' : aiRes.unavailable ? 'unavailable' : 'failed',
          operationUnits: aiRes.ok ? 1 : 0,
          tokensUsed: aiRes.tokensUsed,
          durationMs: aiRes.durationMs,
          errorMessage: aiRes.error
        });

        if (!aiRes.ok) {
          return {
            exhausted: false,
            unavailable: true,
            error: aiRes.error,
            usedToday,
            dailyLimit
          };
        }

        return {
          exhausted: false,
          unavailable: false,
          paragraph: aiRes.data,
          providerUsed: aiRes.providerUsed,
          modelUsed: aiRes.modelUsed,
          tokensUsed: aiRes.tokensUsed,
          usedToday: usedToday + 1,
          dailyLimit,
          remaining: Math.max(0, dailyLimit - (usedToday + 1))
        };
      });

      if (outcome.exhausted) {
        res.status(429).json({
          success: false,
          exhausted: true,
          error: `Daily AI allowance (${outcome.dailyLimit} operations) reached. Manual editing and CSV/Excel import remain available.`
        });
        return;
      }
      if (outcome.unavailable) {
        res.status(503).json({
          success: false,
          unavailable: true,
          error: outcome.error
        });
        return;
      }
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Paragraph generation failed.' });
    }
  });

  // ── 4. Free AI Question Generation from Approved Paragraph or Approved OCR Text ──
  router.post('/ai/generate-questions-from-text', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const b = req.body || {};
      const approvedText = String(b.approvedText || '').trim();
      if (!approvedText || !b.textApproved) {
        res.status(400).json({
          success: false,
          error: 'Source text must be reviewed and approved before generating questions.'
        });
        return;
      }

      const idempotencyKey = b.idempotencyKey ? String(b.idempotencyKey).slice(0, 180) : '';
      if (idempotencyKey) {
        const existingLog = await SmartBuilderStorage.getLogByIdempotencyKey(idempotencyKey);
        if (existingLog && existingLog.status === 'success') {
          res.status(409).json({
            success: false,
            duplicate: true,
            error: 'Duplicate question generation request ignored.'
          });
          return;
        }
      }

      const opType = b.isRegeneration
        ? 'question_regen'
        : b.sourceMode === 'ocr_document'
          ? 'ocr_question_gen'
          : 'question_gen';

      const limits = await getSmartBuilderUsageLimitsConfig();
      const userOverride = limits.userOverrides?.[actor.id];
      const dailyLimit =
        actor.role === 'admin'
          ? 9999
          : userOverride?.dailyAiOps ??
            (actor.role === 'parent' ? limits.parentDailyAiOps : limits.teacherDailyAiOps);
      const lockScope = `sb_ai:${actor.id}:${new Date().toISOString().slice(0, 10)}`;

      const outcome = await deps.withScopeLock(lockScope, async () => {
        const usedToday = await SmartBuilderStorage.countTodayOperations(actor.id, AI_OPERATION_TYPES, limits.timezone);
        if (limits.enabled && actor.role !== 'admin' && usedToday >= dailyLimit) {
          return { exhausted: true, usedToday, dailyLimit };
        }

        const count = Math.max(1, Math.min(20, Number(b.count || 5)));
        const format = String(b.format || 'mcq').trim();
        const subject = String(b.subject || 'General').trim();
        const topic = String(b.topic || 'Comprehension').trim();
        const gradeLevel = String(b.gradeLevel || 'Grade 8').trim();
        const difficulty = String(b.difficulty || 'Intermediate').trim();
        const language = String(b.language || 'English').trim();
        const marksPerQuestion = Number(b.marksPerQuestion || 1);

        const systemInstruction =
          'You are an educational assessment designer. Generate questions strictly grounded in the provided approved source text. Return ONLY a valid JSON array.';
        const prompt = `Based strictly on the approved source text below, generate ${count} ${difficulty} level ${format} questions in ${language} for Subject "${subject}", Topic "${topic}", Grade "${gradeLevel}".
Approved Source Text:
"""
${approvedText.slice(0, 5000)}
"""
Return ONLY a JSON array of objects with fields:
- id (string)
- type (one of: mcq, true_false, short_answer, long_answer, reading_comprehension, vocabulary, grammar, paragraph_writing, listening, speaking)
- questionText (string)
- options (array of 4 plausible choices for mcq/reading_comprehension/vocabulary/grammar, ["True","False"] for true_false, or [] for open-ended/writing/speaking)
- correctAnswer (string matching source text; for writing/speaking provide model rubric summary)
- marks (number, default ${marksPerQuestion})
- difficulty ("${difficulty}")
- explanation (string citing the source text)
- beyondSource (boolean: true if question requires external knowledge beyond the text)
- rubric (string, required for subjective/writing/speaking questions)`;

        let aiRes = await invokeAiSolverText(prompt, systemInstruction);
        if (!aiRes.ok) {
          const provCfg = await getSmartBuilderProvidersConfig();
          if (provCfg.aiEnabled) {
            try {
              const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
              const solved = await QuestionSolverService.solveQuestion(
                prompt,
                'keyboard',
                apiKey && apiKey !== 'MY_GEMINI_API_KEY' ? apiKey : undefined,
                'en-US'
              );
              const candidateText = String(solved?.finalAnswer || '').trim();
              if (candidateText && candidateText.includes('[') && candidateText.includes(']')) {
                aiRes = {
                  ok: true,
                  data: candidateText,
                  providerUsed: apiKey ? 'ai_solver' : 'ai_solver_local',
                  modelUsed: apiKey ? 'question-solver-gemini' : 'local-educational-synthesizer',
                  tokensUsed: Math.ceil((prompt.length + candidateText.length) / 4),
                  durationMs: aiRes.durationMs
                };
              }
            } catch {}
          }
        }
        if (!aiRes.ok) {
          await SmartBuilderStorage.recordGenerationLog({
            idempotencyKey: idempotencyKey || undefined,
            userId: actor.id,
            userRole: actor.role,
            assessmentId: b.assessmentId || undefined,
            operationType: opType,
            providerName: aiRes.providerUsed,
            modelName: aiRes.modelUsed,
            status: aiRes.unavailable ? 'unavailable' : 'failed',
            operationUnits: 0,
            tokensUsed: 0,
            durationMs: aiRes.durationMs,
            errorMessage: aiRes.error
          });
          return { exhausted: false, unavailable: true, error: aiRes.error };
        }

        let parsedQuestions: any[] = [];
        const jsonMatch = String(aiRes.data || '').match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          try {
            const arr = JSON.parse(jsonMatch[0]);
            if (Array.isArray(arr)) {
              parsedQuestions = arr.map((q: any, idx: number) => ({
                id: q.id || `sbq_${Date.now()}_${idx + 1}`,
                type: q.type || (format === 'mixed' ? 'mcq' : format),
                questionText: String(q.questionText || q.prompt || `Question ${idx + 1}`).trim(),
                options: Array.isArray(q.options) ? q.options.map(String) : [],
                correctAnswer: String(q.correctAnswer || '').trim(),
                marks: Number(q.marks || marksPerQuestion),
                difficulty: String(q.difficulty || difficulty),
                explanation: String(q.explanation || '').trim(),
                rubric: q.rubric ? String(q.rubric) : undefined,
                beyondSource: Boolean(q.beyondSource),
                draftApproved: false
              }));
            }
          } catch {}
        }

        if (parsedQuestions.length === 0) {
          await SmartBuilderStorage.recordGenerationLog({
            idempotencyKey: idempotencyKey || undefined,
            userId: actor.id,
            userRole: actor.role,
            assessmentId: b.assessmentId || undefined,
            operationType: opType,
            providerName: aiRes.providerUsed,
            modelName: aiRes.modelUsed,
            status: 'failed',
            operationUnits: 0,
            tokensUsed: aiRes.tokensUsed,
            durationMs: aiRes.durationMs,
            errorMessage: 'Provider returned invalid JSON question structure.'
          });
          return {
            exhausted: false,
            unavailable: true,
            error: 'Free AI response could not be parsed into structured questions. Your approved text is preserved — please retry or add questions manually.'
          };
        }

        const dedupedAi = deduplicateQuestionList(parsedQuestions);
        parsedQuestions = dedupedAi.uniqueItems;
        const duplicatesRejected = dedupedAi.rejectedCount;

        await SmartBuilderStorage.recordGenerationLog({
          idempotencyKey: idempotencyKey || undefined,
          userId: actor.id,
          userRole: actor.role,
          assessmentId: b.assessmentId || undefined,
          operationType: opType,
          providerName: aiRes.providerUsed,
          modelName: aiRes.modelUsed,
          status: 'success',
          operationUnits: 1,
          tokensUsed: aiRes.tokensUsed,
          durationMs: aiRes.durationMs
        });

        return {
          exhausted: false,
          unavailable: false,
          questions: parsedQuestions,
          providerUsed: aiRes.providerUsed,
          modelUsed: aiRes.modelUsed,
          tokensUsed: aiRes.tokensUsed,
          usedToday: usedToday + 1,
          dailyLimit,
          remaining: Math.max(0, dailyLimit - (usedToday + 1))
        };
      });

      if (outcome.exhausted) {
        res.status(429).json({
          success: false,
          exhausted: true,
          error: `Daily AI allowance (${outcome.dailyLimit} operations) reached. Continue manually or import CSV/Excel.`
        });
        return;
      }
      if (outcome.unavailable) {
        res.status(503).json({ success: false, unavailable: true, error: outcome.error });
        return;
      }
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Question generation failed.' });
    }
  });

  // ── 5. Secure Private Document Upload, OCR Logging & Editable Text Approval ──
  router.post('/documents/upload', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const cfg = await getSmartBuilderProvidersConfig();
      const b = req.body || {};
      const origName = String(b.filename || 'upload.png');
      const ext = path.extname(origName).replace('.', '').toLowerCase();
      const allowed = cfg.ocr.allowedExtensions || ['pdf', 'jpg', 'jpeg', 'png'];
      if (!allowed.includes(ext)) {
        res.status(400).json({ success: false, error: `Unsupported file extension ".${ext}". Allowed: ${allowed.join(', ')}` });
        return;
      }

      const rawBase64 = String(b.base64Data || '').replace(/^data:[^;]+;base64,/, '');
      if (!rawBase64) {
        res.status(400).json({ success: false, error: 'File content is required.' });
        return;
      }
      const buffer = Buffer.from(rawBase64, 'base64');
      const maxBytes = Math.max(1, Number(cfg.ocr.maxFileSizeMb || 10)) * 1024 * 1024;
      if (buffer.length > maxBytes) {
        res.status(400).json({ success: false, error: `File exceeds maximum allowed size of ${cfg.ocr.maxFileSizeMb} MB.` });
        return;
      }
      if (!verifyMagicBytes(buffer, ext)) {
        res.status(400).json({ success: false, error: 'File content signature does not match its file extension.' });
        return;
      }

      const docId = `doc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const safeName = `${docId}_${sanitizeFilename(origName)}`;
      const uploadDir = path.join(process.cwd(), 'uploads', 'elearning-sources', actor.id);
      let storagePath = path.join('uploads', 'elearning-sources', actor.id, safeName);
      try {
        fs.mkdirSync(uploadDir, { recursive: true });
        fs.writeFileSync(path.join(process.cwd(), storagePath), buffer);
      } catch {
        // Serverless read-only filesystem fallback: store reference metadata only
        storagePath = `memory://${actor.id}/${safeName}`;
      }

      const doc = await SmartBuilderStorage.createSourceDocument({
        id: docId,
        ownerId: actor.id,
        ownerRole: actor.role,
        assessmentId: b.assessmentId || undefined,
        originalFilename: origName,
        sanitizedName: safeName,
        storagePath,
        mimeType: String(b.mimeType || (ext === 'pdf' ? 'application/pdf' : `image/${ext}`)),
        fileSizeBytes: buffer.length,
        sourceKind: String(b.sourceKind || 'upload'),
        pageCount: Math.max(1, Number(b.pageCount || 1))
      });

      res.json({ success: true, document: doc });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Document upload failed.' });
    }
  });

  router.get('/documents', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const docs = await SmartBuilderStorage.listDocumentsByOwner(actor.id);
      res.json({ success: true, documents: docs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to list documents.' });
    }
  });

  router.post('/ocr/recognize', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const { imageDataUrl, mode } = req.body || {};
      if (!imageDataUrl || typeof imageDataUrl !== 'string') {
        res.status(400).json({ success: false, error: 'imageDataUrl is required.' });
        return;
      }
      const hfRes = await invokeHuggingFaceOcr(
        imageDataUrl,
        mode === 'handwriting' || mode === 'camera' ? mode : 'image'
      );
      if (!hfRes.ok) {
        res.json({
          success: false,
          unavailable: hfRes.unavailable,
          text: '',
          providerUsed: hfRes.providerUsed,
          modelUsed: hfRes.modelUsed,
          error: hfRes.error
        });
        return;
      }
      res.json({
        success: true,
        text: hfRes.data || '',
        providerUsed: hfRes.providerUsed,
        modelUsed: hfRes.modelUsed,
        durationMs: hfRes.durationMs
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Hugging Face OCR failed.' });
    }
  });

  router.post('/documents/:docId/pages/:pageNumber/ocr-log', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const cfg = await getSmartBuilderProvidersConfig();
      if (!cfg.ocrEnabled) {
        res.status(503).json({
          success: false,
          unavailable: true,
          error: 'OCR processing is disabled by the administrator. You can still type or paste text manually.'
        });
        return;
      }

      const doc = await SmartBuilderStorage.getDocumentById(String(req.params.docId));
      if (!doc || (doc.ownerId !== actor.id && actor.role !== 'admin')) {
        res.status(403).json({ success: false, error: 'Access denied to source document.' });
        return;
      }

      const limits = await getSmartBuilderUsageLimitsConfig();
      const userOverride = limits.userOverrides?.[actor.id];
      const ocrLimit =
        actor.role === 'admin'
          ? 9999
          : userOverride?.dailyOcrOps ??
            (actor.role === 'parent' ? limits.parentDailyOcrOps : limits.teacherDailyOcrOps);
      const lockScope = `sb_ocr:${actor.id}:${new Date().toISOString().slice(0, 10)}`;

      const b = req.body || {};
      const pageNumber = Math.max(1, Number(req.params.pageNumber || 1));

      const outcome = await deps.withScopeLock(lockScope, async () => {
        const usedToday = await SmartBuilderStorage.countTodayOperations(actor.id, OCR_OPERATION_TYPES, limits.timezone);
        if (limits.enabled && actor.role !== 'admin' && usedToday >= ocrLimit) {
          return { exhausted: true, ocrLimit };
        }
        const page = await SmartBuilderStorage.upsertSourcePage({
          documentId: doc.id,
          pageNumber,
          rotationDeg: Number(b.rotationDeg || 0),
          ocrEngine: String(b.ocrEngine || 'tesseract_local'),
          rawOcrText: String(b.rawOcrText || ''),
          confidenceScore: b.confidenceScore !== undefined ? Number(b.confidenceScore) : undefined,
          uncertainMarkers: b.uncertainMarkers ? String(b.uncertainMarkers) : undefined,
          isHandwritten: Boolean(b.isHandwritten)
        });
        await SmartBuilderStorage.recordGenerationLog({
          idempotencyKey: b.idempotencyKey || undefined,
          userId: actor.id,
          userRole: actor.role,
          assessmentId: doc.assessmentId || undefined,
          operationType: 'ocr_document',
          providerName: String(b.ocrEngine || 'tesseract_local'),
          modelName: 'tesseract.js',
          status: 'success',
          operationUnits: 1,
          durationMs: Number(b.durationMs || 0)
        });
        return {
          exhausted: false,
          page,
          usedToday: usedToday + 1,
          ocrLimit,
          remaining: Math.max(0, ocrLimit - (usedToday + 1))
        };
      });

      if (outcome.exhausted) {
        res.status(429).json({
          success: false,
          exhausted: true,
          error: `Daily OCR allowance (${outcome.ocrLimit} documents) reached. You can still type or paste text manually.`
        });
        return;
      }
      res.json({ success: true, ...outcome });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to record OCR result.' });
    }
  });

  router.put('/documents/:docId/pages/:pageNumber/approve', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const doc = await SmartBuilderStorage.getDocumentById(String(req.params.docId));
      if (!doc || (doc.ownerId !== actor.id && actor.role !== 'admin')) {
        res.status(403).json({ success: false, error: 'Access denied to source document.' });
        return;
      }
      const pageNumber = Math.max(1, Number(req.params.pageNumber || 1));
      const approvedText = String(req.body?.approvedText || '').trim();
      if (!approvedText) {
        res.status(400).json({ success: false, error: 'Approved text cannot be empty.' });
        return;
      }
      const page = await SmartBuilderStorage.upsertSourcePage({
        documentId: doc.id,
        pageNumber,
        approvedText,
        isApproved: true,
        approvedBy: actor.id
      });
      res.json({ success: true, page });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to approve OCR text.' });
    }
  });

  // ── 6. CSV / Excel Mapping Templates & Import Jobs ──
  router.get('/import/templates', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const templates = await SmartBuilderStorage.listImportTemplates(actor.id);
      res.json({ success: true, templates });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load import templates.' });
    }
  });

  router.post('/import/templates', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const { templateName, assessmentType, mapping } = req.body || {};
      if (!templateName || !mapping) {
        res.status(400).json({ success: false, error: 'templateName and mapping are required.' });
        return;
      }
      const saved = await SmartBuilderStorage.saveImportTemplate({
        ownerId: actor.id,
        templateName: String(templateName).trim(),
        assessmentType: String(assessmentType || 'mcq'),
        mapping
      });
      res.json({ success: true, template: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save import template.' });
    }
  });

  router.delete('/import/templates/:id', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      await SmartBuilderStorage.deleteImportTemplate(String(req.params.id), actor.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to delete import template.' });
    }
  });

  router.post('/import/jobs', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const b = req.body || {};
      const job = await SmartBuilderStorage.recordImportJob({
        ownerId: actor.id,
        assessmentId: b.assessmentId,
        filename: sanitizeFilename(b.filename || 'import.xlsx'),
        worksheetName: b.worksheetName,
        totalRows: Number(b.totalRows || 0),
        validRows: Number(b.validRows || 0),
        invalidRows: Number(b.invalidRows || 0),
        importedRows: Number(b.importedRows || 0),
        mapping: b.mapping || {},
        errors: Array.isArray(b.errors) ? b.errors : []
      });
      res.json({ success: true, job });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to log import job.' });
    }
  });

  // ── 7. Educational Validation & Unified Approval ──
  router.post('/assessments/:id/validate', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const saved = await SmartBuilderStorage.saveValidationResult({
        assessmentId: String(req.params.id),
        questionId: req.body?.questionId,
        overallStatus: String(req.body?.overallStatus || 'passed'),
        checks: Array.isArray(req.body?.checks) ? req.body.checks : [],
        validatedBy: actor.id,
        validationMode: String(req.body?.validationMode || 'rule_based')
      });
      res.json({ success: true, validation: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save validation.' });
    }
  });

  router.post('/assessments/:id/approve', async (req: Request, res: Response) => {
    try {
      const actor = await requireCreator(req, res);
      if (!actor) return;
      const status = (req.body?.approvalStatus || 'approved') as 'approved' | 'published' | 'reviewed';
      const result = await SmartBuilderStorage.approveAssessment(String(req.params.id), actor.id, status);
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'APPROVE_ASSESSMENT',
        entityType: 'assessment',
        entityId: String(req.params.id),
        details: { approvalStatus: status }
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to approve assessment.' });
    }
  });

  return router;
}
