import { Router, Request, Response } from 'express';
import { DbStorage } from './db';
import { ELearningStorage } from './elearningStorage';
import { EmailService } from './emailService';
import { RewardsEvaluationStorage } from './rewardsEvaluationStorage';
import { invokeFreeAiText } from './aiProviderAdapter';
import {
  DEFAULT_EMAIL_TEMPLATES,
  DEFAULT_EVALUATION_CONFIG,
  computeGradeFromPercentage
} from '../src/data/rewardCatalogSeed';

export interface RewardsEvalDeps {
  resolveActor: (req: any) => Promise<{ id: string; name: string; role: string } | null>;
  getLinksMap: () => Promise<Record<string, string[]>>;
}

export function renderEmailPlaceholders(template: string, vars: Record<string, string>): string {
  let out = String(template || '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(String(v ?? ''));
  }
  return out;
}

async function getEvaluationConfig() {
  try {
    const saved = await DbStorage.getConfiguration('evaluation_criteria_config');
    if (saved && typeof saved === 'object') {
      return { ...DEFAULT_EVALUATION_CONFIG, ...saved };
    }
  } catch {}
  return DEFAULT_EVALUATION_CONFIG;
}

async function getEmailTemplates() {
  try {
    const saved = await DbStorage.getConfiguration('evaluation_email_templates');
    if (saved && typeof saved === 'object') {
      return { ...DEFAULT_EMAIL_TEMPLATES, ...saved };
    }
  } catch {}
  return DEFAULT_EMAIL_TEMPLATES;
}

async function processQueuedEmailAsync(item: {
  id: string;
  recipientEmail: string;
  subject: string;
  bodyHtml: string;
}) {
  try {
    const res = await EmailService.sendMail({
      to: item.recipientEmail,
      subject: item.subject,
      html: item.bodyHtml,
      text: item.bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      type: 'GENERAL'
    });
    if (res.success) {
      await RewardsEvaluationStorage.updateNotificationStatus(item.id, 'sent');
    } else {
      await RewardsEvaluationStorage.updateNotificationStatus(item.id, 'failed', res.info || 'SMTP dispatch failed');
    }
  } catch (err: any) {
    await RewardsEvaluationStorage.updateNotificationStatus(item.id, 'failed', err?.message || 'Unexpected email error');
  }
}

