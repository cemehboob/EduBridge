import type { Express, Response } from 'express';
import {
  evaluateAiUstadEligibility,
  getAiUstadSettings,
  requireAiUstadAccess,
  updateAiUstadSettings
} from './aiUstadAccessService';
import {
  adminBulkApproveChunks,
  adminBulkImportChunks,
  adminCreateContentChunk,
  adminCreateQuestion,
  adminUpdateChunkApproval,
  askAiUstad,
  ensureAiUstadTables,
  getAdminAiUstadOverview,
  getFederalCurriculumTree,
  getFoundationalPlacementQuestions,
  getStudentPlacement,
  getTopicLessonBundle,
  listStudentTopicProgress,
  retrieveApprovedFederalChunks,
  startTopicCheckpoint,
  submitFoundationalPlacement,
  submitTopicCheckpoint
} from './aiUstadService';
import {
  adminRegisterTextbook,
  adminSaveStructuredPage,
  adminUpdatePageWorkflowStatus,
  generateVerifiedQuestionsFromPage,
  listRegisteredTextbooks,
  listStructuredPages,
  publishStructuredPageToRag
} from './aiUstadStructuredService';
import {
  adminCreateMediaAsset,
  adminUpdateBookCategoryApproval,
  checkFullBookImportGate,
  generateReusablePracticeFromStructuredQuestion,
  generateTeachingExplanationFromPage,
  listMediaAssets,
  listStructuredQuestions
} from './aiUstadPictureEngineService';

/**
 * Registers all EduBridge – AI Ustad API endpoints.
 * Every student/learning endpoint enforces BOTH `authenticateToken` AND `requireAiUstadAccess`
 * (authoritative DB country === PK for non-admins; unrestricted Admin exception).
 */
