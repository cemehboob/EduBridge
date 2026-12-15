import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { DbStorage } from './db';
import { getConfiguredModelList } from './aiModelRegistryService';
import { ELearningStorage } from './elearningStorage';
import { EmailService } from './emailService';
import { createSmartBuilderRouter } from './smartBuilderRoutes';
import { createRewardsEvaluationRouter } from './rewardsEvaluationRoutes';
import { RewardsEvaluationStorage } from './rewardsEvaluationStorage';

export interface ELearningDeps {
  resolveActor: (req: any) => Promise<{ id: string; name: string; role: string } | null>;
  getLinksMap: () => Promise<Record<string, string[]>>;
  withScopeLock: <T>(scopeKey: string, fn: () => Promise<T>) => Promise<T>;
}

const DEFAULT_ELEARNING_AI_LIMITS = {
  enabled: true,
  operations: {
    teacher_generation: 15000,
    parent_generation: 8000,
    question_regeneration: 5000,
    writing_evaluation: 10000,
    question_explanation: 8000
  },
  groupOverrides: {} as Record<string, number>,
  userOverrides: {} as Record<string, number>
};

async function getELearningAiLimits() {
  try {
    const cfg = await DbStorage.getConfiguration('elearning_ai_limits');
    if (cfg && typeof cfg === 'object') {
      return {
        enabled: cfg.enabled !== undefined ? Boolean(cfg.enabled) : true,
        operations: {
          ...DEFAULT_ELEARNING_AI_LIMITS.operations,
          ...(cfg.operations || {})
        },
        groupOverrides: cfg.groupOverrides || {},
        userOverrides: cfg.userOverrides || {}
      };
    }
  } catch {}
  return { ...DEFAULT_ELEARNING_AI_LIMITS };
}

