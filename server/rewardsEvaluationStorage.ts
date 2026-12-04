import crypto from 'crypto';
import { getSql, isDbConfigured } from './db';
import { SEED_REWARD_CATALOG, RewardCatalogItem } from '../src/data/rewardCatalogSeed';

const memCatalog = new Map<string, RewardCatalogItem>(SEED_REWARD_CATALOG.map((r) => [r.id, r]));
const memEvaluations = new Map<string, any>();
const memStudentRewards: any[] = [];
const memQueue: any[] = [];

function safeParse(raw: any, fallback: any) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return fallback;
  }
}

export const RewardsEvaluationStorage = {
  // ── Reward Catalog ──
  listCatalog: async (includeInactive = false): Promise<RewardCatalogItem[]> => {
    if (!isDbConfigured()) {
      const arr = Array.from(memCatalog.values()).sort((a, b) => a.sortOrder - b.sortOrder);
      return includeInactive ? arr : arr.filter((r) => r.isActive);
    }
    const sql = getSql();
    let rows = await sql`SELECT * FROM elearning_reward_catalog ORDER BY sort_order ASC, name ASC`;
    if (rows.length === 0) {
      const now = new Date().toISOString();
      for (const item of SEED_REWARD_CATALOG) {
        try {
          await sql`
            INSERT INTO elearning_reward_catalog (
              id, category_key, category_label, name, description, icon_key,
              age_groups_json, bonus_points, is_active, sort_order, created_at, updated_at
            ) VALUES (
              ${item.id}, ${item.categoryKey}, ${item.categoryLabel}, ${item.name}, ${item.description},
              ${item.iconKey}, ${JSON.stringify(item.ageGroups)}, ${item.bonusPoints},
              ${item.isActive}, ${item.sortOrder}, ${now}, ${now}
            )
          `;
        } catch {}
      }
      rows = await sql`SELECT * FROM elearning_reward_catalog ORDER BY sort_order ASC, name ASC`;
    }
    const mapped: RewardCatalogItem[] = rows.map((r: any) => ({
      id: r.id,
      categoryKey: r.category_key,
      categoryLabel: r.category_label,
      name: r.name,
      description: r.description || '',
      iconKey: r.icon_key,
      ageGroups: safeParse(r.age_groups_json, ['early_childhood', 'primary', 'middle', 'high_school', 'adult']),
      bonusPoints: Number(r.bonus_points || 0),
      isActive: Boolean(r.is_active),
      sortOrder: Number(r.sort_order || 0)
    }));
    return includeInactive ? mapped : mapped.filter((r) => r.isActive);
  },

  upsertCatalogItem: async (item: Partial<RewardCatalogItem> & { id?: string }): Promise<RewardCatalogItem> => {
    const now = new Date().toISOString();
    const id = item.id || `rw_custom_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const record: RewardCatalogItem = {
      id,
      categoryKey: (item.categoryKey || 'badges') as any,
      categoryLabel: item.categoryLabel || 'Educational & Motivational Badges',
      name: String(item.name || 'Custom Award').trim(),
      description: String(item.description || '').trim(),
      iconKey: String(item.iconKey || 'star').trim(),
      ageGroups: Array.isArray(item.ageGroups) && item.ageGroups.length > 0
        ? item.ageGroups
        : ['early_childhood', 'primary', 'middle', 'high_school', 'adult'],
      bonusPoints: Number(item.bonusPoints ?? 10),
      isActive: item.isActive !== false,
      sortOrder: Number(item.sortOrder ?? 100)
    };
    if (!isDbConfigured()) {
      memCatalog.set(id, record);
      return record;
    }
    const sql = getSql();
    const existing = await sql`SELECT id FROM elearning_reward_catalog WHERE id = ${id} LIMIT 1`;
    if (existing.length > 0) {
      await sql`
        UPDATE elearning_reward_catalog
        SET category_key = ${record.categoryKey},
            category_label = ${record.categoryLabel},
            name = ${record.name},
            description = ${record.description},
            icon_key = ${record.iconKey},
            age_groups_json = ${JSON.stringify(record.ageGroups)},
            bonus_points = ${record.bonusPoints},
            is_active = ${record.isActive},
            sort_order = ${record.sortOrder},
            updated_at = ${now}
        WHERE id = ${id}
      `;
    } else {
      await sql`
        INSERT INTO elearning_reward_catalog (
          id, category_key, category_label, name, description, icon_key,
          age_groups_json, bonus_points, is_active, sort_order, created_at, updated_at
        ) VALUES (
          ${id}, ${record.categoryKey}, ${record.categoryLabel}, ${record.name}, ${record.description},
          ${record.iconKey}, ${JSON.stringify(record.ageGroups)}, ${record.bonusPoints},
          ${record.isActive}, ${record.sortOrder}, ${now}, ${now}
        )
      `;
    }
    return record;
  },

  // ── Evaluations ──
  saveEvaluation: async (ev: any): Promise<any> => {
    const now = new Date().toISOString();
    const id = ev.id || `eval_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const record = {
      id,
      submissionId: ev.submissionId || null,
      taskId: ev.taskId || null,
      assessmentId: ev.assessmentId || null,
      assessmentTitle: String(ev.assessmentTitle || 'Student Evaluation'),
      subjectName: String(ev.subjectName || 'General'),
      studentId: ev.studentId,
      evaluatorId: ev.evaluatorId,
      evaluatorRole: ev.evaluatorRole,
      evaluatorName: ev.evaluatorName,
      obtainedMarks: ev.isDescriptiveOnly ? null : Number(ev.obtainedMarks ?? 0),
      totalMarks: ev.isDescriptiveOnly ? null : Number(ev.totalMarks ?? 0),
      percentage: ev.isDescriptiveOnly ? null : Number(ev.percentage ?? 0),
      grade: ev.grade || '',
      isDescriptiveOnly: Boolean(ev.isDescriptiveOnly),
      completionStatus: ev.completionStatus || 'completed',
      criteriaRatings: ev.criteriaRatings || {},
      overallComments: ev.overallComments || '',
      strengths: ev.strengths || '',
      improvementAreas: ev.improvementAreas || '',
      recommendedActivities: ev.recommendedActivities || '',
      futureSuggestions: ev.futureSuggestions || '',
      motivationalMessage: ev.motivationalMessage || '',
      previousPercentage: ev.previousPercentage ?? null,
      status: ev.status || 'draft',
      notifyParents: Boolean(ev.notifyParents),
      notifiedParentIds: Array.isArray(ev.notifiedParentIds) ? ev.notifiedParentIds : [],
      publishedBy: ev.publishedBy || null,
      publishedAt: ev.publishedAt || null,
      createdAt: ev.createdAt || now,
      updatedAt: now
    };

    if (!isDbConfigured()) {
      memEvaluations.set(id, record);
      return record;
    }

    const sql = getSql();
    const existing = await sql`SELECT id, created_at FROM elearning_evaluations WHERE id = ${id} LIMIT 1`;
    if (existing.length > 0) {
      await sql`
        UPDATE elearning_evaluations
        SET assessment_title = ${record.assessmentTitle},
            subject_name = ${record.subjectName},
            obtained_marks = ${record.obtainedMarks},
            total_marks = ${record.totalMarks},
            percentage = ${record.percentage},
            grade = ${record.grade},
            is_descriptive_only = ${record.isDescriptiveOnly},
            completion_status = ${record.completionStatus},
            criteria_ratings_json = ${JSON.stringify(record.criteriaRatings)},
            overall_comments = ${record.overallComments},
            strengths = ${record.strengths},
            improvement_areas = ${record.improvementAreas},
            recommended_activities = ${record.recommendedActivities},
            future_suggestions = ${record.futureSuggestions},
            motivational_message = ${record.motivationalMessage},
            previous_percentage = ${record.previousPercentage},
            status = ${record.status},
            notify_parents = ${record.notifyParents},
            notified_parent_ids = ${JSON.stringify(record.notifiedParentIds)},
            published_by = ${record.publishedBy},
            published_at = ${record.publishedAt},
            updated_at = ${now}
        WHERE id = ${id}
      `;
      return { ...record, createdAt: existing[0].created_at };
    }

    await sql`
      INSERT INTO elearning_evaluations (
        id, submission_id, task_id, assessment_id, assessment_title, subject_name,
        student_id, evaluator_id, evaluator_role, evaluator_name,
        obtained_marks, total_marks, percentage, grade, is_descriptive_only,
        completion_status, criteria_ratings_json, overall_comments, strengths,
        improvement_areas, recommended_activities, future_suggestions, motivational_message,
        previous_percentage, status, notify_parents, notified_parent_ids,
        published_by, published_at, created_at, updated_at
      ) VALUES (
        ${id}, ${record.submissionId}, ${record.taskId}, ${record.assessmentId},
        ${record.assessmentTitle}, ${record.subjectName}, ${record.studentId},
        ${record.evaluatorId}, ${record.evaluatorRole}, ${record.evaluatorName},
        ${record.obtainedMarks}, ${record.totalMarks}, ${record.percentage}, ${record.grade},
        ${record.isDescriptiveOnly}, ${record.completionStatus}, ${JSON.stringify(record.criteriaRatings)},
        ${record.overallComments}, ${record.strengths}, ${record.improvementAreas},
        ${record.recommendedActivities}, ${record.futureSuggestions}, ${record.motivationalMessage},
        ${record.previousPercentage}, ${record.status}, ${record.notifyParents},
        ${JSON.stringify(record.notifiedParentIds)}, ${record.publishedBy}, ${record.publishedAt},
        ${now}, ${now}
      )
    `;
    return record;
  },

  getEvaluationById: async (id: string): Promise<any | null> => {
    if (!isDbConfigured()) return memEvaluations.get(id) || null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_evaluations WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      submissionId: r.submission_id,
      taskId: r.task_id,
      assessmentId: r.assessment_id,
      assessmentTitle: r.assessment_title,
      subjectName: r.subject_name,
      studentId: r.student_id,
      evaluatorId: r.evaluator_id,
      evaluatorRole: r.evaluator_role,
      evaluatorName: r.evaluator_name,
      obtainedMarks: r.obtained_marks !== null ? Number(r.obtained_marks) : null,
      totalMarks: r.total_marks !== null ? Number(r.total_marks) : null,
      percentage: r.percentage !== null ? Number(r.percentage) : null,
      grade: r.grade,
      isDescriptiveOnly: Boolean(r.is_descriptive_only),
      completionStatus: r.completion_status,
      criteriaRatings: safeParse(r.criteria_ratings_json, {}),
      overallComments: r.overall_comments,
      strengths: r.strengths,
      improvementAreas: r.improvement_areas,
      recommendedActivities: r.recommended_activities,
      futureSuggestions: r.future_suggestions,
      motivationalMessage: r.motivational_message,
      previousPercentage: r.previous_percentage !== null ? Number(r.previous_percentage) : null,
      status: r.status,
      notifyParents: Boolean(r.notify_parents),
      notifiedParentIds: safeParse(r.notified_parent_ids, []),
      publishedBy: r.published_by,
      publishedAt: r.published_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  },

  listEvaluationsForStudent: async (studentId: string, publishedOnly = true): Promise<any[]> => {
    if (!isDbConfigured()) {
      return Array.from(memEvaluations.values())
        .filter((e) => e.studentId === studentId && (!publishedOnly || e.status === 'published'))
        .sort((a, b) => String(b.publishedAt || b.updatedAt).localeCompare(String(a.publishedAt || a.updatedAt)));
    }
    const sql = getSql();
    const rows = publishedOnly
      ? await sql`SELECT * FROM elearning_evaluations WHERE student_id = ${studentId} AND status = 'published' ORDER BY published_at DESC, updated_at DESC`
      : await sql`SELECT * FROM elearning_evaluations WHERE student_id = ${studentId} ORDER BY updated_at DESC`;
    return rows.map((r: any) => ({
      id: r.id,
      submissionId: r.submission_id,
      taskId: r.task_id,
      assessmentId: r.assessment_id,
      assessmentTitle: r.assessment_title,
      subjectName: r.subject_name,
      studentId: r.student_id,
      evaluatorId: r.evaluator_id,
      evaluatorRole: r.evaluator_role,
      evaluatorName: r.evaluator_name,
      obtainedMarks: r.obtained_marks !== null ? Number(r.obtained_marks) : null,
      totalMarks: r.total_marks !== null ? Number(r.total_marks) : null,
      percentage: r.percentage !== null ? Number(r.percentage) : null,
      grade: r.grade,
      isDescriptiveOnly: Boolean(r.is_descriptive_only),
      completionStatus: r.completion_status,
      criteriaRatings: safeParse(r.criteria_ratings_json, {}),
      overallComments: r.overall_comments,
      strengths: r.strengths,
      improvementAreas: r.improvement_areas,
      recommendedActivities: r.recommended_activities,
      futureSuggestions: r.future_suggestions,
      motivationalMessage: r.motivational_message,
      previousPercentage: r.previous_percentage !== null ? Number(r.previous_percentage) : null,
      status: r.status,
      publishedAt: r.published_at,
      createdAt: r.created_at
    }));
  },

  // ── Student Rewards ──
  issueStudentReward: async (rw: {
    studentId: string;
    issuerId: string;
    issuerRole: string;
    issuerName: string;
    evaluationId?: string;
    submissionId?: string;
    rewardItemId: string;
    rewardName: string;
    categoryKey: string;
    iconKey: string;
    subjectName?: string;
    reason?: string;
    message?: string;
    bonusPoints?: number;
    isSurprise?: boolean;
    isProgressAward?: boolean;
    achievementCard?: any;
    isVisibleToStudent?: boolean;
  }) => {
    const now = new Date().toISOString();
    const id = `srw_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const record = {
      id,
      studentId: rw.studentId,
      issuerId: rw.issuerId,
      issuerRole: rw.issuerRole,
      issuerName: rw.issuerName,
      evaluationId: rw.evaluationId || null,
      submissionId: rw.submissionId || null,
      rewardItemId: rw.rewardItemId,
      rewardName: rw.rewardName,
      categoryKey: rw.categoryKey,
      iconKey: rw.iconKey,
      subjectName: rw.subjectName || null,
      reason: rw.reason || null,
      message: rw.message || '',
      bonusPoints: Number(rw.bonusPoints || 0),
      isSurprise: Boolean(rw.isSurprise),
      isProgressAward: Boolean(rw.isProgressAward),
      achievementCard: rw.achievementCard || null,
      isVisibleToStudent: rw.isVisibleToStudent !== false,
      seenByStudent: false,
      createdAt: now
    };
    if (!isDbConfigured()) {
      memStudentRewards.unshift(record);
      return record;
    }
    const sql = getSql();
    await sql`
      INSERT INTO elearning_student_rewards (
        id, student_id, issuer_id, issuer_role, issuer_name, evaluation_id, submission_id,
        reward_item_id, reward_name, category_key, icon_key, subject_name, reason, message,
        bonus_points, is_surprise, is_progress_award, achievement_card_json,
        is_visible_to_student, seen_by_student, created_at
      ) VALUES (
        ${id}, ${record.studentId}, ${record.issuerId}, ${record.issuerRole}, ${record.issuerName},
        ${record.evaluationId}, ${record.submissionId}, ${record.rewardItemId}, ${record.rewardName},
        ${record.categoryKey}, ${record.iconKey}, ${record.subjectName}, ${record.reason},
        ${record.message}, ${record.bonusPoints}, ${record.isSurprise}, ${record.isProgressAward},
        ${record.achievementCard ? JSON.stringify(record.achievementCard) : null},
        ${record.isVisibleToStudent}, ${false}, ${now}
      )
    `;
    return record;
  },

  makeEvaluationRewardsVisible: async (evaluationId: string) => {
    if (!isDbConfigured()) {
      memStudentRewards.forEach((r) => {
        if (r.evaluationId === evaluationId) r.isVisibleToStudent = true;
      });
      return;
    }
    const sql = getSql();
    await sql`UPDATE elearning_student_rewards SET is_visible_to_student = true WHERE evaluation_id = ${evaluationId}`;
  },

  listRewardsForStudent: async (studentId: string, visibleOnly = true): Promise<any[]> => {
    if (!isDbConfigured()) {
      return memStudentRewards.filter((r) => r.studentId === studentId && (!visibleOnly || r.isVisibleToStudent));
    }
    const sql = getSql();
    const rows = visibleOnly
      ? await sql`SELECT * FROM elearning_student_rewards WHERE student_id = ${studentId} AND is_visible_to_student = true ORDER BY created_at DESC`
      : await sql`SELECT * FROM elearning_student_rewards WHERE student_id = ${studentId} ORDER BY created_at DESC`;
    return rows.map((r: any) => ({
      id: r.id,
      studentId: r.student_id,
      issuerId: r.issuer_id,
      issuerRole: r.issuer_role,
      issuerName: r.issuer_name,
      evaluationId: r.evaluation_id,
      submissionId: r.submission_id,
      rewardItemId: r.reward_item_id,
      rewardName: r.reward_name,
      categoryKey: r.category_key,
      iconKey: r.icon_key,
      subjectName: r.subject_name,
      reason: r.reason,
      message: r.message,
      bonusPoints: Number(r.bonus_points || 0),
      isSurprise: Boolean(r.is_surprise),
      isProgressAward: Boolean(r.is_progress_award),
      achievementCard: safeParse(r.achievement_card_json, null),
      isVisibleToStudent: Boolean(r.is_visible_to_student),
      seenByStudent: Boolean(r.seen_by_student),
      createdAt: r.created_at
    }));
  },

  markRewardSeen: async (rewardId: string, studentId: string) => {
    if (!isDbConfigured()) {
      const found = memStudentRewards.find((r) => r.id === rewardId && r.studentId === studentId);
      if (found) found.seenByStudent = true;
      return;
    }
    const sql = getSql();
    await sql`UPDATE elearning_student_rewards SET seen_by_student = true WHERE id = ${rewardId} AND student_id = ${studentId}`;
  },

  // ── Independent Email Queue ──
  enqueueNotification: async (n: {
    recipientUserId: string;
    recipientEmail: string;
    studentId: string;
    evaluationId?: string;
    rewardId?: string;
    notificationType: string;
    subject: string;
    bodyHtml: string;
    dedupeKey: string;
  }) => {
    const now = new Date().toISOString();
    const id = `nq_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    if (!isDbConfigured()) {
      if (memQueue.some((q) => q.dedupeKey === n.dedupeKey)) return null;
      const rec = { id, ...n, status: 'pending', retryCount: 0, errorMessage: null, sentAt: null, createdAt: now, updatedAt: now };
      memQueue.unshift(rec);
      return rec;
    }
    const sql = getSql();
    const existing = await sql`SELECT id FROM elearning_notification_queue WHERE dedupe_key = ${n.dedupeKey} LIMIT 1`;
    if (existing.length > 0) return null;
    await sql`
      INSERT INTO elearning_notification_queue (
        id, recipient_user_id, recipient_email, student_id, evaluation_id, reward_id,
        notification_type, subject, body_html, status, retry_count, dedupe_key, created_at, updated_at
      ) VALUES (
        ${id}, ${n.recipientUserId}, ${n.recipientEmail}, ${n.studentId},
        ${n.evaluationId || null}, ${n.rewardId || null}, ${n.notificationType},
        ${n.subject}, ${n.bodyHtml}, 'pending', 0, ${n.dedupeKey}, ${now}, ${now}
      )
    `;
    return { id, ...n, status: 'pending', retryCount: 0, createdAt: now };
  },

  updateNotificationStatus: async (id: string, status: 'sent' | 'failed', errorMessage?: string) => {
    const now = new Date().toISOString();
    if (!isDbConfigured()) {
      const q = memQueue.find((x) => x.id === id);
      if (q) {
        q.status = status;
        q.errorMessage = errorMessage || null;
        if (status === 'sent') q.sentAt = now;
        else q.retryCount = Number(q.retryCount || 0) + 1;
        q.updatedAt = now;
      }
      return q;
    }
    const sql = getSql();
    if (status === 'sent') {
      await sql`
        UPDATE elearning_notification_queue
        SET status = 'sent', sent_at = ${now}, error_message = NULL, updated_at = ${now}
        WHERE id = ${id}
      `;
    } else {
      await sql`
        UPDATE elearning_notification_queue
        SET status = 'failed', retry_count = retry_count + 1, error_message = ${errorMessage || 'SMTP failure'}, updated_at = ${now}
        WHERE id = ${id}
      `;
    }
    return { id, status, errorMessage };
  },

  getNotificationById: async (id: string) => {
    if (!isDbConfigured()) return memQueue.find((q) => q.id === id) || null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_notification_queue WHERE id = ${id} LIMIT 1`;
    if (rows.length === 0) return null;
    const r = rows[0];
    return {
      id: r.id,
      recipientUserId: r.recipient_user_id,
      recipientEmail: r.recipient_email,
      studentId: r.student_id,
      evaluationId: r.evaluation_id,
      rewardId: r.reward_id,
      notificationType: r.notification_type,
      subject: r.subject,
      bodyHtml: r.body_html,
      status: r.status,
      retryCount: Number(r.retry_count || 0),
      errorMessage: r.error_message,
      sentAt: r.sent_at,
      createdAt: r.created_at
    };
  },

  listNotificationQueue: async (limit = 60) => {
    if (!isDbConfigured()) return memQueue.slice(0, limit);
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_notification_queue ORDER BY created_at DESC LIMIT ${limit}`;
    return rows.map((r: any) => ({
      id: r.id,
      recipientUserId: r.recipient_user_id,
      recipientEmail: r.recipient_email,
      studentId: r.student_id,
      evaluationId: r.evaluation_id,
      rewardId: r.reward_id,
      notificationType: r.notification_type,
      subject: r.subject,
      status: r.status,
      retryCount: Number(r.retry_count || 0),
      errorMessage: r.error_message,
      sentAt: r.sent_at,
      createdAt: r.created_at
    }));
  }
};
