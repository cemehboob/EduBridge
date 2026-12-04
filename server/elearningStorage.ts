import crypto from 'crypto';
import { getSql, isDbConfigured } from './db';

function safeParse<T>(raw: any, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw !== 'string') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const ELearningStorage = {
  // --- Audit Trail ---
  logAudit: async (entry: {
    actingUserId: string;
    actingRole: string;
    action: string;
    entityType: string;
    entityId: string;
    details?: any;
  }): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const id = `elaud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_audit_logs (id, acting_user_id, acting_role, action, entity_type, entity_id, details_json, created_at)
      VALUES (${id}, ${entry.actingUserId}, ${entry.actingRole}, ${entry.action}, ${entry.entityType}, ${entry.entityId}, ${JSON.stringify(entry.details || {})}, ${now})
    `;
  },

  getAuditLogs: async (filter?: { actorId?: string; entityType?: string; limit?: number }): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    let whereFrag = sql`WHERE 1=1`;
    if (filter?.actorId) whereFrag = sql`${whereFrag} AND acting_user_id = ${filter.actorId}`;
    if (filter?.entityType) whereFrag = sql`${whereFrag} AND entity_type = ${filter.entityType}`;
    const lim = Math.max(1, Math.min(300, Number(filter?.limit || 100)));
    const rows = await sql`SELECT * FROM elearning_audit_logs ${whereFrag} ORDER BY created_at DESC LIMIT ${lim}`;
    return rows.map((r: any) => ({
      id: r.id,
      actingUserId: r.acting_user_id,
      actingRole: r.acting_role,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      details: safeParse(r.details_json, {}),
      createdAt: r.created_at
    }));
  },

  // --- Groups & Enrollment ---
  createGroup: async (g: {
    id?: string;
    name: string;
    code: string;
    description?: string;
    subject: string;
    ownerId: string;
    ownerRole: string;
    startDate?: string;
    endDate?: string;
  }): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const cleanCode = g.code.trim().toUpperCase();
    const dup = await sql`SELECT id FROM elearning_groups WHERE UPPER(code) = ${cleanCode} LIMIT 1`;
    if (dup.length > 0) {
      throw new Error(`Group code "${cleanCode}" is already in use.`);
    }
    const id = g.id || `GRP-${Math.floor(10000 + Math.random() * 90000)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_groups (id, name, code, description, subject, owner_id, owner_role, status, start_date, end_date, created_at, updated_at)
      VALUES (${id}, ${g.name.trim()}, ${cleanCode}, ${g.description || ''}, ${g.subject.trim()}, ${g.ownerId}, ${g.ownerRole}, 'active', ${g.startDate || null}, ${g.endDate || null}, ${now}, ${now})
    `;
    return ELearningStorage.getGroupById(id);
  },

  getGroupById: async (id: string): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_groups WHERE id = ${id} LIMIT 1`;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      name: r.name,
      code: r.code,
      description: r.description,
      subject: r.subject,
      ownerId: r.owner_id,
      ownerRole: r.owner_role,
      status: r.status,
      startDate: r.start_date,
      endDate: r.end_date,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  },

  getGroupByCode: async (code: string): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_groups WHERE UPPER(code) = ${code.trim().toUpperCase()} LIMIT 1`;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      name: r.name,
      code: r.code,
      description: r.description,
      subject: r.subject,
      ownerId: r.owner_id,
      ownerRole: r.owner_role,
      status: r.status,
      startDate: r.start_date,
      endDate: r.end_date,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  },

  listGroupsForActor: async (actorId: string, actorRole: string): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    let rows: any[] = [];
    if (actorRole === 'admin') {
      rows = await sql`
        SELECT g.* FROM elearning_groups g
        INNER JOIN users u ON u.id = g.owner_id
        WHERE LOWER(COALESCE(u.status, 'active')) = 'active'
        ORDER BY g.created_at DESC
      `;
    } else if (actorRole === 'student') {
      rows = await sql`
        SELECT g.* FROM elearning_groups g
        INNER JOIN users u ON u.id = g.owner_id
        INNER JOIN elearning_group_members m ON m.group_id = g.id
        WHERE m.student_id = ${actorId} AND m.status = 'active'
          AND LOWER(COALESCE(u.status, 'active')) = 'active'
        ORDER BY g.created_at DESC
      `;
    } else {
      rows = await sql`
        SELECT g.* FROM elearning_groups g
        INNER JOIN users u ON u.id = g.owner_id
        WHERE g.owner_id = ${actorId}
          AND LOWER(COALESCE(u.status, 'active')) = 'active'
        ORDER BY g.created_at DESC
      `;
    }
    const result: any[] = [];
    for (const r of rows) {
      const members = await ELearningStorage.getGroupMembers(r.id);
      const requests = actorRole === 'student' ? [] : await ELearningStorage.getJoinRequests(r.id);
      result.push({
        id: r.id,
        name: r.name,
        code: r.code,
        description: r.description,
        subject: r.subject,
        ownerId: r.owner_id,
        ownerRole: r.owner_role,
        status: r.status,
        startDate: r.start_date,
        endDate: r.end_date,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        members,
        pendingRequests: requests.filter((jr: any) => jr.status === 'pending')
      });
    }
    return result;
  },

  getGroupMembers: async (groupId: string): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    const rows = await sql`
      SELECT m.*, u.name AS student_name, u.email AS student_email, u.username AS student_username
      FROM elearning_group_members m
      INNER JOIN users u ON u.id = m.student_id
      WHERE m.group_id = ${groupId}
        AND LOWER(COALESCE(u.status, 'active')) = 'active'
      ORDER BY m.joined_at DESC
    `;
    return rows.map((r: any) => ({
      id: r.id,
      groupId: r.group_id,
      studentId: r.student_id,
      studentName: r.student_name || r.student_id,
      studentEmail: r.student_email || '',
      studentUsername: r.student_username || '',
      status: r.status,
      joinedAt: r.joined_at,
      removedAt: r.removed_at
    }));
  },

  addMemberToGroup: async (groupId: string, studentId: string): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const id = `elmem_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_group_members (id, group_id, student_id, status, joined_at, removed_at)
      VALUES (${id}, ${groupId}, ${studentId}, 'active', ${now}, NULL)
      ON CONFLICT (group_id, student_id) DO UPDATE SET
        status = 'active',
        joined_at = EXCLUDED.joined_at,
        removed_at = NULL
    `;
  },

  removeMemberFromGroup: async (groupId: string, studentId: string): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const now = new Date().toISOString();
    await sql`
      UPDATE elearning_group_members
      SET status = 'removed', removed_at = ${now}
      WHERE group_id = ${groupId} AND student_id = ${studentId}
    `;
  },

  createJoinRequest: async (groupId: string, studentId: string): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const existingMember = await sql`
      SELECT id FROM elearning_group_members
      WHERE group_id = ${groupId} AND student_id = ${studentId} AND status = 'active' LIMIT 1
    `;
    if (existingMember.length > 0) {
      throw new Error('You are already an active member of this group.');
    }
    const existingReq = await sql`
      SELECT id FROM elearning_group_join_requests
      WHERE group_id = ${groupId} AND student_id = ${studentId} AND status = 'pending' LIMIT 1
    `;
    if (existingReq.length > 0) {
      throw new Error('A pending enrollment request already exists for this group.');
    }
    const id = `eljr_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_group_join_requests (id, group_id, student_id, status, created_at)
      VALUES (${id}, ${groupId}, ${studentId}, 'pending', ${now})
    `;
    return { id, groupId, studentId, status: 'pending', createdAt: now };
  },

  getJoinRequests: async (groupId: string): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    const rows = await sql`
      SELECT r.*, u.name AS student_name, u.email AS student_email
      FROM elearning_group_join_requests r
      INNER JOIN users u ON u.id = r.student_id
      WHERE r.group_id = ${groupId}
        AND LOWER(COALESCE(u.status, 'active')) = 'active'
      ORDER BY r.created_at DESC
    `;
    return rows.map((r: any) => ({
      id: r.id,
      groupId: r.group_id,
      studentId: r.student_id,
      studentName: r.student_name || r.student_id,
      studentEmail: r.student_email || '',
      status: r.status,
      reviewedBy: r.reviewed_by,
      reviewedAt: r.reviewed_at,
      createdAt: r.created_at
    }));
  },

  reviewJoinRequest: async (requestId: string, decision: 'approved' | 'rejected', reviewerId: string): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_group_join_requests WHERE id = ${requestId} LIMIT 1`;
    if (!rows.length) throw new Error('Join request not found.');
    const jr = rows[0];
    const now = new Date().toISOString();
    await sql`
      UPDATE elearning_group_join_requests
      SET status = ${decision}, reviewed_by = ${reviewerId}, reviewed_at = ${now}
      WHERE id = ${requestId}
    `;
    if (decision === 'approved') {
      await ELearningStorage.addMemberToGroup(jr.group_id, jr.student_id);
    }
    return { id: requestId, groupId: jr.group_id, studentId: jr.student_id, status: decision };
  },

  // --- Assessments & Immutable Versioning ---
  createAssessmentWithVersion: async (data: {
    title: string;
    description?: string;
    subject: string;
    topic?: string;
    gradeLevel?: string;
    difficulty?: string;
    category?: string;
    ownerId: string;
    ownerRole: string;
    sourceAssessmentId?: string;
    status?: string;
    settings?: any;
    questions: any[];
    markingScheme?: any;
    instructions?: string;
    durationMinutes?: number;
    additionalTimePercent?: number;
    maxMarks?: number;
    passingPercentage?: number;
  }): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const id = `ASM-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const verId = `ASMV-${id}-1`;
    const now = new Date().toISOString();
    const totalMax =
      data.maxMarks ??
      data.questions.reduce((acc, q) => acc + Number(q.marks ?? 1), 0);

    await sql`
      INSERT INTO elearning_assessments (
        id, title, description, subject, topic, grade_level, difficulty, category,
        owner_id, owner_role, current_version, source_assessment_id, status, settings_json, created_at, updated_at
      )
      VALUES (
        ${id}, ${data.title.trim()}, ${data.description || ''}, ${data.subject.trim()},
        ${data.topic || ''}, ${data.gradeLevel || ''}, ${data.difficulty || 'Intermediate'},
        ${data.category || 'sample_test'}, ${data.ownerId}, ${data.ownerRole}, 1,
        ${data.sourceAssessmentId || null}, ${data.status || 'draft'}, ${JSON.stringify(data.settings || {})}, ${now}, ${now}
      )
    `;

    await sql`
      INSERT INTO elearning_assessment_versions (
        id, assessment_id, version_number, questions_snapshot_json, marking_scheme_json,
        instructions, duration_minutes, additional_time_percent, max_marks, passing_percentage, created_by, created_at
      )
      VALUES (
        ${verId}, ${id}, 1, ${JSON.stringify(data.questions || [])}, ${JSON.stringify(data.markingScheme || {})},
        ${data.instructions || ''}, ${Number(data.durationMinutes || 30)},
        ${Math.max(0, Math.min(100, Number(data.additionalTimePercent ?? 0)))},
        ${Number(totalMax || 10)},
        ${Number(data.passingPercentage || 60)}, ${data.ownerId}, ${now}
      )
    `;

    return ELearningStorage.getAssessmentWithVersion(id, 1);
  },

  createAssessmentRevision: async (
    assessmentId: string,
    actorId: string,
    updates: {
      title?: string;
      description?: string;
      subject?: string;
      topic?: string;
      gradeLevel?: string;
      difficulty?: string;
      category?: string;
      status?: string;
      settings?: any;
      questions: any[];
      markingScheme?: any;
      instructions?: string;
      durationMinutes?: number;
      additionalTimePercent?: number;
      maxMarks?: number;
      passingPercentage?: number;
    }
  ): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const existing = await sql`SELECT * FROM elearning_assessments WHERE id = ${assessmentId} LIMIT 1`;
    if (!existing.length) throw new Error('Assessment not found.');
    const cur = existing[0];
    const nextVer = Number(cur.current_version || 1) + 1;
    const verId = `ASMV-${assessmentId}-${nextVer}`;
    const now = new Date().toISOString();
    const totalMax =
      updates.maxMarks ??
      updates.questions.reduce((acc, q) => acc + Number(q.marks ?? 1), 0);

    await sql`
      INSERT INTO elearning_assessment_versions (
        id, assessment_id, version_number, questions_snapshot_json, marking_scheme_json,
        instructions, duration_minutes, additional_time_percent, max_marks, passing_percentage, created_by, created_at
      )
      VALUES (
        ${verId}, ${assessmentId}, ${nextVer}, ${JSON.stringify(updates.questions || [])},
        ${JSON.stringify(updates.markingScheme || {})}, ${updates.instructions || ''},
        ${Number(updates.durationMinutes || 30)},
        ${Math.max(0, Math.min(100, Number(updates.additionalTimePercent ?? 0)))},
        ${Number(totalMax || 10)},
        ${Number(updates.passingPercentage || 60)}, ${actorId}, ${now}
      )
    `;

    await sql`
      UPDATE elearning_assessments
      SET title = ${updates.title || cur.title},
          description = ${updates.description ?? cur.description},
          subject = ${updates.subject ?? cur.subject},
          topic = ${updates.topic ?? cur.topic},
          grade_level = ${updates.gradeLevel ?? cur.grade_level},
          difficulty = ${updates.difficulty ?? cur.difficulty},
          category = ${updates.category ?? cur.category},
          status = ${updates.status || cur.status},
          settings_json = ${updates.settings ? JSON.stringify(updates.settings) : cur.settings_json},
          current_version = ${nextVer},
          updated_at = ${now}
      WHERE id = ${assessmentId}
    `;

    return ELearningStorage.getAssessmentWithVersion(assessmentId, nextVer);
  },

  getAssessmentWithVersion: async (assessmentId: string, versionNumber?: number): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_assessments WHERE id = ${assessmentId} LIMIT 1`;
    if (!rows.length) return null;
    const a = rows[0];
    const ver = versionNumber || Number(a.current_version || 1);
    const vRows = await sql`
      SELECT * FROM elearning_assessment_versions
      WHERE assessment_id = ${assessmentId} AND version_number = ${ver}
      LIMIT 1
    `;
    const v = vRows[0];
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      subject: a.subject,
      topic: a.topic,
      gradeLevel: a.grade_level,
      difficulty: a.difficulty,
      category: a.category,
      ownerId: a.owner_id,
      ownerRole: a.owner_role,
      currentVersion: Number(a.current_version || 1),
      sourceAssessmentId: a.source_assessment_id,
      status: a.status,
      settings: safeParse(a.settings_json, {}),
      createdAt: a.created_at,
      updatedAt: a.updated_at,
      version: v
        ? {
            id: v.id,
            versionNumber: Number(v.version_number),
            questions: safeParse(v.questions_snapshot_json, []),
            markingScheme: safeParse(v.marking_scheme_json, {}),
            instructions: v.instructions,
            durationMinutes: Number(v.duration_minutes || 30),
            additionalTimePercent: Number(v.additional_time_percent ?? 0),
            maxMarks: Number(v.max_marks || 10),
            passingPercentage: Number(v.passing_percentage || 60),
            createdBy: v.created_by,
            createdAt: v.created_at
          }
        : null
    };
  },

  listAssessmentsForOwner: async (ownerId: string, actorRole: string): Promise<{ owned: any[]; sharedWithMe: any[] }> => {
    if (!isDbConfigured()) return { owned: [], sharedWithMe: [] };
    const sql = getSql();
    const ownedRows =
      actorRole === 'admin'
        ? await sql`SELECT id FROM elearning_assessments ORDER BY updated_at DESC`
        : await sql`SELECT id FROM elearning_assessments WHERE owner_id = ${ownerId} ORDER BY updated_at DESC`;
    const owned: any[] = [];
    for (const r of ownedRows) {
      const full = await ELearningStorage.getAssessmentWithVersion(r.id);
      if (full) {
        const shares = await ELearningStorage.getSharesForAssessment(r.id);
        owned.push({ ...full, shares });
      }
    }

    const shareRows = await sql`
      SELECT s.*, a.title AS assess_title, u.name AS owner_name
      FROM elearning_assessment_shares s
      INNER JOIN elearning_assessments a ON a.id = s.assessment_id
      INNER JOIN users u ON u.id = s.owner_id
      WHERE s.shared_with_teacher_id = ${ownerId} AND s.status = 'active'
        AND LOWER(COALESCE(u.status, 'active')) = 'active'
      ORDER BY s.created_at DESC
    `;
    const sharedWithMe: any[] = [];
    for (const s of shareRows) {
      const full = await ELearningStorage.getAssessmentWithVersion(s.assessment_id);
      if (full) {
        sharedWithMe.push({
          ...full,
          shareId: s.id,
          sharePermission: s.permission,
          sharedByName: s.owner_name || s.owner_id
        });
      }
    }

    return { owned, sharedWithMe };
  },

  // --- Teacher-to-Teacher Sharing ---
  shareAssessment: async (data: {
    assessmentId: string;
    ownerId: string;
    sharedWithTeacherId: string;
    permission: 'view_only' | 'copy_use' | 'copy_modify';
  }): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const id = `elsh_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_assessment_shares (id, assessment_id, owner_id, shared_with_teacher_id, permission, status, created_at, revoked_at)
      VALUES (${id}, ${data.assessmentId}, ${data.ownerId}, ${data.sharedWithTeacherId}, ${data.permission}, 'active', ${now}, NULL)
      ON CONFLICT (assessment_id, shared_with_teacher_id) DO UPDATE SET
        permission = EXCLUDED.permission,
        status = 'active',
        revoked_at = NULL
    `;
    return { id, ...data, status: 'active', createdAt: now };
  },

  revokeAssessmentShare: async (assessmentId: string, sharedWithTeacherId: string): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const now = new Date().toISOString();
    await sql`
      UPDATE elearning_assessment_shares
      SET status = 'revoked', revoked_at = ${now}
      WHERE assessment_id = ${assessmentId} AND shared_with_teacher_id = ${sharedWithTeacherId}
    `;
  },

  getSharesForAssessment: async (assessmentId: string): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    const rows = await sql`
      SELECT s.*, u.name AS teacher_name, u.email AS teacher_email
      FROM elearning_assessment_shares s
      LEFT JOIN users u ON u.id = s.shared_with_teacher_id
      WHERE s.assessment_id = ${assessmentId}
      ORDER BY s.created_at DESC
    `;
    return rows.map((r: any) => ({
      id: r.id,
      assessmentId: r.assessment_id,
      ownerId: r.owner_id,
      sharedWithTeacherId: r.shared_with_teacher_id,
      teacherName: r.teacher_name || r.shared_with_teacher_id,
      teacherEmail: r.teacher_email || '',
      permission: r.permission,
      status: r.status,
      createdAt: r.created_at,
      revokedAt: r.revoked_at
    }));
  },

  // --- Tasks (Independent Lifecycle) ---
  createTask: async (t: {
    assessmentId: string;
    assessmentVersion: number;
    ownerId: string;
    ownerRole: string;
    groupId?: string | null;
    title: string;
    description?: string;
    taskSource?: 'teacher' | 'parent' | 'student_self';
    publicationStatus?: 'draft' | 'published';
    startAt?: string;
    deadlineAt?: string;
    maxAttempts?: number;
    resultPolicy?: string;
    copiedFromTaskId?: string;
    studentIds?: string[];
  }): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const id = `TSK-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    const pubStatus = t.publicationStatus || 'draft';
    const lifeStatus = pubStatus === 'published' ? 'assigned' : 'draft';
    const publishedAt = pubStatus === 'published' ? now : null;

    await sql`
      INSERT INTO elearning_tasks (
        id, assessment_id, assessment_version, owner_id, owner_role, group_id,
        title, description, task_source, publication_status, lifecycle_status,
        start_at, published_at, deadline_at, max_attempts, result_policy,
        copied_from_task_id, created_at, updated_at
      )
      VALUES (
        ${id}, ${t.assessmentId}, ${t.assessmentVersion}, ${t.ownerId}, ${t.ownerRole},
        ${t.groupId || null}, ${t.title.trim()}, ${t.description || ''},
        ${t.taskSource || (t.ownerRole === 'parent' ? 'parent' : t.ownerRole === 'student' ? 'student_self' : 'teacher')},
        ${pubStatus}, ${lifeStatus}, ${t.startAt || now}, ${publishedAt},
        ${t.deadlineAt || null}, ${Math.max(1, Number(t.maxAttempts || 1))},
        ${t.resultPolicy || 'manual_publish'}, ${t.copiedFromTaskId || null}, ${now}, ${now}
      )
    `;

    // Assign explicit studentIds or all active group members
    const targetStudents = new Set<string>(t.studentIds || []);
    if (t.groupId && targetStudents.size === 0) {
      const members = await ELearningStorage.getGroupMembers(t.groupId);
      for (const m of members) {
        if (m.status === 'active') targetStudents.add(m.studentId);
      }
    }
    for (const sid of targetStudents) {
      const aid = `elta_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      await sql`
        INSERT INTO elearning_task_assignments (id, task_id, student_id, assigned_at, status)
        VALUES (${aid}, ${id}, ${sid}, ${now}, 'assigned')
        ON CONFLICT (task_id, student_id) DO NOTHING
      `;
    }

    return ELearningStorage.getTaskById(id);
  },

  getTaskById: async (taskId: string): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`
      SELECT t.*, u.name AS owner_name, u.status AS owner_status, g.name AS group_name, a.subject AS assessment_subject, a.category AS assessment_category
      FROM elearning_tasks t
      LEFT JOIN users u ON u.id = t.owner_id
      LEFT JOIN elearning_groups g ON g.id = t.group_id
      LEFT JOIN elearning_assessments a ON a.id = t.assessment_id
      WHERE t.id = ${taskId}
      LIMIT 1
    `;
    if (!rows.length) return null;
    const r = rows[0];
    if (r.owner_status && String(r.owner_status).toLowerCase() !== 'active') return null;
    const nowIso = new Date().toISOString();
    let lifecycleStatus = r.lifecycle_status;
    if (r.publication_status === 'published' && r.deadline_at && nowIso > r.deadline_at && !['completed', 'expired', 'archived'].includes(lifecycleStatus)) {
      lifecycleStatus = 'expired';
      await sql`UPDATE elearning_tasks SET lifecycle_status = 'expired', updated_at = ${nowIso} WHERE id = ${taskId}`;
    }
    const assignRows = await sql`
      SELECT ta.student_id
      FROM elearning_task_assignments ta
      INNER JOIN users u ON u.id = ta.student_id
      WHERE ta.task_id = ${taskId}
        AND LOWER(COALESCE(u.status, 'active')) = 'active'
    `;
    const extRows = await sql`SELECT * FROM elearning_deadline_extensions WHERE task_id = ${taskId} ORDER BY created_at DESC`;
    return {
      id: r.id,
      assessmentId: r.assessment_id,
      assessmentVersion: Number(r.assessment_version || 1),
      ownerId: r.owner_id,
      ownerName: r.owner_name || r.owner_id,
      ownerRole: r.owner_role,
      groupId: r.group_id,
      groupName: r.group_name || null,
      assessmentSubject: r.assessment_subject || '',
      assessmentCategory: r.assessment_category || 'sample_test',
      title: r.title,
      description: r.description,
      taskSource: r.task_source,
      publicationStatus: r.publication_status,
      lifecycleStatus,
      startAt: r.start_at,
      publishedAt: r.published_at,
      deadlineAt: r.deadline_at,
      maxAttempts: Number(r.max_attempts || 1),
      resultPolicy: r.result_policy,
      copiedFromTaskId: r.copied_from_task_id,
      assignedStudentIds: assignRows.map((ar: any) => ar.student_id),
      deadlineExtensions: extRows.map((er: any) => ({
        id: er.id,
        previousDeadline: er.previous_deadline,
        newDeadline: er.new_deadline,
        reason: er.reason,
        actingUserId: er.acting_user_id,
        createdAt: er.created_at
      })),
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  },

  listDashboardTasksForActor: async (params: {
    actorId: string;
    actorRole: string;
    linkedStudentIds?: string[];
    statusFilter?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: any[]; total: number; page: number; pageSize: number; totalPages: number }> => {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.max(1, Math.min(50, Number(params.pageSize || 5)));
    if (!isDbConfigured()) return { items: [], total: 0, page, pageSize, totalPages: 1 };
    const sql = getSql();

    let taskRows: any[] = [];
    if (params.actorRole === 'admin') {
      taskRows = await sql`
        SELECT t.id FROM elearning_tasks t
        INNER JOIN users u ON u.id = t.owner_id
        WHERE LOWER(COALESCE(u.status, 'active')) = 'active'
        ORDER BY COALESCE(t.published_at, t.created_at) DESC
      `;
    } else if (params.actorRole === 'student') {
      taskRows = await sql`
        SELECT DISTINCT t.id, COALESCE(t.published_at, t.created_at) AS sort_ts
        FROM elearning_tasks t
        INNER JOIN users u ON u.id = t.owner_id
        LEFT JOIN elearning_task_assignments ta ON ta.task_id = t.id AND ta.student_id = ${params.actorId}
        WHERE LOWER(COALESCE(u.status, 'active')) = 'active'
          AND ((t.publication_status = 'published' AND ta.student_id = ${params.actorId})
           OR (t.owner_id = ${params.actorId} AND t.task_source = 'student_self'))
        ORDER BY sort_ts DESC
      `;
    } else if (params.actorRole === 'parent') {
      const kids = params.linkedStudentIds || [];
      const activeKids: string[] = [];
      for (const kid of kids) {
        const kr = await sql`SELECT id FROM users WHERE id = ${kid} AND LOWER(COALESCE(status, 'active')) = 'active' LIMIT 1`;
        if (kr.length > 0) activeKids.push(kid);
      }
      if (activeKids.length > 0) {
        let orKids = sql`ta.student_id = ${activeKids[0]}`;
        for (let i = 1; i < activeKids.length; i++) orKids = sql`${orKids} OR ta.student_id = ${activeKids[i]}`;
        taskRows = await sql`
          SELECT DISTINCT t.id, COALESCE(t.published_at, t.created_at) AS sort_ts
          FROM elearning_tasks t
          INNER JOIN users u ON u.id = t.owner_id
          LEFT JOIN elearning_task_assignments ta ON ta.task_id = t.id
          WHERE LOWER(COALESCE(u.status, 'active')) = 'active'
            AND (t.owner_id = ${params.actorId}
             OR (t.publication_status = 'published' AND (${orKids})))
          ORDER BY sort_ts DESC
        `;
      } else {
        taskRows = await sql`
          SELECT t.id FROM elearning_tasks t
          INNER JOIN users u ON u.id = t.owner_id
          WHERE t.owner_id = ${params.actorId} AND LOWER(COALESCE(u.status, 'active')) = 'active'
          ORDER BY COALESCE(t.published_at, t.created_at) DESC
        `;
      }
    } else {
      // Teacher
      taskRows = await sql`
        SELECT t.id FROM elearning_tasks t
        INNER JOIN users u ON u.id = t.owner_id
        WHERE t.owner_id = ${params.actorId} AND LOWER(COALESCE(u.status, 'active')) = 'active'
        ORDER BY COALESCE(t.published_at, t.created_at) DESC
      `;
    }

    const hydrated: any[] = [];
    for (const tr of taskRows) {
      const t = await ELearningStorage.getTaskById(tr.id);
      if (!t) continue;

      // Attach submission status for student or linked kids
      let submissionStatus = 'pending';
      let resultStatus = 'unpublished';
      let mySubmissions: any[] = [];
      if (params.actorRole === 'student') {
        mySubmissions = await ELearningStorage.listSubmissionsForTask(t.id, params.actorId);
        if (mySubmissions.length > 0) {
          const latest = mySubmissions[0];
          submissionStatus = 'submitted';
          resultStatus = latest.resultPublished ? 'result_published' : latest.evaluationStatus === 'evaluated' ? 'evaluated' : 'under_review';
        } else if (t.lifecycleStatus === 'expired') {
          submissionStatus = 'expired';
        }
      } else {
        mySubmissions = await ELearningStorage.listSubmissionsForTask(t.id);
        if (mySubmissions.some((s) => s.resultPublished)) resultStatus = 'result_published';
        else if (mySubmissions.some((s) => s.evaluationStatus === 'evaluated')) resultStatus = 'evaluated';
        else if (mySubmissions.length > 0) {
          submissionStatus = 'submitted';
          resultStatus = 'under_review';
        }
      }

      hydrated.push({
        ...t,
        submissionStatus,
        resultStatus,
        submissionsCount: mySubmissions.length,
        latestSubmission: mySubmissions[0] || null
      });
    }

    const sf = (params.statusFilter || 'all').toLowerCase();
    const filtered = hydrated.filter((item) => {
      if (sf === 'all') return true;
      if (sf === 'pending') return item.submissionStatus === 'pending' && item.lifecycleStatus !== 'expired';
      if (sf === 'in_progress') return item.lifecycleStatus === 'in_progress';
      if (sf === 'submitted') return item.submissionStatus === 'submitted';
      if (sf === 'under_review') return item.resultStatus === 'under_review';
      if (sf === 'completed') return item.resultStatus === 'result_published' || item.lifecycleStatus === 'completed';
      if (sf === 'expired') return item.lifecycleStatus === 'expired';
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const items = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    return { items, total, page: safePage, pageSize, totalPages };
  },

  publishTask: async (taskId: string): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const now = new Date().toISOString();
    await sql`
      UPDATE elearning_tasks
      SET publication_status = 'published',
          lifecycle_status = 'published',
          published_at = ${now},
          updated_at = ${now}
      WHERE id = ${taskId}
    `;
    return ELearningStorage.getTaskById(taskId);
  },

  extendTaskDeadline: async (taskId: string, newDeadline: string, reason: string, actingUserId: string): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const cur = await ELearningStorage.getTaskById(taskId);
    if (!cur) throw new Error('Task not found.');
    const nextTs = new Date(newDeadline).getTime();
    if (Number.isNaN(nextTs)) throw new Error('Invalid extended deadline date.');
    if (cur.deadlineAt) {
      const prevTs = new Date(cur.deadlineAt).getTime();
      if (!Number.isNaN(prevTs) && nextTs < prevTs) {
        throw new Error('Extended deadline cannot be earlier than the current task due date.');
      }
    }
    const extId = `elext_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_deadline_extensions (id, task_id, previous_deadline, new_deadline, reason, acting_user_id, created_at)
      VALUES (${extId}, ${taskId}, ${cur.deadlineAt || null}, ${newDeadline}, ${reason.trim()}, ${actingUserId}, ${now})
    `;
    const nextLife = cur.publicationStatus === 'published' ? 'assigned' : cur.lifecycleStatus;
    await sql`
      UPDATE elearning_tasks
      SET deadline_at = ${newDeadline}, lifecycle_status = ${nextLife}, updated_at = ${now}
      WHERE id = ${taskId}
    `;
    return ELearningStorage.getTaskById(taskId);
  },

  assignStudentToExistingTask: async (taskId: string, studentId: string): Promise<void> => {
    if (!isDbConfigured()) return;
    const sql = getSql();
    const id = `elta_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_task_assignments (id, task_id, student_id, assigned_at, status)
      VALUES (${id}, ${taskId}, ${studentId}, ${now}, 'assigned')
      ON CONFLICT (task_id, student_id) DO NOTHING
    `;
  },

  // --- Submissions & Evaluations ---
  createSubmission: async (sub: {
    taskId: string;
    assessmentId: string;
    assessmentVersion: number;
    studentId: string;
    answers: any[];
    marksObtained: number;
    maxMarks: number;
    percentage: number;
    evaluationStatus: string;
  }): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const existing = await sql`
      SELECT COUNT(*) AS cnt FROM elearning_submissions
      WHERE task_id = ${sub.taskId} AND student_id = ${sub.studentId}
    `;
    const attemptNumber = Number(existing[0]?.cnt || 0) + 1;
    const id = `SUB-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_submissions (
        id, task_id, assessment_id, assessment_version, student_id, attempt_number,
        answers_snapshot_json, marks_obtained, max_marks, percentage,
        evaluation_status, result_published, submitted_at
      )
      VALUES (
        ${id}, ${sub.taskId}, ${sub.assessmentId}, ${sub.assessmentVersion}, ${sub.studentId}, ${attemptNumber},
        ${JSON.stringify(sub.answers || [])}, ${sub.marksObtained}, ${sub.maxMarks}, ${sub.percentage},
        ${sub.evaluationStatus}, 0, ${now}
      )
    `;
    return ELearningStorage.getSubmissionById(id);
  },

  getSubmissionById: async (id: string): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`
      SELECT s.*, u.name AS student_name, u.email AS student_email, t.title AS task_title, t.owner_id AS task_owner_id, t.group_id
      FROM elearning_submissions s
      LEFT JOIN users u ON u.id = s.student_id
      LEFT JOIN elearning_tasks t ON t.id = s.task_id
      WHERE s.id = ${id} LIMIT 1
    `;
    if (!rows.length) return null;
    const r = rows[0];
    const hist = await sql`SELECT * FROM elearning_evaluation_history WHERE submission_id = ${id} ORDER BY created_at DESC`;
    let sessionMeta: any = null;
    try {
      const sesRows = await sql`SELECT * FROM elearning_task_sessions WHERE submission_id = ${id} LIMIT 1`;
      if (sesRows.length > 0) {
        const sr = sesRows[0];
        sessionMeta = {
          sessionId: sr.id,
          startedAt: sr.started_at,
          durationMinutes: Number(sr.duration_minutes || 30),
          mainExpiresAt: sr.main_expires_at,
          graceExpiresAt: sr.grace_expires_at,
          allowWindowSwitch: Boolean(sr.allow_window_switch),
          maxWindowSwitches: sr.max_window_switches !== null && sr.max_window_switches !== undefined ? Number(sr.max_window_switches) : null,
          switchCount: Number(sr.switch_count || 0),
          switchEvents: safeParse(sr.switch_events_json, []),
          lastSavedAt: sr.last_saved_at || null,
          submittedAt: sr.submitted_at || r.submitted_at,
          submissionReason: sr.submission_reason || 'Student Submitted',
          finalStatus: sr.status
        };
      }
    } catch {}
    return {
      id: r.id,
      taskId: r.task_id,
      taskTitle: r.task_title || r.task_id,
      taskOwnerId: r.task_owner_id,
      groupId: r.group_id,
      assessmentId: r.assessment_id,
      assessmentVersion: Number(r.assessment_version || 1),
      studentId: r.student_id,
      studentName: r.student_name || r.student_id,
      studentEmail: r.student_email || '',
      attemptNumber: Number(r.attempt_number || 1),
      answers: safeParse(r.answers_snapshot_json, []),
      marksObtained: Number(r.marks_obtained || 0),
      maxMarks: Number(r.max_marks || 0),
      percentage: Number(r.percentage || 0),
      evaluationStatus: r.evaluation_status,
      evaluatorId: r.evaluator_id,
      overallFeedback: r.overall_feedback,
      resultPublished: Boolean(r.result_published),
      publishedAt: r.published_at,
      submittedAt: r.submitted_at,
      submissionReason: sessionMeta?.submissionReason || 'Student Submitted',
      sessionMeta,
      revisionHistory: hist.map((h: any) => ({
        id: h.id,
        previousMarks: Number(h.previous_marks),
        newMarks: Number(h.new_marks),
        reason: h.reason,
        evaluatorId: h.evaluator_id,
        createdAt: h.created_at
      }))
    };
  },

  listSubmissionsForTask: async (taskId: string, studentId?: string): Promise<any[]> => {
    if (!isDbConfigured()) return [];
    const sql = getSql();
    const rows = studentId
      ? await sql`
          SELECT s.id FROM elearning_submissions s
          INNER JOIN users u ON u.id = s.student_id
          WHERE s.task_id = ${taskId} AND s.student_id = ${studentId}
            AND LOWER(COALESCE(u.status, 'active')) = 'active'
          ORDER BY s.submitted_at DESC
        `
      : await sql`
          SELECT s.id FROM elearning_submissions s
          INNER JOIN users u ON u.id = s.student_id
          WHERE s.task_id = ${taskId}
            AND LOWER(COALESCE(u.status, 'active')) = 'active'
          ORDER BY s.submitted_at DESC
        `;
    const list: any[] = [];
    for (const r of rows) {
      const s = await ELearningStorage.getSubmissionById(r.id);
      if (s) list.push(s);
    }
    return list;
  },

  evaluateSubmission: async (
    submissionId: string,
    evaluatorId: string,
    updates: {
      answers: any[];
      marksObtained: number;
      maxMarks: number;
      overallFeedback?: string;
      publishResult?: boolean;
      revisionReason?: string;
    }
  ): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const cur = await ELearningStorage.getSubmissionById(submissionId);
    if (!cur) throw new Error('Submission not found.');
    const now = new Date().toISOString();
    const pct = updates.maxMarks > 0 ? Math.round((updates.marksObtained / updates.maxMarks) * 100) : 0;

    if (cur.marksObtained !== updates.marksObtained || cur.resultPublished) {
      const hid = `elevh_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      await sql`
        INSERT INTO elearning_evaluation_history (id, submission_id, previous_marks, new_marks, reason, evaluator_id, created_at)
        VALUES (${hid}, ${submissionId}, ${cur.marksObtained}, ${updates.marksObtained}, ${updates.revisionReason || 'Teacher evaluation update'}, ${evaluatorId}, ${now})
      `;
    }

    const nextPublished = updates.publishResult !== undefined ? (updates.publishResult ? 1 : 0) : cur.resultPublished ? 1 : 0;
    const nextEvalStatus = updates.publishResult ? 'result_published' : 'evaluated';

    await sql`
      UPDATE elearning_submissions
      SET answers_snapshot_json = ${JSON.stringify(updates.answers)},
          marks_obtained = ${updates.marksObtained},
          max_marks = ${updates.maxMarks},
          percentage = ${pct},
          evaluation_status = ${nextEvalStatus},
          evaluator_id = ${evaluatorId},
          overall_feedback = ${updates.overallFeedback ?? cur.overallFeedback ?? ''},
          result_published = ${nextPublished},
          published_at = ${updates.publishResult ? now : cur.publishedAt || null}
      WHERE id = ${submissionId}
    `;

    return ELearningStorage.getSubmissionById(submissionId);
  },

  // --- Notifications Queue & Deduplication ---
  recordNotification: async (n: {
    taskId?: string;
    submissionId?: string;
    recipientId: string;
    recipientEmail: string;
    type: string;
    status: 'pending' | 'sent' | 'failed';
    dedupeKey: string;
  }): Promise<boolean> => {
    if (!isDbConfigured()) return false;
    const sql = getSql();
    const existing = await sql`SELECT id, status FROM elearning_notifications WHERE dedupe_key = ${n.dedupeKey} LIMIT 1`;
    if (existing.length > 0 && existing[0].status === 'sent') {
      return false; // Duplicate prevented
    }
    const id = existing[0]?.id || `elnt_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const now = new Date().toISOString();
    await sql`
      INSERT INTO elearning_notifications (id, task_id, submission_id, recipient_id, recipient_email, type, status, retry_count, dedupe_key, sent_at, created_at)
      VALUES (${id}, ${n.taskId || null}, ${n.submissionId || null}, ${n.recipientId}, ${n.recipientEmail}, ${n.type}, ${n.status}, 0, ${n.dedupeKey}, ${n.status === 'sent' ? now : null}, ${now})
      ON CONFLICT (dedupe_key) DO UPDATE SET
        status = EXCLUDED.status,
        retry_count = elearning_notifications.retry_count + 1,
        sent_at = EXCLUDED.sent_at
    `;
    return true;
  },

  // --- Server-Authoritative Task Attempt Sessions ---
  mapSessionRow: (r: any) => ({
    id: r.id,
    taskId: r.task_id,
    assessmentId: r.assessment_id,
    assessmentVersion: Number(r.assessment_version || 1),
    studentId: r.student_id,
    status: r.status as 'active' | 'submitted' | 'expired',
    securityAcknowledged: Boolean(r.security_acknowledged),
    startedAt: r.started_at,
    durationMinutes: Number(r.duration_minutes || 30),
    additionalTimePercent: Number(r.additional_time_percent || 0),
    mainExpiresAt: r.main_expires_at,
    graceExpiresAt: r.grace_expires_at,
    allowWindowSwitch: Boolean(r.allow_window_switch),
    maxWindowSwitches:
      r.max_window_switches !== null && r.max_window_switches !== undefined
        ? Number(r.max_window_switches)
        : null,
    switchCount: Number(r.switch_count || 0),
    switchEvents: safeParse(r.switch_events_json, []),
    draftAnswers: safeParse(r.draft_answers_json, {}),
    lastSavedAt: r.last_saved_at || null,
    submittedAt: r.submitted_at || null,
    submissionReason: r.submission_reason || null,
    submissionId: r.submission_id || null,
    updatedAt: r.updated_at
  }),

  getActiveSession: async (taskId: string, studentId: string): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM elearning_task_sessions
      WHERE task_id = ${taskId} AND student_id = ${studentId} AND status = 'active'
      ORDER BY started_at DESC LIMIT 1
    `;
    return rows.length ? ELearningStorage.mapSessionRow(rows[0]) : null;
  },

  getSessionById: async (sessionId: string): Promise<any | null> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_task_sessions WHERE id = ${sessionId} LIMIT 1`;
    return rows.length ? ELearningStorage.mapSessionRow(rows[0]) : null;
  },

  createSession: async (data: {
    taskId: string;
    assessmentId: string;
    assessmentVersion: number;
    studentId: string;
    durationMinutes: number;
    additionalTimePercent: number;
    allowWindowSwitch: boolean;
    maxWindowSwitches: number | null;
    securityAcknowledged?: boolean;
  }): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const id = `ELSES-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const nowMs = Date.now();
    const startedAt = new Date(nowMs).toISOString();
    const mainMs = Math.max(1, Number(data.durationMinutes || 30)) * 60 * 1000;
    const graceMs = Math.round(mainMs * (Math.max(0, Number(data.additionalTimePercent || 0)) / 100));
    const mainExpiresAt = new Date(nowMs + mainMs).toISOString();
    const graceExpiresAt = new Date(nowMs + mainMs + graceMs).toISOString();
    const maxSwitches = data.allowWindowSwitch
      ? data.maxWindowSwitches !== null && data.maxWindowSwitches !== undefined
        ? Math.max(1, Number(data.maxWindowSwitches))
        : null
      : null;

    await sql`
      INSERT INTO elearning_task_sessions (
        id, task_id, assessment_id, assessment_version, student_id, status, security_acknowledged,
        started_at, duration_minutes, additional_time_percent, main_expires_at, grace_expires_at,
        allow_window_switch, max_window_switches, switch_count, switch_events_json,
        draft_answers_json, last_saved_at, updated_at
      )
      VALUES (
        ${id}, ${data.taskId}, ${data.assessmentId}, ${data.assessmentVersion}, ${data.studentId},
        'active', ${data.securityAcknowledged === false ? 0 : 1},
        ${startedAt}, ${Math.max(1, Number(data.durationMinutes || 30))},
        ${Math.max(0, Number(data.additionalTimePercent || 0))},
        ${mainExpiresAt}, ${graceExpiresAt},
        ${data.allowWindowSwitch ? 1 : 0}, ${maxSwitches}, 0, '[]', '{}', ${startedAt}, ${startedAt}
      )
    `;
    return ELearningStorage.getSessionById(id);
  },

  updateSessionDraft: async (sessionId: string, answers: Record<string, any>): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const now = new Date().toISOString();
    await sql`
      UPDATE elearning_task_sessions
      SET draft_answers_json = ${JSON.stringify(answers || {})}, last_saved_at = ${now}, updated_at = ${now}
      WHERE id = ${sessionId} AND status = 'active'
    `;
    return ELearningStorage.getSessionById(sessionId);
  },

  recordSessionSwitch: async (
    sessionId: string,
    eventType: string,
    detail?: string
  ): Promise<any> => {
    if (!isDbConfigured()) throw new Error('Database not configured');
    const sql = getSql();
    const cur = await ELearningStorage.getSessionById(sessionId);
    if (!cur) throw new Error('Session not found.');
    const now = new Date().toISOString();
    const events = Array.isArray(cur.switchEvents) ? cur.switchEvents : [];
    events.push({ timestamp: now, eventType, detail: detail || '' });
    const nextCount = Number(cur.switchCount || 0) + 1;
    await sql`
      UPDATE elearning_task_sessions
      SET switch_count = ${nextCount}, switch_events_json = ${JSON.stringify(events)}, updated_at = ${now}
      WHERE id = ${sessionId}
    `;
    return ELearningStorage.getSessionById(sessionId);
  },

  completeSession: async (
    sessionId: string,
    status: 'submitted' | 'expired',
    submissionReason: string,
    submissionId: string,
    finalAnswers?: Record<string, any>
  ): Promise<any> => {
    if (!isDbConfigured()) return null;
    const sql = getSql();
    const now = new Date().toISOString();
    if (finalAnswers) {
      await sql`
        UPDATE elearning_task_sessions
        SET status = ${status},
            submitted_at = ${now},
            submission_reason = ${submissionReason},
            submission_id = ${submissionId},
            draft_answers_json = ${JSON.stringify(finalAnswers)},
            last_saved_at = ${now},
            updated_at = ${now}
        WHERE id = ${sessionId}
      `;
    } else {
      await sql`
        UPDATE elearning_task_sessions
        SET status = ${status},
            submitted_at = ${now},
            submission_reason = ${submissionReason},
            submission_id = ${submissionId},
            updated_at = ${now}
        WHERE id = ${sessionId}
      `;
    }
    return ELearningStorage.getSessionById(sessionId);
  }
};