export function createELearningRouter(deps: ELearningDeps): Router {
  const router = Router();

  const requireActor = async (req: Request, res: Response) => {
    const actor = await deps.resolveActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return null;
    }
    return actor;
  };

  // ==================== 1. GROUPS & ENROLLMENT ====================
  router.get('/groups', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const groups = await ELearningStorage.listGroupsForActor(actor.id, actor.role);
      res.json({ success: true, groups });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load groups.' });
    }
  });

  router.post('/groups', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (!['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Only Parents and Teachers can create groups/classes.' });
        return;
      }
      const { name, code, description, subject, startDate, endDate } = req.body || {};
      if (!name || !code || !subject) {
        res.status(400).json({ success: false, error: 'Group name, unique code, and subject are required.' });
        return;
      }
      const group = await ELearningStorage.createGroup({
        name,
        code,
        description,
        subject,
        ownerId: actor.id,
        ownerRole: actor.role,
        startDate,
        endDate
      });
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'GROUP_CREATED',
        entityType: 'elearning_group',
        entityId: group.id,
        details: { name: group.name, code: group.code }
      });
      res.status(201).json({ success: true, group });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create group.' });
    }
  });

  router.post('/groups/join-by-code', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (actor.role !== 'student') {
        res.status(403).json({ success: false, error: 'Only students can submit group join requests.' });
        return;
      }
      const code = String(req.body?.code || '').trim();
      if (!code) {
        res.status(400).json({ success: false, error: 'Group code is required.' });
        return;
      }
      const group = await ELearningStorage.getGroupByCode(code);
      if (!group) {
        res.status(404).json({ success: false, error: `No active group found with code "${code.toUpperCase()}".` });
        return;
      }
      const request = await ELearningStorage.createJoinRequest(group.id, actor.id);
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'GROUP_JOIN_REQUESTED',
        entityType: 'elearning_group',
        entityId: group.id,
        details: { code: group.code, requestId: request.id }
      });
      res.status(201).json({ success: true, request, groupName: group.name });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to submit join request.' });
    }
  });

  router.post('/groups/:groupId/members', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const group = await ELearningStorage.getGroupById(String(req.params.groupId));
      if (!group) {
        res.status(404).json({ success: false, error: 'Group not found.' });
        return;
      }
      if (actor.role !== 'admin' && group.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the group owner can enroll students.' });
        return;
      }
      const { studentId, assignExistingTaskIds } = req.body || {};
      if (!studentId) {
        res.status(400).json({ success: false, error: 'studentId is required.' });
        return;
      }
      await ELearningStorage.addMemberToGroup(group.id, String(studentId));
      // Late enrollment: owner explicitly decides which existing published tasks to assign
      if (Array.isArray(assignExistingTaskIds)) {
        for (const tid of assignExistingTaskIds) {
          await ELearningStorage.assignStudentToExistingTask(String(tid), String(studentId));
        }
      }
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'STUDENT_ENROLLED',
        entityType: 'elearning_group',
        entityId: group.id,
        details: { studentId, assignExistingTaskIds: assignExistingTaskIds || [] }
      });
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to enroll student.' });
    }
  });

  router.delete('/groups/:groupId/members/:studentId', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const group = await ELearningStorage.getGroupById(String(req.params.groupId));
      if (!group) {
        res.status(404).json({ success: false, error: 'Group not found.' });
        return;
      }
      if (actor.role !== 'admin' && group.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the group owner can remove students.' });
        return;
      }
      await ELearningStorage.removeMemberFromGroup(group.id, String(req.params.studentId));
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'STUDENT_REMOVED',
        entityType: 'elearning_group',
        entityId: group.id,
        details: { studentId: req.params.studentId }
      });
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to remove student.' });
    }
  });

  router.post('/join-requests/:requestId/review', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
      const result = await ELearningStorage.reviewJoinRequest(String(req.params.requestId), decision, actor.id);
      const group = await ELearningStorage.getGroupById(result.groupId);
      if (group && actor.role !== 'admin' && group.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Unauthorized to review join request for this group.' });
        return;
      }
      if (decision === 'approved' && Array.isArray(req.body?.assignExistingTaskIds)) {
        for (const tid of req.body.assignExistingTaskIds) {
          await ELearningStorage.assignStudentToExistingTask(String(tid), result.studentId);
        }
      }
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: `JOIN_REQUEST_${decision.toUpperCase()}`,
        entityType: 'elearning_group',
        entityId: result.groupId,
        details: result
      });
      res.json({ success: true, result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to review join request.' });
    }
  });

  // ==================== 2. ASSESSMENTS, VERSIONING & SHARING ====================
  router.get('/assessments', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (actor.role === 'student') {
        res.status(403).json({ success: false, error: 'Students cannot browse private creator assessments.' });
        return;
      }
      const data = await ELearningStorage.listAssessmentsForOwner(actor.id, actor.role);
      res.json({ success: true, ...data });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load assessments.' });
    }
  });

  router.post('/assessments', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (!['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Only Teachers and Parents can create assessments.' });
        return;
      }
      const b = req.body || {};
      if (!b.title || !b.subject || !Array.isArray(b.questions) || b.questions.length === 0) {
        res.status(400).json({ success: false, error: 'Title, subject, and at least 1 question are required.' });
        return;
      }
      const assessment = await ELearningStorage.createAssessmentWithVersion({
        ...b,
        ownerId: actor.id,
        ownerRole: actor.role
      });
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ASSESSMENT_CREATED',
        entityType: 'elearning_assessment',
        entityId: assessment.id,
        details: { title: assessment.title, version: 1, questionCount: b.questions.length }
      });
      res.status(201).json({ success: true, assessment });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create assessment.' });
    }
  });

  router.post('/assessments/:id/revisions', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const cur = await ELearningStorage.getAssessmentWithVersion(String(req.params.id));
      if (!cur) {
        res.status(404).json({ success: false, error: 'Assessment not found.' });
        return;
      }
      if (actor.role !== 'admin' && cur.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the assessment owner can create a new version.' });
        return;
      }
      const updated = await ELearningStorage.createAssessmentRevision(cur.id, actor.id, req.body || {});
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ASSESSMENT_VERSION_CREATED',
        entityType: 'elearning_assessment',
        entityId: cur.id,
        details: { newVersion: updated.currentVersion }
      });
      res.json({ success: true, assessment: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create assessment revision.' });
    }
  });

  router.post('/assessments/:id/share', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const cur = await ELearningStorage.getAssessmentWithVersion(String(req.params.id));
      if (!cur) {
        res.status(404).json({ success: false, error: 'Assessment not found.' });
        return;
      }
      if (actor.role !== 'admin' && cur.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the assessment owner can share it.' });
        return;
      }
      const { sharedWithTeacherId, permission } = req.body || {};
      if (!sharedWithTeacherId) {
        res.status(400).json({ success: false, error: 'sharedWithTeacherId is required.' });
        return;
      }
      const share = await ELearningStorage.shareAssessment({
        assessmentId: cur.id,
        ownerId: actor.id,
        sharedWithTeacherId: String(sharedWithTeacherId),
        permission: ['view_only', 'copy_use', 'copy_modify'].includes(permission) ? permission : 'view_only'
      });
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ASSESSMENT_SHARED',
        entityType: 'elearning_assessment',
        entityId: cur.id,
        details: { sharedWithTeacherId, permission: share.permission }
      });
      res.json({ success: true, share });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to share assessment.' });
    }
  });

  router.post('/assessments/:id/revoke-share', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const cur = await ELearningStorage.getAssessmentWithVersion(String(req.params.id));
      if (!cur || (actor.role !== 'admin' && cur.ownerId !== actor.id)) {
        res.status(403).json({ success: false, error: 'Unauthorized.' });
        return;
      }
      await ELearningStorage.revokeAssessmentShare(cur.id, String(req.body?.sharedWithTeacherId || ''));
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ASSESSMENT_SHARE_REVOKED',
        entityType: 'elearning_assessment',
        entityId: cur.id,
        details: { sharedWithTeacherId: req.body?.sharedWithTeacherId }
      });
      res.json({ success: true });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to revoke share.' });
    }
  });

  router.post('/assessments/:id/copy', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (!['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Unauthorized.' });
        return;
      }
      const source = await ELearningStorage.getAssessmentWithVersion(String(req.params.id));
      if (!source || !source.version) {
        res.status(404).json({ success: false, error: 'Source assessment not found.' });
        return;
      }
      // Verify ownership or active copy permission
      if (actor.role !== 'admin' && source.ownerId !== actor.id) {
        const shares = await ELearningStorage.getSharesForAssessment(source.id);
        const myShare = shares.find(
          (s) => s.sharedWithTeacherId === actor.id && s.status === 'active' && ['copy_use', 'copy_modify'].includes(s.permission)
        );
        if (!myShare) {
          res.status(403).json({ success: false, error: 'You do not have copy permission for this assessment.' });
          return;
        }
      }
      const copy = await ELearningStorage.createAssessmentWithVersion({
        title: req.body?.title || `${source.title} (Copy)`,
        description: source.description,
        subject: source.subject,
        topic: source.topic,
        gradeLevel: source.gradeLevel,
        difficulty: source.difficulty,
        category: source.category,
        ownerId: actor.id,
        ownerRole: actor.role,
        sourceAssessmentId: source.id,
        status: 'draft',
        settings: source.settings,
        questions: source.version.questions,
        markingScheme: source.version.markingScheme,
        instructions: source.version.instructions,
        durationMinutes: source.version.durationMinutes,
        maxMarks: source.version.maxMarks,
        passingPercentage: source.version.passingPercentage
      });
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ASSESSMENT_COPIED',
        entityType: 'elearning_assessment',
        entityId: copy.id,
        details: { sourceAssessmentId: source.id }
      });
      res.status(201).json({ success: true, assessment: copy });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to copy assessment.' });
    }
  });

  // ==================== 3. TASKS, PUBLICATION, DEADLINES & COPY AS NEW TASK ====================
  router.get('/tasks', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      let linkedStudentIds: string[] = [];
      if (actor.role === 'parent') {
        const map = await deps.getLinksMap();
        linkedStudentIds = Array.isArray(map[actor.id]) ? map[actor.id] : [];
      }
      const data = await ELearningStorage.listDashboardTasksForActor({
        actorId: actor.id,
        actorRole: actor.role,
        linkedStudentIds,
        statusFilter: String(req.query.status || 'all'),
        page: Number(req.query.page || 1),
        pageSize: Number(req.query.pageSize || 5)
      });
      res.json({ success: true, ...data });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load tasks.' });
    }
  });

  router.get('/tasks/:taskId', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!task) {
        res.status(404).json({ success: false, error: 'Task not found.' });
        return;
      }
      if (actor.role === 'student') {
        const assigned = task.assignedStudentIds.includes(actor.id);
        const isSelf = task.ownerId === actor.id && task.taskSource === 'student_self';
        if ((!assigned && !isSelf) || (task.publicationStatus !== 'published' && !isSelf)) {
          res.status(403).json({ success: false, error: 'This task is unpublished or not assigned to you.' });
          return;
        }
      } else if (actor.role === 'parent') {
        const map = await deps.getLinksMap();
        const kids = Array.isArray(map[actor.id]) ? map[actor.id] : [];
        const hasKid = task.assignedStudentIds.some((sid: string) => kids.includes(sid));
        if (task.ownerId !== actor.id && !hasKid) {
          res.status(403).json({ success: false, error: 'Unauthorized to view this task.' });
          return;
        }
      } else if (actor.role === 'teacher' && task.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Unauthorized to view another teacher task.' });
        return;
      }

      const assessment = await ELearningStorage.getAssessmentWithVersion(task.assessmentId, task.assessmentVersion);
      let safeAssessment = assessment;
      if (actor.role === 'student' && assessment?.version) {
        const mySubs = await ELearningStorage.listSubmissionsForTask(task.id, actor.id);
        const canSeeAnswers = mySubs.some((s) => s.resultPublished);
        if (!canSeeAnswers) {
          safeAssessment = {
            ...assessment,
            version: {
              ...assessment.version,
              questions: (assessment.version.questions || []).map((q: any) => ({
                ...q,
                correctAnswer: undefined,
                explanation: undefined
              }))
            }
          };
        }
      }
      let additionalTimePercent = Math.max(0, Math.min(100, Number(assessment?.version?.additionalTimePercent ?? 0)));
      try {
        const timeMap = await DbStorage.getConfiguration('task_additional_time_map');
        if (timeMap && typeof timeMap === 'object' && Object.prototype.hasOwnProperty.call(timeMap, task.id)) {
          additionalTimePercent = Math.max(0, Math.min(100, Number(timeMap[task.id] || 0)));
        }
      } catch {}
      let securitySettings = {
        allowWindowSwitch: true,
        maxWindowSwitches: null as number | null,
        requireSecurityNotice: true,
        autoSubmitOnBreach: true
      };
      try {
        const secMap = await DbStorage.getConfiguration('task_security_settings_map');
        if (secMap && typeof secMap === 'object' && secMap[task.id]) {
          const s = secMap[task.id];
          const allow = s.allowWindowSwitch !== false;
          securitySettings = {
            allowWindowSwitch: allow,
            maxWindowSwitches: allow && s.maxWindowSwitches !== null && s.maxWindowSwitches !== undefined && s.maxWindowSwitches !== ''
              ? Math.max(1, Number(s.maxWindowSwitches))
              : null,
            requireSecurityNotice: s.requireSecurityNotice !== false,
            autoSubmitOnBreach: true
          };
        }
      } catch {}
      res.json({ success: true, task: { ...task, additionalTimePercent, securitySettings }, assessment: safeAssessment });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load task.' });
    }
  });

  router.post('/tasks', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const b = req.body || {};
      const assessment = await ELearningStorage.getAssessmentWithVersion(String(b.assessmentId || ''));
      if (!assessment) {
        res.status(404).json({ success: false, error: 'Assessment not found.' });
        return;
      }
      if (actor.role === 'student' && b.taskSource !== 'student_self') {
        res.status(403).json({ success: false, error: 'Students can only create self-assigned study tasks.' });
        return;
      }
      const task = await ELearningStorage.createTask({
        assessmentId: assessment.id,
        assessmentVersion: b.assessmentVersion || assessment.currentVersion,
        ownerId: actor.id,
        ownerRole: actor.role,
        groupId: b.groupId || null,
        title: b.title || assessment.title,
        description: b.description || assessment.description,
        taskSource: b.taskSource,
        publicationStatus: b.publishNow ? 'published' : 'draft',
        startAt: b.startAt,
        deadlineAt: b.deadlineAt,
        maxAttempts: b.maxAttempts,
        resultPolicy: b.resultPolicy,
        studentIds: Array.isArray(b.studentIds) ? b.studentIds : []
      });

      const additionalTimePercent =
        b.additionalTimePercent !== undefined
          ? Math.max(0, Math.min(100, Number(b.additionalTimePercent || 0)))
          : Math.max(0, Math.min(100, Number(assessment?.version?.additionalTimePercent || 0)));
      if (b.additionalTimePercent !== undefined || additionalTimePercent > 0) {
        try {
          const existingMap = (await DbStorage.getConfiguration('task_additional_time_map')) || {};
          await DbStorage.setConfiguration(
            'task_additional_time_map',
            { ...existingMap, [task.id]: additionalTimePercent },
            'elearning_tasks',
            'Additional grace time percentage configured by Teacher/Parent per task',
            actor.id
          );
        } catch {}
      }

      const allowWindowSwitch = b.allowWindowSwitch !== false;
      const parsedMaxSwitches =
        allowWindowSwitch &&
        b.maxWindowSwitches !== null &&
        b.maxWindowSwitches !== undefined &&
        b.maxWindowSwitches !== ''
          ? Math.max(1, Number(b.maxWindowSwitches))
          : null;
      try {
        const existingSecMap = (await DbStorage.getConfiguration('task_security_settings_map')) || {};
        await DbStorage.setConfiguration(
          'task_security_settings_map',
          {
            ...existingSecMap,
            [task.id]: {
              allowWindowSwitch,
              maxWindowSwitches: parsedMaxSwitches,
              requireSecurityNotice: b.requireSecurityNotice !== false,
              autoSubmitOnBreach: true
            }
          },
          'elearning_tasks',
          'Assessment Security & Window-Switch Monitoring settings per task',
          actor.id
        );
      } catch {}

      if (b.publishNow) {
        await dispatchTaskPublishedNotifications(task, assessment, req.headers.origin || 'https://helpandeducate.com');
      }

      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: b.publishNow ? 'TASK_PUBLISHED' : 'TASK_CREATED',
        entityType: 'elearning_task',
        entityId: task.id,
        details: { title: task.title, groupId: task.groupId, deadlineAt: task.deadlineAt, additionalTimePercent }
      });

      res.status(201).json({ success: true, task: { ...task, additionalTimePercent } });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to create task.' });
    }
  });

  router.post('/tasks/:taskId/publish', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!task || (actor.role !== 'admin' && task.ownerId !== actor.id)) {
        res.status(403).json({ success: false, error: 'Only the task owner can publish it.' });
        return;
      }
      const published = await ELearningStorage.publishTask(task.id);
      const assessment = await ELearningStorage.getAssessmentWithVersion(published.assessmentId, published.assessmentVersion);
      await dispatchTaskPublishedNotifications(published, assessment, req.headers.origin || 'https://helpandeducate.com');
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'TASK_PUBLISHED',
        entityType: 'elearning_task',
        entityId: published.id,
        details: { assignedCount: published.assignedStudentIds.length }
      });
      res.json({ success: true, task: published });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to publish task.' });
    }
  });

  router.post('/tasks/:taskId/extend-deadline', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!task || (actor.role !== 'admin' && task.ownerId !== actor.id)) {
        res.status(403).json({ success: false, error: 'Only the task owner can extend its deadline.' });
        return;
      }
      const { newDeadline, reason } = req.body || {};
      if (!newDeadline || !reason || !String(reason).trim()) {
        res.status(400).json({ success: false, error: 'New deadline and extension reason are required.' });
        return;
      }
      const nextTs = new Date(String(newDeadline)).getTime();
      if (Number.isNaN(nextTs)) {
        res.status(400).json({ success: false, error: 'Invalid extended deadline date.' });
        return;
      }
      if (task.deadlineAt) {
        const prevTs = new Date(String(task.deadlineAt)).getTime();
        if (!Number.isNaN(prevTs) && nextTs < prevTs) {
          res.status(400).json({
            success: false,
            error: 'Extended deadline cannot be earlier than the current task due date.'
          });
          return;
        }
      }
      const updated = await ELearningStorage.extendTaskDeadline(task.id, String(newDeadline), String(reason), actor.id);
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'TASK_DEADLINE_EXTENDED',
        entityType: 'elearning_task',
        entityId: task.id,
        details: { previousDeadline: task.deadlineAt, newDeadline, reason }
      });
      res.json({ success: true, task: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to extend deadline.' });
    }
  });

  router.post('/tasks/:taskId/copy', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const orig = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!orig || (actor.role !== 'admin' && orig.ownerId !== actor.id)) {
        res.status(403).json({ success: false, error: 'Unauthorized to copy this task.' });
        return;
      }
      const copy = await ELearningStorage.createTask({
        assessmentId: orig.assessmentId,
        assessmentVersion: orig.assessmentVersion,
        ownerId: actor.id,
        ownerRole: actor.role,
        groupId: req.body?.groupId !== undefined ? req.body.groupId : orig.groupId,
        title: req.body?.title || `${orig.title} (New Cycle)`,
        description: req.body?.description ?? orig.description,
        taskSource: orig.taskSource,
        publicationStatus: 'draft',
        deadlineAt: req.body?.deadlineAt || null,
        maxAttempts: Number(req.body?.maxAttempts ?? orig.maxAttempts),
        resultPolicy: orig.resultPolicy,
        copiedFromTaskId: orig.id,
        studentIds: Array.isArray(req.body?.studentIds) ? req.body.studentIds : orig.assignedStudentIds
      });
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'TASK_COPIED',
        entityType: 'elearning_task',
        entityId: copy.id,
        details: { copiedFromTaskId: orig.id }
      });
      res.status(201).json({ success: true, task: copy });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to copy task.' });
    }
  });

  // ==================== 4. SERVER-AUTHORITATIVE SESSIONS, AUTOSAVE & SUBMISSIONS ====================
  const getTaskTimingAndSecurity = async (task: any, assess: any) => {
    let additionalTimePercent = Math.max(0, Math.min(100, Number(assess?.version?.additionalTimePercent ?? 0)));
    try {
      const timeMap = await DbStorage.getConfiguration('task_additional_time_map');
      if (timeMap && typeof timeMap === 'object' && Object.prototype.hasOwnProperty.call(timeMap, task.id)) {
        additionalTimePercent = Math.max(0, Math.min(100, Number(timeMap[task.id] || 0)));
      }
    } catch {}
    let allowWindowSwitch = true;
    let maxWindowSwitches: number | null = null;
    let requireSecurityNotice = true;
    try {
      const secMap = await DbStorage.getConfiguration('task_security_settings_map');
      if (secMap && typeof secMap === 'object' && secMap[task.id]) {
        const s = secMap[task.id];
        allowWindowSwitch = s.allowWindowSwitch !== false;
        maxWindowSwitches =
          allowWindowSwitch && s.maxWindowSwitches !== null && s.maxWindowSwitches !== undefined && s.maxWindowSwitches !== ''
            ? Math.max(1, Number(s.maxWindowSwitches))
            : null;
        requireSecurityNotice = s.requireSecurityNotice !== false;
      }
    } catch {}
    return {
      durationMinutes: Math.max(1, Number(assess?.version?.durationMinutes || 30)),
      additionalTimePercent,
      allowWindowSwitch,
      maxWindowSwitches,
      requireSecurityNotice
    };
  };

  const finalizeTaskSubmission = async (
    actor: { id: string; name: string; role: string },
    task: any,
    incomingAnswers: Record<string, any> | undefined,
    sessionId: string | undefined,
    submissionReason: string,
    terminalSessionStatus: 'submitted' | 'expired' = 'submitted'
  ) => {
    const lockKey = `submit:${task.id}:${actor.id}`;
    return deps.withScopeLock(lockKey, async () => {
      let existingSession = sessionId
        ? await ELearningStorage.getSessionById(sessionId)
        : await ELearningStorage.getActiveSession(task.id, actor.id);

      if (existingSession && existingSession.status !== 'active' && existingSession.submissionId) {
        const existingSub = await ELearningStorage.getSubmissionById(existingSession.submissionId);
        if (existingSub) {
          return { submission: existingSub, duplicatePrevented: true };
        }
      }

      const prevSubs = await ELearningStorage.listSubmissionsForTask(task.id, actor.id);
      if (prevSubs.length >= task.maxAttempts) {
        throw new Error(`Maximum allowed attempts (${task.maxAttempts}) already submitted.`);
      }

      const assess = await ELearningStorage.getAssessmentWithVersion(task.assessmentId, task.assessmentVersion);
      const questions: any[] = assess?.version?.questions || [];
      const mergedAnswers: Record<string, any> = {
        ...(existingSession?.draftAnswers || {}),
        ...(incomingAnswers || {})
      };

      let marksObtained = 0;
      let maxMarks = 0;
      let hasSubjective = false;
      const evaluatedAnswers = questions.map((q: any, idx: number) => {
        const qKey = q.id || `q_${idx + 1}`;
        const stuAns = mergedAnswers[qKey] ?? mergedAnswers[idx] ?? '';
        const qMax = Number(q.marks ?? 1);
        maxMarks += qMax;
        const qType = q.type || (Array.isArray(q.options) && q.options.length > 0 ? 'mcq' : 'short_answer');
        const hasAns = Array.isArray(stuAns) ? stuAns.length > 0 : Boolean(String(stuAns || '').trim());

        let isCorrect = false;
        let awarded = 0;
        let resultStatus: 'correct' | 'incorrect' | 'unanswered' | 'pending_review' = 'unanswered';

        if (!hasAns) {
          resultStatus = 'unanswered';
        } else if (['mcq', 'true_false', 'multi_mcq'].includes(qType)) {
          if (Array.isArray(q.correctAnswer)) {
            const corSet = q.correctAnswer.map((v: any) => String(v).trim().toLowerCase()).sort();
            const stuSet = (Array.isArray(stuAns) ? stuAns : [stuAns]).map((v: any) => String(v).trim().toLowerCase()).sort();
            isCorrect = corSet.length === stuSet.length && corSet.every((v: string, i: number) => v === stuSet[i]);
          } else {
            isCorrect = String(stuAns).trim().toLowerCase() === String(q.correctAnswer || '').trim().toLowerCase();
          }
          awarded = isCorrect ? qMax : 0;
          marksObtained += awarded;
          resultStatus = isCorrect ? 'correct' : 'incorrect';
        } else {
          hasSubjective = true;
          resultStatus = 'pending_review';
        }

        return {
          questionIndex: idx + 1,
          questionId: qKey,
          questionText: q.questionText || q.prompt || '',
          questionType: qType,
          optionsSnapshot: q.options || [],
          studentAnswer: stuAns,
          correctAnswer: q.correctAnswer ?? q.modelAnswer ?? '',
          resultStatus,
          marksObtained: awarded,
          maxMarks: qMax,
          explanation: q.explanation || '',
          teacherFeedback: ''
        };
      });

      const pct = maxMarks > 0 ? Math.round((marksObtained / maxMarks) * 100) : 0;
      const createdSub = await ELearningStorage.createSubmission({
        taskId: task.id,
        assessmentId: task.assessmentId,
        assessmentVersion: task.assessmentVersion,
        studentId: actor.id,
        answers: evaluatedAnswers,
        marksObtained,
        maxMarks,
        percentage: pct,
        evaluationStatus: hasSubjective ? 'pending_review' : 'evaluated'
      });

      if (existingSession) {
        await ELearningStorage.completeSession(
          existingSession.id,
          terminalSessionStatus,
          submissionReason,
          createdSub.id,
          mergedAnswers
        );
      }

      const correctCnt = evaluatedAnswers.filter((a) => a.resultStatus === 'correct').length;
      const incorrectCnt = evaluatedAnswers.filter((a) => a.resultStatus === 'incorrect').length;
      const unansCnt = evaluatedAnswers.filter((a) => a.resultStatus === 'unanswered').length;
      await DbStorage.saveTestAttemptSnapshot(
        {
          id: `att_${createdSub.id}`,
          userId: actor.id,
          userName: actor.name,
          testId: task.assessmentId,
          testName: task.title,
          assessmentCategory: (['quiz', 'sample_test', 'mock_test'].includes(assess?.category) ? assess.category : 'sample_test') as any,
          examStandard: assess?.subject || 'eLearning',
          attemptTimestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
          totalQuestions: evaluatedAnswers.length,
          correctAnswers: correctCnt,
          incorrectAnswers: incorrectCnt,
          unansweredQuestions: unansCnt,
          marksObtained,
          maxMarks,
          percentage: pct,
          finalResult: hasSubjective ? 'Pending Review' : `${pct}%`,
          completionStatus: 'completed',
          testSettingsSnapshot: {
            taskId: task.id,
            submissionId: createdSub.id,
            assessmentVersion: task.assessmentVersion,
            submissionReason,
            sessionId: existingSession?.id || null,
            switchCount: existingSession?.switchCount || 0
          }
        },
        evaluatedAnswers.map((a) => ({
          id: `attq_${createdSub.id}_${a.questionIndex}`,
          questionIndex: a.questionIndex,
          questionId: a.questionId,
          questionText: a.questionText,
          questionType: ['mcq', 'multi_mcq', 'written', 'speaking'].includes(a.questionType) ? (a.questionType as any) : 'written',
          optionsSnapshot: a.optionsSnapshot,
          studentAnswer: a.studentAnswer,
          correctAnswer: a.correctAnswer,
          resultStatus: a.resultStatus === 'pending_review' ? 'incorrect' : a.resultStatus,
          marksObtained: a.marksObtained,
          maxMarks: a.maxMarks,
          explanation: a.explanation
        }))
      );

      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: submissionReason === 'Student Submitted' ? 'TASK_SUBMITTED' : 'TASK_AUTO_SUBMITTED',
        entityType: 'elearning_submission',
        entityId: createdSub.id,
        details: {
          taskId: task.id,
          attemptNumber: createdSub.attemptNumber,
          submissionReason,
          sessionId: existingSession?.id || null,
          switchCount: existingSession?.switchCount || 0
        }
      });

      const hydratedSub = await ELearningStorage.getSubmissionById(createdSub.id);
      return { submission: hydratedSub || createdSub, duplicatePrevented: false };
    });
  };

  router.post('/tasks/:taskId/session/start', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (actor.role !== 'student') {
        res.status(403).json({ success: false, error: 'Only students can start task sessions.' });
        return;
      }
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!task) {
        res.status(404).json({ success: false, error: 'Task not found.' });
        return;
      }
      const isSelf = task.ownerId === actor.id && task.taskSource === 'student_self';
      if ((!task.assignedStudentIds.includes(actor.id) && !isSelf) || (task.publicationStatus !== 'published' && !isSelf)) {
        res.status(403).json({ success: false, error: 'You are not authorized to start this task.' });
        return;
      }
      if (task.lifecycleStatus === 'expired' || (task.deadlineAt && new Date().toISOString() > task.deadlineAt)) {
        res.status(400).json({ success: false, error: 'Task deadline has expired.' });
        return;
      }

      const assess = await ELearningStorage.getAssessmentWithVersion(task.assessmentId, task.assessmentVersion);
      const timing = await getTaskTimingAndSecurity(task, assess);
      let session = await ELearningStorage.getActiveSession(task.id, actor.id);
      const nowMs = Date.now();

      if (session) {
        const graceExpMs = new Date(session.graceExpiresAt).getTime();
        if (!Number.isNaN(graceExpMs) && nowMs >= graceExpMs) {
          const outcome = await finalizeTaskSubmission(
            actor,
            task,
            session.draftAnswers || {},
            session.id,
            'Time Expired',
            'expired'
          );
          res.json({
            success: true,
            expired: true,
            autoSubmitted: true,
            submissionReason: 'Time Expired',
            submission: outcome.submission,
            serverNow: new Date(nowMs).toISOString()
          });
          return;
        }
      } else {
        const prevSubs = await ELearningStorage.listSubmissionsForTask(task.id, actor.id);
        if (prevSubs.length >= task.maxAttempts) {
          res.status(400).json({ success: false, error: `Maximum allowed attempts (${task.maxAttempts}) already submitted.` });
          return;
        }
        session = await ELearningStorage.createSession({
          taskId: task.id,
          assessmentId: task.assessmentId,
          assessmentVersion: task.assessmentVersion,
          studentId: actor.id,
          durationMinutes: timing.durationMinutes,
          additionalTimePercent: timing.additionalTimePercent,
          allowWindowSwitch: timing.allowWindowSwitch,
          maxWindowSwitches: timing.maxWindowSwitches,
          securityAcknowledged: Boolean(req.body?.securityAcknowledged !== false)
        });
      }

      res.json({
        success: true,
        expired: false,
        session,
        serverNow: new Date(Date.now()).toISOString()
      });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to start task session.' });
    }
  });

  router.put('/tasks/:taskId/session/:sessionId/autosave', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      const session = await ELearningStorage.getSessionById(String(req.params.sessionId));
      if (!task || !session || session.studentId !== actor.id || session.taskId !== task.id) {
        res.status(404).json({ success: false, error: 'Active session not found.' });
        return;
      }
      if (session.status !== 'active') {
        res.status(409).json({
          success: false,
          alreadySubmitted: true,
          error: 'Session has already been submitted and can no longer be modified.'
        });
        return;
      }
      const nowMs = Date.now();
      const graceExpMs = new Date(session.graceExpiresAt).getTime();
      if (!Number.isNaN(graceExpMs) && nowMs > graceExpMs) {
        // Server cutoff enforced: finalize using last persisted draftAnswers (do not accept late answers)
        const outcome = await finalizeTaskSubmission(
          actor,
          task,
          session.draftAnswers || {},
          session.id,
          'Time Expired',
          'expired'
        );
        res.json({
          success: true,
          expired: true,
          autoSubmitted: true,
          submissionReason: 'Time Expired',
          submission: outcome.submission,
          serverNow: new Date(nowMs).toISOString()
        });
        return;
      }

      const incoming = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
      const updated = await ELearningStorage.updateSessionDraft(session.id, incoming);
      res.json({
        success: true,
        expired: false,
        lastSavedAt: updated?.lastSavedAt || new Date().toISOString(),
        serverNow: new Date().toISOString()
      });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Autosave failed.' });
    }
  });

  router.post('/tasks/:taskId/session/:sessionId/window-switch', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      const session = await ELearningStorage.getSessionById(String(req.params.sessionId));
      if (!task || !session || session.studentId !== actor.id || session.taskId !== task.id) {
        res.status(404).json({ success: false, error: 'Session not found.' });
        return;
      }
      if (session.status !== 'active') {
        const sub = session.submissionId ? await ELearningStorage.getSubmissionById(session.submissionId) : null;
        res.json({
          success: true,
          alreadySubmitted: true,
          autoSubmitted: true,
          submissionReason: session.submissionReason || 'Student Submitted',
          submission: sub
        });
        return;
      }

      // Persist any latest answers sent before evaluating breach (if within time cutoff)
      const nowMs = Date.now();
      const graceExpMs = new Date(session.graceExpiresAt).getTime();
      if (req.body?.answers && typeof req.body.answers === 'object' && (Number.isNaN(graceExpMs) || nowMs <= graceExpMs)) {
        await ELearningStorage.updateSessionDraft(session.id, req.body.answers);
      }

      const updated = await ELearningStorage.recordSessionSwitch(
        session.id,
        String(req.body?.eventType || 'visibility_hidden'),
        String(req.body?.detail || '')
      );

      if (!updated.allowWindowSwitch) {
        const outcome = await finalizeTaskSubmission(
          actor,
          task,
          updated.draftAnswers || {},
          updated.id,
          'Window Switch Not Allowed',
          'submitted'
        );
        res.json({
          success: true,
          breached: true,
          autoSubmitted: true,
          switchCount: updated.switchCount,
          maxWindowSwitches: 0,
          submissionReason: 'Window Switch Not Allowed',
          submission: outcome.submission
        });
        return;
      }

      if (updated.maxWindowSwitches !== null && updated.switchCount > updated.maxWindowSwitches) {
        const outcome = await finalizeTaskSubmission(
          actor,
          task,
          updated.draftAnswers || {},
          updated.id,
          'Maximum Window Switch Limit Exceeded',
          'submitted'
        );
        res.json({
          success: true,
          breached: true,
          autoSubmitted: true,
          switchCount: updated.switchCount,
          maxWindowSwitches: updated.maxWindowSwitches,
          submissionReason: 'Maximum Window Switch Limit Exceeded',
          submission: outcome.submission
        });
        return;
      }

      res.json({
        success: true,
        breached: false,
        autoSubmitted: false,
        switchCount: updated.switchCount,
        maxWindowSwitches: updated.maxWindowSwitches,
        remainingSwitches:
          updated.maxWindowSwitches !== null ? Math.max(0, updated.maxWindowSwitches - updated.switchCount) : null
      });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Failed to process window switch event.' });
    }
  });

  router.post('/tasks/:taskId/submit', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      if (actor.role !== 'student') {
        res.status(403).json({ success: false, error: 'Only students can submit task attempts.' });
        return;
      }
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!task) {
        res.status(404).json({ success: false, error: 'Task not found.' });
        return;
      }
      const isSelf = task.ownerId === actor.id && task.taskSource === 'student_self';
      if ((!task.assignedStudentIds.includes(actor.id) && !isSelf) || (task.publicationStatus !== 'published' && !isSelf)) {
        res.status(403).json({ success: false, error: 'You are not authorized to submit this task.' });
        return;
      }
      if (task.lifecycleStatus === 'expired' || (task.deadlineAt && new Date().toISOString() > task.deadlineAt)) {
        res.status(400).json({ success: false, error: 'Task deadline has expired. Submissions are closed.' });
        return;
      }

      const requestedReason = String(req.body?.submissionReason || 'Student Submitted');
      const allowedReasons = new Set([
        'Student Submitted',
        'Time Expired',
        'Window Switch Not Allowed',
        'Maximum Window Switch Limit Exceeded',
        'Teacher/Parent Authorized Submission'
      ]);
      const finalReason = allowedReasons.has(requestedReason) ? requestedReason : 'Student Submitted';
      const outcome = await finalizeTaskSubmission(
        actor,
        task,
        req.body?.answers,
        req.body?.sessionId ? String(req.body.sessionId) : undefined,
        finalReason,
        finalReason === 'Time Expired' ? 'expired' : 'submitted'
      );

      res.status(201).json({
        success: true,
        submission: outcome.submission,
        duplicatePrevented: outcome.duplicatePrevented
      });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Submission failed.' });
    }
  });

  router.get('/tasks/:taskId/submissions', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const task = await ELearningStorage.getTaskById(String(req.params.taskId));
      if (!task) {
        res.status(404).json({ success: false, error: 'Task not found.' });
        return;
      }
      if (actor.role === 'student') {
        const subs = await ELearningStorage.listSubmissionsForTask(task.id, actor.id);
        res.json({ success: true, submissions: subs });
        return;
      }
      if (actor.role === 'parent') {
        const map = await deps.getLinksMap();
        const kids = Array.isArray(map[actor.id]) ? map[actor.id] : [];
        if (task.ownerId === actor.id) {
          const subs = await ELearningStorage.listSubmissionsForTask(task.id);
          res.json({ success: true, submissions: subs });
          return;
        }
        const allSubs = await ELearningStorage.listSubmissionsForTask(task.id);
        res.json({ success: true, submissions: allSubs.filter((s) => kids.includes(s.studentId)) });
        return;
      }
      if (actor.role === 'teacher' && task.ownerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the initiating teacher can view these submissions.' });
        return;
      }
      const subs = await ELearningStorage.listSubmissionsForTask(task.id);
      res.json({ success: true, submissions: subs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load submissions.' });
    }
  });

  router.post('/submissions/:submissionId/evaluate', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const sub = await ELearningStorage.getSubmissionById(String(req.params.submissionId));
      if (!sub) {
        res.status(404).json({ success: false, error: 'Submission not found.' });
        return;
      }
      if (actor.role !== 'admin' && sub.taskOwnerId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the task owner can evaluate or publish this submission.' });
        return;
      }
      const { answers, marksObtained, maxMarks, overallFeedback, publishResult, revisionReason } = req.body || {};
      const updated = await ELearningStorage.evaluateSubmission(sub.id, actor.id, {
        answers: Array.isArray(answers) ? answers : sub.answers,
        marksObtained: Number(marksObtained ?? sub.marksObtained),
        maxMarks: Number(maxMarks ?? sub.maxMarks),
        overallFeedback,
        publishResult: Boolean(publishResult),
        revisionReason
      });

      if (publishResult && updated.studentEmail) {
        const dedupeKey = `result_pub:${updated.id}:${updated.publishedAt || ''}`;
        const canSend = await ELearningStorage.recordNotification({
          taskId: updated.taskId,
          submissionId: updated.id,
          recipientId: updated.studentId,
          recipientEmail: updated.studentEmail,
          type: 'RESULT_PUBLISHED',
          status: 'pending',
          dedupeKey
        });
        if (canSend) {
          const mailRes = await EmailService.sendResultPublishedEmail({
            to: updated.studentEmail,
            studentName: updated.studentName,
            taskTitle: updated.taskTitle,
            marksObtained: updated.marksObtained,
            maxMarks: updated.maxMarks,
            percentage: updated.percentage,
            feedback: updated.overallFeedback,
            appLink: `${req.headers.origin || 'https://helpandeducate.com'}/?taskId=${encodeURIComponent(updated.taskId)}`
          });
          await ELearningStorage.recordNotification({
            taskId: updated.taskId,
            submissionId: updated.id,
            recipientId: updated.studentId,
            recipientEmail: updated.studentEmail,
            type: 'RESULT_PUBLISHED',
            status: mailRes.success ? 'sent' : 'failed',
            dedupeKey
          });
        }
      }

      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: publishResult ? 'RESULT_PUBLISHED' : 'SUBMISSION_EVALUATED',
        entityType: 'elearning_submission',
        entityId: updated.id,
        details: { marksObtained: updated.marksObtained, maxMarks: updated.maxMarks, revisionReason }
      });

      res.json({ success: true, submission: updated });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || 'Evaluation failed.' });
    }
  });

  // ==================== 5. AI QUESTION GENERATION & TOKEN LIMITS ====================
  router.get('/ai-limits', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const config = await getELearningAiLimits();
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to read eLearning AI limits.' });
    }
  });

  router.post('/ai-limits', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin role required.' });
        return;
      }
      const cur = await getELearningAiLimits();
      const b = req.body || {};
      const updated = {
        enabled: b.enabled !== undefined ? Boolean(b.enabled) : cur.enabled,
        operations: { ...cur.operations, ...(b.operations || {}) },
        groupOverrides: b.groupOverrides || cur.groupOverrides,
        userOverrides: b.userOverrides || cur.userOverrides
      };
      await DbStorage.setConfiguration('elearning_ai_limits', updated, 'ai_limits', 'eLearning AI operation limits', actor.id);
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ELEARNING_AI_LIMITS_UPDATED',
        entityType: 'app_configurations',
        entityId: 'elearning_ai_limits',
        details: updated
      });
      res.json({ success: true, config: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save eLearning AI limits.' });
    }
  });

  router.post('/ai/generate-questions', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor || !['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Only Teachers and Parents can generate AI questions.' });
        return;
      }
      const b = req.body || {};
      const subject = String(b.subject || 'Mathematics').trim();
      const topic = String(b.topic || 'Core Concepts').trim();
      const gradeLevel = String(b.gradeLevel || 'Grade 8').trim();
      const difficulty = String(b.difficulty || 'Intermediate').trim();
      const count = Math.max(1, Math.min(20, Number(b.count || 5)));
      const format = String(b.format || 'mcq').trim();
      const language = String(b.language || 'English').trim();
      const opKey = b.isRegeneration
        ? 'question_regeneration'
        : actor.role === 'parent'
          ? 'parent_generation'
          : 'teacher_generation';

      const cfg = await getELearningAiLimits();
      const limit =
        cfg.userOverrides?.[actor.id] ??
        (b.groupId ? cfg.groupOverrides?.[b.groupId] : undefined) ??
        cfg.operations[opKey as keyof typeof cfg.operations] ??
        8000;
      const scopeKey = `el:${actor.id}:${opKey}:${new Date().toISOString().slice(0, 10)}`;

      const result = await deps.withScopeLock(scopeKey, async () => {
        const used = await DbStorage.getAiTokenUsageSum(scopeKey);
        if (cfg.enabled && actor.role !== 'admin' && used >= limit) {
          return { exhausted: true, usedTokens: used, tokenLimit: limit, remainingTokens: 0 };
        }

        const prompt = `Generate ${count} ${difficulty} level ${format} questions in ${language} strictly for Subject: "${subject}", Grade/Level: "${gradeLevel}", Topic: "${topic}"${b.subtopic ? `, Subtopic: "${b.subtopic}"` : ''}${b.objectives ? `, Learning Objectives: "${b.objectives}"` : ''}. Return ONLY a JSON array where each object has: id, type ("${format}"), questionText, options (4 distinct choices for mcq, or ["True","False"] for true_false, or [] for written), correctAnswer, marks (number), difficulty ("${difficulty}"), explanation.`;

        let generatedQuestions: any[] = [];
        let promptTokens = Math.ceil(prompt.length / 4);
        let completionTokens = count * 85;
        let modelUsed = 'edubridge-curriculum-generator';

        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
        if (apiKey) {
          const dbGeminiModels = await getConfiguredModelList(['gemini_free', 'gemini_fallback'], ['gemini-2.5-flash', 'gemini-2.0-flash']);
          for (const m of dbGeminiModels) {
            try {
              const gRes = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.4, maxOutputTokens: 2048 }
                  })
                }
              );
              if (gRes.ok) {
                const gData: any = await gRes.json();
                const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                const jsonMatch = rawText.match(/\[[\s\S]*\]/);
                if (jsonMatch) {
                  const parsed = JSON.parse(jsonMatch[0]);
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    generatedQuestions = parsed.map((q: any, idx: number) => ({
                      id: q.id || `aiq_${Date.now()}_${idx + 1}`,
                      type: q.type || format,
                      questionText: q.questionText || q.prompt || `${topic} Question ${idx + 1}`,
                      options: Array.isArray(q.options) ? q.options : [],
                      correctAnswer: q.correctAnswer || '',
                      marks: Number(q.marks || 1),
                      difficulty: q.difficulty || difficulty,
                      explanation: q.explanation || '',
                      draftApproved: false
                    }));
                    modelUsed = m;
                    if (gData.usageMetadata) {
                      promptTokens = Number(gData.usageMetadata.promptTokenCount || promptTokens);
                      completionTokens = Number(gData.usageMetadata.candidatesTokenCount || completionTokens);
                    }
                    break;
                  }
                }
              }
            } catch {}
          }
        }

        if (generatedQuestions.length === 0) {
          generatedQuestions = Array.from({ length: count }, (_, idx) => {
            const num = idx + 1;
            const correctOpt = `Apply ${topic} principles accurately to solve ${gradeLevel} ${subject} problem #${num}`;
            return {
              id: `aiq_${Date.now()}_${num}`,
              type: format === 'true_false' ? 'true_false' : format === 'written' ? 'written' : 'mcq',
              questionText: `[${gradeLevel} ${subject} · ${difficulty}] Question ${num}: Which approach best demonstrates mastery of ${topic}?`,
              options:
                format === 'written'
                  ? []
                  : format === 'true_false'
                    ? ['True', 'False']
                    : [
                        correctOpt,
                        `Skip ${topic} verification and guess the final result`,
                        `Apply an unrelated rule from outside ${subject}`,
                        `Ignore the given ${gradeLevel} constraints`
                      ],
              correctAnswer: format === 'true_false' ? 'True' : correctOpt,
              marks: Number(b.marksPerQuestion || 1),
              difficulty,
              explanation: `Directly reinforces ${gradeLevel} ${subject} (${topic}) learning objective.`,
              draftApproved: false
            };
          });
        }

        const totalTokens = promptTokens + completionTokens;
        await DbStorage.recordAiTokenUsage({
          id: `ait_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
          userId: actor.id,
          userName: actor.name,
          userRole: actor.role,
          attemptId: b.assessmentId || 'draft_generation',
          attemptQuestionId: opKey,
          testId: b.assessmentId || `${subject}_${topic}`,
          assessmentCategory: b.category || 'sample_test',
          promptTokens,
          completionTokens,
          totalTokens,
          providerModel: modelUsed,
          scopeKey
        });

        return {
          exhausted: false,
          questions: generatedQuestions,
          tokensUsed: totalTokens,
          usedTokens: used + totalTokens,
          tokenLimit: limit,
          remainingTokens: Math.max(0, limit - (used + totalTokens))
        };
      });

      if (result.exhausted) {
        res.status(429).json({
          success: false,
          exhausted: true,
          error: `AI ${opKey.replace('_', ' ')} token allowance (${result.tokenLimit}) exhausted. You can still create manual or bank questions.`
        });
        return;
      }

      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'AI question generation failed.' });
    }
  });

  // ==================== 6. ANALYTICS & AUDIT LOGS ====================
  router.get('/analytics', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      let linkedStudentIds: string[] = [];
      if (actor.role === 'parent') {
        const map = await deps.getLinksMap();
        linkedStudentIds = Array.isArray(map[actor.id]) ? map[actor.id] : [];
      }
      const tasksRes = await ELearningStorage.listDashboardTasksForActor({
        actorId: actor.id,
        actorRole: actor.role,
        linkedStudentIds,
        page: 1,
        pageSize: 50
      });
      const allSubmissions: any[] = [];
      for (const t of tasksRes.items) {
        const subs = await ELearningStorage.listSubmissionsForTask(
          t.id,
          actor.role === 'student' ? actor.id : undefined
        );
        for (const s of subs) {
          if (actor.role === 'parent' && t.ownerId !== actor.id && !linkedStudentIds.includes(s.studentId)) continue;
          if (actor.role === 'student' && !s.resultPublished) continue;
          allSubmissions.push({ ...s, subject: t.assessmentSubject || 'General', groupName: t.groupName || 'Individual' });
        }
      }
      const avgPct =
        allSubmissions.length > 0
          ? Math.round(allSubmissions.reduce((a, s) => a + Number(s.percentage || 0), 0) / allSubmissions.length)
          : 0;
      const myRewards =
        actor.role === 'student'
          ? await RewardsEvaluationStorage.listRewardsForStudent(actor.id, true).catch(() => [])
          : [];
      res.json({
        success: true,
        summary: {
          totalTasks: tasksRes.total,
          totalSubmissions: allSubmissions.length,
          averagePercentage: avgPct,
          totalRewards: myRewards.length
        },
        submissions: allSubmissions,
        rewards: myRewards
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to compute analytics.' });
    }
  });

  router.get('/audit-logs', async (req: Request, res: Response) => {
    try {
      const actor = await requireActor(req, res);
      if (!actor) return;
      const logs = await ELearningStorage.getAuditLogs({
        actorId: actor.role === 'admin' ? undefined : actor.id,
        limit: 100
      });
      res.json({ success: true, logs });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load audit logs.' });
    }
  });

  async function dispatchTaskPublishedNotifications(task: any, assessment: any, origin: string) {
    for (const sid of task.assignedStudentIds || []) {
      const stu = await DbStorage.getUserById(sid);
      if (!stu?.email) continue;
      const dedupeKey = `task_pub:${task.id}:${sid}`;
      const canSend = await ELearningStorage.recordNotification({
        taskId: task.id,
        recipientId: sid,
        recipientEmail: stu.email,
        type: 'TASK_PUBLISHED',
        status: 'pending',
        dedupeKey
      });
      if (!canSend) continue;
      const mailRes = await EmailService.sendTaskPublishedEmail({
        to: stu.email,
        studentName: stu.name,
        taskTitle: task.title,
        subject: assessment?.subject || task.assessmentSubject || 'eLearning',
        deadline: task.deadlineAt || 'See dashboard',
        instructions: assessment?.version?.instructions || task.description || '',
        appLink: `${origin}/?taskId=${encodeURIComponent(task.id)}`
      });
      await ELearningStorage.recordNotification({
        taskId: task.id,
        recipientId: sid,
        recipientEmail: stu.email,
        type: 'TASK_PUBLISHED',
        status: mailRes.success ? 'sent' : 'failed',
        dedupeKey
      });
    }
  }

  router.use('/builder', createSmartBuilderRouter({ resolveActor: deps.resolveActor, withScopeLock: deps.withScopeLock }));
  router.use('/rewards-eval', createRewardsEvaluationRouter({ resolveActor: deps.resolveActor, getLinksMap: deps.getLinksMap }));

  return router;
}
