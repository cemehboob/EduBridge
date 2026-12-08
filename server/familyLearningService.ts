/**
 * GAP-05: Multi-Child Family Learning Dashboard, Side-by-Side Comparison,
 * Shared Family Challenges, Separate Family XP & Family Achievements Service.
 *
 * - Reuses existing DbStorage.getLinkedStudentsForGuardian() & activities/users
 * - Enforces strict server-side parent-child authorization (IDOR protection)
 * - Keeps Family XP strictly separate from individual student XP
 * - Supports PostgreSQL & MySQL2 via server/db.ts with in-memory fallback
 */
import crypto from 'crypto';
import { DbStorage, getSql, isDbConfigured, isMysql } from './db';

export type ComparisonPeriod = 'week' | 'month' | 'quarter';

export interface FamilyChallengeRecord {
  id: string;
  parentId: string;
  title: string;
  description: string;
  learningObjective: string;
  category: string;
  challengeType: 'activity_count' | 'family_xp' | 'daily_streak';
  targetValue: number;
  currentValue: number;
  unit: string;
  startDate: string;
  endDate: string;
  rewardBadge: string;
  rewardXp: number;
  status: 'active' | 'completed' | 'paused';
  participants: Array<{
    studentId: string;
    studentName: string;
    studentCohort: string;
    contributedValue: number;
    xpEarned: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface FamilyAchievementRecord {
  id: string;
  parentId: string;
  achievementCode: string;
  title: string;
  description: string;
  badgeIcon: string;
  challengeId: string | null;
  unlockedAt: string;
}

const memChallenges = new Map<string, FamilyChallengeRecord>();
const memContributions: any[] = [];
const memAchievements = new Map<string, FamilyAchievementRecord>();
const memContributionKeys = new Set<string>();

let famInitPromise: Promise<void> | null = null;
let famReady = false;

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function ensureFamilyLearningTables(): Promise<void> {
  if (famReady) return;
  if (famInitPromise) return famInitPromise;
  famInitPromise = (async () => {
    if (!isDbConfigured()) {
      famReady = true;
      return;
    }
    const sql = getSql();
    if (isMysql()) {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_challenges (
          id VARCHAR(64) PRIMARY KEY,
          parent_id VARCHAR(128) NOT NULL,
          title VARCHAR(191) NOT NULL,
          description TEXT NOT NULL,
          learning_objective VARCHAR(255) DEFAULT '',
          category VARCHAR(64) NOT NULL,
          challenge_type VARCHAR(32) NOT NULL DEFAULT 'activity_count',
          target_value INT NOT NULL DEFAULT 10,
          current_value INT NOT NULL DEFAULT 0,
          unit VARCHAR(32) NOT NULL DEFAULT 'activities',
          start_date VARCHAR(32) NOT NULL,
          end_date VARCHAR(32) NOT NULL,
          reward_badge VARCHAR(128) NOT NULL DEFAULT 'Learning Together',
          reward_xp INT NOT NULL DEFAULT 100,
          status VARCHAR(32) NOT NULL DEFAULT 'active',
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL,
          INDEX idx_fc_parent (parent_id, status)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_challenge_participants (
          id VARCHAR(128) PRIMARY KEY,
          challenge_id VARCHAR(64) NOT NULL,
          student_id VARCHAR(128) NOT NULL,
          student_name VARCHAR(191) NOT NULL,
          student_cohort VARCHAR(32) NOT NULL DEFAULT 'academy',
          contributed_value INT NOT NULL DEFAULT 0,
          xp_earned INT NOT NULL DEFAULT 0,
          joined_at VARCHAR(64) NOT NULL,
          UNIQUE KEY uq_fcp_ch_stu (challenge_id, student_id),
          CONSTRAINT fk_fcp_challenge FOREIGN KEY (challenge_id) REFERENCES family_challenges(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_challenge_contributions (
          id VARCHAR(128) PRIMARY KEY,
          challenge_id VARCHAR(64) NOT NULL,
          student_id VARCHAR(128) NOT NULL,
          activity_ref VARCHAR(128) DEFAULT NULL,
          contribution_value INT NOT NULL DEFAULT 1,
          family_xp_awarded INT NOT NULL DEFAULT 25,
          idempotency_key VARCHAR(128) UNIQUE,
          note VARCHAR(255) DEFAULT '',
          created_at VARCHAR(64) NOT NULL,
          INDEX idx_fcc_ch (challenge_id, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_achievements (
          id VARCHAR(128) PRIMARY KEY,
          parent_id VARCHAR(128) NOT NULL,
          achievement_code VARCHAR(64) NOT NULL,
          title VARCHAR(191) NOT NULL,
          description VARCHAR(255) NOT NULL,
          badge_icon VARCHAR(32) NOT NULL DEFAULT '🏆',
          challenge_id VARCHAR(64) DEFAULT NULL,
          unlocked_at VARCHAR(64) NOT NULL,
          UNIQUE KEY uq_fa_parent_code (parent_id, achievement_code)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    } else {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_challenges (
          id VARCHAR(64) PRIMARY KEY,
          parent_id VARCHAR(128) NOT NULL,
          title VARCHAR(191) NOT NULL,
          description TEXT NOT NULL,
          learning_objective VARCHAR(255) DEFAULT '',
          category VARCHAR(64) NOT NULL,
          challenge_type VARCHAR(32) NOT NULL DEFAULT 'activity_count',
          target_value INT NOT NULL DEFAULT 10,
          current_value INT NOT NULL DEFAULT 0,
          unit VARCHAR(32) NOT NULL DEFAULT 'activities',
          start_date VARCHAR(32) NOT NULL,
          end_date VARCHAR(32) NOT NULL,
          reward_badge VARCHAR(128) NOT NULL DEFAULT 'Learning Together',
          reward_xp INT NOT NULL DEFAULT 100,
          status VARCHAR(32) NOT NULL DEFAULT 'active',
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_fc_parent ON family_challenges (parent_id, status)`);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_challenge_participants (
          id VARCHAR(128) PRIMARY KEY,
          challenge_id VARCHAR(64) NOT NULL REFERENCES family_challenges(id) ON DELETE CASCADE,
          student_id VARCHAR(128) NOT NULL,
          student_name VARCHAR(191) NOT NULL,
          student_cohort VARCHAR(32) NOT NULL DEFAULT 'academy',
          contributed_value INT NOT NULL DEFAULT 0,
          xp_earned INT NOT NULL DEFAULT 0,
          joined_at VARCHAR(64) NOT NULL,
          UNIQUE (challenge_id, student_id)
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_challenge_contributions (
          id VARCHAR(128) PRIMARY KEY,
          challenge_id VARCHAR(64) NOT NULL,
          student_id VARCHAR(128) NOT NULL,
          activity_ref VARCHAR(128) DEFAULT NULL,
          contribution_value INT NOT NULL DEFAULT 1,
          family_xp_awarded INT NOT NULL DEFAULT 25,
          idempotency_key VARCHAR(128) UNIQUE,
          note VARCHAR(255) DEFAULT '',
          created_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_fcc_ch ON family_challenge_contributions (challenge_id, created_at)`);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS family_achievements (
          id VARCHAR(128) PRIMARY KEY,
          parent_id VARCHAR(128) NOT NULL,
          achievement_code VARCHAR(64) NOT NULL,
          title VARCHAR(191) NOT NULL,
          description VARCHAR(255) NOT NULL,
          badge_icon VARCHAR(32) NOT NULL DEFAULT '🏆',
          challenge_id VARCHAR(64) DEFAULT NULL,
          unlocked_at VARCHAR(64) NOT NULL,
          UNIQUE (parent_id, achievement_code)
        )
      `);
    }
    famReady = true;
  })().finally(() => {
    famInitPromise = null;
  });
  return famInitPromise;
}

function periodCutoffIso(period: ComparisonPeriod): string {
  const days = period === 'week' ? 7 : period === 'month' ? 30 : 90;
  return new Date(Date.now() - days * 86400000).toISOString();
}

export async function getAuthorizedChildren(parentId: string) {
  const rawLinks = await DbStorage.getConfiguration('user_student_links').catch(() => null);
  const linksMap: Record<string, string[]> = rawLinks && typeof rawLinks === 'object' ? rawLinks : {};
  const studentIds = Array.isArray(linksMap[parentId]) ? linksMap[parentId] : [];
  const children: any[] = [];
  for (const sid of studentIds) {
    const sUser = await DbStorage.getUserById(sid);
    if (sUser && sUser.role === 'student') {
      children.push(sUser);
    }
  }
  return children;
}

export async function getFamilyDashboardOverview(parentId: string, period: ComparisonPeriod = 'month') {
  await ensureFamilyLearningTables();
  const children = await getAuthorizedChildren(parentId);
  const cutoff = periodCutoffIso(period);

  const childSummaries = await Promise.all(
    children.map(async (c: any) => {
      const actsRes = await DbStorage.getActivities({ userId: c.id, limit: 150 });
      const acts = actsRes?.items || [];
      const inPeriod = acts.filter((a: any) => String(a.timestamp || '') >= cutoff.slice(0, 10));
      const assessments = inPeriod.filter((a: any) => a.type === 'mock_test' || a.type === 'vocab_quiz' || a.type === 'study_task');
      const activeDays = new Set(inPeriod.map((a: any) => String(a.timestamp || '').slice(0, 10)).filter(Boolean)).size;
      const numericScores: number[] = inPeriod
        .map((a: any) => {
          const m = String(a.score || '').match(/(\d+(?:\.\d+)?)\s*%/);
          return m ? Number(m[1]) : null;
        })
        .filter((v: number | null): v is number => v !== null);
      const avgScore = numericScores.length > 0
        ? Math.round(numericScores.reduce((s: number, v: number) => s + v, 0) / numericScores.length)
        : null;

      return {
        studentId: c.id,
        name: c.name,
        email: c.email,
        ageCohort: c.cohort || 'academy',
        gradeLevel: c.educationLevel || '',
        portalLocked: Boolean(c.portalLocked),
        individualXp: Number(c.xp || 0),
        streakDays: Number(c.streak || 0),
        activitiesInPeriod: inPeriod.length,
        assessmentsCompleted: assessments.length,
        activeLearningDays: activeDays,
        avgScorePct: avgScore,
        recentActivities: acts.slice(0, 5),
        strengths: inPeriod.slice(0, 2).map((a: any) => a.category || a.title),
        areasForImprovement: avgScore !== null && avgScore < 70 ? ['Targeted revision recommended'] : ['Maintain steady daily practice']
      };
    })
  );

  const [challenges, achievements] = await Promise.all([
    getFamilyChallenges(parentId),
    getFamilyAchievements(parentId)
  ]);

  const totalFamilyXp = challenges.reduce(
    (sum, ch) => sum + ch.participants.reduce((pSum, p) => pSum + p.xpEarned, 0),
    0
  );

  return {
    parentId,
    period,
    childrenCount: childSummaries.length,
    children: childSummaries,
    totalFamilyXp,
    activeChallengesCount: challenges.filter(c => c.status === 'active').length,
    completedChallengesCount: challenges.filter(c => c.status === 'completed').length,
    challenges,
    achievements
  };
}

export async function getFamilyChallenges(parentId: string): Promise<FamilyChallengeRecord[]> {
  await ensureFamilyLearningTables();
  if (!isDbConfigured()) {
    return Array.from(memChallenges.values()).filter(c => c.parentId === parentId);
  }
  const sql = getSql();
  const rows: any[] = await sql`SELECT * FROM family_challenges WHERE parent_id = ${parentId} ORDER BY created_at DESC LIMIT 50`;
  const result: FamilyChallengeRecord[] = [];
  for (const r of rows) {
    const pRows: any[] = await sql`SELECT * FROM family_challenge_participants WHERE challenge_id = ${r.id}`;
    result.push({
      id: r.id,
      parentId: r.parent_id,
      title: r.title,
      description: r.description,
      learningObjective: r.learning_objective || '',
      category: r.category,
      challengeType: r.challenge_type,
      targetValue: Number(r.target_value),
      currentValue: Number(r.current_value),
      unit: r.unit,
      startDate: r.start_date,
      endDate: r.end_date,
      rewardBadge: r.reward_badge,
      rewardXp: Number(r.reward_xp),
      status: r.status,
      participants: pRows.map(p => ({
        studentId: p.student_id,
        studentName: p.student_name,
        studentCohort: p.student_cohort,
        contributedValue: Number(p.contributed_value || 0),
        xpEarned: Number(p.xp_earned || 0)
      })),
      createdAt: r.created_at,
      updatedAt: r.updated_at
    });
  }
  return result;
}

export async function getFamilyAchievements(parentId: string): Promise<FamilyAchievementRecord[]> {
  await ensureFamilyLearningTables();
  if (!isDbConfigured()) {
    return Array.from(memAchievements.values()).filter(a => a.parentId === parentId);
  }
  const sql = getSql();
  const rows: any[] = await sql`SELECT * FROM family_achievements WHERE parent_id = ${parentId} ORDER BY unlocked_at DESC`;
  return rows.map(r => ({
    id: r.id,
    parentId: r.parent_id,
    achievementCode: r.achievement_code,
    title: r.title,
    description: r.description,
    badgeIcon: r.badge_icon,
    challengeId: r.challenge_id,
    unlockedAt: r.unlocked_at
  }));
}

export async function createFamilyChallenge(
  parentId: string,
  input: {
    title: string;
    description?: string;
    learningObjective?: string;
    category: string;
    challengeType?: 'activity_count' | 'family_xp' | 'daily_streak';
    targetValue: number;
    unit?: string;
    startDate?: string;
    endDate?: string;
    rewardBadge?: string;
    rewardXp?: number;
    participantIds: string[];
  }
): Promise<FamilyChallengeRecord> {
  await ensureFamilyLearningTables();
  const authorizedChildren = await getAuthorizedChildren(parentId);
  const authMap = new Map(authorizedChildren.map((c: any) => [String(c.id), c]));

  const verifiedParticipants = (input.participantIds || [])
    .map(id => authMap.get(String(id)))
    .filter(Boolean);

  if (verifiedParticipants.length === 0) {
    throw new Error('Unauthorized or empty participant list: you can only include children linked to your account.');
  }

  const id = uid('fch');
  const now = nowIso();
  const today = now.slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const rec: FamilyChallengeRecord = {
    id,
    parentId,
    title: String(input.title || 'Family Learning Quest').trim().slice(0, 191),
    description: String(input.description || 'Cooperative family learning challenge').trim(),
    learningObjective: String(input.learningObjective || '').trim(),
    category: String(input.category || 'Reading Together').trim(),
    challengeType: input.challengeType || 'activity_count',
    targetValue: Math.max(1, Math.min(1000, Number(input.targetValue || 10))),
    currentValue: 0,
    unit: String(input.unit || 'activities'),
    startDate: input.startDate || today,
    endDate: input.endDate || nextWeek,
    rewardBadge: String(input.rewardBadge || 'Learning Together'),
    rewardXp: Math.max(10, Math.min(1000, Number(input.rewardXp || 100))),
    status: 'active',
    participants: verifiedParticipants.map((c: any) => ({
      studentId: String(c.id),
      studentName: String(c.name),
      studentCohort: String(c.cohort || 'academy'),
      contributedValue: 0,
      xpEarned: 0
    })),
    createdAt: now,
    updatedAt: now
  };

  if (!isDbConfigured()) {
    memChallenges.set(rec.id, rec);
    return rec;
  }

  const sql = getSql();
  await sql`
    INSERT INTO family_challenges (id, parent_id, title, description, learning_objective, category, challenge_type, target_value, current_value, unit, start_date, end_date, reward_badge, reward_xp, status, created_at, updated_at)
    VALUES (${rec.id}, ${rec.parentId}, ${rec.title}, ${rec.description}, ${rec.learningObjective}, ${rec.category}, ${rec.challengeType}, ${rec.targetValue}, 0, ${rec.unit}, ${rec.startDate}, ${rec.endDate}, ${rec.rewardBadge}, ${rec.rewardXp}, 'active', ${now}, ${now})
  `;
  for (const p of rec.participants) {
    await sql`
      INSERT INTO family_challenge_participants (id, challenge_id, student_id, student_name, student_cohort, contributed_value, xp_earned, joined_at)
      VALUES (${uid('fcp')}, ${rec.id}, ${p.studentId}, ${p.studentName}, ${p.studentCohort}, 0, 0, ${now})
    `;
  }
  return rec;
}

export async function recordChallengeContribution(
  parentId: string,
  challengeId: string,
  input: {
    studentId: string;
    contributionValue: number;
    activityRef?: string;
    idempotencyKey?: string;
    note?: string;
  }
): Promise<{ challenge: FamilyChallengeRecord; duplicateBlocked: boolean; unlockedAchievement?: FamilyAchievementRecord | null }> {
  await ensureFamilyLearningTables();
  const challenges = await getFamilyChallenges(parentId);
  const ch = challenges.find(c => c.id === challengeId && c.parentId === parentId);
  if (!ch) {
    throw new Error('Forbidden: challenge not found or does not belong to your family.');
  }
  const participant = ch.participants.find(p => p.studentId === input.studentId);
  if (!participant) {
    throw new Error('Forbidden: student is not an authorized participant in this family challenge.');
  }

  const val = Math.max(1, Math.min(50, Math.round(Number(input.contributionValue || 1))));
  const xpAward = val * 25;
  const idempKey = input.idempotencyKey || `${challengeId}_${input.studentId}_${input.activityRef || Date.now()}`;

  if (memContributionKeys.has(idempKey)) {
    return { challenge: ch, duplicateBlocked: true, unlockedAchievement: null };
  }

  if (isDbConfigured()) {
    const sql = getSql();
    const existing: any[] = await sql`SELECT id FROM family_challenge_contributions WHERE idempotency_key = ${idempKey} LIMIT 1`;
    if (existing.length > 0) {
      return { challenge: ch, duplicateBlocked: true, unlockedAchievement: null };
    }
    const now = nowIso();
    await sql`
      INSERT INTO family_challenge_contributions (id, challenge_id, student_id, activity_ref, contribution_value, family_xp_awarded, idempotency_key, note, created_at)
      VALUES (${uid('fcc')}, ${challengeId}, ${input.studentId}, ${input.activityRef || null}, ${val}, ${xpAward}, ${idempKey}, ${String(input.note || '').slice(0, 250)}, ${now})
    `;
    await sql`
      UPDATE family_challenge_participants
      SET contributed_value = contributed_value + ${val}, xp_earned = xp_earned + ${xpAward}
      WHERE challenge_id = ${challengeId} AND student_id = ${input.studentId}
    `;
    const newTotal = ch.currentValue + val;
    const newStatus = newTotal >= ch.targetValue ? 'completed' : ch.status;
    await sql`
      UPDATE family_challenges
      SET current_value = ${newTotal}, status = ${newStatus}, updated_at = ${now}
      WHERE id = ${challengeId}
    `;
    let unlocked: FamilyAchievementRecord | null = null;
    if (newStatus === 'completed') {
      const achId = uid('fach');
      const achCode = `CHALLENGE_DONE_${challengeId}`;
      unlocked = {
        id: achId,
        parentId,
        achievementCode: achCode,
        title: ch.rewardBadge || 'Family Challenge Completed',
        description: `Completed cooperative quest "${ch.title}" together!`,
        badgeIcon: '🏆',
        challengeId,
        unlockedAt: now
      };
      if (isMysql()) {
        await sql`
          INSERT IGNORE INTO family_achievements (id, parent_id, achievement_code, title, description, badge_icon, challenge_id, unlocked_at)
          VALUES (${unlocked.id}, ${parentId}, ${unlocked.achievementCode}, ${unlocked.title}, ${unlocked.description}, ${unlocked.badgeIcon}, ${challengeId}, ${now})
        `;
      } else {
        await sql`
          INSERT INTO family_achievements (id, parent_id, achievement_code, title, description, badge_icon, challenge_id, unlocked_at)
          VALUES (${unlocked.id}, ${parentId}, ${unlocked.achievementCode}, ${unlocked.title}, ${unlocked.description}, ${unlocked.badgeIcon}, ${challengeId}, ${now})
          ON CONFLICT (parent_id, achievement_code) DO NOTHING
        `;
      }
    }
    const updatedList = await getFamilyChallenges(parentId);
    return {
      challenge: updatedList.find(c => c.id === challengeId) || ch,
      duplicateBlocked: false,
      unlockedAchievement: unlocked
    };
  }

  memContributionKeys.add(idempKey);
  if (memContributionKeys.size > 500) {
    const first = memContributionKeys.values().next().value;
    if (first) memContributionKeys.delete(first);
  }
  const now = nowIso();
  memContributions.unshift({ id: uid('fcc'), challengeId, studentId: input.studentId, val, xpAward, idempKey, createdAt: now });
  participant.contributedValue += val;
  participant.xpEarned += xpAward;
  ch.currentValue += val;
  ch.updatedAt = now;
  let unlocked: FamilyAchievementRecord | null = null;
  if (ch.currentValue >= ch.targetValue) {
    ch.status = 'completed';
    unlocked = {
      id: uid('fach'),
      parentId,
      achievementCode: `CHALLENGE_DONE_${challengeId}`,
      title: ch.rewardBadge || 'Family Challenge Completed',
      description: `Completed cooperative quest "${ch.title}" together!`,
      badgeIcon: '🏆',
      challengeId,
      unlockedAt: now
    };
    memAchievements.set(`${parentId}_${unlocked.achievementCode}`, unlocked);
  }
  return { challenge: ch, duplicateBlocked: false, unlockedAchievement: unlocked };
}