export function createRewardsEvaluationRouter(deps: RewardsEvalDeps): Router {
  const router = Router();

  async function canAccessStudent(actor: { id: string; role: string }, studentId: string): Promise<boolean> {
    if (actor.role === 'admin') return true;
    if (actor.role === 'student') return actor.id === studentId;
    const links = await deps.getLinksMap();
    const linked = Array.isArray(links[actor.id]) ? links[actor.id] : [];
    if (linked.includes(studentId)) return true;
    if (actor.role === 'teacher') {
      const groups = await ELearningStorage.listGroupsForActor(actor.id, 'teacher');
      if (groups.some((g: any) => (g.members || []).some((m: any) => m.studentId === studentId && m.status === 'active'))) {
        return true;
      }
      const tasksRes = await ELearningStorage.listDashboardTasksForActor({
        actorId: actor.id,
        actorRole: 'teacher',
        page: 1,
        pageSize: 100
      });
      for (const t of tasksRes.items || []) {
        const subs = await ELearningStorage.listSubmissionsForTask(t.id, studentId);
        if (subs.length > 0) return true;
      }
    }
    return false;
  }

  // ── 1. Catalog & Configuration ──
  router.get('/catalog', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor) {
        res.status(401).json({ success: false, error: 'Authentication required.' });
        return;
      }
      const rawAgeGroup = String(req.query.ageGroup || '').trim();
      const cohortMap: Record<string, string> = {
        early: 'early_childhood',
        junior: 'primary',
        academy: 'middle',
        pro: 'high_school',
        senior: 'adult'
      };
      const ageGroup = cohortMap[rawAgeGroup] || rawAgeGroup;
      const [catalog, evalConfig] = await Promise.all([
        RewardsEvaluationStorage.listCatalog(false),
        getEvaluationConfig()
      ]);
      const filtered = ageGroup
        ? catalog.filter((c) => !c.ageGroups?.length || c.ageGroups.includes(ageGroup))
        : catalog;
      res.json({ success: true, catalog: filtered, evalConfig });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load reward catalog.' });
    }
  });

  router.get('/admin/config', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin privileges required.' });
        return;
      }
      const [catalog, evalConfig, emailTemplates, queue] = await Promise.all([
        RewardsEvaluationStorage.listCatalog(true),
        getEvaluationConfig(),
        getEmailTemplates(),
        RewardsEvaluationStorage.listNotificationQueue(80)
      ]);
      res.json({ success: true, catalog, evalConfig, emailTemplates, queue });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load admin rewards config.' });
    }
  });

  router.post('/admin/catalog', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin privileges required.' });
        return;
      }
      const item = await RewardsEvaluationStorage.upsertCatalogItem(req.body || {});
      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'UPSERT_REWARD_CATALOG_ITEM',
        entityType: 'reward_catalog',
        entityId: item.id,
        details: { name: item.name, categoryKey: item.categoryKey, isActive: item.isActive }
      });
      res.json({ success: true, item });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save reward item.' });
    }
  });

  router.put('/admin/config', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || actor.role !== 'admin') {
        res.status(403).json({ success: false, error: 'Admin privileges required.' });
        return;
      }
      const { evalConfig, emailTemplates } = req.body || {};
      if (evalConfig) {
        await DbStorage.setConfiguration(
          'evaluation_criteria_config',
          evalConfig,
          'evaluation',
          'Configurable evaluation criteria, rating scales & grading bands',
          actor.id
        );
      }
      if (emailTemplates) {
        await DbStorage.setConfiguration(
          'evaluation_email_templates',
          emailTemplates,
          'email_templates',
          'Configurable evaluation & appreciation email templates',
          actor.id
        );
      }
      res.json({
        success: true,
        evalConfig: await getEvaluationConfig(),
        emailTemplates: await getEmailTemplates()
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save evaluation config.' });
    }
  });

  // ── 2. Linked Parents Lookup (Privacy-Preserving for Teacher Evaluation Form) ──
  router.get('/students/:studentId/linked-parents', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'admin', 'parent'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Unauthorized.' });
        return;
      }
      const studentId = String(req.params.studentId);
      if (!(await canAccessStudent(actor, studentId))) {
        res.status(403).json({ success: false, error: 'You are not assigned to this student.' });
        return;
      }
      const links = await deps.getLinksMap();
      const allUsers = await DbStorage.getUsers();
      const parentIds = Object.entries(links)
        .filter(([uid, kids]) => Array.isArray(kids) && kids.includes(studentId) && uid !== actor.id)
        .map(([uid]) => uid);

      // Never expose one parent's email to another parent
      if (actor.role === 'parent') {
        res.json({ success: true, parents: [] });
        return;
      }

      const parents = allUsers
        .filter((u) => u.role === 'parent' && parentIds.includes(u.id) && Boolean(u.email))
        .map((u) => ({ id: u.id, name: u.name, email: u.email }));
      res.json({ success: true, parents });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to resolve linked parents.' });
    }
  });

  // ── 3. Student Evaluation & Appreciation History ──
  router.get('/students/:studentId/history', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor) {
        res.status(401).json({ success: false, error: 'Authentication required.' });
        return;
      }
      const studentId = String(req.params.studentId);
      if (!(await canAccessStudent(actor, studentId))) {
        res.status(403).json({ success: false, error: 'Access denied to student evaluation history.' });
        return;
      }
      const publishedOnly = actor.role === 'student' || actor.role === 'parent';
      const [evaluations, rewards, users] = await Promise.all([
        RewardsEvaluationStorage.listEvaluationsForStudent(studentId, publishedOnly),
        RewardsEvaluationStorage.listRewardsForStudent(studentId, publishedOnly),
        DbStorage.getUsers()
      ]);
      const studentUser = users.find((u) => u.id === studentId);
      const latestPublished = evaluations.find((e) => e.status === 'published' && e.percentage !== null);
      res.json({
        success: true,
        student: studentUser
          ? { id: studentUser.id, name: studentUser.name, email: studentUser.email, dateOfBirth: studentUser.dateOfBirth }
          : { id: studentId },
        previousPercentage: latestPublished ? Number(latestPublished.percentage) : null,
        evaluations,
        rewards
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load student evaluation & reward history.' });
    }
  });

  // ── 4. Save Draft / Pending Evaluation + Rewards ──
  router.post('/evaluations', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Only Teachers, Parents, or Admins can create evaluations.' });
        return;
      }
      const b = req.body || {};
      const studentId = String(b.studentId || '').trim();
      if (!studentId || !(await canAccessStudent(actor, studentId))) {
        res.status(403).json({ success: false, error: 'You are not authorized to evaluate this student.' });
        return;
      }

      const evalConfig = await getEvaluationConfig();
      const isDesc = Boolean(b.isDescriptiveOnly);
      const totalMarks = isDesc ? null : Math.max(1, Number(b.totalMarks || 10));
      const obtainedMarks = isDesc ? null : Math.max(0, Number(b.obtainedMarks ?? 0));
      const pct = isDesc || totalMarks === null || obtainedMarks === null
        ? null
        : Math.round((obtainedMarks / totalMarks) * 1000) / 10;
      const gradeInfo = pct !== null ? computeGradeFromPercentage(pct, evalConfig.gradingBands) : { grade: 'Descriptive', label: 'Descriptive' };

      const saved = await RewardsEvaluationStorage.saveEvaluation({
        id: b.id,
        submissionId: b.submissionId || null,
        taskId: b.taskId || null,
        assessmentId: b.assessmentId || null,
        assessmentTitle: b.assessmentTitle || 'Student Evaluation',
        subjectName: b.subjectName || 'General',
        studentId,
        evaluatorId: actor.id,
        evaluatorRole: actor.role,
        evaluatorName: actor.name,
        obtainedMarks,
        totalMarks,
        percentage: pct,
        grade: b.grade || gradeInfo.grade,
        isDescriptiveOnly: isDesc,
        completionStatus: b.completionStatus || 'completed',
        criteriaRatings: b.criteriaRatings || {},
        overallComments: b.overallComments || '',
        strengths: b.strengths || '',
        improvementAreas: b.improvementAreas || '',
        recommendedActivities: b.recommendedActivities || '',
        futureSuggestions: b.futureSuggestions || '',
        motivationalMessage: b.motivationalMessage || '',
        previousPercentage: b.previousPercentage ?? null,
        status: b.status === 'pending_publication' ? 'pending_publication' : 'draft',
        notifyParents: Boolean(b.notifyParents),
        notifiedParentIds: Array.isArray(b.selectedParentIds) ? b.selectedParentIds : []
      });

      // Attach selected appreciation rewards (hidden from student until published!)
      const attachedRewards: any[] = [];
      if (Array.isArray(b.rewards)) {
        for (const rw of b.rewards) {
          const item = await RewardsEvaluationStorage.issueStudentReward({
            studentId,
            issuerId: actor.id,
            issuerRole: actor.role,
            issuerName: actor.name,
            evaluationId: saved.id,
            submissionId: b.submissionId || undefined,
            rewardItemId: rw.id || rw.rewardItemId,
            rewardName: rw.name || rw.rewardName,
            categoryKey: rw.categoryKey || 'stars',
            iconKey: rw.iconKey || 'star',
            subjectName: saved.subjectName,
            reason: rw.reason || 'Completion of an assessment',
            message: rw.message || saved.motivationalMessage || '',
            bonusPoints: Number(rw.bonusPoints || 0),
            isSurprise: false,
            isProgressAward: Boolean(rw.isProgressAward || rw.id === 'rw_bdg_improved'),
            achievementCard: {
              title: rw.name || rw.rewardName,
              message: rw.message || saved.motivationalMessage || 'Great work!',
              issuerName: actor.name,
              issuerRole: actor.role,
              subjectName: saved.subjectName,
              issuedAt: new Date().toISOString()
            },
            isVisibleToStudent: false
          });
          attachedRewards.push(item);
        }
      }

      // Also update submission marks/draft if submissionId provided
      if (b.submissionId) {
        try {
          const sub = await ELearningStorage.getSubmissionById(String(b.submissionId));
          if (sub) {
            await ELearningStorage.evaluateSubmission(sub.id, actor.id, {
              answers: Array.isArray(b.answers) ? b.answers : sub.answers,
              marksObtained: obtainedMarks ?? sub.marksObtained,
              maxMarks: totalMarks ?? sub.maxMarks,
              overallFeedback: saved.overallComments,
              publishResult: false
            });
          }
        } catch {}
      }

      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'SAVE_EVALUATION_DRAFT',
        entityType: 'evaluation',
        entityId: saved.id,
        details: { studentId, rewardCount: attachedRewards.length }
      });

      res.json({ success: true, evaluation: saved, rewards: attachedRewards });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to save evaluation draft.' });
    }
  });

  // ── 5. Publish Evaluation (Idempotent + Independent Async Email Queue) ──
  router.post('/evaluations/:id/publish', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Unauthorized to publish evaluation.' });
        return;
      }
      const ev = await RewardsEvaluationStorage.getEvaluationById(String(req.params.id));
      if (!ev) {
        res.status(404).json({ success: false, error: 'Evaluation not found.' });
        return;
      }
      if (actor.role !== 'admin' && ev.evaluatorId !== actor.id) {
        res.status(403).json({ success: false, error: 'Only the evaluating Teacher or Parent can publish this evaluation.' });
        return;
      }
      if (ev.status === 'published') {
        res.json({ success: true, alreadyPublished: true, evaluation: ev });
        return;
      }

      const now = new Date().toISOString();
      const notifyParents = Boolean(req.body?.notifyParents ?? ev.notifyParents);
      const selectedParentIds: string[] = Array.isArray(req.body?.selectedParentIds)
        ? req.body.selectedParentIds
        : ev.notifiedParentIds || [];

      const published = await RewardsEvaluationStorage.saveEvaluation({
        ...ev,
        status: 'published',
        notifyParents,
        notifiedParentIds: selectedParentIds,
        publishedBy: actor.id,
        publishedAt: now
      });

      await RewardsEvaluationStorage.makeEvaluationRewardsVisible(ev.id);

      if (ev.submissionId) {
        try {
          const sub = await ELearningStorage.getSubmissionById(ev.submissionId);
          if (sub) {
            await ELearningStorage.evaluateSubmission(sub.id, actor.id, {
              answers: Array.isArray(req.body?.answers) ? req.body.answers : sub.answers,
              marksObtained: ev.obtainedMarks ?? sub.marksObtained,
              maxMarks: ev.totalMarks ?? sub.maxMarks,
              overallFeedback: ev.overallComments,
              publishResult: true
            });
          }
        } catch {}
      }

      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'PUBLISH_EVALUATION',
        entityType: 'evaluation',
        entityId: ev.id,
        details: { studentId: ev.studentId, notifyParents }
      });

      // Step 5 & 6: Enqueue emails & process asynchronously (SMTP failure never rolls back publication!)
      const allUsers = await DbStorage.getUsers();
      const student = allUsers.find((u) => u.id === ev.studentId);
      const templates = await getEmailTemplates();
      const rewards = (await RewardsEvaluationStorage.listRewardsForStudent(ev.studentId, true)).filter(
        (r) => r.evaluationId === ev.id
      );
      const rewardSummary = rewards.length > 0 ? rewards.map((r) => r.rewardName).join(', ') : 'None';
      const origin = `${req.protocol}://${req.get('host')}`;
      const varsBase: Record<string, string> = {
        STUDENT_NAME: student?.name || 'Student',
        PARENT_NAME: 'Parent',
        TEACHER_NAME: actor.name,
        ASSESSMENT_TITLE: ev.assessmentTitle,
        SUBJECT_NAME: ev.subjectName,
        OBTAINED_MARKS: ev.isDescriptiveOnly ? 'Descriptive' : String(ev.obtainedMarks ?? 0),
        TOTAL_MARKS: ev.isDescriptiveOnly ? '-' : String(ev.totalMarks ?? 0),
        PERCENTAGE: ev.isDescriptiveOnly ? 'N/A' : String(ev.percentage ?? 0),
        GRADE: ev.grade || 'N/A',
        EVALUATION_DATE: (ev.createdAt || now).slice(0, 10),
        PUBLICATION_DATE: now.slice(0, 10),
        FEEDBACK_SUMMARY: ev.overallComments || ev.strengths || 'See full report in dashboard.',
        APPRECIATION_MESSAGE: ev.motivationalMessage || 'Keep up the great effort!',
        REWARD_ITEMS: rewardSummary,
        APPLICATION_URL: `${origin}/?tab=achievements`
      };

      const queuedJobs: any[] = [];
      if (student?.email) {
        const stuSubj = renderEmailPlaceholders(templates.evaluation_student.subject, varsBase);
        const stuBody = renderEmailPlaceholders(templates.evaluation_student.body, varsBase);
        const q = await RewardsEvaluationStorage.enqueueNotification({
          recipientUserId: student.id,
          recipientEmail: student.email,
          studentId: student.id,
          evaluationId: ev.id,
          notificationType: 'EVALUATION_STUDENT',
          subject: stuSubj,
          bodyHtml: stuBody,
          dedupeKey: `eval_stu_${ev.id}_${student.id}`
        });
        if (q) queuedJobs.push(q);
      }

      if (notifyParents && selectedParentIds.length > 0) {
        const links = await deps.getLinksMap();
        for (const pid of selectedParentIds) {
          const kids = Array.isArray(links[pid]) ? links[pid] : [];
          if (!kids.includes(ev.studentId)) continue; // Strict authorized parent verification
          const parentUser = allUsers.find((u) => u.id === pid && u.role === 'parent' && u.email);
          if (!parentUser) continue;
          const pVars = { ...varsBase, PARENT_NAME: parentUser.name };
          const pSubj = renderEmailPlaceholders(templates.evaluation_parent.subject, pVars);
          const pBody = renderEmailPlaceholders(templates.evaluation_parent.body, pVars);
          const pq = await RewardsEvaluationStorage.enqueueNotification({
            recipientUserId: parentUser.id,
            recipientEmail: parentUser.email,
            studentId: ev.studentId,
            evaluationId: ev.id,
            notificationType: 'EVALUATION_PARENT',
            subject: pSubj,
            bodyHtml: pBody,
            dedupeKey: `eval_par_${ev.id}_${parentUser.id}`
          });
          if (pq) queuedJobs.push(pq);
        }
      }

      // Independent fire-and-forget async email dispatch
      setTimeout(() => {
        Promise.allSettled(queuedJobs.map((job) => processQueuedEmailAsync(job))).catch(() => {});
      }, 10);

      res.json({
        success: true,
        evaluation: published,
        queuedNotifications: queuedJobs.length
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to publish evaluation.' });
    }
  });

  // ── 6. Surprise / Progress Appreciation (Independent of Assessment) ──
  router.post('/rewards/surprise', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Unauthorized to award appreciation.' });
        return;
      }
      const b = req.body || {};
      const studentId = String(b.studentId || '').trim();
      if (!studentId || !(await canAccessStudent(actor, studentId))) {
        res.status(403).json({ success: false, error: 'You are not authorized to reward this student.' });
        return;
      }
      const rewardsInput = Array.isArray(b.rewards) ? b.rewards : [];
      if (rewardsInput.length === 0) {
        res.status(400).json({ success: false, error: 'Select at least one appreciation reward.' });
        return;
      }

      const issued: any[] = [];
      for (const rw of rewardsInput) {
        const item = await RewardsEvaluationStorage.issueStudentReward({
          studentId,
          issuerId: actor.id,
          issuerRole: actor.role,
          issuerName: actor.name,
          rewardItemId: rw.id || rw.rewardItemId,
          rewardName: rw.name || rw.rewardName,
          categoryKey: rw.categoryKey || 'gifts',
          iconKey: rw.iconKey || 'gift_box',
          subjectName: b.subjectName || 'General Appreciation',
          reason: rw.reason || b.reason || 'Exceptional effort',
          message: rw.message || b.message || 'I am proud of your hard work!',
          bonusPoints: Number(rw.bonusPoints || 0),
          isSurprise: true,
          isProgressAward: Boolean(b.isProgressAward || rw.id === 'rw_bdg_improved'),
          achievementCard: {
            title: rw.name || rw.rewardName,
            message: rw.message || b.message || 'I am proud of your hard work!',
            issuerName: actor.name,
            issuerRole: actor.role,
            subjectName: b.subjectName || 'General Appreciation',
            issuedAt: new Date().toISOString()
          },
          isVisibleToStudent: true
        });
        issued.push(item);
      }

      await ELearningStorage.logAudit({
        actingUserId: actor.id,
        actingRole: actor.role,
        action: 'ISSUE_SURPRISE_APPRECIATION',
        entityType: 'student_reward',
        entityId: issued[0]?.id || studentId,
        details: { studentId, count: issued.length }
      });

      if (b.sendEmail) {
        const allUsers = await DbStorage.getUsers();
        const student = allUsers.find((u) => u.id === studentId);
        if (student?.email) {
          const templates = await getEmailTemplates();
          const origin = `${req.protocol}://${req.get('host')}`;
          const vars = {
            STUDENT_NAME: student.name,
            TEACHER_NAME: actor.name,
            REWARD_ITEMS: issued.map((i) => i.rewardName).join(', '),
            APPRECIATION_MESSAGE: b.message || 'I am proud of your hard work!',
            APPLICATION_URL: `${origin}/?tab=achievements`
          };
          const q = await RewardsEvaluationStorage.enqueueNotification({
            recipientUserId: student.id,
            recipientEmail: student.email,
            studentId: student.id,
            rewardId: issued[0]?.id,
            notificationType: 'SURPRISE_GIFT',
            subject: renderEmailPlaceholders(templates.surprise_gift.subject, vars),
            bodyHtml: renderEmailPlaceholders(templates.surprise_gift.body, vars),
            dedupeKey: `surprise_${issued[0]?.id}_${student.id}`
          });
          if (q) {
            setTimeout(() => {
              processQueuedEmailAsync(q).catch(() => {});
            }, 10);
          }
        }
      }

      res.json({ success: true, rewards: issued });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to send appreciation.' });
    }
  });

  router.post('/rewards/:id/seen', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor) {
        res.status(401).json({ success: false, error: 'Authentication required.' });
        return;
      }
      await RewardsEvaluationStorage.markRewardSeen(String(req.params.id), actor.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to mark reward seen.' });
    }
  });

  // ── 7. Notification Queue & Retry ──
  router.get('/notifications/queue', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Teachers or Admins only.' });
        return;
      }
      const queue = await RewardsEvaluationStorage.listNotificationQueue(60);
      res.json({ success: true, queue });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Failed to load notification queue.' });
    }
  });

  router.post('/notifications/:id/retry', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Teachers or Admins only.' });
        return;
      }
      const item = await RewardsEvaluationStorage.getNotificationById(String(req.params.id));
      if (!item) {
        res.status(404).json({ success: false, error: 'Notification record not found.' });
        return;
      }
      await processQueuedEmailAsync(item);
      const updated = await RewardsEvaluationStorage.getNotificationById(item.id);
      res.json({ success: true, notification: updated });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || 'Retry failed.' });
    }
  });

  // ── 8. Optional Free-AI Motivational Draft (Template Fallback Always Available) ──
  router.post('/ai/draft-motivation', async (req: Request, res: Response) => {
    try {
      const actor = await deps.resolveActor(req);
      if (!actor || !['teacher', 'parent', 'admin'].includes(actor.role)) {
        res.status(403).json({ success: false, error: 'Unauthorized.' });
        return;
      }
      const b = req.body || {};
      const prompt = `Write one warm, encouraging, age-appropriate 2-sentence motivational appreciation message for student "${b.studentName || 'Student'}" in "${b.subjectName || 'their studies'}" (${b.percentage !== undefined ? `${b.percentage}%` : 'great effort'}). Never mention grades negatively.`;
      const aiRes = await invokeFreeAiText(prompt, 'You are a supportive educator writing positive encouragement.');
      if (aiRes.ok && aiRes.data) {
        res.json({ success: true, message: aiRes.data, source: aiRes.providerUsed });
        return;
      }
      const fallback = DEFAULT_EVALUATION_CONFIG.motivationalMessages[
        Math.floor(Math.random() * DEFAULT_EVALUATION_CONFIG.motivationalMessages.length)
      ];
      res.json({ success: true, message: fallback, source: 'template_fallback' });
    } catch {
      res.json({
        success: true,
        message: DEFAULT_EVALUATION_CONFIG.motivationalMessages[0],
        source: 'template_fallback'
      });
    }
  });

  return router;
}