export function registerAiUstadRoutes(
  serverApp: Express,
  authenticateToken: any,
  requireAdmin: any
): void {
  // 1. Authoritative Eligibility Check (never trusts browser-supplied country or role)
  serverApp.get('/api/ai-ustad/eligibility', authenticateToken, async (req: any, res: Response) => {
    try {
      await ensureAiUstadTables();
      const eligibility = await evaluateAiUstadEligibility({
        userId: String(req.user?.id || ''),
        action: 'eligibility_check',
        logDenials: false
      });
      res.json({ success: true, eligibility });
    } catch {
      res.status(403).json({
        success: false,
        eligibility: { eligible: false, reasonCode: 'denied_unauthenticated' }
      });
    }
  });

  // 2. Student Dashboard & Progress (Pakistan-only non-admin, Admin any country)
  serverApp.get('/api/ai-ustad/dashboard', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const studentId = String(req.user!.id);
      const [settings, placement, progress] = await Promise.all([
        getAiUstadSettings(),
        getStudentPlacement(studentId),
        listStudentTopicProgress(studentId)
      ]);
      const tree = getFederalCurriculumTree();
      const masteredCount = progress.filter((p) => p.status === 'mastered').length;
      const needsRevision = progress.filter((p) => p.status === 'needs_revision');
      const continueTopic =
        progress.find((p) => p.status === 'in_progress' || p.status === 'needs_revision') ||
        progress.find((p) => p.status === 'available') ||
        progress[0] ||
        null;

      res.json({
        success: true,
        eligibility: req.aiUstadEligibility,
        settings: {
          masteryPassPercentage: settings.masteryPassPercentage,
          placementAssessmentEnabled: settings.placementAssessmentEnabled,
          enabledLanguages: settings.enabledLanguages
        },
        placement,
        curriculum: tree,
        progress,
        summary: {
          totalTopics: tree.topics.length,
          masteredTopics: masteredCount,
          needsRevisionCount: needsRevision.length,
          continueTopicId: continueTopic?.topicId || null
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load AI Ustad dashboard.' });
    }
  });

  serverApp.get('/api/ai-ustad/curriculum', authenticateToken, requireAiUstadAccess, async (_req: any, res: Response) => {
    res.json({ success: true, ...getFederalCurriculumTree() });
  });

  serverApp.get('/api/ai-ustad/topics/:topicId/lesson', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const bundle = await getTopicLessonBundle({
        studentId: String(req.user!.id),
        topicId: String(req.params.topicId),
        languageCode: req.query.lang === 'ur' ? 'ur' : 'en'
      });
      res.json({ success: true, ...bundle });
    } catch (err: any) {
      res.status(404).json({ success: false, error: err?.message || 'Lesson topic not found.' });
    }
  });

  // 3. MySQL Lexical + Metadata RAG Search
  serverApp.post('/api/ai-ustad/rag/search', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const body = req.body || {};
      const result = await retrieveApprovedFederalChunks({
        query: String(body.query || ''),
        classId: body.classId ? String(body.classId) : undefined,
        subjectId: body.subjectId ? String(body.subjectId) : undefined,
        chapterId: body.chapterId ? String(body.chapterId) : undefined,
        topicId: body.topicId ? String(body.topicId) : undefined,
        languageCode: body.languageCode === 'ur' ? 'ur' : 'en',
        limit: Number(body.limit || 4)
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'RAG search failed.' });
    }
  });

  // 4. Ask Ustad (Structured Templates + MySQL RAG + Deterministic Math)
  serverApp.post('/api/ai-ustad/ask', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const body = req.body || {};
      const answer = await askAiUstad({
        studentId: String(req.user!.id),
        topicId: body.topicId ? String(body.topicId) : undefined,
        classId: body.classId ? String(body.classId) : undefined,
        subjectId: body.subjectId ? String(body.subjectId) : undefined,
        languageCode: body.languageCode === 'ur' ? 'ur' : 'en',
        action: body.action,
        questionText: body.questionText ? String(body.questionText) : ''
      });
      res.json({ success: true, ...answer });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Ask Ustad could not process your question.' });
    }
  });

  // 5. Foundational Placement Assessment
  serverApp.get('/api/ai-ustad/placement', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const existing = await getStudentPlacement(String(req.user!.id));
      res.json({
        success: true,
        existingPlacement: existing,
        questions: getFoundationalPlacementQuestions()
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load placement assessment.' });
    }
  });

  serverApp.post('/api/ai-ustad/placement/submit', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const body = req.body || {};
      const out = await submitFoundationalPlacement({
        studentId: String(req.user!.id),
        answers: body.answers && typeof body.answers === 'object' ? body.answers : {},
        languagePreference: body.languagePreference === 'ur' ? 'ur' : 'en',
        chosenClassId: body.chosenClassId ? String(body.chosenClassId) : undefined
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Could not save placement result.' });
    }
  });

  // 6. Topic Checkpoint Assessment (Server-Side Scoring & Mastery Unlocking)
  serverApp.post('/api/ai-ustad/topics/:topicId/checkpoint/start', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const data = await startTopicCheckpoint({
        studentId: String(req.user!.id),
        topicId: String(req.params.topicId)
      });
      res.json({ success: true, ...data });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Could not start checkpoint.' });
    }
  });

  serverApp.post('/api/ai-ustad/topics/:topicId/checkpoint/submit', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const body = req.body || {};
      const data = await submitTopicCheckpoint({
        studentId: String(req.user!.id),
        topicId: String(req.params.topicId),
        checkpointId: String(body.checkpointId || ''),
        answers: body.answers && typeof body.answers === 'object' ? body.answers : {}
      });
      res.json({ success: true, ...data });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Could not evaluate checkpoint.' });
    }
  });

  serverApp.get('/api/ai-ustad/progress', authenticateToken, requireAiUstadAccess, async (req: any, res: Response) => {
    try {
      const progress = await listStudentTopicProgress(String(req.user!.id));
      res.json({ success: true, progress });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load student progress.' });
    }
  });

  // 7. ADMIN PORTAL ENDPOINTS (Always accessible to Admin from ANY country!)
  serverApp.get('/api/ai-ustad/admin/overview', authenticateToken, requireAdmin, async (_req: any, res: Response) => {
    try {
      const overview = await getAdminAiUstadOverview();
      res.json({ success: true, ...overview });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load AI Ustad Admin overview.' });
    }
  });

  serverApp.put('/api/ai-ustad/admin/settings', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const settings = await updateAiUstadSettings(req.body || {}, String(req.user!.id));
      res.json({ success: true, settings });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update AI Ustad settings.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/chunks', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      if (!b.topicId || !b.chunkTitle || !b.originalContent) {
        return res.status(400).json({ success: false, error: 'topicId, chunkTitle, and originalContent are required.' });
      }
      const chunk = await adminCreateContentChunk({
        adminUserId: String(req.user!.id),
        classId: String(b.classId || 'cls_fed_1'),
        subjectId: String(b.subjectId || 'sub_math'),
        chapterId: String(b.chapterId || 'ch_c1_math_1'),
        topicId: String(b.topicId),
        languageCode: b.languageCode === 'ur' ? 'ur' : 'en',
        contentType: String(b.contentType || 'explanation'),
        chunkTitle: String(b.chunkTitle),
        originalContent: String(b.originalContent),
        sourcePage: b.sourcePage ? String(b.sourcePage) : undefined,
        sourceSection: b.sourceSection ? String(b.sourceSection) : undefined,
        bookReference: b.bookReference ? String(b.bookReference) : undefined,
        gradeLevel: b.gradeLevel ? String(b.gradeLevel) : undefined,
        approvalStatus: b.approvalStatus === 'approved' ? 'approved' : 'pending_review'
      });
      res.json({ success: true, chunk });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create content chunk.' });
    }
  });

  serverApp.put('/api/ai-ustad/admin/chunks/:chunkId/approve', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const status = req.body?.approvalStatus === 'rejected' ? 'rejected' : 'approved';
      const chunk = await adminUpdateChunkApproval(String(req.params.chunkId), status, String(req.user!.id));
      res.json({ success: true, chunk });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update chunk approval.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/chunks/bulk-import', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const chunks = Array.isArray(req.body?.chunks) ? req.body.chunks : [];
      if (chunks.length === 0) {
        return res.status(400).json({ success: false, error: 'At least one chunk is required for bulk import.' });
      }
      const result = await adminBulkImportChunks({
        adminUserId: String(req.user!.id),
        chunks,
        autoApprove: Boolean(req.body?.autoApprove)
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Bulk chunk import failed.' });
    }
  });

  serverApp.put('/api/ai-ustad/admin/chunks/bulk-approve', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const status = req.body?.approvalStatus === 'rejected' ? 'rejected' : 'approved';
      const chunkIds = Array.isArray(req.body?.chunkIds) ? req.body.chunkIds.map(String) : undefined;
      const result = await adminBulkApproveChunks({
        adminUserId: String(req.user!.id),
        chunkIds,
        approvalStatus: status
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Bulk approval failed.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/questions', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      if (!b.topicId || !b.questionText || !b.answerKey) {
        return res.status(400).json({ success: false, error: 'topicId, questionText, and answerKey are required.' });
      }
      const question = await adminCreateQuestion({
        adminUserId: String(req.user!.id),
        topicId: String(b.topicId),
        questionType: b.questionType || 'mcq',
        questionText: String(b.questionText),
        options: Array.isArray(b.options) ? b.options.map(String) : undefined,
        answerKey: String(b.answerKey),
        explanation: String(b.explanation || 'Verified against Federal curriculum syllabus.'),
        languageCode: b.languageCode === 'ur' ? 'ur' : 'en'
      });
      res.json({ success: true, question });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create question.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/rag/test', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      const out = await retrieveApprovedFederalChunks({
        query: String(b.query || ''),
        classId: b.classId ? String(b.classId) : undefined,
        subjectId: b.subjectId ? String(b.subjectId) : undefined,
        topicId: b.topicId ? String(b.topicId) : undefined,
        languageCode: b.languageCode === 'ur' ? 'ur' : 'en',
        limit: 5
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'RAG test failed.' });
    }
  });

  // 8. STRUCTURED TEXTBOOK REGISTRY & 7-STAGE PAGE-LEVEL CONTENT MODEL (Admin Only)
  serverApp.get('/api/ai-ustad/admin/textbooks', authenticateToken, requireAdmin, async (_req: any, res: Response) => {
    try {
      const textbooks = await listRegisteredTextbooks();
      res.json({ success: true, textbooks });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load textbooks.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/textbooks', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      const textbook = await adminRegisterTextbook({
        adminUserId: String(req.user!.id),
        classId: String(b.classId || 'cls_fed_1'),
        subjectId: String(b.subjectId || 'sub_math'),
        title: String(b.title || ''),
        publisher: String(b.publisher || 'National Book Foundation (NBF)'),
        edition: b.edition ? String(b.edition) : undefined,
        publicationYear: b.publicationYear ? Number(b.publicationYear) : undefined,
        languageCode: b.languageCode === 'ur' ? 'ur' : 'en',
        isbn: b.isbn ? String(b.isbn) : undefined,
        sourceUrl: b.sourceUrl ? String(b.sourceUrl) : undefined,
        licenceReference: b.licenceReference ? String(b.licenceReference) : undefined,
        permissionStatus: b.permissionStatus || 'authorized',
        originalFileRef: b.originalFileRef ? String(b.originalFileRef) : undefined,
        totalPageCount: b.totalPageCount ? Number(b.totalPageCount) : undefined,
        contentVersion: b.contentVersion ? Number(b.contentVersion) : undefined
      });
      res.json({ success: true, textbook });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to register textbook.' });
    }
  });

  serverApp.get('/api/ai-ustad/admin/pages', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const textbookId = req.query?.textbookId ? String(req.query.textbookId) : undefined;
      const pages = await listStructuredPages(textbookId);
      res.json({ success: true, pages });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load structured pages.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/pages', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      const out = await adminSaveStructuredPage({
        adminUserId: String(req.user!.id),
        pageId: b.pageId ? String(b.pageId) : undefined,
        textbookId: String(b.textbookId || ''),
        topicId: String(b.topicId || ''),
        pageNumber: Number(b.pageNumber || 1),
        pageHeading: String(b.pageHeading || ''),
        pageLanguage: b.pageLanguage === 'ur' ? 'ur' : 'en',
        rawExtractedText: b.rawExtractedText ? String(b.rawExtractedText) : undefined,
        extractionMethod: b.extractionMethod || 'manual',
        workflowStatus: b.workflowStatus || 'draft',
        blocks: Array.isArray(b.blocks) ? b.blocks : []
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to save structured page.' });
    }
  });

  serverApp.put('/api/ai-ustad/admin/pages/:pageId/status', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const status = String(req.body?.workflowStatus || 'under_review') as any;
      const out = await adminUpdatePageWorkflowStatus({
        pageId: String(req.params.pageId),
        workflowStatus: status,
        adminUserId: String(req.user!.id)
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update page status.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/pages/:pageId/publish', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const out = await publishStructuredPageToRag({
        pageId: String(req.params.pageId),
        adminUserId: String(req.user!.id)
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to publish page to RAG.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/pages/:pageId/generate-questions', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const out = await generateVerifiedQuestionsFromPage({
        pageId: String(req.params.pageId),
        adminUserId: String(req.user!.id)
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to generate verified questions.' });
    }
  });

  // 9. PICTURE-TO-LEARNING ENGINE: 3-LEVEL MEDIA, EXPLANATIONS & 2-PAGE PILOT APPROVAL GATE
  serverApp.get('/api/ai-ustad/admin/media', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const assets = await listMediaAssets({
        textbookId: req.query?.textbookId ? String(req.query.textbookId) : undefined,
        pageId: req.query?.pageId ? String(req.query.pageId) : undefined
      });
      res.json({ success: true, assets });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load media assets.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/media', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      const asset = await adminCreateMediaAsset({
        adminUserId: String(req.user!.id),
        textbookId: String(b.textbookId || ''),
        pageId: String(b.pageId || ''),
        pageNumber: Number(b.pageNumber || 1),
        mediaLevel: b.mediaLevel || 'level3_object_crop',
        parentAssetId: b.parentAssetId ? String(b.parentAssetId) : null,
        questionId: b.questionId ? String(b.questionId) : null,
        itemId: b.itemId ? String(b.itemId) : null,
        fileRef: String(b.fileRef || ''),
        fileFormat: b.fileFormat ? String(b.fileFormat) : 'png',
        widthPx: Number(b.widthPx || 0),
        heightPx: Number(b.heightPx || 0),
        fileSizeBytes: Number(b.fileSizeBytes || 0),
        cropCoords: b.cropCoords || null,
        cropType: b.cropType ? String(b.cropType) : undefined,
        label: String(b.label || 'Media Asset'),
        isDecorative: Boolean(b.isDecorative),
        verificationStatus: b.verificationStatus || 'unverified'
      });
      res.json({ success: true, asset });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create media asset.' });
    }
  });

  serverApp.get('/api/ai-ustad/admin/structured-questions', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const questions = await listStructuredQuestions({
        textbookId: req.query?.textbookId ? String(req.query.textbookId) : undefined,
        pageId: req.query?.pageId ? String(req.query.pageId) : undefined,
        includeAnswers: true
      });
      res.json({ success: true, questions });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load structured questions.' });
    }
  });

  serverApp.post('/api/ai-ustad/admin/structured-questions/:questionId/generate-practice', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const out = await generateReusablePracticeFromStructuredQuestion({
        questionId: String(req.params.questionId),
        adminUserId: String(req.user!.id)
      });
      res.json({ success: true, ...out });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to generate reusable practice.' });
    }
  });

  serverApp.get('/api/ai-ustad/admin/pages/:pageId/teaching-explanation', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const explanation = await generateTeachingExplanationFromPage(String(req.params.pageId));
      res.json({ success: true, explanation });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to generate teaching explanation.' });
    }
  });

  serverApp.get('/api/ai-ustad/admin/book-approvals', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const textbookId = String(req.query?.textbookId || 'tb_fed_c1_math');
      const bookTitle = req.query?.bookTitle ? String(req.query.bookTitle) : undefined;
      const gate = await checkFullBookImportGate(textbookId, bookTitle);
      res.json({ success: true, ...gate });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to check book category approvals.' });
    }
  });

  serverApp.put('/api/ai-ustad/admin/book-approvals', authenticateToken, requireAdmin, async (req: any, res: Response) => {
    try {
      const b = req.body || {};
      const textbookId = String(b.textbookId || 'tb_fed_c1_math');
      const bookTitle = b.bookTitle ? String(b.bookTitle) : undefined;
      if (b.approveAll === true) {
        const current = await checkFullBookImportGate(textbookId, bookTitle);
        for (const cat of current.allCategories) {
          await adminUpdateBookCategoryApproval({
            textbookId,
            bookTitle,
            categoryKey: cat.categoryKey,
            status: 'approved',
            notes: b.notes ? String(b.notes) : 'Approved after reviewing 2-page pilot demonstration.',
            adminUserId: String(req.user!.id)
          });
        }
      } else {
        await adminUpdateBookCategoryApproval({
          textbookId,
          bookTitle,
          categoryKey: b.categoryKey,
          status: b.status || 'approved',
          notes: b.notes ? String(b.notes) : undefined,
          adminUserId: String(req.user!.id)
        });
      }
      const gate = await checkFullBookImportGate(textbookId, bookTitle);
      res.json({ success: true, ...gate });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to update book category approval.' });
    }
  });
}
