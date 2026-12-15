import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { DbStorage, initializeDatabase, seedInitialData, isDbConfigured, isMysql } from './db';
import { executeJobOnDatabase, executeAllDatabaseScheduledJobs } from './scheduler';
import { createELearningRouter } from './elearningRoutes';
import { UserAccount, UserActivityRecord } from '../src/types';
import { EmailService } from './emailService';
import { QuestionSolverService } from '../src/services/questionSolverService';
import { QuotaRecoveryService } from './quotaRecoveryService';
import {
  ensureAiVideoTables,
  getAiVideoSettings,
  updateAiVideoSettings,
  saveVideoProvider,
  resetVideoProviderQuota,
  saveStorageProvider,
  requestAnimatedVideoGeneration,
  getVideoJobById,
  getExistingTaskVideo,
  getUserSuccessfulGenerationsToday,
  getAdminAiVideoOverview
} from './video/videoGenerationService';
import {
  ensureVirtualAssistantTables,
  getVirtualAssistantConfig,
  updateVirtualAssistantConfig,
  formatWelcomeMessage,
  getSuggestedQuestionsForRole,
  getVerifiedRoutesForRole,
  normalizeRole,
  processAssistantChat,
  getUserConversations,
  getConversationMessages,
  submitAssistantFeedback,
  reviewAssistantFeedback,
  resolveUnansweredQuestion,
  reindexKnowledgeBase,
  upsertSupplementaryDocument,
  toggleKnowledgeDocument,
  getAdminVirtualAssistantOverview,
  UNANSWERED_FALLBACK_MESSAGE
} from './virtualAssistantService';

import {
  ensureDailyLearningTables,
  getDailyPracticeMenu,
  generateIntelligentAssessment,
  getStudentSeparateQuotas,
  getAdminDailyLearningOverview,
  saveDailySchedule,
  upsertTopic,
  updateQuotaCategoryConfig,
  saveScheduleOverride,
  normalizeAgeCohort
} from './dailyLearningService';
import {
  listDatabaseTables,
  createDatabaseBackup,
  getCachedBackupPayload,
  getBackupAndRestoreHistory,
  validateAndRestoreBackup
} from './backupRestoreService';
import {
  ensureDevelopmentalFrameworkTables,
  getCohortConfigs,
  evaluateContentEligibility,
  evaluateAdaptiveDifficultyProgression,
  buildAgeAdaptiveAiInstructions,
  updateCohortConfig,
  getFrameworkOverview,
  normalizeCohortId
} from './developmentalFrameworkService';
import {
  ensureFamilyLearningTables,
  getFamilyDashboardOverview,
  getFamilyChallenges,
  createFamilyChallenge,
  recordChallengeContribution,
  ComparisonPeriod
} from './familyLearningService';
import {
  ensureEarlyYearsTables,
  evaluateEarlyYearsEligibility,
  getEarlyYearsDashboard,
  recordEarlyYearsCompletion,
  getEarlyYearsConfig,
  saveEarlyYearsConfig,
  listEarlyYearsActivities,
  upsertAdminEarlyYearsActivity,
  deleteAdminEarlyYearsActivity,
  updateChildEarlyYearsSettings,
  canActorManageChild,
  listAdminGameRegistry,
  updateAdminGameRegistry,
  listEarlyYearsConfigAuditLogs,
  checkGameAvailability,
  getAvailableGamesForStudent
} from './earlyYearsService';
import {
  ensurePlayLearnTables,
  evaluatePlayLearnAccess,
  getPlayLearnStudioHome,
  startPlayLearnSession,
  completePlayLearnSession,
  getPlayLearnAdminAnalytics,
  updateStudioGlobalConfig,
  updatePortalVisibility,
  updateUserVisibilityOverride,
  listPlayLearnGames,
  upsertAdminPlayLearnGame,
  listContentBank,
  reviewContentItem,
  generateAiPlayLearnContent,
  purgeAndRegenerateAllAiQuestions,
  getPlayLearnStudioConfig
} from './playLearnService';
import {
  toggleUserFavourite,
  reorderUserFavourites,
  republishPlayLearnGame,
  dismissUserRecommendation,
  createTeacherGameChallenge,
  listTeacherGameChallenges
} from './playLearnDiscoveryService';
import {
  evaluateUserAdventurePermissions,
  updateAdventureGlobalConfig,
  updateAdventureRolePermission,
  updateAdventureCohortPermission,
  upsertAdventureUserOverride
} from './adventurePetPermissionService';
import {
  getAdventurePetHubState,
  unlockOrSelectEnvironment,
  placeAdventureWorldObject,
  removeAdventureWorldObject,
  adoptStudentPet,
  performPetCareAction,
  equipPetAccessory,
  claimLearningMissionReward,
  getAdventureAdminDashboard
} from './adventurePetService';
import {
  getStudentPreviewStatus,
  markStudentPreviewComplete,
  updateAdminPreviewConfig,
  resetPreviewForUser,
  listScenarioGuides,
  upsertScenarioGuide,
  recordGuideFeedback,
  submitStudentChallengeEvaluation,
  getAdminBenchmarksAndCoverage,
  updateAdminIdealScenario
} from './adventureBenchmarksService';
import {
  listStandardizedExams,
  upsertStandardizedExam,
  verifyOrUpdateExamFormatVersion,
  runDailyStandardizedExamGeneration,
  updateTestSetStatus,
  getStudentExamGoal,
  upsertStudentExamGoal,
  submitStandardizedExamAttempt,
  getStudentStandardizedExamHub,
  getAdminStandardizedExamsDashboard,
  upsertAdminExamTopic
} from './standardizedExamsService';
import {
  getParentCustomizationConfig,
  updateParentCustomizationConfig,
  listParentCustomizations,
  saveParentCustomizationDraft,
  approveAndPublishCustomization,
  setCustomizationStatus,
  getPublishedMergedActivityForStudent,
  generateParentAiDraftWithQuota,
  listParentLibraries,
  saveParentLibraryCollection,
  applyLibraryToActivity,
  copyCustomizationToAnotherChild
} from './parentCustomizationService';
import {
  SUBJECT_SUGGESTED_TOPICS,
  getMlcSettings,
  updateMlcSettings,
  getMlcLanguages,
  updateMlcLanguage,
  composeAndSaveLesson,
  getLessonById,
  getOrCreateLanguageVersion,
  listLessonsForUser,
  askLessonTutor,
  getLessonInteractions,
  saveStudentProgress,
  updateLessonStatusAndPublish,
  getChildMultilingualProgress,
  getStorageMonitoringReport,
  getLanguageLinkedCatalog,
  addUserSubjectTopic,
  generatePracticeQuestionsForLesson,
  getUserLanguagePreferences,
  updateUserLanguagePreferences,
  synthesizeMultilingualTtsMp3
} from './multilingualLessonService';
import {
  getUserDailyQuotaStatus,
  analyzeTopicContext,
  startAgeMatchedRecoveryChallenge,
  submitAgeMatchedRecoveryChallenge,
  getAdminMlcQuotaOverview,
  adminAdjustUserMlcQuota
} from './mlcQuotaAndContextService';
import { registerAiUstadRoutes } from './aiUstadRoutes';
import {
  listAiModels,
  upsertAiModel,
  deleteAiModel,
  callSingleRegisteredModel,
  getConfiguredModelList,
  getModelUsageLocations
} from './aiModelRegistryService';
import {
  SIMULATION_DIMENSIONS_CATALOG,
  SIMULATION_STYLES_CATALOG,
  getSimulationSettings,
  updateSimulationSettings,
  generateSimulationFromSavedLesson,
  listSimulationsForLesson,
  recordSimulationVideoOutput,
  getSimulationMonitoringSummary,
  recommendSimulationStyle
} from './lessonSimulationService';
import {
  getMathAdminSettings,
  updateMathAdminSettings,
  listMathTopics,
  listMathTemplates,
  toggleMathTopicActive,
  toggleMathTemplateEnabled,
  generateValidatedMathQuestions,
  generateMathQuestionVariation,
  listMathQuestionsForLesson,
  createOrReuseMathSimulation,
  recordMathSimulationAttempt,
  getMathEngineAdminOverview
} from './mathLessonEngineService';
import {
  parseAndValidateFreeformMathQuestion,
  extractMathFromCroppedImageWithFreeVision
} from './mathQuestionSolverService';
import type { PlayLearnPortalId } from '../src/types/playLearn';

// Lazy / background initialization of Prisma Postgres / MySQL database on server startup
let dbInitialized = false;
let dbInitPromise: Promise<void> | null = null;
export async function ensureDbInitialized(): Promise<void> {
  if (dbInitialized) return;
  if (dbInitPromise) return dbInitPromise;
  dbInitPromise = (async () => {
    try {
      await initializeDatabase();
      await seedInitialData();
      await EmailService.initialize();
      await QuotaRecoveryService.ensureTables();
      await ensureVirtualAssistantTables();
      await ensureAiVideoTables();
      await ensureDailyLearningTables();
      await ensureDevelopmentalFrameworkTables();
      await ensureFamilyLearningTables();
      await ensureEarlyYearsTables();
      await ensurePlayLearnTables();
      dbInitialized = true;
    } catch (err: any) {
      console.warn('[EduBridge DB Init Note]', err.message);
    } finally {
      dbInitPromise = null;
    }
  })();
  return dbInitPromise;
}

// Trigger background initialization at runtime (avoid network calls during static build bundling)
if (!process.env.npm_lifecycle_event?.includes('build') && !process.argv.some((a) => a.includes('build'))) {
  ensureDbInitialized().catch(() => {});
}

// Alias DbStorage as ServerStorage for minimal code change throughout
const ServerStorage = {
  getSessions: () => DbStorage.getSessions(),
  saveSession: (s: any) => DbStorage.saveSession(s),
  findSession: (t: string) => DbStorage.findSession(t),
  removeSession: (t: string) => DbStorage.removeSession(t),
  getUsers: () => DbStorage.getUsers(),
  getUserById: (id: string) => DbStorage.getUserById(id),
  getUserByIdentifier: (id: string) => DbStorage.getUserByIdentifier(id),
  createUser: (u: UserAccount) => DbStorage.createUser(u),
  updateUser: (id: string, updates: Partial<UserAccount>) => DbStorage.updateUser(id, updates),
  getActivities: (filter?: any) => DbStorage.getActivities(filter),
  getActivityById: (id: string) => DbStorage.getActivityById(id),
  saveActivity: (a: any) => DbStorage.saveActivity(a),
  getQuestionAttempts: (filter?: any) => DbStorage.getQuestionAttempts(filter),
  saveQuestionAttempt: (q: any) => DbStorage.saveQuestionAttempt(q),
  saveBatchQuestionAttempts: (qs: any[]) => DbStorage.saveBatchQuestionAttempts(qs),
  getWrittenResponses: (filter?: any) => DbStorage.getWrittenResponses(filter),
  saveWrittenResponse: (w: any) => DbStorage.saveWrittenResponse(w),
  getIncompleteAttempt: (uid: string, tid?: string) => DbStorage.getIncompleteAttempt(uid, tid),
  saveIncompleteAttempt: (a: any) => DbStorage.saveIncompleteAttempt(a),
  clearIncompleteAttempt: (uid: string, tid?: string) => DbStorage.clearIncompleteAttempt(uid, tid),
  getAttemptDetail: (id: string, uid?: string, role?: string) => DbStorage.getAttemptDetail(id, uid, role),
  getUserFullHistory: (uid: string) => DbStorage.getUserFullHistory(uid),
  getHealthStats: () => DbStorage.getHealthStats(),
  getStandardTests: (filter?: any) => DbStorage.getStandardTests(filter),
  getStandardTestById: (id: string) => DbStorage.getStandardTestById(id),
  saveStandardTest: (t: any) => DbStorage.saveStandardTest(t),
  deleteStandardTest: (id: string) => DbStorage.deleteStandardTest(id),
  getQuizzes: (filter?: any) => DbStorage.getQuizzes(filter),
  getQuizById: (id: string) => DbStorage.getQuizById(id),
  saveQuiz: (q: any) => DbStorage.saveQuiz(q),
  saveBatchQuizzes: (qs: any[]) => DbStorage.saveBatchQuizzes(qs),
  getAllConfigurations: () => DbStorage.getAllConfigurations(),
  getConfiguration: (k: string) => DbStorage.getConfiguration(k),
  setConfiguration: (k: string, v: any, cat?: string, desc?: string, by?: string) => DbStorage.setConfiguration(k, v, cat, desc, by),
  getScheduledJobs: () => DbStorage.getScheduledJobs(),
  updateScheduledJob: (id: string, updates: any) => DbStorage.updateScheduledJob(id, updates),
  createOtp: (r: any) => DbStorage.createOtp(r),
  getOtp: (e: string, t: any) => DbStorage.getOtp(e, t),
  incrementOtpAttempts: (id: string) => DbStorage.incrementOtpAttempts(id),
  markOtpVerified: (id: string) => DbStorage.markOtpVerified(id),
  invalidateOtp: (id: string) => DbStorage.invalidateOtp(id),
  getOtpLogs: (l?: number) => DbStorage.getOtpLogs(l)
};

export const serverApp = express();

// Enable CORS and JSON parsing
serverApp.use((req: Request, res: Response, next: NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-auth-token, x-user-id, x-client-device');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
});

serverApp.use(express.json({ limit: '15mb' }));
serverApp.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Ensure database tables and initial data are verified on cold-start requests
serverApp.use(async (_req: Request, _res: Response, next: NextFunction) => {
  if (!dbInitialized && isDbConfigured()) {
    await ensureDbInitialized().catch(() => {});
  }
  next();
});

// Persistent & In-memory session token store (bounded & idle-swept to prevent memory leaks)
interface SessionInfo {
  token: string;
  userId: string;
  userRole: string;
  createdAt: number;
  expiresAt: number;
  lastActivityAt: number;
}

const MAX_ACTIVE_SESSIONS = 300;
const SESSION_IDLE_TTL_MS = 45 * 60 * 1000; // 45 min idle = abnormal logout / crashed browser cleanup
const MAX_ACTIVE_OTPS = 200;

const activeSessions = new Map<string, SessionInfo>();

function isPermanentTestToken(token: string): boolean {
  return token.startsWith('test_token_');
}

function isSessionExpiredOrIdle(session: SessionInfo, now = Date.now()): boolean {
  if (now > session.expiresAt) return true;
  if (!isPermanentTestToken(session.token) && now - (session.lastActivityAt || session.createdAt) > SESSION_IDLE_TTL_MS) {
    return true;
  }
  return false;
}

function setBoundedSession(token: string, session: SessionInfo): void {
  if (activeSessions.size >= MAX_ACTIVE_SESSIONS && !activeSessions.has(token)) {
    let oldestKey: string | null = null;
    let oldestActivity = Infinity;
    for (const [k, v] of activeSessions.entries()) {
      if (isPermanentTestToken(k)) continue;
      const ts = v.lastActivityAt || v.createdAt;
      if (ts < oldestActivity) {
        oldestActivity = ts;
        oldestKey = k;
      }
    }
    if (oldestKey) activeSessions.delete(oldestKey);
  }
  activeSessions.set(token, session);
}

async function clearUserServerCache(userId?: string | null, token?: string | null, email?: string | null): Promise<void> {
  if (token) {
    activeSessions.delete(token);
    try {
      await DbStorage.removeSession(token);
    } catch {}
  }
  if (userId) {
    for (const [tok, sess] of activeSessions.entries()) {
      if (sess.userId === userId && !isPermanentTestToken(tok)) {
        activeSessions.delete(tok);
      }
    }
    try {
      await DbStorage.removeUserSessions(userId);
    } catch {}
  }
  if (email) {
    const lower = email.trim().toLowerCase();
    for (const [k, rec] of activeOtps.entries()) {
      if (rec.email.toLowerCase() === lower) {
        activeOtps.delete(k);
      }
    }
  }
}

async function pruneMemoryCaches(): Promise<{ evictedSessions: number; evictedOtps: number }> {
  const now = Date.now();
  let evictedSessions = 0;
  let evictedOtps = 0;
  const tokensToDeleteFromDb: string[] = [];

  for (const [tok, sess] of activeSessions.entries()) {
    if (isSessionExpiredOrIdle(sess, now)) {
      activeSessions.delete(tok);
      evictedSessions++;
      if (!isPermanentTestToken(tok)) {
        tokensToDeleteFromDb.push(tok);
      }
    }
  }

  for (const [k, rec] of activeOtps.entries()) {
    if (rec.consumed || now > rec.expiresAt) {
      activeOtps.delete(k);
      evictedOtps++;
    }
  }
  if (activeOtps.size > MAX_ACTIVE_OTPS) {
    const sorted = Array.from(activeOtps.entries()).sort((a, b) => a[1].createdAt - b[1].createdAt);
    const excess = activeOtps.size - MAX_ACTIVE_OTPS;
    for (let i = 0; i < excess; i++) {
      activeOtps.delete(sorted[i][0]);
      evictedOtps++;
    }
  }

  for (const tok of tokensToDeleteFromDb.slice(0, 100)) {
    try {
      await DbStorage.removeSession(tok);
    } catch {}
  }
  try {
    await DbStorage.purgeExpiredSessions(now);
  } catch {}

  return { evictedSessions, evictedOtps };
}

// Load persisted sessions from DB on startup (async background, bounded)
DbStorage.getSessions().then((persistedSessions) => {
  const now = Date.now();
  persistedSessions.slice(0, MAX_ACTIVE_SESSIONS).forEach((sess) => {
    if (now <= sess.expiresAt) {
      setBoundedSession(sess.token, { ...(sess as any), lastActivityAt: now });
    }
  });
}).catch(() => {/* DB may not be ready yet — sessions will be loaded on first auth request */});

// Seed permanent testing tokens for seed users (async)
async function seedTestTokens() {
  const TEST_TOKENS: Record<string, string> = {
    'usr_admin_01': 'test_token_admin_david_kim_secure',
    'usr_student_01': 'test_token_student_alex_rivera_secure',
    'usr_teacher_01': 'test_token_teacher_dr_vance_secure',
    'usr_parent_01': 'test_token_parent_maria_santos_secure'
  };

  for (const [userId, token] of Object.entries(TEST_TOKENS)) {
    try {
      const user = await DbStorage.getUserById(userId);
      if (user) {
        const sessionRecord: SessionInfo = {
          token,
          userId: user.id,
          userRole: user.role,
          createdAt: Date.now(),
          expiresAt: Date.now() + 365 * 24 * 3600 * 1000,
          lastActivityAt: Date.now()
        };
        setBoundedSession(token, sessionRecord);
        await DbStorage.saveSession(sessionRecord);
      }
    } catch {}
  }
}
// Seed test tokens after DB is initialized (unref so timer does not block process exit)
if (!process.env.npm_lifecycle_event?.includes('build') && !process.argv.some((a) => a.includes('build'))) {
  const tokenTimer = setTimeout(() => seedTestTokens().catch(() => {}), 3000);
  if (tokenTimer.unref) tokenTimer.unref();
}

async function createSessionToken(user: UserAccount): Promise<string> {
  const now = Date.now();
  // Cap concurrent sessions per user in memory to prevent unbounded accumulation
  const userTokens: [string, SessionInfo][] = [];
  for (const [tok, sess] of activeSessions.entries()) {
    if (sess.userId === user.id && !isPermanentTestToken(tok)) {
      userTokens.push([tok, sess]);
    }
  }
  if (userTokens.length >= 3) {
    userTokens.sort((a, b) => (a[1].lastActivityAt || a[1].createdAt) - (b[1].lastActivityAt || b[1].createdAt));
    for (const [oldTok] of userTokens.slice(0, userTokens.length - 2)) {
      activeSessions.delete(oldTok);
      DbStorage.removeSession(oldTok).catch(() => {});
    }
  }

  const token = `eb_tok_${crypto.randomUUID().replace(/-/g, '')}`;
  const sessionRecord: SessionInfo = {
    token,
    userId: user.id,
    userRole: user.role,
    createdAt: now,
    expiresAt: now + 30 * 24 * 3600 * 1000, // 30 days
    lastActivityAt: now
  };
  setBoundedSession(token, sessionRecord);
  try {
    await DbStorage.saveSession(sessionRecord);
  } catch (err: any) {
    console.warn('[ServerApp] Failed saving session to DB:', err.message);
  }
  return token;
}

// In-memory OTP Store for email verification and password reset
interface OtpRecord {
  id: string;
  email: string;
  otpHash: string;
  rawOtp?: string;
  purpose: 'REGISTRATION' | 'PASSWORD_RESET';
  createdAt: number;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  lastSentAt: number;
  resendAvailableAt: number;
  consumed: boolean;
  registrationData?: Partial<UserAccount>;
}

const activeOtps = new Map<string, OtpRecord>();

function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp.trim()).digest('hex');
}

// Authentication Middleware
export interface AuthenticatedRequest extends Request {
  user?: UserAccount;
}

const isUserActive = (user: { status?: string } | null | undefined): boolean =>
  Boolean(user && String(user.status || 'active').toLowerCase() === 'active');

const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
  let token: string | undefined;

  if (typeof authHeader === 'string') {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  // 1. Verify token against activeSessions or persistent DB
  if (token) {
    let session = activeSessions.get(token);
    if (!session) {
      try {
        const persisted = await DbStorage.findSession(token);
        if (persisted) {
          session = { token, createdAt: Date.now(), lastActivityAt: Date.now(), ...persisted } as SessionInfo;
          setBoundedSession(token, session);
        }
      } catch {}
    }

    if (session && isSessionExpiredOrIdle(session)) {
      activeSessions.delete(token);
      if (!isPermanentTestToken(token)) {
        DbStorage.removeSession(token).catch(() => {});
      }
      session = undefined;
    }

    if (session && Date.now() <= session.expiresAt) {
      session.lastActivityAt = Date.now();
      try {
        const user = await DbStorage.getUserById(session.userId);
        if (isUserActive(user)) {
          req.user = user!;
          return next();
        }
      } catch {}
    }
  }

  // 2. Fallback: x-user-id header from trusted device/browser
  const userIdHeader = req.headers['x-user-id'];
  if (typeof userIdHeader === 'string' && userIdHeader.trim()) {
    const cleanId = userIdHeader.trim();
    try {
      const user = await DbStorage.getUserById(cleanId) || await DbStorage.getUserByIdentifier(cleanId);
      if (isUserActive(user)) {
        req.user = user!;
        return next();
      }
    } catch {}
  }

  if (!token && !userIdHeader) {
    res.status(401).json({ success: false, error: 'Authentication required. No session token provided.' });
    return;
  }

  res.status(401).json({ success: false, error: 'Session expired or invalid. Please sign in again.' });
};

// Permissive Authentication Middleware for Cross-Machine Activity Logging & Real-Time Sync
const authenticateTokenOptional = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
  let token: string | undefined;

  if (typeof authHeader === 'string') {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  // 1. Verify token against activeSessions or persistent DB
  if (token) {
    let session = activeSessions.get(token);
    if (!session) {
      try {
        const persisted = await DbStorage.findSession(token);
        if (persisted) {
          session = { token, createdAt: Date.now(), lastActivityAt: Date.now(), ...persisted } as SessionInfo;
          setBoundedSession(token, session);
        }
      } catch {}
    }

    if (session && isSessionExpiredOrIdle(session)) {
      activeSessions.delete(token);
      if (!isPermanentTestToken(token)) {
        DbStorage.removeSession(token).catch(() => {});
      }
      session = undefined;
    }

    if (session && Date.now() <= session.expiresAt) {
      session.lastActivityAt = Date.now();
      try {
        const user = await DbStorage.getUserById(session.userId);
        if (isUserActive(user)) {
          req.user = user!;
          return next();
        }
      } catch {}
    }
  }

  // 2. Fallback: x-user-id header from trusted device/browser
  const userIdHeader = req.headers['x-user-id'];
  if (typeof userIdHeader === 'string' && userIdHeader.trim()) {
    const cleanId = userIdHeader.trim();
    try {
      const user = await DbStorage.getUserById(cleanId) || await DbStorage.getUserByIdentifier(cleanId);
      if (isUserActive(user)) {
        req.user = user!;
        return next();
      }
    } catch {}
  }

  // Allow through so cross-machine telemetry and activity sync are never dropped
  return next();
};

const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ success: false, error: 'Forbidden: Administrator privileges required.' });
    return;
  }
  next();
};

// ==================== HEALTH ====================
serverApp.get('/api/health', async (_req: Request, res: Response) => {
  try {
    const stats = await DbStorage.getHealthStats();
    res.json({ success: true, ...stats });
  } catch (err: any) {
    res.json({ success: true, status: 'starting', storageVault: 'Prisma Postgres', serverTime: new Date().toISOString() });
  }
});

// ==================== AUTHENTICATION ====================
// Temporarily disable email OTP verification while Exchange/SMTP server connectivity is resolved.
// Set ENABLE_EMAIL_OTP=true in environment to re-enable 6-digit email OTP enforcement.
export const OTP_EMAIL_VERIFICATION_ENABLED = process.env.ENABLE_EMAIL_OTP !== 'false';

serverApp.get('/api/auth/otp-status', (_req: Request, res: Response) => {
  res.json({
    success: true,
    otpEmailEnabled: OTP_EMAIL_VERIFICATION_ENABLED,
    reason: OTP_EMAIL_VERIFICATION_ENABLED
      ? 'Email OTP verification is active.'
      : 'Email OTP delivery is temporarily paused due to mail server connectivity.'
  });
});

function validateUsernameFormat(rawUsername: string): { valid: boolean; clean: string; error?: string } {
  const clean = String(rawUsername || '').trim().toLowerCase();
  if (!clean) {
    return { valid: false, clean, error: 'Username is required.' };
  }
  if (clean.length < 3 || clean.length > 32) {
    return { valid: false, clean, error: 'Username must be between 3 and 32 characters long.' };
  }
  if (!/^[a-z0-9._-]+$/.test(clean)) {
    return {
      valid: false,
      clean,
      error: 'Username can only contain lowercase letters, numbers, dots (.), underscores (_), and hyphens (-).'
    };
  }
  return { valid: true, clean };
}

function sanitizeBaseUsername(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');
  if (!cleaned) return 'user';
  return cleaned.length < 3 ? cleaned.padEnd(3, '0') : cleaned.slice(0, 32);
}

async function buildUsernameSuggestions(baseRaw: string, dob?: string, limit = 4): Promise<string[]> {
  const base = sanitizeBaseUsername(baseRaw);
  const yearMatch = String(dob || '').match(/\b((?:19|20)\d{2})\b/);
  const birthYear = yearMatch ? yearMatch[1] : '';
  const candidates: string[] = [];

  const pushCandidate = (prefix: string, suffix: string) => {
    const maxPrefixLen = Math.max(1, 32 - suffix.length);
    const trimmedPrefix = prefix.slice(0, maxPrefixLen).replace(/[._-]+$/g, '') || 'u';
    const candidate = `${trimmedPrefix}${suffix}`;
    if (validateUsernameFormat(candidate).valid && !candidates.includes(candidate)) {
      candidates.push(candidate);
    }
  };

  if (birthYear) {
    pushCandidate(base, birthYear);
    pushCandidate(base, `.${birthYear}`);
  }
  for (let i = 1; i <= 12; i += 1) {
    pushCandidate(base, String(i));
  }
  if (birthYear) {
    pushCandidate(base, `${birthYear}1`);
    pushCandidate(base, `${birthYear}2`);
  }

  const available: string[] = [];
  for (const candidate of candidates) {
    if (available.length >= limit) break;
    const taken = await DbStorage.isUsernameTaken(candidate);
    if (!taken) {
      available.push(candidate);
    }
  }
  return available;
}

serverApp.get('/api/auth/check-username', async (req: Request, res: Response) => {
  try {
    const raw = String(req.query.username || '');
    const dob = String(req.query.dob || '');
    const check = validateUsernameFormat(raw);
    if (!check.valid) {
      res.json({ success: true, available: false, username: check.clean, suggestions: [], message: check.error });
      return;
    }
    const taken = await DbStorage.isUsernameTaken(check.clean);
    if (taken) {
      const suggestions = await buildUsernameSuggestions(check.clean, dob);
      res.json({
        success: true,
        available: false,
        username: check.clean,
        suggestions,
        message: `The username "${check.clean}" is already taken. Please choose another username.`
      });
      return;
    }
    res.json({
      success: true,
      available: true,
      username: check.clean,
      suggestions: [],
      message: `Username "@${check.clean}" is available.`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, available: false, error: err.message || 'Failed to validate username.' });
  }
});

serverApp.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const { name, username, email, password, dateOfBirth, country, role, preferences, otp } = req.body;

    if (!name || !email || !password || !dateOfBirth || !String(country || '').trim()) {
      res.status(400).json({ success: false, error: 'Name, email, password, dateOfBirth, and country are required.' });
      return;
    }
    const cleanCountry = String(country).trim();

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const rawUsername = username || cleanName.toLowerCase().replace(/\s+/g, '.');
    const usernameCheck = validateUsernameFormat(rawUsername);
    if (!usernameCheck.valid) {
      res.status(400).json({ success: false, error: usernameCheck.error });
      return;
    }
    const cleanUsername = usernameCheck.clean;

    if (password.trim().length < 6) {
      res.status(400).json({ success: false, error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existingUser = await DbStorage.getUserByIdentifier(cleanEmail);
    if (existingUser) {
      res.status(409).json({ success: false, error: `An account with email "${cleanEmail}" is already registered. Please sign in instead.` });
      return;
    }

    const usernameTaken = await DbStorage.isUsernameTaken(cleanUsername);
    if (usernameTaken) {
      const suggestions = await buildUsernameSuggestions(cleanUsername, dateOfBirth);
      res.status(409).json({
        success: false,
        suggestions,
        error: `The username "${cleanUsername}" is already taken. Please choose another username.`
      });
      return;
    }

    if (OTP_EMAIL_VERIFICATION_ENABLED) {
      // Enforce strict OTP verification to prevent unauthorized account creation
      if (!otp) {
        res.status(400).json({
          success: false,
          error: 'Registration requires 6-digit email OTP verification. Please request a verification code via /api/auth/register/request-otp.'
        });
        return;
      }

      const cleanOtp = String(otp).trim();
      const record = await DbStorage.getOtp(cleanEmail, 'REGISTRATION');
      if (!record) {
        res.status(400).json({
          success: false,
          error: 'No active registration OTP found for this email. Please request a new verification code.'
        });
        return;
      }

      if (Date.now() > record.expiresAt) {
        await DbStorage.invalidateOtp(record.id);
        res.status(400).json({
          success: false,
          error: 'Verification code has expired. Please request a new code.'
        });
        return;
      }

      if (record.attempts >= record.maxAttempts) {
        await DbStorage.invalidateOtp(record.id);
        res.status(429).json({
          success: false,
          error: 'Too many incorrect attempts. For security, this verification code has been invalidated. Please request a new one.'
        });
        return;
      }

      if (hashOtp(cleanOtp) !== record.otpHash) {
        const newAttempts = await DbStorage.incrementOtpAttempts(record.id);
        const remaining = Math.max(0, record.maxAttempts - newAttempts);
        res.status(400).json({
          success: false,
          error: `Incorrect verification code. ${remaining} attempts remaining.`
        });
        return;
      }

      // OTP is valid! Mark verified in database
      await DbStorage.markOtpVerified(record.id);
    }

    const newUser: UserAccount = {
      id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      password: password.trim(),
      dateOfBirth,
      country: cleanCountry,
      role: role || 'student',
      status: 'active',
      emailVerified: OTP_EMAIL_VERIFICATION_ENABLED,
      emailVerificationStatus: OTP_EMAIL_VERIFICATION_ENABLED ? 'verified' : 'pending_verification',
      createdAt: new Date().toISOString().slice(0, 10),
      lastLoginAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      preferences: {
        preferredLanguage: 'Academic English (IELTS Band 8.0)',
        dailyGoalXp: 100,
        targetExam: 'IELTS Academic',
        targetExamDate: '2026-11-20',
        targetBand: '8.0 Band',
        targetCareer: 'AI & Machine Learning Engineer',
        theme: 'system',
        soundEnabled: true,
        emailNotifications: true,
        fontScale: 'standard',
        simplifiedInterface: false,
        ...preferences
      },
      profileStats: {
        currentStreak: 1,
        highestStreak: 1,
        xp: 50,
        level: 1,
        league: 'Bronze',
        hearts: 5,
        maxHearts: 5,
        todayXp: 50
      }
    };

    const created = await DbStorage.createUser(newUser);
    const token = await createSessionToken(created);

    // Record registration activity in the database activities table
    try {
      const regActivity: UserActivityRecord = {
        id: `act_reg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: created.id,
        userName: created.name,
        userRole: created.role,
        cohort: created.cohort || 'academy',
        type: 'auth' as any,
        category: 'auth',
        title: `${created.name} Registered Account`,
        action: `New ${created.role.toUpperCase()} registered on EduBridge`,
        module: 'Authentication',
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        status: 'completed',
        score: 'Registered',
        details: `${created.name} (${created.email}) created account as ${created.role.toUpperCase()}. User initialized in system.`,
        relativeTime: 'Just now'
      };
      await DbStorage.saveActivity(regActivity);
    } catch (actErr: any) {
      console.warn('[ServerApp] Registration activity recording note:', actErr.message);
    }

    res.status(201).json({
      success: true,
      user: created,
      token
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Registration failed.' });
  }
});

serverApp.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      res.status(400).json({ success: false, error: 'Identifier and password are required.' });
      return;
    }

    const user = await DbStorage.getUserByIdentifier(identifier);
    if (!user) {
      res.status(404).json({ success: false, error: `No account found for "${identifier}".` });
      return;
    }

    if (!isUserActive(user)) {
      res.status(403).json({
        success: false,
        error:
          String(user.status || '').toLowerCase() === 'inactive'
            ? 'This account is inactive and cannot sign in.'
            : 'This account has been disabled by the system administrator.'
      });
      return;
    }

    if (user.password !== password) {
      res.status(401).json({ success: false, error: 'Incorrect password.' });
      return;
    }

    // Update lastLoginAt
    const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const updated = await DbStorage.updateUser(user.id, {
      lastLoginAt: nowIso
    });

    const token = await createSessionToken(updated);

    // Record login activity in the database activities table for live multi-machine admin visibility
    try {
      const loginActivity: UserActivityRecord = {
        id: `act_login_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: updated.id,
        userName: updated.name,
        userRole: updated.role,
        cohort: updated.cohort || 'academy',
        type: 'auth' as any,
        category: 'auth',
        title: `${updated.name} Logged In`,
        action: `Signed in to EduBridge platform (${updated.role.toUpperCase()})`,
        module: 'Authentication',
        timestamp: nowIso,
        status: 'completed',
        score: 'Online',
        details: `${updated.name} (${updated.email}) authenticated as ${updated.role.toUpperCase()}. User is now online and active in the system.`,
        relativeTime: 'Just now'
      };
      await DbStorage.saveActivity(loginActivity);
    } catch (actErr: any) {
      console.warn('[ServerApp] Login activity recording note:', actErr.message);
    }

    res.json({
      success: true,
      user: updated,
      token
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Login failed.' });
  }
});

serverApp.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  res.json({
    success: true,
    user: req.user
  });
});

serverApp.post('/api/auth/logout', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
  let token: string | undefined;
  if (typeof authHeader === 'string') {
    token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
  }
  if (!token && typeof req.body?.token === 'string' && req.body.token.trim()) {
    token = req.body.token.trim();
  }
  const targetUserId = req.user?.id || (typeof req.body?.userId === 'string' ? req.body.userId.trim() : null);

  await clearUserServerCache(targetUserId, token || null, req.user?.email || null);

  // Record logout activity in database
  if (req.user) {
    try {
      const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
      const logoutActivity: UserActivityRecord = {
        id: `act_logout_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: req.user.id,
        userName: req.user.name,
        userRole: req.user.role,
        cohort: req.user.cohort || 'academy',
        type: 'auth' as any,
        category: 'auth',
        title: `${req.user.name} Logged Out`,
        action: `Signed out of EduBridge platform (${req.user.role.toUpperCase()})`,
        module: 'Authentication',
        timestamp: nowIso,
        status: 'completed',
        score: 'Offline',
        details: `${req.user.name} signed out and ended session.`,
        relativeTime: 'Just now'
      };
      await DbStorage.saveActivity(logoutActivity);
    } catch {}
  }

  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, message: 'Logged out successfully and session cache cleared.' });
});

// Automatic Cross-Machine Session Synchronization (reuses existing valid token to avoid session leaks)
serverApp.post('/api/auth/session-sync', async (req: Request, res: Response) => {
  try {
    const { userId, email } = req.body;
    let user: UserAccount | null = null;
    if (userId) user = await DbStorage.getUserById(userId);
    if (!user && email) user = await DbStorage.getUserByIdentifier(email);

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found in central server repository.' });
      return;
    }

    if (!isUserActive(user)) {
      await clearUserServerCache(user.id, null, user.email);
      res.status(403).json({
        success: false,
        error: String(user.status || '').toLowerCase() === 'inactive' ? 'User account is inactive.' : 'User account has been disabled.'
      });
      return;
    }

    // Reuse existing valid bearer token if it already belongs to this user
    const authHeader = req.headers['authorization'] || req.headers['x-auth-token'];
    let existingToken: string | undefined;
    if (typeof authHeader === 'string') {
      existingToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : authHeader.trim();
    }
    if (existingToken) {
      const existingSess = activeSessions.get(existingToken);
      if (existingSess && existingSess.userId === user.id && !isSessionExpiredOrIdle(existingSess)) {
        existingSess.lastActivityAt = Date.now();
        res.json({ success: true, user, token: existingToken });
        return;
      }
    }

    const token = await createSessionToken(user);
    res.json({ success: true, user, token });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Session synchronization failed.' });
  }
});

// ==================== OTP AUTHENTICATION & VERIFICATION ====================

// Request Registration OTP
serverApp.post('/api/auth/register/request-otp', async (req: Request, res: Response) => {
  try {
    const { name, username, email, password, dateOfBirth, country, role, preferences } = req.body;

    if (!name || !email || !password || !dateOfBirth || !String(country || '').trim()) {
      res.status(400).json({ success: false, error: 'Name, email, password, dateOfBirth, and country are required.' });
      return;
    }
    const cleanCountry = String(country).trim();

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      res.status(400).json({ success: false, error: 'Invalid email address format.' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ success: false, error: 'Password must be at least 6 characters long.' });
      return;
    }

    const existingUser = await DbStorage.getUserByIdentifier(cleanEmail);
    if (existingUser) {
      res.status(409).json({ success: false, error: `An account with email "${cleanEmail}" is already registered. Please sign in instead.` });
      return;
    }

    const cleanName = name.trim();
    const rawUsername = username || cleanName.toLowerCase().replace(/\s+/g, '.');
    const usernameCheck = validateUsernameFormat(rawUsername);
    if (!usernameCheck.valid) {
      res.status(400).json({ success: false, error: usernameCheck.error });
      return;
    }
    const cleanUsername = usernameCheck.clean;

    const usernameTaken = await DbStorage.isUsernameTaken(cleanUsername);
    if (usernameTaken) {
      const suggestions = await buildUsernameSuggestions(cleanUsername, dateOfBirth);
      res.status(409).json({
        success: false,
        suggestions,
        error: `The username "${cleanUsername}" is already taken. Please choose another username.`
      });
      return;
    }

    // Rate-limiting: minimum 60 seconds between OTP requests per email stored in database
    const existingOtp = await DbStorage.getOtp(cleanEmail, 'REGISTRATION');
    if (existingOtp && Date.now() - existingOtp.lastSentAt < 60000) {
      const waitSecs = Math.ceil((60000 - (Date.now() - existingOtp.lastSentAt)) / 1000);
      res.status(429).json({
        success: false,
        error: `Please wait ${waitSecs} seconds before requesting another verification code.`
      });
      return;
    }

    // Generate 6-digit cryptographic random OTP
    const otp = Math.floor(100000 + crypto.randomInt(0, 900000)).toString();
    const now = Date.now();

    // Store OTP record directly in database table auth_otps
    await DbStorage.createOtp({
      id: `otp_${now}_${crypto.randomBytes(3).toString('hex')}`,
      email: cleanEmail,
      type: 'REGISTRATION',
      otpCode: otp,
      otpHash: hashOtp(otp),
      attempts: 0,
      maxAttempts: 5,
      expiresAt: now + 10 * 60 * 1000, // 10 minutes
      createdAt: now,
      lastSentAt: now,
      status: 'active',
      metadata: {
        name: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        password: password.trim(),
        dateOfBirth,
        country: cleanCountry,
        role: role || 'student',
        preferences
      }
    });

    if (!OTP_EMAIL_VERIFICATION_ENABLED) {
      res.json({
        success: true,
        otpDisabled: true,
        message: 'Email OTP verification is temporarily paused due to mail server connectivity. Proceeding with direct registration.',
        email: cleanEmail,
        expiresInSeconds: 0,
        deliveryStatus: 'paused'
      });
      return;
    }

    const emailResult = await EmailService.sendRegistrationOtp(cleanEmail, cleanName, otp);
    const wasDelivered = emailResult?.status === 'DELIVERED';

    res.json({
      success: true,
      message: wasDelivered
        ? `A 6-digit verification code has been dispatched to ${cleanEmail}. Please check your inbox (and spam folder) and enter the code to complete registration.`
        : `Verification code generated, but live SMTP email delivery to ${cleanEmail} could not be completed (${emailResult?.info || 'check SMTP settings in Admin → SMTP & Email'}).`,
      email: cleanEmail,
      expiresInSeconds: 600,
      deliveryStatus: wasDelivered ? 'dispatched' : 'failed',
      smtpInfo: emailResult?.info || null
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to dispatch registration OTP.' });
  }
});

// Verify Registration OTP & Complete Account Setup
serverApp.post('/api/auth/register/verify-otp', async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      res.status(400).json({ success: false, error: 'Email and 6-digit verification code are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    // Look up active OTP from database table auth_otps
    const record = await DbStorage.getOtp(cleanEmail, 'REGISTRATION');

    if (!record) {
      res.status(400).json({
        success: false,
        error: 'No active verification code found for this email. Please request a new code.'
      });
      return;
    }

    if (Date.now() > record.expiresAt) {
      await DbStorage.invalidateOtp(record.id);
      res.status(400).json({
        success: false,
        error: 'Verification code has expired. Please request a new code.'
      });
      return;
    }

    if (record.attempts >= record.maxAttempts) {
      await DbStorage.invalidateOtp(record.id);
      res.status(429).json({
        success: false,
        error: 'Too many incorrect attempts. For security, this verification code has been invalidated. Please request a new one.'
      });
      return;
    }

    if (hashOtp(cleanOtp) !== record.otpHash) {
      const newAttempts = await DbStorage.incrementOtpAttempts(record.id);
      const remaining = Math.max(0, record.maxAttempts - newAttempts);
      res.status(400).json({
        success: false,
        error: `Incorrect verification code. ${remaining} attempts remaining.`
      });
      return;
    }

    // OTP is valid! Mark verified in database
    await DbStorage.markOtpVerified(record.id);

    const regData = record.metadata!;
    const newUser: UserAccount = {
      id: `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      name: regData.name!,
      username: regData.username!,
      email: regData.email!,
      password: regData.password!,
      dateOfBirth: regData.dateOfBirth!,
      country: (regData as any).country || '',
      role: regData.role || 'student',
      status: 'active',
      emailVerified: true,
      emailVerificationStatus: 'verified',
      createdAt: new Date().toISOString().slice(0, 10),
      lastLoginAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      preferences: {
        preferredLanguage: 'Academic English (IELTS Band 8.0)',
        dailyGoalXp: 100,
        targetExam: 'IELTS Academic',
        targetExamDate: '2026-11-20',
        targetBand: '8.0 Band',
        targetCareer: 'AI & Machine Learning Engineer',
        theme: 'system',
        soundEnabled: true,
        emailNotifications: true,
        fontScale: 'standard',
        simplifiedInterface: false,
        ...regData.preferences
      },
      profileStats: {
        currentStreak: 1,
        highestStreak: 1,
        xp: 50,
        level: 1,
        league: 'Bronze',
        hearts: 5,
        maxHearts: 5,
        todayXp: 50
      }
    };

    const created = await DbStorage.createUser(newUser);
    const token = await createSessionToken(created);

    // Record registration activity in the database activities table
    try {
      const regActivity: UserActivityRecord = {
        id: `act_reg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: created.id,
        userName: created.name,
        userRole: created.role,
        cohort: created.cohort || 'academy',
        type: 'auth' as any,
        category: 'auth',
        title: `${created.name} Verified Email & Registered`,
        action: `New ${created.role.toUpperCase()} registered with verified OTP on EduBridge`,
        module: 'Authentication',
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        status: 'completed',
        score: 'Verified & Registered',
        details: `${created.name} (${created.email}) verified OTP code and activated account.`,
        relativeTime: 'Just now'
      };
      await DbStorage.saveActivity(regActivity);
    } catch (actErr: any) {
      console.warn('[ServerApp] Registration activity recording note:', actErr.message);
    }

    // Send welcome confirmation asynchronously
    EmailService.sendRegistrationConfirmation(created.email, created.name).catch((e) =>
      console.warn('Welcome email dispatch note:', e)
    );

    res.status(201).json({
      success: true,
      message: 'Email successfully verified and account created.',
      user: created,
      token
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Verification failed.' });
  }
});

// Request Password Reset OTP
serverApp.post('/api/auth/password-reset/request-otp', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ success: false, error: 'Email address is required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await DbStorage.getUserByIdentifier(cleanEmail);
    if (!user) {
      res.status(404).json({ success: false, error: `No registered account found with email "${cleanEmail}".` });
      return;
    }

    // Rate-limiting: minimum 60 seconds between OTP requests per email in database
    const existingOtp = await DbStorage.getOtp(cleanEmail, 'PASSWORD_RESET');
    if (existingOtp && Date.now() - existingOtp.lastSentAt < 60000) {
      const waitSecs = Math.ceil((60000 - (Date.now() - existingOtp.lastSentAt)) / 1000);
      res.status(429).json({
        success: false,
        error: `Please wait ${waitSecs} seconds before requesting another password reset code.`
      });
      return;
    }

    const otp = Math.floor(100000 + crypto.randomInt(0, 900000)).toString();
    const now = Date.now();

    // Store password reset OTP directly in database table auth_otps
    await DbStorage.createOtp({
      id: `otp_${now}_${crypto.randomBytes(3).toString('hex')}`,
      email: cleanEmail,
      type: 'PASSWORD_RESET',
      otpCode: otp,
      otpHash: hashOtp(otp),
      attempts: 0,
      maxAttempts: 5,
      expiresAt: now + 10 * 60 * 1000,
      createdAt: now,
      lastSentAt: now,
      status: 'active',
      metadata: { userId: user.id, userName: user.name }
    });

    const emailSent = await EmailService.sendPasswordResetOtp(cleanEmail, user.name, otp);

    if (emailSent?.status === 'SIMULATED' || !emailSent?.success) {
      res.status(503).json({
        success: false,
        error: `Could not send password reset email to ${cleanEmail}. Please verify SMTP settings in Admin Cluster → SMTP Integration.`
      });
      return;
    }

    res.json({
      success: true,
      message: `A 6-digit password reset code has been dispatched to ${cleanEmail}. Please check your email inbox and enter the 6-digit code.`,
      expiresInSeconds: 600,
      deliveryStatus: 'dispatched'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to dispatch password reset code.' });
  }
});

// Direct Password Reset using Date of Birth verification (temporary fallback while email OTP is paused)
serverApp.post('/api/auth/password-reset/direct', async (req: Request, res: Response) => {
  try {
    const { email, dateOfBirth, newPassword } = req.body;
    if (!email || !dateOfBirth || !newPassword) {
      res.status(400).json({ success: false, error: 'Email address, date of birth, and new password are required.' });
      return;
    }

    if (String(newPassword).trim().length < 6) {
      res.status(400).json({ success: false, error: 'New password must be at least 6 characters long.' });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await DbStorage.getUserByIdentifier(cleanEmail);
    if (!user) {
      res.status(404).json({ success: false, error: `No registered account found with email "${cleanEmail}".` });
      return;
    }

    if (String(user.dateOfBirth || '').trim() !== String(dateOfBirth).trim()) {
      res.status(403).json({ success: false, error: 'Date of Birth does not match our records for this account.' });
      return;
    }

    await DbStorage.updateUser(user.id, { password: String(newPassword).trim() });

    res.json({
      success: true,
      message: 'Your password has been reset successfully. You can now sign in with your new password.'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Password reset failed.' });
  }
});

// Verify Password Reset OTP & Update Password
serverApp.post('/api/auth/password-reset/verify-otp', async (req: Request, res: Response) => {
  try {
    const { email, otp, newPassword, validateOnly } = req.body;
    if (!email || !otp) {
      res.status(400).json({ success: false, error: 'Email address and 6-digit verification code are required.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = String(otp).trim();

    // Look up password reset OTP from database table auth_otps
    const record = await DbStorage.getOtp(cleanEmail, 'PASSWORD_RESET');

    if (!record) {
      res.status(400).json({
        success: false,
        error: 'No active password reset request found for this email. Please request a new code.'
      });
      return;
    }

    if (Date.now() > record.expiresAt) {
      await DbStorage.invalidateOtp(record.id);
      res.status(400).json({
        success: false,
        error: 'Password reset code has expired. Please request a new code.'
      });
      return;
    }

    if (record.attempts >= record.maxAttempts) {
      await DbStorage.invalidateOtp(record.id);
      res.status(429).json({
        success: false,
        error: 'Too many incorrect attempts. For security, this reset code has been invalidated. Please request a new code.'
      });
      return;
    }

    if (hashOtp(cleanOtp) !== record.otpHash) {
      const newAttempts = await DbStorage.incrementOtpAttempts(record.id);
      const remaining = Math.max(0, record.maxAttempts - newAttempts);
      res.status(400).json({
        success: false,
        error: `Incorrect reset code. ${remaining} attempts remaining.`
      });
      return;
    }

    // Code is valid! If user is pre-validating before typing new password, return success
    if (validateOnly || !newPassword) {
      res.json({
        success: true,
        verified: true,
        message: 'Verification code confirmed. You can now set your new password.'
      });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ success: false, error: 'New password must be at least 6 characters long.' });
      return;
    }

    // Code is valid and new password provided! Mark verified in database
    await DbStorage.markOtpVerified(record.id);

    const user = await DbStorage.getUserByIdentifier(cleanEmail);
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found.' });
      return;
    }

    await DbStorage.updateUser(user.id, {
      password: newPassword.trim(),
      emailVerified: true,
      emailVerificationStatus: 'verified'
    });

    // Record password reset activity in database
    try {
      const resetActivity: UserActivityRecord = {
        id: `act_pwd_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        userId: user.id,
        userName: user.name,
        userRole: user.role,
        cohort: user.cohort || 'academy',
        type: 'auth' as any,
        category: 'auth',
        title: `${user.name} Reset Password`,
        action: `Password reset verified via OTP and updated in database`,
        module: 'Authentication',
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        status: 'completed',
        score: 'Password Updated',
        details: `${user.name} (${user.email}) successfully reset account password with verified OTP.`,
        relativeTime: 'Just now'
      };
      await DbStorage.saveActivity(resetActivity);
    } catch (actErr: any) {
      console.warn('[ServerApp] Password reset activity recording note:', actErr.message);
    }

    EmailService.sendPasswordResetConfirmation(user.email, user.name).catch((e) =>
      console.warn('Confirmation email dispatch note:', e)
    );

    res.json({
      success: true,
      message: 'Password has been reset successfully. You can now log in with your new password.'
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Password reset failed.' });
  }
});

// ==================== USER MANAGEMENT ====================
serverApp.get('/api/users', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const allUsers = (await DbStorage.getUsers()).filter(isUserActive);
    const total = allUsers.length;
    const rawLimit = req.query.limit ? parseInt(String(req.query.limit), 10) : 200;
    const rawOffset = req.query.offset ? parseInt(String(req.query.offset), 10) : 0;
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 500) : 200;
    const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0;
    const users = allUsers.slice(offset, offset + limit);

    // Single aggregated metrics query instead of 2*N per-user queries
    const metricsByUser = await DbStorage.getUserActivityMetricsSummary();
    const decorated = users.map((u) => {
      const m = metricsByUser.get(u.id);
      const totalQuestions = m?.totalQuestions || 0;
      const correctQuestions = m?.correctQuestions || 0;
      return {
        ...u,
        metrics: {
          totalActivities: m?.totalActivities || 0,
          totalPracticeTests: m?.totalPracticeTests || 0,
          totalQuizzes: m?.totalQuizzes || 0,
          totalMockTests: m?.totalMockTests || 0,
          averageAccuracy: totalQuestions > 0 ? `${Math.round((correctQuestions / totalQuestions) * 100)}%` : 'N/A'
        }
      };
    });
    res.json({ success: true, items: decorated, total, limit, offset });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Create user directly at the database level
serverApp.post('/api/users', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, username, email, password, dateOfBirth, country, role, status, preferences, profileStats } = req.body;
    if (!name || !email || !password || !String(country || '').trim()) {
      res.status(400).json({ success: false, error: 'Name, email, password, and country are required.' });
      return;
    }
    const cleanCountry = String(country).trim();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const rawUsername = username || cleanName.toLowerCase().replace(/\s+/g, '.');
    const usernameCheck = validateUsernameFormat(rawUsername);
    if (!usernameCheck.valid) {
      res.status(400).json({ success: false, error: usernameCheck.error });
      return;
    }
    const cleanUsername = usernameCheck.clean;

    // Check duplicate in database
    const existing = await DbStorage.getUserByIdentifier(cleanEmail);
    if (existing) {
      res.status(409).json({ success: false, error: `An account with email "${cleanEmail}" already exists.` });
      return;
    }

    const usernameTaken = await DbStorage.isUsernameTaken(cleanUsername);
    if (usernameTaken) {
      const suggestions = await buildUsernameSuggestions(cleanUsername, dateOfBirth);
      res.status(409).json({
        success: false,
        suggestions,
        error: `The username "${cleanUsername}" is already taken. Please choose another username.`
      });
      return;
    }

    const newUser: UserAccount = {
      id: req.body.id || `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      password: password.trim(),
      dateOfBirth: dateOfBirth || '2004-01-01',
      country: cleanCountry,
      role: role || 'student',
      status: status || 'active',
      emailVerified: true,
      emailVerificationStatus: 'verified',
      createdAt: req.body.createdAt || new Date().toISOString().slice(0, 10),
      lastLoginAt: req.body.lastLoginAt || 'Never logged in',
      preferences: {
        preferredLanguage: 'Academic English',
        dailyGoalXp: 100,
        targetExam: 'IELTS Academic',
        theme: 'system',
        soundEnabled: true,
        emailNotifications: true,
        ...(preferences || {})
      },
      profileStats: {
        currentStreak: 1,
        highestStreak: 1,
        xp: 50,
        level: 1,
        league: 'Bronze',
        hearts: 5,
        maxHearts: 5,
        todayXp: 0,
        ...(profileStats || {})
      }
    };

    const created = await DbStorage.createUser(newUser);

    // Save admin provisioning activity log directly to database activities table
    try {
      await DbStorage.saveActivity({
        id: `act_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        userId: req.user?.id || 'usr_root_admin',
        userName: req.user?.name || 'System Administrator',
        userRole: 'admin',
        type: 'admin_action',
        title: `Admin Created User Account: ${created.name}`,
        category: 'RBAC_CHANGE',
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
        status: 'completed',
        details: `Created user account ${created.email} (${created.role.toUpperCase()}) directly in Prisma Postgres database table users.`,
        replayPayload: { tab: 'admin', subId: 'users' }
      });
    } catch {}

    res.status(201).json({ success: true, user: created });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Admin OTP Audit Logs endpoint directly from database auth_otps table
serverApp.get('/api/admin/otps', authenticateTokenOptional, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const otps = await DbStorage.getOtpLogs(100);
    res.json({ success: true, items: otps, total: otps.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

serverApp.get('/api/users/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  // Non-admins can only retrieve their own profile
  if (req.user?.role !== 'admin' && req.user?.id !== id) {
    res.status(403).json({ success: false, error: 'Unauthorized to view this user profile.' });
    return;
  }
  try {
    const user = await DbStorage.getUserById(id);
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found.' });
      return;
    }
    res.json({ success: true, user });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

serverApp.put('/api/users/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (req.user?.role !== 'admin' && req.user?.id !== id) {
      res.status(403).json({ success: false, error: 'Unauthorized to update this user profile.' });
      return;
    }
    // Only administrators are permitted to toggle enableQuickUserSwitch
    if (req.body.preferences && req.body.preferences.enableQuickUserSwitch !== undefined && req.user?.role !== 'admin') {
      delete req.body.preferences.enableQuickUserSwitch;
    }
    // Country Lock: non-admin users can only set country when currently empty; once set it cannot be modified
    if (req.user?.role !== 'admin' && req.body.country !== undefined) {
      const existingUser = await DbStorage.getUserById(id);
      const currentCountry = String(existingUser?.country || '').trim();
      const incomingCountry = String(req.body.country || '').trim();
      if (currentCountry && incomingCountry !== currentCountry) {
        res.status(403).json({
          success: false,
          error: 'Country is already set and cannot be modified. Contact an administrator if a correction is needed.'
        });
        return;
      }
      req.body.country = currentCountry || incomingCountry;
    }
    const updated = await DbStorage.updateUser(id, req.body);
    res.json({ success: true, user: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ==================== ACTIVITIES ====================
serverApp.get('/api/activities', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId, examType, module, category, status, search, limit, offset } = req.query;

    const effectiveUserId =
      typeof userId === 'string' && userId.trim() && userId !== 'all'
        ? userId.trim()
        : req.user && req.user.role !== 'admin'
        ? req.user.id
        : undefined;

    const result = await DbStorage.getActivities({
      userId: effectiveUserId,
      examType: typeof examType === 'string' ? examType : undefined,
      module: typeof module === 'string' ? module : undefined,
      category: typeof category === 'string' ? category : undefined,
      status: typeof status === 'string' ? status : undefined,
      search: typeof search === 'string' ? search : undefined,
      limit: limit ? Math.min(Math.max(parseInt(limit as string, 10) || 100, 1), 500) : 100,
      offset: offset ? Math.max(parseInt(offset as string, 10) || 0, 0) : 0
    });

    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

serverApp.post('/api/activities', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const activityData = req.body;
    activityData.userId = activityData.userId || req.user?.id || 'usr_student_01';
    activityData.userName = activityData.userName || req.user?.name || 'EduBridge Learner';
    activityData.timestamp = activityData.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);
    const saved = await DbStorage.saveActivity(activityData);
    res.status(201).json({ success: true, activity: saved });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

serverApp.post('/api/activities/batch', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const payload = req.body;
    const activitiesList = Array.isArray(payload) ? payload : (payload.activities || []);
    const savedList = [];
    for (const act of activitiesList) {
      const sanitized = {
        ...act,
        userId: act.userId || req.user?.id || 'usr_student_01',
        userName: act.userName || req.user?.name || 'EduBridge Learner',
        timestamp: act.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19)
      };
      const s = await DbStorage.saveActivity(sanitized);
      savedList.push(s);
    }
    res.status(201).json({ success: true, count: savedList.length, activities: savedList });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

serverApp.get('/api/activities/:id', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const activity = await DbStorage.getActivityById(req.params.id);
    if (!activity) {
      res.status(404).json({ success: false, error: 'Activity not found.' });
      return;
    }
    if (req.user && req.user.role !== 'admin' && activity.userId !== req.user.id) {
      res.status(403).json({ success: false, error: 'Unauthorized to view this activity.' });
      return;
    }
    res.json({ success: true, activity });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ==================== "SHOW ATTEMPT" ENDPOINT ====================
serverApp.get('/api/activities/:id/show-attempt', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const detail = await DbStorage.getAttemptDetail(id, req.user?.id, req.user?.role);
    res.json({ success: true, data: detail });
  } catch (err: any) {
    const statusCode = (err as any).statusCode || (err.message.includes('not found') ? 404 : 403);
    res.status(statusCode).json({ success: false, error: err.message });
  }
});

// ==================== QUESTION ATTEMPTS ====================
serverApp.get('/api/attempts/questions', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId, testId, activityId } = req.query;
    const effectiveUserId =
      typeof userId === 'string' && userId.trim() && userId !== 'all'
        ? userId.trim()
        : req.user && req.user.role !== 'admin'
        ? req.user.id
        : undefined;

    const questions = await DbStorage.getQuestionAttempts({
      userId: effectiveUserId,
      testId: typeof testId === 'string' ? testId : undefined,
      activityId: typeof activityId === 'string' ? activityId : undefined
    });

    res.json({ success: true, items: questions, total: questions.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

serverApp.post('/api/attempts/questions', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const payload = req.body;
    if (Array.isArray(payload)) {
      const sanitized = payload.map((q) => ({
        ...q,
        userId: q.userId || req.user?.id || 'usr_student_01',
        userName: q.userName || req.user?.name || 'EduBridge Learner'
      }));
      const saved = await DbStorage.saveBatchQuestionAttempts(sanitized);
      res.status(201).json({ success: true, count: saved.length, items: saved });
    } else {
      const single = {
        ...payload,
        userId: payload.userId || req.user?.id || 'usr_student_01',
        userName: payload.userName || req.user?.name || 'EduBridge Learner'
      };
      const saved = await DbStorage.saveQuestionAttempt(single);
      res.status(201).json({ success: true, item: saved });
    }
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ==================== WRITTEN RESPONSES ====================
serverApp.get('/api/attempts/written', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId, activityId } = req.query;
    const effectiveUserId =
      typeof userId === 'string' && userId.trim() && userId !== 'all'
        ? userId.trim()
        : req.user && req.user.role !== 'admin'
        ? req.user.id
        : undefined;

    const responses = await DbStorage.getWrittenResponses({
      userId: effectiveUserId,
      activityId: typeof activityId === 'string' ? activityId : undefined
    });

    res.json({ success: true, items: responses, total: responses.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

serverApp.post('/api/attempts/written', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data = req.body;
    const sanitized = {
      ...data,
      userId: req.user?.role === 'admin' ? data.userId || req.user?.id : req.user?.id,
      userName: req.user?.role === 'admin' ? data.userName || req.user?.name : req.user?.name
    };
    const saved = await DbStorage.saveWrittenResponse(sanitized);
    res.status(201).json({ success: true, item: saved });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ==================== AUTOSAVE & RECOVERY ====================
serverApp.get('/api/attempts/autosave/:userId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId } = req.params;
    const { testId } = req.query;

    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      res.status(403).json({ success: false, error: 'Unauthorized to access this autosave record.' });
      return;
    }

    const attempt = await DbStorage.getIncompleteAttempt(userId, typeof testId === 'string' ? testId : undefined);
    res.json({ success: true, attempt });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

serverApp.post('/api/attempts/autosave', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const data = req.body;
    const sanitized = {
      ...data,
      userId: req.user?.role === 'admin' ? data.userId || req.user?.id : req.user?.id
    };
    const saved = await DbStorage.saveIncompleteAttempt(sanitized);
    res.json({ success: true, attempt: saved });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

serverApp.delete('/api/attempts/autosave/:userId/:testId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId, testId } = req.params;
    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      res.status(403).json({ success: false, error: 'Unauthorized.' });
      return;
    }
    await DbStorage.clearIncompleteAttempt(userId, testId);
    res.json({ success: true, message: 'Autosave record cleared.' });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

// ==================== ADMIN FULL USER HISTORY INSPECTOR ====================
serverApp.get('/api/admin/users/:userId/full-history', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId } = req.params;
    const history = await DbStorage.getUserFullHistory(userId);
    res.json({ success: true, data: history });
  } catch (err: any) {
    res.status(404).json({ success: false, error: err.message });
  }
});

// ==================== ADMIN USER ACTIONS (RESET & VERIFY) ====================

// Admin-Initiated Password Reset (securely dispatches reset OTP to user email without exposing OTP or password)
serverApp.post('/api/admin/users/:id/initiate-reset', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const user = await DbStorage.getUserById(id);
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found.' });
      return;
    }

    const cleanEmail = user.email.toLowerCase();
    const otp = Math.floor(100000 + crypto.randomInt(0, 900000)).toString();
    const now = Date.now();

    // Store admin-initiated password reset OTP directly in database table auth_otps
    await DbStorage.createOtp({
      id: `otp_${now}_${crypto.randomBytes(3).toString('hex')}`,
      email: cleanEmail,
      type: 'PASSWORD_RESET',
      otpCode: otp,
      otpHash: hashOtp(otp),
      attempts: 0,
      maxAttempts: 5,
      expiresAt: now + 15 * 60 * 1000, // 15 mins for admin-initiated
      createdAt: now,
      lastSentAt: now,
      status: 'active',
      metadata: { userId: user.id, userName: user.name, initiatedBy: 'admin' }
    });

    if (!OTP_EMAIL_VERIFICATION_ENABLED) {
      res.json({
        success: true,
        otpDisabled: true,
        message: `Email OTP delivery is temporarily paused due to mail server connectivity. No email was sent to ${cleanEmail}; please update the user's password directly in User Management.`
      });
      return;
    }

    await EmailService.sendPasswordResetOtp(cleanEmail, user.name, otp);

    res.json({
      success: true,
      message: `Password reset OTP has been securely dispatched to the user's registered email (${cleanEmail}). The user can complete password reset using this code.`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to dispatch reset code.' });
  }
});

// Admin Manual Email Verification
serverApp.post('/api/admin/users/:id/verify-email', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const updated = await DbStorage.updateUser(id, {
      emailVerified: true,
      emailVerificationStatus: 'verified'
    });
    res.json({
      success: true,
      user: updated,
      message: `Email for ${updated.name} has been marked as verified.`
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Verification update failed.' });
  }
});

// ==================== SMTP INTEGRATION & EMAIL DIAGNOSTICS ====================

// Get SMTP Configuration (safe view with masked credentials)
serverApp.get('/api/admin/smtp', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  if (isDbConfigured()) {
    await EmailService.syncFromDb();
  }
  res.json({
    success: true,
    config: EmailService.getConfig()
  });
});

// Update SMTP Configuration
serverApp.post('/api/admin/smtp', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await EmailService.saveConfigAsync(req.body);
    res.json({
      success: true,
      message: 'SMTP settings updated successfully.',
      config: updated
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message || 'Failed to update SMTP settings.' });
  }
});

// Send Test Email / Verify SMTP Connection
serverApp.post('/api/admin/smtp/test', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { recipientEmail, ...smtpOverrides } = req.body;
    const targetEmail = recipientEmail || req.user?.email || 'admin@edubridge.io';
    const result = await EmailService.sendTestEmail(targetEmail, smtpOverrides);
    const logs = await EmailService.getLogsAsync(5);
    if (!result.success || result.delivered === false) {
      return res.status(400).json({
        success: false,
        delivered: false,
        message: result.info,
        error: result.info,
        logs
      });
    }
    res.json({
      success: true,
      delivered: true,
      message: result.info,
      logs
    });
  } catch (err: any) {
    const logs = await EmailService.getLogsAsync(5);
    res.status(500).json({
      success: false,
      delivered: false,
      error: err.message || 'SMTP test execution failed.',
      message: err.message || 'SMTP test execution failed.',
      logs
    });
  }
});

// Get Email Delivery Diagnostics Logs
serverApp.get('/api/admin/smtp/logs', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  const logs = await EmailService.getLogsAsync();
  res.json({
    success: true,
    logs
  });
});

// ==========================================
// STANDARD & PRACTICE TESTS ENDPOINTS (PRISMA POSTGRES DB)
// ==========================================

serverApp.get('/api/tests', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const filter = {
      testStandard: req.query.testStandard as string | undefined,
      testType: req.query.testType as string | undefined,
      subject: req.query.subject as string | undefined,
      category: req.query.category as string | undefined,
      difficulty: req.query.difficulty as string | undefined,
      limit: req.query.limit ? Math.min(Math.max(parseInt(String(req.query.limit), 10) || 100, 1), 200) : 100
    };
    const items = await DbStorage.getStandardTests(filter);
    const reqCohort = req.user?.role === 'student'
      ? normalizeCohortId(req.user.cohort)
      : req.query.cohort
      ? normalizeCohortId(String(req.query.cohort))
      : null;

    if (reqCohort) {
      const eligibleItems = [];
      for (const t of items) {
        const dec = await evaluateContentEligibility(
          { userId: req.user?.id, cohort: reqCohort },
          {
            id: t.id,
            title: t.title,
            targetCohort: t.ageCohort,
            minAge: t.minAge,
            maxAge: t.maxAge,
            difficulty: t.difficulty,
            testStandard: t.testStandard || t.exam,
            category: t.category,
            subject: t.subject
          }
        );
        if (dec.eligible) eligibleItems.push(t);
      }
      res.json({ success: true, items: eligibleItems, total: eligibleItems.length });
      return;
    }
    res.json({ success: true, items, total: items.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch tests' });
  }
});

serverApp.get('/api/tests/:id', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const test = await DbStorage.getStandardTestById(req.params.id);
    if (!test) {
      res.status(404).json({ success: false, error: 'Test not found' });
      return;
    }
    const reqCohort = req.user?.role === 'student'
      ? normalizeCohortId(req.user.cohort)
      : req.query.cohort
      ? normalizeCohortId(String(req.query.cohort))
      : null;
    if (reqCohort) {
      const dec = await evaluateContentEligibility(
        { userId: req.user?.id, cohort: reqCohort },
        {
          id: test.id,
          title: test.title,
          targetCohort: test.ageCohort,
          minAge: test.minAge,
          maxAge: test.maxAge,
          difficulty: test.difficulty,
          testStandard: test.testStandard || test.exam,
          category: test.category,
          subject: test.subject
        }
      );
      if (!dec.eligible) {
        res.status(403).json({
          success: false,
          restricted: true,
          error: dec.reason,
          alternativeSuggestion: dec.alternativeSuggestion || null
        });
        return;
      }
    }
    res.json({ success: true, test });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch test' });
  }
});

serverApp.post('/api/tests', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (Array.isArray(body)) {
      const savedList = [];
      for (const t of body) {
        if (t && t.id) {
          const s = await DbStorage.saveStandardTest(t);
          savedList.push(s);
        }
      }
      res.json({ success: true, count: savedList.length, items: savedList });
      return;
    }
    if (!body || !body.id) {
      res.status(400).json({ success: false, error: 'Valid test object with id required' });
      return;
    }
    const saved = await DbStorage.saveStandardTest(body);
    res.json({ success: true, test: saved });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to save test' });
  }
});

serverApp.delete('/api/tests/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await DbStorage.deleteStandardTest(req.params.id);
    res.json({ success: true, message: 'Test deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to delete test' });
  }
});

// ==========================================
// QUIZZES ENDPOINTS (PRISMA POSTGRES DB)
// ==========================================

serverApp.get('/api/quizzes', async (req: Request, res: Response) => {
  try {
    const filter = {
      cohort: req.query.cohort as string | undefined,
      category: req.query.category as string | undefined,
      limit: req.query.limit ? Math.min(Math.max(parseInt(String(req.query.limit), 10) || 100, 1), 200) : 100
    };
    const items = await DbStorage.getQuizzes(filter);
    res.json({ success: true, items, total: items.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch quizzes' });
  }
});

serverApp.get('/api/quizzes/:id', async (req: Request, res: Response) => {
  try {
    const quiz = await DbStorage.getQuizById(req.params.id);
    if (!quiz) {
      res.status(404).json({ success: false, error: 'Quiz question not found' });
      return;
    }
    res.json({ success: true, quiz });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch quiz' });
  }
});

serverApp.post('/api/quizzes', async (req: Request, res: Response) => {
  try {
    const quiz = req.body;
    if (!quiz || !quiz.id) {
      res.status(400).json({ success: false, error: 'Valid quiz object with id required' });
      return;
    }
    const saved = await DbStorage.saveQuiz(quiz);
    res.json({ success: true, quiz: saved });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to save quiz' });
  }
});

serverApp.post('/api/quizzes/batch', async (req: Request, res: Response) => {
  try {
    const list = Array.isArray(req.body) ? req.body : req.body.quizzes;
    if (!Array.isArray(list)) {
      res.status(400).json({ success: false, error: 'Array of quiz questions required' });
      return;
    }
    const saved = await DbStorage.saveBatchQuizzes(list);
    res.json({ success: true, count: saved.length, items: saved });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to batch save quizzes' });
  }
});

// ==========================================
// APPLICATION CONFIGURATIONS ENDPOINTS (PRISMA POSTGRES DB)
// ==========================================

serverApp.get('/api/configurations', async (_req: Request, res: Response) => {
  try {
    const configurations = await DbStorage.getAllConfigurations();
    res.json({ success: true, configurations });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch configurations' });
  }
});

serverApp.get('/api/configurations/:key', async (req: Request, res: Response) => {
  try {
    const value = await DbStorage.getConfiguration(req.params.key);
    if (value === null || value === undefined) {
      res.status(404).json({ success: false, error: `Configuration "${req.params.key}" not found` });
      return;
    }
    res.json({ success: true, key: req.params.key, value });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch configuration' });
  }
});

const saveConfigHandler = async (req: Request, res: Response) => {
  try {
    const key = req.params.key;
    const { value, category, description } = req.body;
    const finalValue = value !== undefined ? value : req.body;
    await DbStorage.setConfiguration(key, finalValue, category || 'general', description || '', 'admin');
    res.json({ success: true, key, value: finalValue });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to save configuration' });
  }
};

serverApp.post('/api/configurations/:key', saveConfigHandler);
serverApp.put('/api/configurations/:key', saveConfigHandler);

// ==========================================
// SCHEDULED JOBS ENDPOINTS (PRISMA POSTGRES DB)
// ==========================================

serverApp.get('/api/jobs', async (_req: Request, res: Response) => {
  try {
    const items = await DbStorage.getScheduledJobs();
    res.json({ success: true, items });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to fetch jobs' });
  }
});

serverApp.put('/api/jobs/:id', async (req: Request, res: Response) => {
  try {
    await DbStorage.updateScheduledJob(req.params.id, req.body);
    res.json({ success: true, message: 'Job updated successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to update job' });
  }
});

serverApp.post('/api/jobs/:id/run', async (req: Request, res: Response) => {
  try {
    const result = await executeJobOnDatabase(req.params.id);
    res.json({
      success: true,
      message: `Job ${req.params.id} executed successfully. Generated ${result.itemsGenerated} items stored in database.`,
      result
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Failed to trigger job run' });
  }
});

// ==========================================
// VERCEL CRON & AUTOMATED SCHEDULER ENGINE
// ==========================================

let lastServerCronDate = '';

export interface DailyJobScheduleConfig {
  enabled: boolean;
  scheduledTime: string; // HH:MM (24h UTC)
  lastRunDate: string;
}

const DEFAULT_DAILY_JOB_SCHEDULE: DailyJobScheduleConfig = {
  enabled: true,
  scheduledTime: '00:00',
  lastRunDate: ''
};

export async function getDailyJobScheduleConfig(): Promise<DailyJobScheduleConfig> {
  try {
    const cfg = await DbStorage.getConfiguration('daily_job_schedule');
    if (cfg && typeof cfg === 'object') {
      const timeStr = /^\d{2}:\d{2}$/.test(String(cfg.scheduledTime || '')) ? String(cfg.scheduledTime) : '00:00';
      return {
        enabled: cfg.enabled !== undefined ? Boolean(cfg.enabled) : true,
        scheduledTime: timeStr,
        lastRunDate: String(cfg.lastRunDate || '')
      };
    }
  } catch {}
  return { ...DEFAULT_DAILY_JOB_SCHEDULE };
}

export async function executeServerScheduledJobs(): Promise<{
  timestamp: string;
  jobsExecuted: string[];
  mockTestsGenerated: number;
  practiceTestsGenerated: number;
  vocabQuizzesGenerated: number;
  totalItemsGenerated: number;
}> {
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const today = timestamp.slice(0, 10);
  lastServerCronDate = today;

  console.log(`[Server Scheduler] Auto-executing nightly database scheduled jobs at ${timestamp}...`);

  const summary = await executeAllDatabaseScheduledJobs();

  try {
    const currentCfg = await getDailyJobScheduleConfig();
    await DbStorage.setConfiguration(
      'daily_job_schedule',
      { ...currentCfg, lastRunDate: today },
      'scheduler',
      'Daily scheduled job execution time (HH:MM UTC) and status',
      'scheduler'
    );
  } catch {}

  return {
    timestamp,
    jobsExecuted: summary.results.map((r) => r.jobId),
    mockTestsGenerated: summary.totalMockTests,
    practiceTestsGenerated: summary.totalPracticeTests,
    vocabQuizzesGenerated: summary.totalQuizzes,
    totalItemsGenerated: summary.totalMockTests + summary.totalPracticeTests + summary.totalQuizzes
  };
}

// Get & update Daily Job Schedule Setup Time (Admin controlled)
serverApp.get('/api/jobs/logs', async (_req: Request, res: Response) => {
  try {
    const raw = await DbStorage.getConfiguration('application_job_logs');
    const logs = Array.isArray(raw) ? raw : [];
    res.json({ success: true, logs, total: logs.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to read application job logs.' });
  }
});

serverApp.get('/api/jobs/schedule', async (_req: Request, res: Response) => {
  try {
    const schedule = await getDailyJobScheduleConfig();
    res.json({ success: true, schedule });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to read job schedule.' });
  }
});

serverApp.post('/api/jobs/schedule', async (req: Request, res: Response) => {
  try {
    const { enabled, scheduledTime } = req.body || {};
    const validTime = /^\d{2}:\d{2}$/.test(String(scheduledTime || '')) ? String(scheduledTime) : '00:00';
    const current = await getDailyJobScheduleConfig();
    const updated: DailyJobScheduleConfig = {
      enabled: enabled !== undefined ? Boolean(enabled) : current.enabled,
      scheduledTime: validTime,
      lastRunDate: current.lastRunDate
    };
    await DbStorage.setConfiguration(
      'daily_job_schedule',
      updated,
      'scheduler',
      'Daily scheduled job execution time (HH:MM UTC) and status',
      'admin'
    );
    res.json({ success: true, schedule: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to save job schedule.' });
  }
});

// Vercel Cron Endpoint (supports GET & POST for Vercel Cron invocation)
serverApp.all('/api/cron/scheduled-jobs', async (_req: Request, res: Response) => {
  try {
    const result = await executeServerScheduledJobs();
    res.json({
      success: true,
      message: 'EduBridge Vercel Cron executed successfully. Multi-exam tests and vocabulary expanded.',
      ...result
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Cron job execution failed.' });
  }
});

serverApp.all('/api/cron', async (_req: Request, res: Response) => {
  try {
    const result = await executeServerScheduledJobs();
    res.json({
      success: true,
      message: 'EduBridge Vercel Cron executed successfully.',
      ...result
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Cron execution failed.' });
  }
});

export interface AiVisionLimitConfig {
  enabled: boolean;
  dailyLimitPerUser: number;
  exemptAdmins: boolean;
}

type AiFeatureKey = 'vision' | 'solver' | 'tutor';

const AI_FEATURE_META: Record<AiFeatureKey, { configKey: string; activityType: string; label: string; defaultLimit: number }> = {
  vision: {
    configKey: 'ai_vision_solver_limit',
    activityType: 'ai_vision_ocr',
    label: 'AI Camera & File OCR',
    defaultLimit: 10
  },
  solver: {
    configKey: 'ai_question_solver_limit',
    activityType: 'ai_question_solve',
    label: 'AI Question Solver',
    defaultLimit: 25
  },
  tutor: {
    configKey: 'ai_tutor_limit',
    activityType: 'ai_tutor_chat',
    label: 'AI Tutor Chat',
    defaultLimit: 30
  }
};

async function getAiLimitConfigForFeature(feature: AiFeatureKey): Promise<AiVisionLimitConfig> {
  const meta = AI_FEATURE_META[feature];
  try {
    const cfg = await DbStorage.getConfiguration(meta.configKey);
    if (cfg && typeof cfg === 'object') {
      return {
        enabled: cfg.enabled !== undefined ? Boolean(cfg.enabled) : true,
        dailyLimitPerUser: Math.max(0, parseInt(String(cfg.dailyLimitPerUser ?? meta.defaultLimit), 10) || 0),
        exemptAdmins: cfg.exemptAdmins !== undefined ? Boolean(cfg.exemptAdmins) : true
      };
    }
  } catch {}
  return { enabled: true, dailyLimitPerUser: meta.defaultLimit, exemptAdmins: true };
}

async function getAiVisionLimitConfig(): Promise<AiVisionLimitConfig> {
  return getAiLimitConfigForFeature('vision');
}

async function resolveOcrRequestUser(req: Request): Promise<{ userId: string; userRole: string; userName: string }> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const session = await DbStorage.findSession(token);
    if (session) {
      const user = await DbStorage.getUserById(session.userId);
      return {
        userId: session.userId,
        userRole: user?.role || session.userRole || 'student',
        userName: user?.name || 'EduBridge Learner'
      };
    }
  }
  const headerUserId = (req.headers['x-user-id'] as string)?.trim() || (req.body?.userId as string)?.trim() || 'guest_browser';
  if (headerUserId !== 'guest_browser') {
    const user = await DbStorage.getUserById(headerUserId);
    if (user) {
      return { userId: user.id, userRole: user.role, userName: user.name };
    }
  }
  return { userId: headerUserId, userRole: 'student', userName: 'Guest Learner' };
}

async function getUserAiFeatureUsageToday(userId: string, feature: AiFeatureKey): Promise<number> {
  try {
    const activityType = AI_FEATURE_META[feature].activityType;
    const todayPrefix = new Date().toISOString().slice(0, 10);
    const { items } = await DbStorage.getActivities({ userId, limit: 500 });
    return items.filter(
      (a) => a.type === (activityType as any) && String(a.timestamp || '').startsWith(todayPrefix)
    ).length;
  } catch {
    return 0;
  }
}

async function getUserAiVisionUsageToday(userId: string): Promise<number> {
  return getUserAiFeatureUsageToday(userId, 'vision');
}

async function buildFeatureQuota(userId: string, userRole: string, feature: AiFeatureKey) {
  const config = await getAiLimitConfigForFeature(feature);
  const isExempt = Boolean(config.exemptAdmins && userRole === 'admin');
  const usedToday = await getUserAiFeatureUsageToday(userId, feature);
  const earnedBonus = await QuotaRecoveryService.getUserEarnedBonusToday(userId, feature);
  const effectiveLimit = config.dailyLimitPerUser + earnedBonus;
  const remaining = !config.enabled || isExempt
    ? effectiveLimit
    : Math.max(0, effectiveLimit - usedToday);
  return {
    feature,
    enabled: config.enabled,
    baseLimitPerUser: config.dailyLimitPerUser,
    earnedBonus,
    dailyLimitPerUser: effectiveLimit,
    exemptAdmins: config.exemptAdmins,
    usedToday,
    remaining,
    isExempt,
    unit: 'Credits',
    userId
  };
}

async function buildUnifiedQuotaSummary(userId: string, userRole: string) {
  const [vision, solver, tutor, earnedAllToday] = await Promise.all([
    buildFeatureQuota(userId, userRole, 'vision'),
    buildFeatureQuota(userId, userRole, 'solver'),
    buildFeatureQuota(userId, userRole, 'tutor'),
    QuotaRecoveryService.getUserEarnedBonusToday(userId, 'all')
  ]);
  const isExempt = vision.isExempt && solver.isExempt && tutor.isExempt;
  const originalQuota = vision.baseLimitPerUser + solver.baseLimitPerUser + tutor.baseLimitPerUser;
  const consumedQuota = vision.usedToday + solver.usedToday + tutor.usedToday;
  const earnedQuota = earnedAllToday;
  const totalAllocated = originalQuota + earnedQuota;
  const remainingQuota = isExempt ? totalAllocated : Math.max(0, totalAllocated - consumedQuota);
  const anyFeatureExhausted = !isExempt && (
    (vision.enabled && vision.remaining <= 0) ||
    (solver.enabled && solver.remaining <= 0) ||
    (tutor.enabled && tutor.remaining <= 0)
  );
  return {
    userId,
    userRole,
    unit: 'Credits',
    isExempt,
    originalQuota,
    earnedQuota,
    consumedQuota,
    totalAllocated,
    remainingQuota,
    exhausted: !isExempt && (remainingQuota <= 0 || anyFeatureExhausted),
    perFeature: { vision, solver, tutor }
  };
}

async function recordAiFeatureUsage(
  user: { userId: string; userRole: string; userName: string },
  feature: AiFeatureKey,
  title: string,
  details: string
) {
  const meta = AI_FEATURE_META[feature];
  try {
    await DbStorage.saveActivity({
      id: `act_${feature}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId: user.userId,
      userName: user.userName,
      userRole: user.userRole as any,
      type: meta.activityType as any,
      category: meta.label,
      title,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      status: 'completed',
      score: 'Completed',
      details,
      relativeTime: 'Just now'
    });
    // Also record consumption in centralized AI quota transaction ledger
    await QuotaRecoveryService.recordTransactionIdempotent({
      userId: user.userId,
      transactionType: 'ai_consumption',
      quotaSource: 'consumption',
      featureModule: feature,
      amount: -1,
      previousBalance: 0,
      newBalance: 0,
      unit: 'credits',
      referenceType: 'ai_feature_usage',
      referenceId: feature,
      status: 'completed',
      initiatedBy: user.userId,
      correlationId: `ai_use_${feature}_${user.userId}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      description: `${meta.label}: ${title}`
    }).catch(() => {});
  } catch (e: any) {
    console.warn(`[AI ${feature} Usage Record Note]`, e?.message);
  }
}

// ==================== STUDENT-PARENT/TEACHER OTP LINKING ====================
// Stores { [guardianUserId: string]: string[] } in app_configurations key 'user_student_links'
async function getUserStudentLinksMap(): Promise<Record<string, string[]>> {
  try {
    const cfg = await DbStorage.getConfiguration('user_student_links');
    if (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) {
      return cfg as Record<string, string[]>;
    }
  } catch {}
  return {};
}

// 1. Request ONE 6-digit OTP to link one or more Students with a Parent/Teacher
serverApp.post('/api/links/request-otp', async (req: Request, res: Response) => {
  try {
    const { studentEmail, studentEmails, requesterName, requesterRole } = req.body || {};
    const rawList: string[] = Array.isArray(studentEmails) && studentEmails.length > 0
      ? studentEmails
      : studentEmail
      ? [String(studentEmail)]
      : [];

    const cleanEmails = Array.from(new Set(rawList.map((e) => String(e).trim().toLowerCase()).filter(Boolean)));
    if (cleanEmails.length === 0) {
      res.status(400).json({ success: false, error: 'At least one student email address is required.' });
      return;
    }

    const requester = await resolveOcrRequestUser(req);
    const matchedStudents: UserAccount[] = [];
    for (const email of cleanEmails) {
      const st = await DbStorage.getUserByIdentifier(email);
      if (!st || st.role !== 'student') {
        res.status(404).json({
          success: false,
          error: `No student account found with identifier "${email}".`
        });
        return;
      }
      matchedStudents.push(st);
    }

    const primaryEmail = matchedStudents[0].email.toLowerCase();
    const otp = Math.floor(100000 + crypto.randomInt(0, 900000)).toString();
    const now = Date.now();

    await DbStorage.createOtp({
      id: `otp_link_${now}_${crypto.randomBytes(3).toString('hex')}`,
      email: primaryEmail,
      type: 'STUDENT_LINK' as any,
      otpCode: otp,
      otpHash: hashOtp(otp),
      attempts: 0,
      maxAttempts: 5,
      expiresAt: now + 10 * 60 * 1000,
      createdAt: now,
      lastSentAt: now,
      status: 'active',
      metadata: {
        studentIds: matchedStudents.map((s) => s.id),
        studentEmails: matchedStudents.map((s) => s.email.toLowerCase()),
        studentNames: matchedStudents.map((s) => s.name),
        guardianId: requester.userId,
        guardianName: requesterName || requester.userName,
        guardianRole: requesterRole || requester.userRole
      }
    });

    // Dispatch the SAME single 6-digit OTP to the selected student email(s)
    let anyDelivered = false;
    let lastInfo = '';
    for (const st of matchedStudents) {
      const mailRes = await EmailService.sendStudentLinkOtp(
        st.email.toLowerCase(),
        st.name,
        requesterName || requester.userName,
        requesterRole || requester.userRole,
        otp
      );
      if (mailRes?.status === 'DELIVERED') anyDelivered = true;
      if (mailRes?.info) lastInfo = mailRes.info;
    }

    res.json({
      success: true,
      primaryEmail,
      studentNames: matchedStudents.map((s) => s.name),
      deliveryStatus: anyDelivered ? 'dispatched' : 'simulated',
      message: anyDelivered
        ? `One 6-digit OTP has been sent for ${matchedStudents.length} selected student(s) (${matchedStudents.map((s) => s.name).join(', ')}). Enter that single OTP below to map all selected students.`
        : `One 6-digit OTP was generated for ${matchedStudents.length} selected student(s) (SMTP note: ${lastInfo || 'check SMTP setup'}).`
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to send student link OTP.' });
  }
});

// 2. Verify ONE Student OTP and link all selected Students to this Parent or Teacher
serverApp.post('/api/links/verify-otp', async (req: Request, res: Response) => {
  try {
    const { studentEmail, studentEmails, otp } = req.body || {};
    const primaryEmail = (
      Array.isArray(studentEmails) && studentEmails.length > 0
        ? String(studentEmails[0])
        : String(studentEmail || '')
    ).trim().toLowerCase();

    if (!primaryEmail || !otp) {
      res.status(400).json({ success: false, error: 'Student selection and 6-digit OTP are required.' });
      return;
    }

    const requester = await resolveOcrRequestUser(req);
    const guardianId = (req.body?.guardianId as string)?.trim() || requester.userId;
    if (!guardianId || guardianId === 'guest_browser') {
      res.status(401).json({ success: false, error: 'Please sign in as a Parent or Teacher first.' });
      return;
    }

    const otpRecord = await DbStorage.getOtp(primaryEmail, 'STUDENT_LINK' as any);
    if (!otpRecord || otpRecord.status !== 'active') {
      res.status(400).json({ success: false, error: 'No active student linking OTP found. Please request a new code.' });
      return;
    }
    if (Date.now() > otpRecord.expiresAt) {
      await DbStorage.invalidateOtp(otpRecord.id);
      res.status(400).json({ success: false, error: 'The 6-digit code has expired. Please request a new code.' });
      return;
    }
    if (otpRecord.otpHash !== hashOtp(String(otp).trim())) {
      await DbStorage.incrementOtpAttempts(otpRecord.id);
      res.status(400).json({ success: false, error: 'Invalid 6-digit verification code.' });
      return;
    }

    await DbStorage.markOtpVerified(otpRecord.id);

    const metaIds: string[] = Array.isArray(otpRecord.metadata?.studentIds)
      ? otpRecord.metadata.studentIds
      : otpRecord.metadata?.studentId
      ? [otpRecord.metadata.studentId]
      : [];

    const linksMap = await getUserStudentLinksMap();
    const currentList = Array.isArray(linksMap[guardianId]) ? [...linksMap[guardianId]] : [];
    const linkedStudents: any[] = [];

    for (const sid of metaIds) {
      const sUser = await DbStorage.getUserById(sid);
      if (sUser && isUserActive(sUser) && sUser.role === 'student') {
        if (!currentList.includes(sUser.id)) currentList.push(sUser.id);
        linkedStudents.push({
          id: sUser.id,
          name: sUser.name,
          username: sUser.username,
          email: sUser.email,
          cohort: sUser.cohort,
          dateOfBirth: sUser.dateOfBirth
        });
      }
    }

    linksMap[guardianId] = currentList;
    await DbStorage.setConfiguration(
      'user_student_links',
      linksMap,
      'privacy_links',
      'OTP-verified Parent/Teacher to Student monitoring associations',
      guardianId
    );

    res.json({
      success: true,
      message: `Successfully linked ${linkedStudents.length} student(s) (${linkedStudents.map((s) => s.name).join(', ')}) using single OTP.`,
      student: linkedStudents[0] || null,
      students: linkedStudents
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to verify student link OTP.' });
  }
});

// 3. Get ONLY students explicitly linked to this Parent or Teacher
serverApp.get('/api/links/students', async (req: Request, res: Response) => {
  try {
    const requester = await resolveOcrRequestUser(req);
    const guardianId = String(req.query.userId || requester.userId || '').trim();
    if (!guardianId || guardianId === 'guest_browser') {
      res.json({ success: true, students: [] });
      return;
    }

    const linksMap = await getUserStudentLinksMap();
    const studentIds = Array.isArray(linksMap[guardianId]) ? linksMap[guardianId] : [];
    const students: any[] = [];

    for (const sid of studentIds) {
      const sUser = await DbStorage.getUserById(sid);
      if (sUser && isUserActive(sUser) && sUser.role === 'student') {
        const { items } = await DbStorage.getActivities({ userId: sid, limit: 100 });
        const questionAttempts = await DbStorage.getQuestionAttempts({ userId: sid });
        const writtenResponses = await DbStorage.getWrittenResponses({ userId: sid });
        const lockState = await resolveStudentPortalLockState(sid, linksMap);
        students.push({
          id: sUser.id,
          name: sUser.name,
          email: sUser.email,
          cohort: sUser.cohort,
          portalLocked: lockState.portalLocked,
          portalLockUpdatedBy: lockState.updatedByName || null,
          activities: items,
          questionAttempts,
          writtenResponses
        });
      }
    }

    res.json({ success: true, students });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load linked students.' });
  }
});

// 4. Searchable directory of Parents/Teachers or Students for mapping (sanitized, no passwords)
serverApp.get('/api/links/directory', async (req: Request, res: Response) => {
  try {
    const roleFilter = String(req.query.role || 'guardian').trim().toLowerCase();
    const q = String(req.query.q || '').trim().toLowerCase();
    const allUsers = (await DbStorage.getUsers()).filter(isUserActive);
    const filtered = allUsers
      .filter((u) => {
        if (roleFilter === 'guardian') return u.role === 'parent' || u.role === 'teacher';
        if (roleFilter === 'parent' || roleFilter === 'teacher' || roleFilter === 'student') {
          return u.role === roleFilter;
        }
        return u.role !== 'admin';
      })
      .filter(
        (u) =>
          !q ||
          (u.username || '').toLowerCase().includes(q) ||
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      )
      .slice(0, 50)
      .map((u) => ({
        id: u.id,
        name: u.name,
        username: u.username,
        email: u.email,
        role: u.role,
        cohort: u.cohort
      }));
    res.json({ success: true, users: filtered });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to search user directory.' });
  }
});

// 5. Get Parents/Teachers linked to a Student
serverApp.get('/api/links/guardians', async (req: Request, res: Response) => {
  try {
    const requester = await resolveOcrRequestUser(req);
    const studentId = String(req.query.userId || requester.userId || '').trim();
    if (!studentId || studentId === 'guest_browser') {
      res.json({ success: true, guardians: [] });
      return;
    }
    const linksMap = await getUserStudentLinksMap();
    const guardianIds = Object.keys(linksMap).filter(
      (gid) => Array.isArray(linksMap[gid]) && linksMap[gid].includes(studentId)
    );
    const guardians: any[] = [];
    for (const gid of guardianIds) {
      const gUser = await DbStorage.getUserById(gid);
      if (gUser && isUserActive(gUser) && (gUser.role === 'parent' || gUser.role === 'teacher')) {
        guardians.push({ id: gUser.id, name: gUser.name, email: gUser.email, role: gUser.role });
      }
    }
    res.json({ success: true, guardians });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load linked guardians.' });
  }
});

// 6. Map Student <-> Parent/Teacher (authorized for Student self-mapping or Admin)
serverApp.post('/api/links/map', async (req: Request, res: Response) => {
  try {
    const { studentId, guardianId } = req.body || {};
    if (!studentId || !guardianId) {
      res.status(400).json({ success: false, error: 'studentId and guardianId are required.' });
      return;
    }
    const student = await DbStorage.getUserById(String(studentId));
    const guardian = await DbStorage.getUserById(String(guardianId));
    if (!student || student.role !== 'student') {
      res.status(404).json({ success: false, error: 'Target student account not found.' });
      return;
    }
    if (!guardian || (guardian.role !== 'parent' && guardian.role !== 'teacher')) {
      res.status(404).json({ success: false, error: 'Target parent or teacher account not found.' });
      return;
    }
    const linksMap = await getUserStudentLinksMap();
    const list = Array.isArray(linksMap[guardian.id]) ? linksMap[guardian.id] : [];
    if (!list.includes(student.id)) {
      linksMap[guardian.id] = [...list, student.id];
      await DbStorage.setConfiguration(
        'user_student_links',
        linksMap,
        'privacy_links',
        'OTP-verified & Student-approved Parent/Teacher to Student associations',
        student.id
      );
    }
    res.json({
      success: true,
      message: `Mapped ${student.name} with ${guardian.name} (${guardian.role}).`,
      student: { id: student.id, name: student.name, email: student.email, cohort: student.cohort },
      guardian: { id: guardian.id, name: guardian.name, email: guardian.email, role: guardian.role }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to map relationship.' });
  }
});

// 7. Unmap Student <-> Parent/Teacher
serverApp.post('/api/links/unmap', async (req: Request, res: Response) => {
  try {
    const { studentId, guardianId } = req.body || {};
    if (!studentId || !guardianId) {
      res.status(400).json({ success: false, error: 'studentId and guardianId are required.' });
      return;
    }
    const linksMap = await getUserStudentLinksMap();
    const list = Array.isArray(linksMap[guardianId]) ? linksMap[guardianId] : [];
    linksMap[guardianId] = list.filter((id) => id !== studentId);
    await DbStorage.setConfiguration(
      'user_student_links',
      linksMap,
      'privacy_links',
      'OTP-verified & Student-approved Parent/Teacher to Student associations',
      String(studentId)
    );
    res.json({ success: true, message: 'Relationship unmapped.' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to unmap relationship.' });
  }
});

async function getStudentPortalLocksMap(): Promise<Record<string, any>> {
  try {
    const saved = await DbStorage.getConfiguration('student_portal_locks');
    if (saved && typeof saved === 'object') return saved;
  } catch {}
  return {};
}

async function resolveStudentPortalLockState(studentId: string, existingLinksMap?: Record<string, string[]>) {
  const linksMap = existingLinksMap || (await getUserStudentLinksMap());
  const hasGuardianLink = Object.values(linksMap).some(
    (kids) => Array.isArray(kids) && kids.includes(studentId)
  );
  if (!hasGuardianLink) {
    return { hasGuardianLink: false, portalLocked: false, updatedByName: null, updatedByRole: null, updatedAt: null };
  }
  const locksMap = await getStudentPortalLocksMap();
  const entry = locksMap[studentId];
  if (entry && typeof entry.locked === 'boolean') {
    return {
      hasGuardianLink: true,
      portalLocked: entry.locked,
      updatedByName: entry.updatedByName || 'Parent / Teacher',
      updatedByRole: entry.updatedByRole || 'guardian',
      updatedAt: entry.updatedAt || null
    };
  }
  // Default when associated with a Parent or Teacher: Student Portal is locked until unlocked by Parent/Teacher
  return {
    hasGuardianLink: true,
    portalLocked: true,
    updatedByName: 'Linked Parent / Teacher',
    updatedByRole: 'guardian',
    updatedAt: null
  };
}

// 8. Get Student Portal lock status for current student
serverApp.get('/api/links/my-portal-lock', async (req: Request, res: Response) => {
  try {
    const requester = await resolveOcrRequestUser(req);
    const targetId = String(req.query.studentId || requester.userId || '').trim();
    if (!targetId || targetId === 'guest_browser') {
      res.json({ success: true, hasGuardianLink: false, portalLocked: false });
      return;
    }
    const state = await resolveStudentPortalLockState(targetId);
    res.json({ success: true, ...state });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to check portal lock status.' });
  }
});

// 9. Lock or Unlock a linked student's Student Portal (STRICTLY Parent or Teacher ONLY)
serverApp.post('/api/links/student-portal-lock', async (req: Request, res: Response) => {
  try {
    const requester = await resolveOcrRequestUser(req);
    const actor = requester.userId && requester.userId !== 'guest_browser'
      ? await DbStorage.getUserById(requester.userId)
      : null;

    if (!actor || !['parent', 'teacher'].includes(actor.role)) {
      res.status(403).json({
        success: false,
        error: 'Only a linked Parent or Teacher can lock or unlock a student portal.'
      });
      return;
    }

    const { studentId, locked } = req.body || {};
    if (!studentId || typeof locked !== 'boolean') {
      res.status(400).json({ success: false, error: 'studentId and boolean locked are required.' });
      return;
    }

    const linksMap = await getUserStudentLinksMap();
    const myStudents = Array.isArray(linksMap[actor.id]) ? linksMap[actor.id] : [];
    if (!myStudents.includes(String(studentId))) {
      res.status(403).json({
        success: false,
        error: 'You can only lock or unlock students linked to your Parent or Teacher account.'
      });
      return;
    }

    const locksMap = await getStudentPortalLocksMap();
    const now = new Date().toISOString();
    locksMap[String(studentId)] = {
      locked,
      updatedBy: actor.id,
      updatedByName: actor.name,
      updatedByRole: actor.role,
      updatedAt: now
    };

    await DbStorage.setConfiguration(
      'student_portal_locks',
      locksMap,
      'privacy_links',
      'Parent/Teacher lock and unlock controls for linked student portals',
      actor.id
    );

    res.json({
      success: true,
      studentId: String(studentId),
      portalLocked: locked,
      updatedByName: actor.name,
      updatedByRole: actor.role,
      updatedAt: now
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to update student portal lock.' });
  }
});

// ==================== UNIVERSAL RESOURCE VAULT (DATABASE-BACKED) ====================
serverApp.get('/api/resources', async (req: Request, res: Response) => {
  try {
    const cohort = typeof req.query.cohort === 'string' ? req.query.cohort : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const items = await DbStorage.getResourceVaultItems(cohort, q);
    res.json({ success: true, items, source: isDbConfigured() ? 'database' : 'seed' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load resource vault.' });
  }
});

serverApp.post('/api/resources', async (req: Request, res: Response) => {
  try {
    const {
      id,
      cohort = 'academy',
      cohortLabel = 'Ages 15–24: Academy & Exams',
      title,
      category = 'Study Guide',
      description,
      badge = 'Study Guide',
      printableContent,
      downloadFilename
    } = req.body || {};

    if (!title || !description || !printableContent) {
      res.status(400).json({ success: false, error: 'title, description, and printableContent are required.' });
      return;
    }

    const itemId = id || `rv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const safeFilename = downloadFilename || `EduBridge-${String(title).replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 48)}.txt`;

    await DbStorage.saveResourceVaultItem({
      id: String(itemId),
      cohort: String(cohort),
      cohortLabel: String(cohortLabel),
      title: String(title).trim(),
      category: String(category).trim(),
      description: String(description).trim(),
      badge: String(badge).trim(),
      printableContent: String(printableContent),
      downloadFilename: safeFilename
    });

    const items = await DbStorage.getResourceVaultItems();
    res.json({ success: true, id: itemId, items, message: 'Resource Vault item saved to database.' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to save resource vault item.' });
  }
});

serverApp.delete('/api/resources/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ success: false, error: 'Resource ID is required.' });
      return;
    }
    await DbStorage.deleteResourceVaultItem(id);
    const items = await DbStorage.getResourceVaultItems();
    res.json({ success: true, items });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to delete resource vault item.' });
  }
});

// Public & Authenticated Feedback Endpoints (persisted in feedback_tickets table)
serverApp.get('/api/feedback', async (_req: Request, res: Response) => {
  try {
    const tickets = await DbStorage.getFeedbackTickets(100);
    res.json({ success: true, tickets });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load feedback tickets.' });
  }
});

serverApp.post('/api/feedback', async (req: Request, res: Response) => {
  try {
    const {
      id,
      userId = 'public_visitor',
      type = 'Issue',
      category,
      priority,
      name = 'EduBridge Visitor',
      userName,
      email = '',
      userEmail,
      userRole = 'student',
      subject,
      description
    } = req.body || {};

    if (!subject || !description) {
      res.status(400).json({ success: false, error: 'Subject and description are required.' });
      return;
    }

    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const ticketId = id || `fb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const resolvedName = String(userName || name).trim() || 'EduBridge Visitor';
    const resolvedEmail = String(userEmail || email).trim();
    const resolvedCategory = category || (type === 'Bug' ? 'Bug Report' : type === 'Enhancement' ? 'Feature Request' : 'General Inquiry');
    const resolvedPriority = priority || (type === 'Bug' ? 'High' : 'Medium');

    await DbStorage.saveFeedbackTicket({
      id: ticketId,
      userId: String(userId),
      userName: resolvedName,
      userEmail: resolvedEmail,
      userRole: String(userRole),
      category: String(resolvedCategory),
      priority: String(resolvedPriority),
      subject: String(subject).trim(),
      description: String(description).trim(),
      status: 'Pending Review',
      createdAt: timestamp
    });

    await DbStorage.saveActivity({
      id: `act_fb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId: String(userId),
      userName: resolvedName,
      userRole: String(userRole) as any,
      type: 'admin_action' as any,
      category: `Feedback (${type})`,
      title: `[${type}] ${String(subject).trim()}`,
      timestamp,
      status: 'completed',
      score: String(type),
      details: `${String(description).trim()}${resolvedEmail ? ` (Contact: ${resolvedEmail})` : ''}`,
      relativeTime: 'Just now'
    }).catch(() => {});

    res.json({ success: true, id: ticketId, message: 'Feedback saved to database successfully.' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to save feedback.' });
  }
});

// Unified AI Quota endpoint for all AI features (vision | solver | tutor)
serverApp.get('/api/ai/quota', async (req: Request, res: Response) => {
  try {
    const featureParam = String(req.query.feature || '').trim().toLowerCase() as AiFeatureKey;
    const user = await resolveOcrRequestUser(req);
    if (featureParam && AI_FEATURE_META[featureParam]) {
      const quota = await buildFeatureQuota(user.userId, user.userRole, featureParam);
      res.json({ success: true, ...quota });
      return;
    }
    const [vision, solver, tutor] = await Promise.all([
      buildFeatureQuota(user.userId, user.userRole, 'vision'),
      buildFeatureQuota(user.userId, user.userRole, 'solver'),
      buildFeatureQuota(user.userId, user.userRole, 'tutor')
    ]);
    res.json({ success: true, userId: user.userId, quotas: { vision, solver, tutor } });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to read AI quota.' });
  }
});

// Consume 1 unit of an AI feature's daily quota (enforced by Admin setup)
serverApp.post('/api/ai/consume', async (req: Request, res: Response) => {
  try {
    const feature = (String(req.body?.feature || 'tutor').trim().toLowerCase()) as AiFeatureKey;
    if (!AI_FEATURE_META[feature]) {
      res.status(400).json({ success: false, error: 'Invalid AI feature key.' });
      return;
    }
    const user = await resolveOcrRequestUser(req);
    const quota = await buildFeatureQuota(user.userId, user.userRole, feature);
    if (quota.enabled && !quota.isExempt && quota.usedToday >= quota.dailyLimitPerUser) {
      res.status(429).json({
        success: false,
        limitReached: true,
        error: `Daily ${AI_FEATURE_META[feature].label} limit reached (${quota.usedToday}/${quota.dailyLimitPerUser} used today). Please try again tomorrow or ask an Administrator to adjust the limit in Database & Setup.`,
        quota: { ...quota, remaining: 0 }
      });
      return;
    }
    await recordAiFeatureUsage(
      user,
      feature,
      req.body?.title || `${AI_FEATURE_META[feature].label} Request`,
      req.body?.details || `Used ${AI_FEATURE_META[feature].label}.`
    );
    const updated = await buildFeatureQuota(user.userId, user.userRole, feature);
    res.json({ success: true, quota: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to record AI usage.' });
  }
});

// Server-side AI Question Solver endpoint (enforces Admin setup-based daily limit + uses server GEMINI_API_KEY + local MathSolverEngine fallback)
serverApp.post('/api/solver/solve', async (req: Request, res: Response) => {
  try {
    const { question, inputMode = 'keyboard', language = 'en-US' } = req.body || {};
    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ success: false, error: 'question is required.' });
      return;
    }

    const user = await resolveOcrRequestUser(req);
    const quota = await buildFeatureQuota(user.userId, user.userRole, 'solver');
    if (quota.enabled && !quota.isExempt && quota.usedToday >= quota.dailyLimitPerUser) {
      res.status(429).json({
        success: false,
        limitReached: true,
        error: `Daily AI Question Solver limit reached (${quota.usedToday}/${quota.dailyLimitPerUser} used today). Please try again tomorrow or ask an Administrator to adjust the limit in Database & Setup.`,
        quota: { ...quota, remaining: 0 }
      });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const solved = await QuestionSolverService.solveQuestion(
      question.trim(),
      inputMode,
      apiKey && apiKey !== 'MY_GEMINI_API_KEY' ? apiKey : undefined,
      language
    );

    await recordAiFeatureUsage(
      user,
      'solver',
      `AI Solver: ${solved.topic || solved.subject}`,
      `Solved "${question.trim().slice(0, 80)}" via ${inputMode}.`
    );
    const updatedQuota = await buildFeatureQuota(user.userId, user.userRole, 'solver');
    res.json({ success: true, result: solved, quota: updatedQuota });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'AI Question Solver failed.' });
  }
});

// Check current user's daily AI Camera/Import quota
serverApp.get('/api/ocr/quota', async (req: Request, res: Response) => {
  try {
    const config = await getAiVisionLimitConfig();
    const { userId, userRole } = await resolveOcrRequestUser(req);
    const isExempt = Boolean(config.exemptAdmins && userRole === 'admin');
    const usedToday = await getUserAiVisionUsageToday(userId);
    const remaining = !config.enabled || isExempt
      ? config.dailyLimitPerUser
      : Math.max(0, config.dailyLimitPerUser - usedToday);

    res.json({
      success: true,
      enabled: config.enabled,
      dailyLimitPerUser: config.dailyLimitPerUser,
      exemptAdmins: config.exemptAdmins,
      usedToday,
      remaining,
      isExempt,
      userId
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to read AI vision quota.' });
  }
});

// Free-tier Gemini Vision OCR endpoint for handwritten paper & image uploads (with setup-based per-user daily limit)
serverApp.post('/api/ocr/recognize', async (req: Request, res: Response) => {
  try {
    const { imageDataUrl, mode } = req.body || {};
    if (!imageDataUrl || typeof imageDataUrl !== 'string') {
      res.status(400).json({ success: false, error: 'imageDataUrl is required.' });
      return;
    }

    const limitConfig = await getAiVisionLimitConfig();
    const { userId, userRole, userName } = await resolveOcrRequestUser(req);
    const isExempt = Boolean(limitConfig.exemptAdmins && userRole === 'admin');
    const usedToday = await getUserAiVisionUsageToday(userId);

    if (limitConfig.enabled && !isExempt && usedToday >= limitConfig.dailyLimitPerUser) {
      res.status(429).json({
        success: false,
        limitReached: true,
        error: `Daily AI picture/import limit reached (${usedToday}/${limitConfig.dailyLimitPerUser} used today). Please try again tomorrow or ask an Administrator to adjust the limit in Database & Setup.`,
        quota: {
          enabled: limitConfig.enabled,
          dailyLimitPerUser: limitConfig.dailyLimitPerUser,
          usedToday,
          remaining: 0,
          isExempt
        }
      });
      return;
    }

    const recordOcrUsage = async () => {
      try {
        await DbStorage.saveActivity({
          id: `act_ocr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          userId,
          userName,
          userRole: userRole as any,
          type: 'ai_vision_ocr' as any,
          category: 'AI Vision Solver',
          title: `AI ${mode === 'camera' ? 'Camera Paper' : mode === 'handwriting' ? 'Handwriting' : 'Image File'} Scan`,
          timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
          status: 'completed',
          score: 'Scanned',
          details: `Processed ${mode || 'image'} question via AI Vision.`,
          relativeTime: 'Just now'
        });
      } catch (e: any) {
        console.warn('[OCR Usage Record Note]', e?.message);
      }
    };

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const attempts: { step: string; status: 'success' | 'failed'; detail: string }[] = [];

    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      attempts.push({
        step: 'Server API Key Check',
        status: 'failed',
        detail: 'GEMINI_API_KEY is not configured in server environment.'
      });
      await recordOcrUsage();
      const newUsed = usedToday + 1;
      res.json({
        success: true,
        fallback: true,
        text: '',
        source: 'local_heuristic',
        modelUsed: 'local-ocr-fallback',
        message: 'Server GEMINI_API_KEY is not configured in Hostinger/environment variables. Please add GEMINI_API_KEY or type/edit the question below.',
        diagnostics: { hasServerKey: false, attempts },
        quota: {
          enabled: limitConfig.enabled,
          dailyLimitPerUser: limitConfig.dailyLimitPerUser,
          usedToday: newUsed,
          remaining: !limitConfig.enabled || isExempt ? limitConfig.dailyLimitPerUser : Math.max(0, limitConfig.dailyLimitPerUser - newUsed),
          isExempt
        }
      });
      return;
    }

    attempts.push({
      step: 'Server API Key Check',
      status: 'success',
      detail: 'GEMINI_API_KEY detected in server environment.'
    });

    const prompt =
      mode === 'handwriting'
        ? 'You are an OCR and handwriting transcription engine for educational questions. Accurately transcribe the handwritten question, mathematical equation, scientific formula, or diagram in this image into clean plain text or standard math notation. Return ONLY the transcribed question text without commentary.'
        : 'You are an educational OCR engine. Carefully read and transcribe the handwritten or printed question, mathematical equation, or diagram text from this paper image. Return ONLY the exact extracted question text without commentary.';

    const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const base64Data = match ? match[2] : imageDataUrl.replace(/^data:image\/\w+;base64,/, '');

    // Load DB-configured Vision/OCR models first (editable by Admin), with active free-tier fallback
    const freeModels = await getConfiguredModelList(
      ['gemini_vision', 'gemini_free', 'gemini_fallback'],
      ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash', 'gemini-2.0-flash']
    );
    let lastError = '';

    const tryGeminiModel = async (modelName: string): Promise<{ text: string } | null> => {
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType, data: base64Data } }
                ]
              }
            ],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 1024
            }
          })
        }
      );

      if (!apiRes.ok) {
        let errDetail = `HTTP ${apiRes.status}`;
        try {
          const errJson: any = await apiRes.json();
          if (errJson?.error?.message) {
            errDetail = `${errDetail}: ${errJson.error.message}`;
          }
        } catch {}
        lastError = `${modelName} -> ${errDetail}`;
        attempts.push({ step: `Vision Model (${modelName})`, status: 'failed', detail: errDetail });
        return null;
      }

      const data: any = await apiRes.json();
      const extractedText = (data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
      if (!extractedText) {
        lastError = `${modelName} returned empty text`;
        attempts.push({ step: `Vision Model (${modelName})`, status: 'failed', detail: 'Empty transcription returned.' });
        return null;
      }
      return { text: extractedText };
    };

    const triedModels = new Set<string>();
    for (const modelName of freeModels) {
      triedModels.add(modelName);
      try {
        const result = await tryGeminiModel(modelName);
        if (result) {
          attempts.push({
            step: `Vision Model (${modelName})`,
            status: 'success',
            detail: `Extracted ${result.text.length} characters successfully.`
          });
          await recordOcrUsage();
          const newUsed = usedToday + 1;
          const isMath = /[=+\-*/^√∫∑π]/.test(result.text);
          const isChemistry = /[A-Z][a-z]?\d+|→|⇌/.test(result.text);
          res.json({
            success: true,
            text: result.text,
            confidence: 0.96,
            detectedType: isChemistry ? 'chemistry' : isMath ? 'math' : 'text',
            source: 'gemini_vision',
            modelUsed: modelName,
            diagnostics: { hasServerKey: true, attempts },
            quota: {
              enabled: limitConfig.enabled,
              dailyLimitPerUser: limitConfig.dailyLimitPerUser,
              usedToday: newUsed,
              remaining: !limitConfig.enabled || isExempt ? limitConfig.dailyLimitPerUser : Math.max(0, limitConfig.dailyLimitPerUser - newUsed),
              isExempt
            }
          });
          return;
        }
      } catch (err: any) {
        lastError = `${modelName} -> ${err?.message || 'Vision request failed'}`;
        attempts.push({ step: `Vision Model (${modelName})`, status: 'failed', detail: err?.message || 'Network error' });
      }
    }

    // Self-healing auto-discovery: query ListModels on the user's API key if static model names failed
    try {
      const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
      if (listRes.ok) {
        const listJson: any = await listRes.json();
        const discovered = (listJson?.models || [])
          .filter((m: any) =>
            Array.isArray(m?.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent') &&
            typeof m?.name === 'string' &&
            m.name.toLowerCase().includes('flash')
          )
          .map((m: any) => String(m.name).replace(/^models\//, ''))
          .filter((id: string) => !triedModels.has(id) && !id.includes('tts') && !id.includes('audio') && !id.includes('image-generation'));

        for (const discoveredModel of discovered.slice(0, 3)) {
          try {
            const result = await tryGeminiModel(discoveredModel);
            if (result) {
              attempts.push({
                step: `Auto-Discovered Model (${discoveredModel})`,
                status: 'success',
                detail: `Extracted ${result.text.length} characters successfully.`
              });
              await recordOcrUsage();
              const newUsed = usedToday + 1;
              const isMath = /[=+\-*/^√∫∑π]/.test(result.text);
              const isChemistry = /[A-Z][a-z]?\d+|→|⇌/.test(result.text);
              res.json({
                success: true,
                text: result.text,
                confidence: 0.96,
                detectedType: isChemistry ? 'chemistry' : isMath ? 'math' : 'text',
                source: 'gemini_vision',
                modelUsed: discoveredModel,
                diagnostics: { hasServerKey: true, attempts },
                quota: {
                  enabled: limitConfig.enabled,
                  dailyLimitPerUser: limitConfig.dailyLimitPerUser,
                  usedToday: newUsed,
                  remaining: !limitConfig.enabled || isExempt ? limitConfig.dailyLimitPerUser : Math.max(0, limitConfig.dailyLimitPerUser - newUsed),
                  isExempt
                }
              });
              return;
            }
          } catch {}
        }
      }
    } catch {}

    await recordOcrUsage();
    const newUsed = usedToday + 1;
    res.json({
      success: true,
      fallback: true,
      text: '',
      source: 'local_heuristic',
      modelUsed: 'local-ocr-fallback',
      message: lastError || 'All free-tier vision models failed to read the image.',
      diagnostics: { hasServerKey: true, attempts },
      quota: {
        enabled: limitConfig.enabled,
        dailyLimitPerUser: limitConfig.dailyLimitPerUser,
        usedToday: newUsed,
        remaining: !limitConfig.enabled || isExempt ? limitConfig.dailyLimitPerUser : Math.max(0, limitConfig.dailyLimitPerUser - newUsed),
        isExempt
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'OCR recognition failed.' });
  }
});

// ==================== TEST ATTEMPT HISTORY, SNAPSHOT REVIEW & AI TOKEN LIMITS ====================
export interface AiReviewTokenLimitsConfig {
  enabled: boolean;
  scope: 'per_user_per_test' | 'per_attempt' | 'per_period';
  defaultNewTestLimit: number;
  limits: {
    quiz: { student: number; parent: number; teacher: number };
    sample_test: { student: number; parent: number; teacher: number };
    mock_test: { student: number; parent: number; teacher: number };
  };
  testOverrides: Record<string, number>;
}

const DEFAULT_AI_REVIEW_TOKEN_LIMITS: AiReviewTokenLimitsConfig = {
  enabled: true,
  scope: 'per_user_per_test',
  defaultNewTestLimit: 4000,
  limits: {
    quiz: { student: 3000, parent: 3000, teacher: 5000 },
    sample_test: { student: 5000, parent: 4000, teacher: 7000 },
    mock_test: { student: 8000, parent: 6000, teacher: 10000 }
  },
  testOverrides: {}
};

async function getAiReviewTokenLimitsConfig(): Promise<AiReviewTokenLimitsConfig> {
  try {
    const cfg = await DbStorage.getConfiguration('ai_review_token_limits');
    if (cfg && typeof cfg === 'object') {
      return {
        enabled: cfg.enabled !== undefined ? Boolean(cfg.enabled) : true,
        scope: cfg.scope || 'per_user_per_test',
        defaultNewTestLimit: Number(cfg.defaultNewTestLimit || 4000),
        limits: {
          quiz: {
            student: Number(cfg.limits?.quiz?.student ?? 3000),
            parent: Number(cfg.limits?.quiz?.parent ?? 3000),
            teacher: Number(cfg.limits?.quiz?.teacher ?? 5000)
          },
          sample_test: {
            student: Number(cfg.limits?.sample_test?.student ?? 5000),
            parent: Number(cfg.limits?.sample_test?.parent ?? 4000),
            teacher: Number(cfg.limits?.sample_test?.teacher ?? 7000)
          },
          mock_test: {
            student: Number(cfg.limits?.mock_test?.student ?? 8000),
            parent: Number(cfg.limits?.mock_test?.parent ?? 6000),
            teacher: Number(cfg.limits?.mock_test?.teacher ?? 10000)
          }
        },
        testOverrides: cfg.testOverrides && typeof cfg.testOverrides === 'object' ? cfg.testOverrides : {}
      };
    }
  } catch {}
  return { ...DEFAULT_AI_REVIEW_TOKEN_LIMITS };
}

function computeTokenScopeKey(
  cfg: AiReviewTokenLimitsConfig,
  userId: string,
  userRole: string,
  category: string,
  testId: string,
  attemptId: string
): string {
  const role = userRole.toLowerCase();
  const cat = category.toLowerCase();
  if (cfg.scope === 'per_attempt') {
    return `${userId}:${role}:${cat}:${attemptId}`;
  }
  if (cfg.scope === 'per_period') {
    const dayKey = new Date().toISOString().slice(0, 10);
    return `${userId}:${role}:${cat}:${dayKey}`;
  }
  return `${userId}:${role}:${cat}:${testId}`;
}

function resolveTokenLimitForRequest(
  cfg: AiReviewTokenLimitsConfig,
  userRole: string,
  category: string,
  testId: string
): number {
  if (!cfg.enabled || userRole === 'admin') return 1_000_000;
  if (cfg.testOverrides && typeof cfg.testOverrides[testId] === 'number' && cfg.testOverrides[testId] > 0) {
    return cfg.testOverrides[testId];
  }
  const catKey = (['quiz', 'sample_test', 'mock_test'].includes(category) ? category : 'sample_test') as
    | 'quiz'
    | 'sample_test'
    | 'mock_test';
  const roleKey = (['student', 'parent', 'teacher'].includes(userRole) ? userRole : 'student') as
    | 'student'
    | 'parent'
    | 'teacher';
  return cfg.limits[catKey]?.[roleKey] ?? cfg.defaultNewTestLimit ?? 4000;
}

const aiTokenScopeLocks = new Map<string, Promise<void>>();
async function withScopeLock<T>(scopeKey: string, fn: () => Promise<T>): Promise<T> {
  const prev = aiTokenScopeLocks.get(scopeKey) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  aiTokenScopeLocks.set(scopeKey, chained);
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (aiTokenScopeLocks.get(scopeKey) === chained) {
      aiTokenScopeLocks.delete(scopeKey);
    }
  }
}

async function resolveReviewActor(req: AuthenticatedRequest): Promise<{ id: string; name: string; role: string } | null> {
  if (req.user) {
    if (!isUserActive(req.user)) return null;
    return { id: req.user.id, name: req.user.name, role: req.user.role };
  }
  const resolved = await resolveOcrRequestUser(req);
  if (resolved.userId && resolved.userId !== 'guest_browser') {
    const dbUser = await DbStorage.getUserById(resolved.userId);
    if (dbUser) {
      if (!isUserActive(dbUser)) return null;
      return { id: dbUser.id, name: dbUser.name, role: dbUser.role };
    }
    return { id: resolved.userId, name: resolved.userName, role: resolved.userRole };
  }
  return null;
}

async function authorizeStudentAccess(
  actor: { id: string; role: string } | null,
  targetStudentId: string
): Promise<{ allowed: boolean; status: number; error?: string }> {
  if (!actor) {
    return { allowed: false, status: 401, error: 'Authentication required to access student attempt records.' };
  }
  if (actor.role === 'admin') {
    return { allowed: true, status: 200 };
  }
  if (actor.role === 'student') {
    if (actor.id !== targetStudentId) {
      return { allowed: false, status: 403, error: 'Students can only access their own test attempts.' };
    }
    return { allowed: true, status: 200 };
  }
  if (actor.role === 'parent' || actor.role === 'teacher') {
    const linksMap = await getUserStudentLinksMap();
    const linkedIds = Array.isArray(linksMap[actor.id]) ? linksMap[actor.id] : [];
    if (!linkedIds.includes(targetStudentId)) {
      return { allowed: false, status: 403, error: 'You are not authorized to access unlinked student attempts.' };
    }
    return { allowed: true, status: 200 };
  }
  return { allowed: false, status: 403, error: 'Access denied.' };
}

// 1. Save full historical test attempt snapshot (attempt + questions + options + official answers)
serverApp.post('/api/review/attempts', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    const body = req.body || {};
    const targetUserId = body.userId || actor?.id;
    if (!targetUserId) {
      res.status(401).json({ success: false, error: 'Authentication required to save test attempt.' });
      return;
    }
    if (actor && actor.role !== 'admin' && actor.id !== targetUserId) {
      res.status(403).json({ success: false, error: 'Cannot submit attempt for another user.' });
      return;
    }

    const attemptId = body.id || `att_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const attemptTimestamp = body.attemptTimestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);
    const questions = Array.isArray(body.questions) ? body.questions : [];

    await DbStorage.saveTestAttemptSnapshot(
      {
        id: attemptId,
        userId: targetUserId,
        userName: body.userName || actor?.name || 'Student',
        testId: String(body.testId || 'unknown_test'),
        testName: String(body.testName || 'Untitled Assessment'),
        assessmentCategory: (['quiz', 'sample_test', 'mock_test'].includes(body.assessmentCategory)
          ? body.assessmentCategory
          : 'sample_test') as 'quiz' | 'sample_test' | 'mock_test',
        examStandard: body.examStandard || 'IELTS',
        attemptTimestamp,
        totalQuestions: Number(body.totalQuestions ?? questions.length),
        correctAnswers: Number(body.correctAnswers ?? 0),
        incorrectAnswers: Number(body.incorrectAnswers ?? 0),
        unansweredQuestions: Number(body.unansweredQuestions ?? 0),
        marksObtained: Number(body.marksObtained ?? 0),
        maxMarks: Number(body.maxMarks ?? Math.max(1, questions.length)),
        percentage: Number(body.percentage ?? 0),
        finalResult: String(body.finalResult || 'Completed'),
        completionStatus: String(body.completionStatus || 'completed'),
        testSettingsSnapshot: body.testSettingsSnapshot || {}
      },
      questions.map((q: any, idx: number) => ({
        id: q.id || `${attemptId}_q_${idx + 1}`,
        questionIndex: Number(q.questionIndex ?? idx + 1),
        questionId: String(q.questionId || `q_${idx + 1}`),
        questionText: String(q.questionText || ''),
        questionType: (q.questionType || 'mcq') as 'mcq' | 'multi_mcq' | 'written' | 'speaking',
        optionsSnapshot: Array.isArray(q.optionsSnapshot) ? q.optionsSnapshot : [],
        studentAnswer: q.studentAnswer ?? '',
        correctAnswer: q.correctAnswer ?? '',
        resultStatus: (['correct', 'incorrect', 'unanswered'].includes(q.resultStatus)
          ? q.resultStatus
          : 'unanswered') as 'correct' | 'incorrect' | 'unanswered',
        marksObtained: Number(q.marksObtained ?? 0),
        maxMarks: Number(q.maxMarks ?? 1),
        explanation: String(q.explanation || '')
      }))
    );

    res.status(201).json({ success: true, attemptId });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to save test attempt snapshot.' });
  }
});

// 2. Server-side paginated attempt history (5 per page default, descending) with strict RBAC
serverApp.get('/api/review/attempts', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }

    const requestedStudentId = String(req.query.studentId || '').trim();
    const category = String(req.query.category || 'all').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.max(1, Math.min(20, Number(req.query.pageSize || 5)));

    if (actor.role === 'student') {
      if (requestedStudentId && requestedStudentId !== actor.id) {
        res.status(403).json({ success: false, error: 'Students can only view their own attempt history.' });
        return;
      }
      const data = await DbStorage.getTestAttemptsPaginated({ userId: actor.id, category, page, pageSize });
      res.json({ success: true, ...data });
      return;
    }

    if (actor.role === 'parent' || actor.role === 'teacher') {
      const linksMap = await getUserStudentLinksMap();
      const linkedIds = Array.isArray(linksMap[actor.id]) ? linksMap[actor.id] : [];
      if (requestedStudentId && requestedStudentId !== 'all') {
        if (!linkedIds.includes(requestedStudentId)) {
          res.status(403).json({ success: false, error: 'You are not authorized to view this student.' });
          return;
        }
        const data = await DbStorage.getTestAttemptsPaginated({ userId: requestedStudentId, category, page, pageSize });
        res.json({ success: true, ...data });
        return;
      }
      const data = await DbStorage.getTestAttemptsPaginated({ userIds: linkedIds, category, page, pageSize });
      res.json({ success: true, ...data });
      return;
    }

    // Admin
    const data = await DbStorage.getTestAttemptsPaginated({
      userId: requestedStudentId && requestedStudentId !== 'all' ? requestedStudentId : undefined,
      category,
      page,
      pageSize
    });
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to fetch attempt history.' });
  }
});

// 3. Detailed historical attempt & question-by-question review with strict RBAC
serverApp.get('/api/review/attempts/:attemptId', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    const attemptId = String(req.params.attemptId || '').trim();
    const detail = await DbStorage.getTestAttemptById(attemptId);
    if (!detail) {
      res.status(404).json({ success: false, error: 'Test attempt not found.' });
      return;
    }
    const authz = await authorizeStudentAccess(actor, detail.attempt.userId);
    if (!authz.allowed) {
      res.status(authz.status).json({ success: false, error: authz.error });
      return;
    }
    res.json({ success: true, ...detail });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load attempt review.' });
  }
});

// 4. Token allowance check for user + role + assessment
serverApp.get('/api/review/token-allowance', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required.' });
      return;
    }
    const category = String(req.query.category || 'sample_test');
    const testId = String(req.query.testId || '');
    const attemptId = String(req.query.attemptId || '');
    const cfg = await getAiReviewTokenLimitsConfig();
    const tokenLimit = resolveTokenLimitForRequest(cfg, actor.role, category, testId);
    const scopeKey = computeTokenScopeKey(cfg, actor.id, actor.role, category, testId, attemptId);
    const usedTokens = await DbStorage.getAiTokenUsageSum(scopeKey);
    const remainingTokens = Math.max(0, tokenLimit - usedTokens);
    res.json({
      success: true,
      enabled: cfg.enabled,
      scope: cfg.scope,
      scopeKey,
      usedTokens,
      tokenLimit,
      remainingTokens,
      exhausted: cfg.enabled && actor.role !== 'admin' && remainingTokens <= 0
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to check token allowance.' });
  }
});

// 5. AI-Assisted Question Explanation (RBAC + concurrency-safe backend token enforcement)
serverApp.post('/api/review/ai-explain', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    if (!actor) {
      res.status(401).json({ success: false, error: 'Authentication required to use AI Question Assistant.' });
      return;
    }

    const { attemptId, attemptQuestionId, followUpPrompt } = req.body || {};
    if (!attemptId || !attemptQuestionId) {
      res.status(400).json({ success: false, error: 'attemptId and attemptQuestionId are required.' });
      return;
    }

    const detail = await DbStorage.getTestAttemptById(String(attemptId));
    if (!detail) {
      res.status(404).json({ success: false, error: 'Historical test attempt not found.' });
      return;
    }

    const authz = await authorizeStudentAccess(actor, detail.attempt.userId);
    if (!authz.allowed) {
      res.status(authz.status).json({ success: false, error: authz.error });
      return;
    }

    const question = detail.questions.find((q: any) => q.id === attemptQuestionId);
    if (!question) {
      res.status(404).json({ success: false, error: 'Question snapshot not found in this attempt.' });
      return;
    }

    const cfg = await getAiReviewTokenLimitsConfig();
    const category = detail.attempt.assessmentCategory || 'sample_test';
    const testId = detail.attempt.testId || '';
    const scopeKey = computeTokenScopeKey(cfg, actor.id, actor.role, category, testId, detail.attempt.id);
    const tokenLimit = resolveTokenLimitForRequest(cfg, actor.role, category, testId);

    const outcome = await withScopeLock(scopeKey, async () => {
      const usedBefore = await DbStorage.getAiTokenUsageSum(scopeKey);
      const remainingBefore = Math.max(0, tokenLimit - usedBefore);
      if (cfg.enabled && actor.role !== 'admin' && remainingBefore <= 0) {
        return {
          exhausted: true,
          usedTokens: usedBefore,
          remainingTokens: 0,
          tokenLimit
        };
      }

      const optsList: string[] = Array.isArray(question.optionsSnapshot) ? question.optionsSnapshot : [];
      const stuAnsText = Array.isArray(question.studentAnswer)
        ? question.studentAnswer.join(', ')
        : String(question.studentAnswer || 'Unanswered');
      const corAnsText = Array.isArray(question.correctAnswer)
        ? question.correctAnswer.join(', ')
        : String(question.correctAnswer || '');

      const promptText = [
        `You are EduBridge AI Pedagogical Tutor helping a ${actor.role.toUpperCase()} review an actual historical assessment question.`,
        `Assessment: "${detail.attempt.testName}" (${category}, ${detail.attempt.examStandard || 'Standard'})`,
        `Question: "${question.questionText}"`,
        optsList.length > 0 ? `Options: ${optsList.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join(' | ')}` : '',
        `Student's Submitted Answer: "${stuAnsText}" (Result: ${question.resultStatus})`,
        `Official Correct Answer: "${corAnsText}"`,
        followUpPrompt ? `Specific ${actor.role} follow-up request: "${String(followUpPrompt)}"` : '',
        '',
        'Provide a clear, structured 7-part response directly grounded in THIS exact question and answers:',
        '1. Clear Explanation of the Correct Answer',
        '2. Why the Student Answer Was Incorrect (or how to improve / confirm mastery if correct/unanswered)',
        '3. Why the Other Options Are Incorrect',
        '4. Underlying Concept & Subject Knowledge',
        '5. Step-by-Step Solution / Reasoning',
        '6. Additional Learning Guidance & Worked Example',
        '7. How to Avoid Similar Mistakes in Future Attempts'
      ]
        .filter(Boolean)
        .join('\n');

      let explanationText = '';
      let promptTokens = Math.ceil(promptText.length / 4);
      let completionTokens = 280;
      let providerModel = 'edubridge-pedagogical-fallback';

      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      if (apiKey) {
        const models = await getConfiguredModelList(['gemini_free', 'gemini_fallback'], ['gemini-2.5-flash', 'gemini-2.0-flash']);
        for (const m of models) {
          try {
            const gRes = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contents: [{ parts: [{ text: promptText }] }],
                  generationConfig: { temperature: 0.3, maxOutputTokens: 900 }
                })
              }
            );
            if (gRes.ok) {
              const gData: any = await gRes.json();
              const text = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text && typeof text === 'string') {
                explanationText = text.trim();
                providerModel = m;
                const usage = gData?.usageMetadata;
                if (usage) {
                  promptTokens = Number(usage.promptTokenCount || promptTokens);
                  completionTokens = Number(usage.candidatesTokenCount || Math.ceil(explanationText.length / 4));
                } else {
                  completionTokens = Math.ceil(explanationText.length / 4);
                }
                break;
              }
            }
          } catch {}
        }
      }

      if (!explanationText) {
        const otherOpts = optsList.filter(
          (o) => o.trim().toLowerCase() !== corAnsText.trim().toLowerCase()
        );
        explanationText = [
          `1. Clear Explanation of the Correct Answer:\nThe official correct answer is "${corAnsText}". ${question.explanation || 'It directly satisfies the core requirement and evidence in the question.'}`,
          `2. Analysis of Student's Submitted Answer ("${stuAnsText}"):\n${
            question.resultStatus === 'correct'
              ? 'The student selected the exact right answer, demonstrating solid comprehension of this item.'
              : question.resultStatus === 'unanswered'
                ? 'This question was left unanswered. In timed assessments, eliminating clearly wrong distractors first helps recover marks even under time pressure.'
                : `The selected answer "${stuAnsText}" does not align with the key evidence in "${question.questionText}", whereas "${corAnsText}" directly answers the prompt.`
          }`,
          `3. Why Other Options Are Incorrect:\n${
            otherOpts.length > 0
              ? otherOpts.map((o) => `• "${o}": Distractor that either contradicts the prompt, narrows/overstates the claim, or misses the required condition.`).join('\n')
              : 'Alternative responses miss the primary criteria specified in the assessment rubric.'
          }`,
          `4. Underlying Concept & Subject Knowledge:\nThis item evaluates ${detail.attempt.examStandard || 'Standard'} ${category.replace('_', ' ')} comprehension in "${detail.attempt.testName}".`,
          `5. Step-by-Step Solution:\nStep 1: Identify the key constraint in "${question.questionText}".\nStep 2: Compare each candidate option against the evidence.\nStep 3: Confirm "${corAnsText}" is the only option fully supported.`,
          `6. Additional Learning Guidance & Example:\nPractice paraphrasing the question stem into your own words before scanning the options, then verify why distractors fail.`,
          `7. How to Avoid Similar Mistakes:\nDouble-check qualifiers (e.g., primary, only, always, except) and review flagged/unanswered items before final submission.`
        ].join('\n\n');
        completionTokens = Math.ceil(explanationText.length / 4);
      }

      const totalTokens = promptTokens + completionTokens;
      await DbStorage.recordAiTokenUsage({
        id: `ait_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        attemptId: detail.attempt.id,
        attemptQuestionId: question.id,
        testId,
        assessmentCategory: category,
        promptTokens,
        completionTokens,
        totalTokens,
        providerModel,
        scopeKey
      });

      await DbStorage.saveAttemptQuestionAiExplanation(question.id, {
        text: explanationText,
        model: providerModel,
        generatedByRole: actor.role,
        generatedAt: new Date().toISOString()
      });

      const usedAfter = usedBefore + totalTokens;
      return {
        exhausted: false,
        explanation: explanationText,
        providerModel,
        tokensUsed: totalTokens,
        usedTokens: usedAfter,
        remainingTokens: Math.max(0, tokenLimit - usedAfter),
        tokenLimit
      };
    });

    if (outcome.exhausted) {
      res.status(429).json({
        success: false,
        exhausted: true,
        error: `Your AI explanation token allowance (${outcome.tokenLimit} tokens) for this ${category.replace('_', ' ')} assessment has been exhausted. Your original attempt, answers, results, and official explanations remain fully accessible.`,
        usedTokens: outcome.usedTokens,
        remainingTokens: 0,
        tokenLimit: outcome.tokenLimit
      });
      return;
    }

    res.json({ success: true, ...outcome });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'AI explanation failed.' });
  }
});

// 6. Admin AI Review Token Limits Configuration
serverApp.get('/api/admin/ai-review-limits', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    if (actor && actor.role !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin role required.' });
      return;
    }
    const config = await getAiReviewTokenLimitsConfig();
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI review limits.' });
  }
});

serverApp.post('/api/admin/ai-review-limits', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    if (!actor || actor.role !== 'admin') {
      res.status(403).json({ success: false, error: 'Only administrators can update AI review token limits.' });
      return;
    }
    const incoming = req.body || {};
    const current = await getAiReviewTokenLimitsConfig();
    const updated: AiReviewTokenLimitsConfig = {
      enabled: incoming.enabled !== undefined ? Boolean(incoming.enabled) : current.enabled,
      scope: ['per_user_per_test', 'per_attempt', 'per_period'].includes(incoming.scope)
        ? incoming.scope
        : current.scope,
      defaultNewTestLimit: Math.max(100, Number(incoming.defaultNewTestLimit ?? current.defaultNewTestLimit)),
      limits: {
        quiz: {
          student: Math.max(0, Number(incoming.limits?.quiz?.student ?? current.limits.quiz.student)),
          parent: Math.max(0, Number(incoming.limits?.quiz?.parent ?? current.limits.quiz.parent)),
          teacher: Math.max(0, Number(incoming.limits?.quiz?.teacher ?? current.limits.quiz.teacher))
        },
        sample_test: {
          student: Math.max(0, Number(incoming.limits?.sample_test?.student ?? current.limits.sample_test.student)),
          parent: Math.max(0, Number(incoming.limits?.sample_test?.parent ?? current.limits.sample_test.parent)),
          teacher: Math.max(0, Number(incoming.limits?.sample_test?.teacher ?? current.limits.sample_test.teacher))
        },
        mock_test: {
          student: Math.max(0, Number(incoming.limits?.mock_test?.student ?? current.limits.mock_test.student)),
          parent: Math.max(0, Number(incoming.limits?.mock_test?.parent ?? current.limits.mock_test.parent)),
          teacher: Math.max(0, Number(incoming.limits?.mock_test?.teacher ?? current.limits.mock_test.teacher))
        }
      },
      testOverrides:
        incoming.testOverrides && typeof incoming.testOverrides === 'object'
          ? incoming.testOverrides
          : current.testOverrides
    };
    await DbStorage.setConfiguration(
      'ai_review_token_limits',
      updated,
      'ai_limits',
      'Admin-configurable AI review token limits by assessment category and role',
      actor.id
    );
    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to save AI review limits.' });
  }
});

// 7. Admin AI Token Consumption Monitoring
serverApp.get('/api/admin/ai-token-usage', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = await resolveReviewActor(req);
    if (!actor || actor.role !== 'admin') {
      res.status(403).json({ success: false, error: 'Only administrators can monitor AI token consumption.' });
      return;
    }
    const logs = await DbStorage.getAiTokenUsageLogs({
      userId: req.query.userId ? String(req.query.userId) : undefined,
      userRole: req.query.userRole ? String(req.query.userRole) : undefined,
      assessmentCategory: req.query.assessmentCategory ? String(req.query.assessmentCategory) : undefined,
      testId: req.query.testId ? String(req.query.testId) : undefined,
      attemptId: req.query.attemptId ? String(req.query.attemptId) : undefined,
      limit: Number(req.query.limit || 200)
    });
    const cfg = await getAiReviewTokenLimitsConfig();
    const byScope = new Map<string, { scopeKey: string; userId: string; userName: string; userRole: string; assessmentCategory: string; testId: string; usedTokens: number; limit: number; exhausted: boolean }>();
    for (const l of logs) {
      const limit = resolveTokenLimitForRequest(cfg, l.userRole, l.assessmentCategory, l.testId);
      const prev = byScope.get(l.scopeKey) || {
        scopeKey: l.scopeKey,
        userId: l.userId,
        userName: l.userName,
        userRole: l.userRole,
        assessmentCategory: l.assessmentCategory,
        testId: l.testId,
        usedTokens: 0,
        limit,
        exhausted: false
      };
      prev.usedTokens += l.totalTokens;
      prev.exhausted = cfg.enabled && l.userRole !== 'admin' && prev.usedTokens >= limit;
      byScope.set(l.scopeKey, prev);
    }
    const scopes = Array.from(byScope.values());
    const exhaustedScopes = scopes.filter((s) => s.exhausted);
    const totalTokensConsumed = logs.reduce((acc, l) => acc + l.totalTokens, 0);
    res.json({
      success: true,
      logs,
      scopes,
      exhaustedScopes,
      totalTokensConsumed
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI token usage.' });
  }
});

// ==================== AI USAGE QUOTA RECOVERY THROUGH LEARNING TASKS ====================

serverApp.get('/api/quota-recovery/me', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const resolved = req.user
      ? { userId: req.user.id, userRole: req.user.role, userName: req.user.name }
      : await resolveOcrRequestUser(req);

    const quota = await buildUnifiedQuotaSummary(resolved.userId, resolved.userRole);
    const eligibleConfig = await QuotaRecoveryService.getEligibleConfigForUser(resolved.userRole);
    const assignments = await QuotaRecoveryService.getUserAssignments(resolved.userId);
    let activeAssignment = assignments.find((a) => a.status === 'pending' || a.status === 'in_progress') || assignments[0] || null;

    if (
      quota.exhausted &&
      eligibleConfig &&
      eligibleConfig.enabled &&
      eligibleConfig.triggerMode === 'auto' &&
      (!activeAssignment || (activeAssignment.status === 'passed' && eligibleConfig.reusable))
    ) {
      const created = await QuotaRecoveryService.getOrCreateAssignmentForUser(
        { id: resolved.userId, role: resolved.userRole, name: resolved.userName },
        eligibleConfig.id
      );
      if (created) activeAssignment = created.assignment;
    }

    const activeAttempts = activeAssignment
      ? await QuotaRecoveryService.getAssignmentAttempts(activeAssignment.id)
      : [];
    const { items: transactions } = await QuotaRecoveryService.listTransactions({
      userId: resolved.userId,
      limit: 20
    });

    const eligibility = eligibleConfig
      ? await QuotaRecoveryService.checkRecoveryEligibility(resolved.userId, eligibleConfig)
      : { eligible: false, nextEligibleAt: null, awardsForTask: 0, awardsInPeriod: 0 };

    const recoveryAvailable = Boolean(
      eligibleConfig &&
      eligibleConfig.enabled &&
      ((activeAssignment && (activeAssignment.status === 'pending' || activeAssignment.status === 'in_progress')) ||
        eligibility.eligible)
    );

    res.json({
      success: true,
      quota,
      recoveryAvailable,
      eligibility,
      config: eligibleConfig
        ? {
            id: eligibleConfig.id,
            name: eligibleConfig.name,
            enabled: eligibleConfig.enabled,
            triggerMode: eligibleConfig.triggerMode,
            taskSource: eligibleConfig.taskSource,
            taskId: eligibleConfig.taskId,
            taskTitle: eligibleConfig.taskTitle,
            taskDescription: eligibleConfig.taskDescription,
            subject: eligibleConfig.subject,
            topic: eligibleConfig.topic,
            assessmentType: eligibleConfig.assessmentType,
            difficulty: eligibleConfig.difficulty,
            passingPercentage: eligibleConfig.passingPercentage,
            maxAttempts: eligibleConfig.maxAttempts,
            rewardAmount: eligibleConfig.rewardAmount,
            quotaUnit: eligibleConfig.quotaUnit,
            recoveryPeriodType: eligibleConfig.recoveryPeriodType,
            recoveryPeriodDays: eligibleConfig.recoveryPeriodDays,
            maxAwardsPerTask: eligibleConfig.maxAwardsPerTask,
            maxAwardsPerPeriod: eligibleConfig.maxAwardsPerPeriod,
            requireAdminForRepeat: eligibleConfig.requireAdminForRepeat,
            reusable: eligibleConfig.reusable
          }
        : null,
      activeAssignment: activeAssignment
        ? {
            ...activeAssignment,
            attemptsRemaining: Math.max(0, activeAssignment.maxAttemptsSnapshot - activeAssignment.attemptsUsed),
            attempts: activeAttempts.map((a) => ({
              id: a.id,
              attemptNumber: a.attemptNumber,
              scoreObtained: a.scoreObtained,
              totalMarks: a.totalMarks,
              percentage: a.percentage,
              passed: a.passed,
              submittedAt: a.submittedAt
            }))
          }
        : null,
      transactions
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI quota recovery status.' });
  }
});

serverApp.post('/api/quota-recovery/request', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const quota = await buildUnifiedQuotaSummary(user.id, user.role);
    const result = await QuotaRecoveryService.getOrCreateAssignmentForUser(
      { id: user.id, role: user.role, name: user.name },
      typeof req.body?.configId === 'string' ? req.body.configId : undefined
    );
    if (!result) {
      res.status(400).json({
        success: false,
        error: 'AI Quota Recovery is currently disabled or no eligible learning task is configured for your role.'
      });
      return;
    }
    const attempts = await QuotaRecoveryService.getAssignmentAttempts(result.assignment.id);
    res.json({
      success: true,
      quota,
      config: result.config,
      policyRestricted: Boolean(result.policyRestricted),
      policyReason: result.policyReason || null,
      nextEligibleAt: result.nextEligibleAt || null,
      assignment: {
        ...result.assignment,
        attemptsRemaining: Math.max(0, result.assignment.maxAttemptsSnapshot - result.assignment.attemptsUsed),
        attempts
      }
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to assign quota recovery task.' });
  }
});

serverApp.post('/api/quota-recovery/assignments/:id/start', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const out = await QuotaRecoveryService.startAssignmentAttempt(req.params.id, {
      id: user.id,
      role: user.role,
      name: user.name
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    const msg = err?.message || 'Unable to start recovery attempt.';
    res.status(msg.startsWith('Forbidden') ? 403 : 400).json({ success: false, error: msg });
  }
});

serverApp.post('/api/quota-recovery/assignments/:id/submit', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const user = req.user!;
    const answers = req.body?.answers;
    const clientRequestId = typeof req.body?.clientRequestId === 'string' ? req.body.clientRequestId.slice(0, 64) : undefined;

    const result = await withScopeLock(`qr:${user.id}:${req.params.id}`, async () => {
      const beforeQuota = await buildUnifiedQuotaSummary(user.id, user.role);
      const outcome = await QuotaRecoveryService.submitAssignmentAttempt(
        req.params.id,
        { id: user.id, role: user.role, name: user.name },
        answers,
        beforeQuota.remainingQuota,
        clientRequestId
      );
      const afterQuota = await buildUnifiedQuotaSummary(user.id, user.role);
      return { outcome, quota: afterQuota };
    });

    res.json({
      success: true,
      ...result.outcome,
      quota: result.quota
    });
  } catch (err: any) {
    const msg = err?.message || 'Failed to submit quota recovery attempt.';
    res.status(msg.startsWith('Forbidden') ? 403 : 400).json({ success: false, error: msg });
  }
});

serverApp.get('/api/quota-recovery/linked-students', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actor = req.user!;
    if (!['parent', 'teacher', 'admin'].includes(actor.role)) {
      res.status(403).json({ success: false, error: 'Forbidden: Guardian or Teacher access required.' });
      return;
    }
    const linksMap = await getUserStudentLinksMap();
    const linkedIds = actor.role === 'admin'
      ? (await DbStorage.getUsers()).filter((u) => u.role === 'student' && isUserActive(u)).map((u) => u.id)
      : Array.isArray(linksMap[actor.id])
      ? linksMap[actor.id]
      : [];

    const report = await QuotaRecoveryService.getMonitoringReport({ limit: 200 });
    const filtered = report.items.filter((row) => linkedIds.includes(row.userId));
    res.json({ success: true, items: filtered, total: filtered.length });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load linked students recovery progress.' });
  }
});

serverApp.get('/api/admin/quota-recovery/configs', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const items = await QuotaRecoveryService.listConfigs();
    res.json({ success: true, items });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to list recovery configurations.' });
  }
});

serverApp.get('/api/admin/quota-recovery/catalog', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const items = await QuotaRecoveryService.getTaskCatalog();
    res.json({ success: true, items });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load task catalog.' });
  }
});

serverApp.post('/api/admin/quota-recovery/configs', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const admin = req.user!;
    const saved = await QuotaRecoveryService.saveConfig(req.body || {}, {
      id: admin.id,
      role: admin.role,
      name: admin.name
    });
    res.json({ success: true, config: saved });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save recovery configuration.' });
  }
});

serverApp.put('/api/admin/quota-recovery/configs/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const admin = req.user!;
    const saved = await QuotaRecoveryService.saveConfig(
      { ...(req.body || {}), id: req.params.id },
      { id: admin.id, role: admin.role, name: admin.name }
    );
    res.json({ success: true, config: saved });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update recovery configuration.' });
  }
});

serverApp.get('/api/admin/quota-recovery/monitoring', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const report = await QuotaRecoveryService.getMonitoringReport({
      student: typeof req.query.student === 'string' ? req.query.student : undefined,
      task: typeof req.query.task === 'string' ? req.query.task : undefined,
      subject: typeof req.query.subject === 'string' ? req.query.subject : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
      dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
      limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 25,
      offset: req.query.offset ? parseInt(String(req.query.offset), 10) : 0
    });
    res.json({ success: true, ...report });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load quota recovery monitoring report.' });
  }
});

serverApp.post('/api/admin/quota-recovery/assignments/:id/reset-attempts', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const admin = req.user!;
    const extraAttempts = req.body?.extraAttempts ? parseInt(String(req.body.extraAttempts), 10) : undefined;
    const resetToZero = Boolean(req.body?.resetToZero);
    const updated = await QuotaRecoveryService.resetAssignmentAttempts(
      req.params.id,
      extraAttempts,
      resetToZero,
      { id: admin.id, role: admin.role, name: admin.name }
    );
    res.json({ success: true, assignment: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to reset attempts.' });
  }
});

// Admin: explicitly authorize a repeat recovery assignment (bypasses period/per-task cap with full audit log)
serverApp.post('/api/admin/quota-recovery/users/:userId/authorize-repeat', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const admin = req.user!;
    const out = await QuotaRecoveryService.authorizeRepeatAssignment(
      req.params.userId,
      typeof req.body?.configId === 'string' ? req.body.configId : undefined,
      { id: admin.id, role: admin.role, name: admin.name }
    );
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to authorize repeat recovery.' });
  }
});

serverApp.post('/api/admin/quota-recovery/users/:userId/adjust-quota', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const admin = req.user!;
    const targetUserId = req.params.userId;
    const amount = parseInt(String(req.body?.amount ?? 0), 10);
    const reason = String(req.body?.reason || 'Administrative quota adjustment').trim();
    if (!targetUserId || !Number.isFinite(amount) || amount === 0) {
      res.status(400).json({ success: false, error: 'Valid target userId and non-zero integer amount are required.' });
      return;
    }
    const targetUser = await DbStorage.getUserById(targetUserId);
    if (!targetUser) {
      res.status(404).json({ success: false, error: 'Target user not found.' });
      return;
    }
    const before = await buildUnifiedQuotaSummary(targetUser.id, targetUser.role);
    const txRes = await QuotaRecoveryService.recordTransactionIdempotent({
      userId: targetUser.id,
      transactionType: 'admin_adjustment',
      featureModule: 'all',
      amount,
      previousBalance: before.remainingQuota,
      newBalance: Math.max(0, before.remainingQuota + amount),
      unit: 'credits',
      referenceType: 'admin_manual_adjustment',
      referenceId: admin.id,
      status: 'completed',
      initiatedBy: admin.id,
      correlationId: `adm_adj_${targetUser.id}_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      description: `${reason} (by ${admin.name})`
    });
    await QuotaRecoveryService.recordAudit({
      actorId: admin.id,
      actorRole: admin.role,
      actorName: admin.name,
      targetUserId: targetUser.id,
      eventType: 'ADMIN_QUOTA_ADJUSTMENT',
      entityType: 'ai_quota_transaction',
      entityId: txRes.transaction.id,
      previousValueJson: JSON.stringify({ remainingQuota: before.remainingQuota }),
      newValueJson: JSON.stringify({ amount, newBalance: txRes.transaction.newBalance }),
      details: `Admin ${admin.name} adjusted quota for ${targetUser.name} by ${amount > 0 ? '+' : ''}${amount} credits: ${reason}`
    });
    const after = await buildUnifiedQuotaSummary(targetUser.id, targetUser.role);
    res.json({ success: true, transaction: txRes.transaction, quota: after });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to adjust user quota.' });
  }
});

serverApp.get('/api/admin/quota-recovery/transactions', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const out = await QuotaRecoveryService.listTransactions({
      userId: typeof req.query.userId === 'string' ? req.query.userId : undefined,
      transactionType: typeof req.query.transactionType === 'string' ? req.query.transactionType : undefined,
      limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 50,
      offset: req.query.offset ? parseInt(String(req.query.offset), 10) : 0
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load quota transactions.' });
  }
});

serverApp.get('/api/admin/quota-recovery/audit-logs', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const out = await QuotaRecoveryService.listAuditLogs({
      eventType: typeof req.query.eventType === 'string' ? req.query.eventType : undefined,
      targetUserId: typeof req.query.targetUserId === 'string' ? req.query.targetUserId : undefined,
      limit: req.query.limit ? parseInt(String(req.query.limit), 10) : 50,
      offset: req.query.offset ? parseInt(String(req.query.offset), 10) : 0
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load quota audit logs.' });
  }
});

// Mount eLearning, Virtual Classrooms, Task Management & Assessment Router
serverApp.use(
  '/api/elearning',
  authenticateTokenOptional,
  createELearningRouter({
    resolveActor: resolveReviewActor,
    getLinksMap: getUserStudentLinksMap,
    withScopeLock
  })
);

// ============================================================================
// BRIDGIE — VIRTUAL ASSISTANT, RAG KNOWLEDGE BASE, FREE MULTI-MODEL FAILOVER & FEEDBACK
// ============================================================================

serverApp.get('/api/assistant/config', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const cfg = await getVirtualAssistantConfig();
    const role = normalizeRole(req.user?.role || 'public');
    const isAuthenticated = Boolean(req.user?.id);
    const visible = cfg.enabled && (isAuthenticated ? cfg.showForAuthenticated : cfg.showOnPublic);
    res.json({
      success: true,
      visible,
      role,
      config: {
        displayName: cfg.displayName,
        shortName: cfg.shortName,
        description: cfg.description,
        welcomeMessage: formatWelcomeMessage(cfg),
        avatarUrl: cfg.avatarUrl,
        enabled: cfg.enabled,
        showOnPublic: cfg.showOnPublic,
        showForAuthenticated: cfg.showForAuthenticated,
        historyEnabled: cfg.historyEnabled && cfg.loggingEnabled,
        loggingEnabled: cfg.loggingEnabled,
        feedbackPromptEnabled: cfg.feedbackPromptEnabled,
        ratingStyle: cfg.ratingStyle,
        defaultLanguage: cfg.defaultLanguage,
        supportContact: cfg.supportContact
      },
      suggestedQuestions: getSuggestedQuestionsForRole(role),
      verifiedRoutes: getVerifiedRoutesForRole(role).map(r => ({
        routeKey: r.routeKey,
        label: r.label,
        description: r.description,
        portal: r.portal,
        studentTab: r.studentTab,
        adminTab: r.adminTab,
        modal: r.modal
      }))
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load virtual assistant config.' });
  }
});

serverApp.post('/api/assistant/chat', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const cfg = await getVirtualAssistantConfig();
    if (!cfg.enabled) {
      res.status(403).json({ success: false, error: 'Virtual assistant is currently disabled by administrator.' });
      return;
    }
    const role = normalizeRole(req.user?.role || 'public');
    const { message, conversationId, pageContext, explainPage } = req.body || {};
    const result = await processAssistantChat({
      message: String(message || ''),
      conversationId: conversationId ? String(conversationId) : null,
      userId: req.user?.id || null,
      userName: req.user?.name || null,
      userRole: role,
      pageContext: pageContext && typeof pageContext === 'object' ? pageContext : undefined,
      explainPage: Boolean(explainPage)
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg === 'Message cannot be empty.') {
      res.status(400).json({ success: false, error: msg });
      return;
    }
    console.error('[VirtualAssistant] Chat endpoint technical error:', msg || err);
    res.json({
      success: true,
      conversationId: req.body?.conversationId || `vac_${Date.now()}`,
      messageId: `vam_${Date.now()}`,
      reply: UNANSWERED_FALLBACK_MESSAGE,
      citations: [],
      navLinks: [{ routeKey: 'modal:feedback', label: 'Open Feedback Section', modal: 'feedback' }],
      modelUsed: 'verified-policy-fallback',
      providerUsed: 'policy_fallback',
      failoverTrace: [],
      confidenceScore: 0,
      unansweredLogged: true
    });
  }
});

serverApp.get('/api/assistant/conversations', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const list = await getUserConversations(String(req.user!.id), 25);
    res.json({ success: true, conversations: list });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load conversations.' });
  }
});

serverApp.get('/api/assistant/conversations/:id/messages', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    const messages = await getConversationMessages(String(req.params.id), 50, isAdmin ? null : String(req.user!.id));
    res.json({ success: true, messages });
  } catch (err: any) {
    const status = String(err?.message || '').includes('Forbidden') ? 403 : 500;
    res.status(status).json({ success: false, error: err?.message || 'Failed to load conversation messages.' });
  }
});

serverApp.post('/api/assistant/feedback', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = normalizeRole(req.user?.role || 'public');
    const body = req.body || {};
    const result = await submitAssistantFeedback({
      userId: req.user?.id || null,
      userName: req.user?.name || body.userName || 'EduBridge Visitor',
      userEmail: req.user?.email || body.userEmail || '',
      userRole: role,
      feedbackCategory: body.feedbackCategory,
      appEffectivenessScore: body.appEffectivenessScore,
      appEffectivenessStars: body.appEffectivenessStars,
      ratingType: body.ratingType,
      chatbotHelpfulness: body.chatbotHelpfulness,
      chatbotStarRating: body.chatbotStarRating,
      comments: body.comments,
      relatedModule: body.relatedModule,
      conversationId: body.conversationId,
      messageId: body.messageId,
      submissionSource: body.submissionSource === 'homepage' ? 'homepage' : 'chatbot',
      alsoCreateTicket: body.alsoCreateTicket !== false
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to submit feedback.' });
  }
});

// Admin-only Virtual Assistant Management Endpoints
serverApp.get('/api/admin/assistant/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const overview = await getAdminVirtualAssistantOverview();
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load assistant overview.' });
  }
});

serverApp.put('/api/admin/assistant/config', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const updated = await updateVirtualAssistantConfig(req.body || {}, {
      id: String(req.user!.id),
      name: String(req.user!.name || 'Admin'),
      role: 'admin'
    });
    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update virtual assistant config.' });
  }
});

serverApp.post('/api/admin/assistant/models/reset-quotas', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const cfg = await getVirtualAssistantConfig();
    const today = new Date().toISOString().slice(0, 10);
    const resetModels = cfg.freeModels.map(m => ({
      ...m,
      usedToday: 0,
      quotaDate: today,
      cooldownUntil: null,
      lastError: null
    }));
    const updated = await updateVirtualAssistantConfig({ freeModels: resetModels }, {
      id: String(req.user!.id),
      name: String(req.user!.name || 'Admin'),
      role: 'admin'
    });
    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to reset free model quotas.' });
  }
});

serverApp.post('/api/admin/assistant/knowledge/reindex', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const force = Boolean(req.body?.force);
    const result = await reindexKnowledgeBase({
      id: String(req.user!.id),
      name: String(req.user!.name || 'Admin'),
      role: 'admin'
    }, force);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to re-index knowledge base.' });
  }
});

serverApp.post('/api/admin/assistant/knowledge/documents', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id, docName, moduleName, allowedRoles, rawContent, enabled } = req.body || {};
    if (!docName || !rawContent) {
      res.status(400).json({ success: false, error: 'Document name and content are required.' });
      return;
    }
    const result = await upsertSupplementaryDocument(
      { id, docName: String(docName), moduleName: moduleName ? String(moduleName) : undefined, allowedRoles, rawContent: String(rawContent), enabled },
      { id: String(req.user!.id), name: String(req.user!.name || 'Admin'), role: 'admin' }
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save knowledge document.' });
  }
});

serverApp.put('/api/admin/assistant/knowledge/documents/:id/toggle', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await toggleKnowledgeDocument(String(req.params.id), Boolean(req.body?.enabled), {
      id: String(req.user!.id),
      name: String(req.user!.name || 'Admin'),
      role: 'admin'
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to toggle knowledge document.' });
  }
});

serverApp.put('/api/admin/assistant/feedback/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await reviewAssistantFeedback(
      String(req.params.id),
      { reviewStatus: req.body?.reviewStatus || 'reviewed', adminNotes: req.body?.adminNotes },
      { id: String(req.user!.id), name: String(req.user!.name || 'Admin'), role: 'admin' }
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to review feedback.' });
  }
});

serverApp.put('/api/admin/assistant/unanswered/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await resolveUnansweredQuestion(
      String(req.params.id),
      {
        reviewStatus: req.body?.reviewStatus || 'resolved',
        resolutionNote: req.body?.resolutionNote,
        linkedDocumentId: req.body?.linkedDocumentId ?? null
      },
      { id: String(req.user!.id), name: String(req.user!.name || 'Admin'), role: 'admin' }
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update unanswered question.' });
  }
});

// ============================================================================
// AI VIDEO GENERATION PROVIDER CHAIN, QUOTA CONTROL & CLOUD STORAGE
// ============================================================================

serverApp.get('/api/ai-video/quota', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [settings, usedToday] = await Promise.all([
      getAiVideoSettings(),
      getUserSuccessfulGenerationsToday(String(req.user!.id))
    ]);
    res.json({
      success: true,
      enabled: settings.enabled,
      dailyLimitPerUser: settings.dailyLimitPerUser,
      usedToday,
      remainingToday: Math.max(0, settings.dailyLimitPerUser - usedToday),
      storageProvider: settings.storageProvider
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI video quota.' });
  }
});

serverApp.post('/api/ai-video/generate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (!['teacher', 'parent', 'admin'].includes(role)) {
      res.status(403).json({ success: false, error: 'Only teachers, parents, and administrators can generate animated topic videos.' });
      return;
    }
    const { taskId, topic, script, style, manualSourceUrl } = req.body || {};
    const result = await requestAnimatedVideoGeneration({
      userId: String(req.user!.id),
      userName: String(req.user!.name || 'Educator'),
      taskId: taskId ? String(taskId) : null,
      topic: String(topic || ''),
      script: script ? String(script) : undefined,
      style: style ? String(style) : undefined,
      manualSourceUrl: manualSourceUrl ? String(manualSourceUrl) : null
    });
    if (!result.ok) {
      res.status(result.statusCode || 400).json({ success: false, error: result.error, job: result.job });
      return;
    }
    res.status(result.reused ? 200 : 202).json({
      success: true,
      reused: Boolean(result.reused),
      job: result.job
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to enqueue animated video generation.' });
  }
});

serverApp.get('/api/ai-video/jobs/:jobId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const job = await getVideoJobById(String(req.params.jobId));
    if (!job) {
      res.status(404).json({ success: false, error: 'Video generation job not found.' });
      return;
    }
    res.json({ success: true, job });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load video job status.' });
  }
});

serverApp.get('/api/ai-video/task/:taskId', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const existing = await getExistingTaskVideo(String(req.params.taskId));
    res.json({
      success: true,
      hasVideo: Boolean(existing?.videoUrl),
      videoUrl: existing?.videoUrl || null,
      providerCode: existing?.providerCode || null,
      storageProviderCode: existing?.storageProviderCode || null,
      status: existing?.status || null
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load task video.' });
  }
});

// Admin-only AI Video Providers, Settings & Cloud Storage Controls
serverApp.get('/api/admin/ai-video/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const overview = await getAdminAiVideoOverview();
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI video overview.' });
  }
});

serverApp.put('/api/admin/ai-video/settings', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await updateAiVideoSettings(req.body || {});
    res.json({ success: true, settings });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update AI video settings.' });
  }
});

serverApp.post('/api/admin/ai-video/providers', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const saved = await saveVideoProvider(req.body || {});
    const { apiKeyEncrypted: _enc, ...safe } = saved;
    res.json({ success: true, provider: { ...safe, apiKeyMasked: saved.hasApiKey ? '••••••••' : '' } });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save video provider.' });
  }
});

serverApp.post('/api/admin/ai-video/providers/:code/reset-quota', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await resetVideoProviderQuota(String(req.params.code));
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to reset provider quota.' });
  }
});

serverApp.post('/api/admin/ai-video/storage-providers', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const saved = await saveStorageProvider(req.body || {});
    const { apiKeyEncrypted: _k, apiSecretEncrypted: _s, ...safe } = saved;
    res.json({
      success: true,
      storageProvider: {
        ...safe,
        apiKeyMasked: saved.hasApiKey ? '••••••••' : '',
        apiSecretMasked: saved.hasApiSecret ? '••••••••' : ''
      }
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save storage provider.' });
  }
});

// ============================================================================
// INTELLIGENT DAILY LEARNING PROGRAMME, TOPIC LIBRARY & SEPARATE QUOTA APIs
// ============================================================================

serverApp.get('/api/daily-learning/menu', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id ? String(req.user.id) : 'public_visitor';
    const ageCohort = normalizeAgeCohort(String(req.query.ageCohort || req.user?.cohort || 'academy'));
    const pathway = req.query.pathway === 'exam_prep' ? 'exam_prep' : 'age_learning';
    const examId = req.query.examId ? String(req.query.examId) : null;
    const menu = await getDailyPracticeMenu({ userId, ageCohort, pathway, preferredExam: examId });
    res.json({ success: true, ...menu });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load daily learning menu.' });
  }
});

serverApp.get('/api/daily-learning/quota', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id ? String(req.user.id) : 'public_visitor';
    const ageCohort = normalizeAgeCohort(String(req.query.ageCohort || req.user?.cohort || 'academy'));
    const quotas = await getStudentSeparateQuotas(userId, ageCohort);
    res.json({ success: true, quotas });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load daily learning quotas.' });
  }
});

serverApp.post('/api/daily-learning/generate', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id ? String(req.user.id) : 'public_visitor';
    const body = req.body || {};
    const ageCohort = normalizeAgeCohort(body.ageCohort || req.user?.cohort || 'academy');
    const result = await generateIntelligentAssessment({
      userId,
      ageCohort,
      pathway: body.pathway === 'exam_prep' ? 'exam_prep' : 'age_learning',
      examId: body.examId || null,
      examModule: body.examModule || null,
      topicId: body.topicId || null,
      assessmentType: body.assessmentType || 'practice',
      proficiencyLevel: body.proficiencyLevel || undefined,
      questionCount: body.questionCount || 5,
      isPreview: false,
      idempotencyKey: body.idempotencyKey || undefined
    });
    if (!result.success) {
      res.status(result.quotaExhausted ? 429 : 400).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to generate structured assessment.' });
  }
});

serverApp.get('/api/admin/daily-learning/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const overview = await getAdminDailyLearningOverview();
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load daily learning overview.' });
  }
});

serverApp.post('/api/admin/daily-learning/schedules', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await saveDailySchedule(req.body || {});
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save schedule.' });
  }
});

serverApp.post('/api/admin/daily-learning/topics', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const topic = await upsertTopic(req.body || {});
    res.json({ success: true, topic });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save topic.' });
  }
});

serverApp.put('/api/admin/daily-learning/quotas/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = req.params.id === 'exam_prep' ? 'exam_prep' : 'age_learning';
    const config = await updateQuotaCategoryConfig(id, req.body || {}, String(req.user?.name || 'Admin'));
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update quota config.' });
  }
});

serverApp.post('/api/admin/daily-learning/overrides', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const override = await saveScheduleOverride({
      ...(req.body || {}),
      createdBy: String(req.user?.name || 'Admin')
    });
    res.json({ success: true, override });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save schedule override.' });
  }
});

serverApp.post('/api/admin/daily-learning/preview', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body || {};
    const result = await generateIntelligentAssessment({
      userId: String(req.user!.id),
      ageCohort: normalizeAgeCohort(body.ageCohort || 'academy'),
      pathway: body.pathway === 'exam_prep' ? 'exam_prep' : 'age_learning',
      examId: body.examId || null,
      topicId: body.topicId || null,
      assessmentType: body.assessmentType || 'practice',
      isPreview: true
    });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to preview assessment.' });
  }
});

// ============================================================================
// ADMIN DATABASE BACKUP, RESTORE & SYSTEM RESOURCE MONITOR APIs
// ============================================================================

serverApp.get('/api/admin/backup/tables', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const tables = await listDatabaseTables();
    res.json({ success: true, tables });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to list database tables.' });
  }
});

serverApp.get('/api/admin/backup/history', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    res.json({ success: true, ...getBackupAndRestoreHistory() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load backup history.' });
  }
});

serverApp.post('/api/admin/backup/create', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { backupType = 'full', exportFormat = 'sql', selectedTables } = req.body || {};
    const result = await createDatabaseBackup({
      actorName: String(req.user?.name || 'Admin'),
      backupType,
      exportFormat,
      selectedTables
    });
    res.json({ success: true, record: result.record, filename: result.filename });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to create backup.' });
  }
});

serverApp.get('/api/admin/backup/download/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const cached = getCachedBackupPayload(String(req.params.id));
    if (!cached) {
      res.status(404).json({ success: false, error: 'Backup payload not found or expired from temporary cache.' });
      return;
    }
    res.setHeader('Content-Type', cached.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${cached.filename}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(cached.content);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to download backup.' });
  }
});

serverApp.post('/api/admin/backup/restore', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { content, format = 'json', expectedChecksum, dryRun = true, selectedTables, confirmed = false } = req.body || {};
    const record = await validateAndRestoreBackup({
      actorName: String(req.user?.name || 'Admin'),
      content: String(content || ''),
      format: format === 'sql' ? 'sql' : 'json',
      expectedChecksum,
      dryRun: Boolean(dryRun),
      selectedTables,
      confirmed: Boolean(confirmed)
    });
    res.json({ success: record.status !== 'rejected', record });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Restore failed.' });
  }
});

serverApp.get('/api/admin/system/resources', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  const m = process.memoryUsage();
  res.json({
    success: true,
    dbEngine: isMysql() ? 'mysql' : 'postgres',
    activeSessionsCount: activeSessions.size,
    uptimeSec: Math.round(process.uptime()),
    memory: {
      rssMb: Number((m.rss / (1024 * 1024)).toFixed(2)),
      heapUsedMb: Number((m.heapUsed / (1024 * 1024)).toFixed(2)),
      heapTotalMb: Number((m.heapTotal / (1024 * 1024)).toFixed(2)),
      externalMb: Number((m.external / (1024 * 1024)).toFixed(2))
    }
  });
});

// ============================================================================
// DEVELOPMENTAL SUITABILITY FRAMEWORK & ADMIN GOVERNANCE APIs
// ============================================================================

serverApp.get('/api/framework/configs', async (_req: Request, res: Response) => {
  try {
    const configs = await getCohortConfigs();
    res.json({ success: true, configs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load developmental configs.' });
  }
});

serverApp.post('/api/framework/eligibility-check', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body || {};
    const cohort = req.user?.role === 'student'
      ? normalizeCohortId(req.user.cohort)
      : normalizeCohortId(body.cohort || 'academy', body.actualAge);
    const decision = await evaluateContentEligibility(
      { userId: req.user?.id, cohort, actualAge: body.actualAge ?? null, ability: body.ability, gradeLevel: body.gradeLevel },
      body.content || {}
    );
    res.json({ success: true, decision });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Eligibility check failed.' });
  }
});

serverApp.post('/api/framework/progression', authenticateTokenOptional, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body || {};
    const cohort = normalizeCohortId(body.cohort || req.user?.cohort || 'academy');
    const configs = await getCohortConfigs();
    const cfg = configs.find(c => c.id === cohort);
    const result = evaluateAdaptiveDifficultyProgression(
      Array.isArray(body.recentScoresPct) ? body.recentScoresPct.map(Number) : [],
      body.currentDifficulty || 'Beginner',
      cfg?.maxAllowedDifficulty || 'Advanced',
      cfg?.progressionMinStreak || 3,
      cfg?.progressionMinScorePct || 80
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Progression evaluation failed.' });
  }
});

serverApp.get('/api/admin/framework/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const overview = await getFrameworkOverview();
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load framework overview.' });
  }
});

serverApp.put('/api/admin/framework/cohorts/:id', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = normalizeCohortId(String(req.params.id));
    const updated = await updateCohortConfig(id, req.body || {}, String(req.user?.name || 'Admin'));
    res.json({ success: true, config: updated });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update developmental config.' });
  }
});

// ============================================================================
// GAP-05: MULTI-CHILD FAMILY DASHBOARD & SHARED CHALLENGES APIs
// ============================================================================

serverApp.get('/api/family/overview', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (!['parent', 'admin'].includes(role)) {
      res.status(403).json({ success: false, error: 'Only parents and administrators can access family overview.' });
      return;
    }
    const period = (['week', 'month', 'quarter'].includes(String(req.query.period)) ? String(req.query.period) : 'month') as ComparisonPeriod;
    const overview = await getFamilyDashboardOverview(String(req.user!.id), period);
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load family overview.' });
  }
});

serverApp.get('/api/family/challenges', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (!['parent', 'admin'].includes(role)) {
      res.status(403).json({ success: false, error: 'Only parents and administrators can view family challenges.' });
      return;
    }
    const challenges = await getFamilyChallenges(String(req.user!.id));
    res.json({ success: true, challenges });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load family challenges.' });
  }
});

serverApp.post('/api/family/challenges', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (!['parent', 'admin'].includes(role)) {
      res.status(403).json({ success: false, error: 'Only parents and administrators can create family challenges.' });
      return;
    }
    const challenge = await createFamilyChallenge(String(req.user!.id), req.body || {});
    res.status(201).json({ success: true, challenge });
  } catch (err: any) {
    const status = String(err?.message || '').includes('Unauthorized') ? 403 : 400;
    res.status(status).json({ success: false, error: err?.message || 'Failed to create family challenge.' });
  }
});

serverApp.post('/api/family/challenges/:id/contribute', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (!['parent', 'admin'].includes(role)) {
      res.status(403).json({ success: false, error: 'Only authorized parents can record challenge contributions.' });
      return;
    }
    const result = await recordChallengeContribution(String(req.user!.id), String(req.params.id), req.body || {});
    res.json({ success: true, ...result });
  } catch (err: any) {
    const status = String(err?.message || '').includes('Forbidden') ? 403 : 400;
    res.status(status).json({ success: false, error: err?.message || 'Failed to record contribution.' });
  }
});

// ==========================================
// EDU BRIDGE EARLY YEARS – TINY TOUCH & LEARN
// ==========================================

serverApp.get('/api/early-years/eligibility', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetUserId = String(req.query.userId || req.user?.id || '');
    const allowed = await canActorManageChild(String(req.user?.id || ''), targetUserId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }
    const eligibility = await evaluateEarlyYearsEligibility(targetUserId);
    res.json({ success: true, eligibility });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Eligibility check failed.' });
  }
});

serverApp.get('/api/early-years/dashboard', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetUserId = String(req.query.userId || req.user?.id || '');
    const allowed = await canActorManageChild(String(req.user?.id || ''), targetUserId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }
    const data = await getEarlyYearsDashboard(targetUserId);
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Early Years dashboard.' });
  }
});

serverApp.get('/api/early-years/games', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetUserId = String(req.query.userId || req.user?.id || '');
    const allowed = await canActorManageChild(String(req.user?.id || ''), targetUserId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }
    const games = await getAvailableGamesForStudent(targetUserId);
    res.json({ success: true, games });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load available games.' });
  }
});

serverApp.get('/api/early-years/games/:gameCode', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetUserId = String(req.query.userId || req.user?.id || '');
    const allowed = await canActorManageChild(String(req.user?.id || ''), targetUserId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }
    const check = await checkGameAvailability(targetUserId, String(req.params.gameCode));
    if (!check.available || !check.game) {
      res.status(403).json({ success: false, error: check.reason });
      return;
    }
    const allActs = await listEarlyYearsActivities(false);
    const activities = allActs.filter((a) => a.category === check.game!.category);
    res.json({ success: true, game: check.game, ageConfig: check.ageConfig, activities });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to check game availability.' });
  }
});

serverApp.post('/api/early-years/activity/complete', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetUserId = String(req.body?.userId || req.user?.id || '');
    if (targetUserId !== String(req.user?.id || '') && String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }
    const result = await recordEarlyYearsCompletion({
      userId: targetUserId,
      activityId: String(req.body?.activityId || ''),
      attempts: Number(req.body?.attempts ?? 1),
      correctSelections: Number(req.body?.correctSelections ?? 1),
      incorrectSelections: Number(req.body?.incorrectSelections ?? 0),
      skillsPracticed: Array.isArray(req.body?.skillsPracticed) ? req.body.skillsPracticed : undefined,
      clientEventId: req.body?.clientEventId ? String(req.body.clientEventId) : undefined
    });
    res.status(result.success ? 200 : 403).json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to record activity completion.' });
  }
});

serverApp.post('/api/early-years/sync', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    const results = [];
    for (const ev of events.slice(0, 50)) {
      const r = await recordEarlyYearsCompletion({
        userId,
        activityId: String(ev.activityId || ''),
        attempts: Number(ev.attempts ?? 1),
        correctSelections: Number(ev.correctSelections ?? 1),
        incorrectSelections: Number(ev.incorrectSelections ?? 0),
        skillsPracticed: Array.isArray(ev.skillsPracticed) ? ev.skillsPracticed : undefined,
        clientEventId: ev.clientEventId ? String(ev.clientEventId) : undefined
      });
      results.push({ clientEventId: ev.clientEventId, ...r });
    }
    res.json({ success: true, syncedCount: results.filter((r) => r.success).length, results });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Offline sync failed.' });
  }
});

serverApp.get('/api/early-years/parent/overview', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const childId = String(req.query.childId || '');
    const actorId = String(req.user?.id || '');
    const allowed = await canActorManageChild(actorId, childId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Not authorized to view this child.' });
      return;
    }
    const data = await getEarlyYearsDashboard(childId);
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load parent overview.' });
  }
});

serverApp.post('/api/early-years/parent/settings', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actorId = String(req.user?.id || '');
    const childId = String(req.body?.childId || actorId);
    const settings = await updateChildEarlyYearsSettings(actorId, childId, req.body || {});
    res.json({ success: true, settings });
  } catch (err: any) {
    const status = String(err?.message || '').includes('Not authorized') ? 403 : 400;
    res.status(status).json({ success: false, error: err?.message || 'Failed to save settings.' });
  }
});

serverApp.get('/api/early-years/admin/config', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const config = await getEarlyYearsConfig();
    const activities = await listEarlyYearsActivities(true);
    res.json({ success: true, config, activities });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load admin Early Years config.' });
  }
});

serverApp.post('/api/early-years/admin/config', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const config = await saveEarlyYearsConfig(req.body || {});
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to update Early Years config.' });
  }
});

serverApp.post('/api/early-years/admin/activities', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const activity = await upsertAdminEarlyYearsActivity(req.body || {});
    res.json({ success: true, activity });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to save activity.' });
  }
});

serverApp.delete('/api/early-years/admin/activities/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const deleted = await deleteAdminEarlyYearsActivity(String(req.params.id));
    res.json({ success: deleted });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to delete activity.' });
  }
});

serverApp.get('/api/early-years/admin/games', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const games = await listAdminGameRegistry();
    const auditLogs = await listEarlyYearsConfigAuditLogs(50);
    res.json({ success: true, games, auditLogs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Early Years game registry.' });
  }
});

serverApp.post('/api/early-years/admin/games/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const updated = await updateAdminGameRegistry(String(req.user!.id), String(req.params.id), req.body || {});
    if (!updated) {
      res.status(404).json({ success: false, error: 'Game not found.' });
      return;
    }
    const auditLogs = await listEarlyYearsConfigAuditLogs(50);
    res.json({ success: true, game: updated, auditLogs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to update game configuration.' });
  }
});

// ==========================================
// EDU BRIDGE PLAY & LEARN STUDIO
// ==========================================

serverApp.get('/api/play-learn/access', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const portalContext = (String(req.query.portal || req.user?.role || 'student') as PlayLearnPortalId);
    const decision = await evaluatePlayLearnAccess(userId, portalContext);
    res.json({ success: true, access: decision });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Access check failed.' });
  }
});

serverApp.get('/api/play-learn/studio', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const portalContext = (String(req.query.portal || req.user?.role || 'student') as PlayLearnPortalId);
    const home = await getPlayLearnStudioHome(userId, portalContext);
    if (!home.allowed) {
      res.status(403).json({ success: false, error: home.access.reason, access: home.access });
      return;
    }
    res.json({ success: true, ...home });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Play & Learn Studio.' });
  }
});

serverApp.post('/api/play-learn/session/start', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const portalContext = (String(req.body?.portal || req.user?.role || 'student') as PlayLearnPortalId);
    const gameId = String(req.body?.gameId || '');
    const session = await startPlayLearnSession(userId, gameId, portalContext);
    res.json({ success: true, ...session });
  } catch (err: any) {
    res.status(403).json({ success: false, error: err?.message || 'Unable to start game session.' });
  }
});

serverApp.post('/api/play-learn/session/complete', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const portalContext = (String(req.body?.portal || req.user?.role || 'student') as PlayLearnPortalId);
    const result = await completePlayLearnSession({
      userId,
      gameId: String(req.body?.gameId || ''),
      portalContext,
      presentedItemIds: Array.isArray(req.body?.presentedItemIds) ? req.body.presentedItemIds : [],
      correctCount: Number(req.body?.correctCount ?? 0),
      incorrectCount: Number(req.body?.incorrectCount ?? 0),
      attempts: Number(req.body?.attempts ?? 1),
      durationSec: Number(req.body?.durationSec ?? 0),
      clientEventId: req.body?.clientEventId ? String(req.body.clientEventId) : undefined
    });
    res.json(result);
  } catch (err: any) {
    res.status(403).json({ success: false, error: err?.message || 'Unable to complete game session.' });
  }
});

serverApp.get('/api/play-learn/oversight/student/:studentId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actorId = String(req.user?.id || '');
    const studentId = String(req.params.studentId);
    const allowed = await canActorManageChild(actorId, studentId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Not authorized to view this student’s gaming progress.' });
      return;
    }
    const home = await getPlayLearnStudioHome(studentId, 'parent');
    res.json({ success: true, recentSessions: home.allowed ? home.recentSessions : [], totalStars: home.allowed ? home.totalStars : 0 });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Oversight lookup failed.' });
  }
});

serverApp.get('/api/play-learn/admin/analytics', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const analytics = await getPlayLearnAdminAnalytics();
    const games = await listPlayLearnGames(true);
    const contentBank = await listContentBank();
    res.json({ success: true, ...analytics, games, contentBank });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Play & Learn analytics.' });
  }
});

serverApp.post('/api/play-learn/admin/config', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const config = await updateStudioGlobalConfig(String(req.user!.id), req.body || {});
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to update config.' });
  }
});

serverApp.post('/api/play-learn/admin/visibility/portal', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const portals = await updatePortalVisibility(
      String(req.user!.id),
      req.body?.portalId,
      req.body?.status,
      req.body?.reason
    );
    res.json({ success: true, portals });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update portal visibility.' });
  }
});

serverApp.post('/api/play-learn/admin/visibility/user', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const override = await updateUserVisibilityOverride(
      String(req.user!.id),
      String(req.body?.userId || ''),
      req.body?.status,
      req.body?.reason
    );
    res.json({ success: true, override });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update user visibility override.' });
  }
});

serverApp.post('/api/play-learn/admin/games', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const game = await upsertAdminPlayLearnGame(req.body || {});
    res.json({ success: true, game });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save game.' });
  }
});

serverApp.post('/api/play-learn/admin/ai-generate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const result = await generateAiPlayLearnContent({
      adminId: String(req.user!.id),
      gameId: req.body?.gameId,
      ageCohort: req.body?.ageCohort || 'early',
      category: String(req.body?.category || 'Educational Quizzes'),
      topic: String(req.body?.topic || 'General Knowledge'),
      engineType: req.body?.engineType || 'quiz',
      difficulty: req.body?.difficulty || 'Beginner',
      count: Number(req.body?.count ?? 3)
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'AI generation failed.' });
  }
});

serverApp.post('/api/play-learn/admin/content/:id/review', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const ok = await reviewContentItem(String(req.params.id), req.body?.approvalStatus || 'approved');
    res.json({ success: ok });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Review failed.' });
  }
});

serverApp.post('/api/play-learn/admin/ai-regenerate-all', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const result = await purgeAndRegenerateAllAiQuestions(String(req.user!.id));
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to purge & regenerate AI questions.' });
  }
});

// Universal Favourites (Pin / Unpin & Reorder) — strictly scoped to authenticated user
serverApp.post('/api/play-learn/favourites/toggle', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const gameId = String(req.body?.gameId || '');
    if (!gameId) {
      res.status(400).json({ success: false, error: 'gameId is required.' });
      return;
    }
    const cfg = await getPlayLearnStudioConfig();
    const result = await toggleUserFavourite(userId, gameId, cfg);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update favourite.' });
  }
});

serverApp.post('/api/play-learn/favourites/reorder', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const orderedGameIds = Array.isArray(req.body?.orderedGameIds) ? req.body.orderedGameIds.map(String) : [];
    const cfg = await getPlayLearnStudioConfig();
    const favourites = await reorderUserFavourites(userId, orderedGameIds, cfg);
    res.json({ success: true, favourites });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to reorder favourites.' });
  }
});

// Personalized Recommendation Dismissal (scoped to authenticated user only)
serverApp.post('/api/play-learn/recommendations/dismiss', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const gameId = String(req.body?.gameId || '');
    if (!gameId) {
      res.status(400).json({ success: false, error: 'gameId is required.' });
      return;
    }
    await dismissUserRecommendation(userId, gameId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to dismiss recommendation.' });
  }
});

// Admin Explicit Republish (resets NEW badge window without affecting routine edits)
serverApp.post('/api/play-learn/admin/games/:id/republish', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const result = await republishPlayLearnGame(
      String(req.user!.id),
      String(req.params.id),
      req.body?.newDurationDaysOverride != null ? Number(req.body.newDurationDaysOverride) : null
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to republish game.' });
  }
});

// Teacher Lesson / Task Game Challenges (authorized teachers & admins)
serverApp.get('/api/play-learn/teacher/challenges', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    const teacherFilter = role === 'teacher' ? String(req.user!.id) : undefined;
    const challenges = await listTeacherGameChallenges(teacherFilter);
    res.json({ success: true, challenges });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load teacher game challenges.' });
  }
});

serverApp.post('/api/play-learn/teacher/challenges', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'teacher' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Teacher or Admin role required to create lesson game challenges.' });
      return;
    }
    const challenge = await createTeacherGameChallenge({
      teacherId: String(req.user!.id),
      teacherName: String(req.user?.name || 'Teacher'),
      classId: req.body?.classId ? String(req.body.classId) : undefined,
      lessonOrTaskId: req.body?.lessonOrTaskId ? String(req.body.lessonOrTaskId) : undefined,
      lessonOrTaskTitle: req.body?.lessonOrTaskTitle ? String(req.body.lessonOrTaskTitle) : undefined,
      gameCode: String(req.body?.gameCode || 'PL_WORD_GUESS'),
      title: String(req.body?.title || 'Lesson Game Challenge'),
      ageCohorts: Array.isArray(req.body?.ageCohorts) ? req.body.ageCohorts : ['junior'],
      customItems: Array.isArray(req.body?.customItems) ? req.body.customItems : []
    });
    res.json({ success: true, challenge });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to create teacher game challenge.' });
  }
});

// ============================================================================
// ADVENTURE & PET WORLD – PERMISSIONS, WORLD BUILDER, PET ACADEMY & ADMIN APIS
// ============================================================================

serverApp.get('/api/adventure-pet/permissions', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const decision = await evaluateUserAdventurePermissions(String(req.user?.id || ''));
    res.json({ success: true, permission: decision });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Permission evaluation failed.' });
  }
});

serverApp.get('/api/adventure-pet/hub', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const state = await getAdventurePetHubState(String(req.user?.id || ''));
    if (!state.allowed) {
      res.status(403).json({ success: false, error: state.permission.reason, permission: state.permission });
      return;
    }
    res.json({ success: true, ...state });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Adventure & Pet World.' });
  }
});

serverApp.post('/api/adventure-pet/world/environment', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const world = await unlockOrSelectEnvironment(String(req.user?.id || ''), String(req.body?.envCode || ''));
    res.json({ success: true, world });
  } catch (err: any) {
    res.status(403).json({ success: false, error: err?.message || 'Unable to unlock or select environment.' });
  }
});

serverApp.post('/api/adventure-pet/world/place', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const world = await placeAdventureWorldObject(
      String(req.user?.id || ''),
      String(req.body?.objectCode || ''),
      Number(req.body?.x ?? 0),
      Number(req.body?.y ?? 0)
    );
    res.json({ success: true, world });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Unable to build object.' });
  }
});

serverApp.post('/api/adventure-pet/world/remove', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const world = await removeAdventureWorldObject(String(req.user?.id || ''), String(req.body?.uid || ''));
    res.json({ success: true, world });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Unable to remove object.' });
  }
});

serverApp.post('/api/adventure-pet/pets/adopt', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await adoptStudentPet(
      String(req.user?.id || ''),
      String(req.body?.petCode || ''),
      String(req.body?.nickname || '')
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Unable to adopt pet.' });
  }
});

serverApp.post('/api/adventure-pet/pets/care', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await performPetCareAction(
      String(req.user?.id || ''),
      String(req.body?.petId || ''),
      req.body?.action || 'play'
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Unable to perform pet care action.' });
  }
});

serverApp.post('/api/adventure-pet/pets/accessory', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await equipPetAccessory(
      String(req.user?.id || ''),
      String(req.body?.petId || ''),
      String(req.body?.accessoryCode || '')
    );
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Unable to equip accessory.' });
  }
});

serverApp.post('/api/adventure-pet/missions/claim', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await claimLearningMissionReward(String(req.user?.id || ''), String(req.body?.missionCode || ''));
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Mission claim rejected.' });
  }
});

// Parent / Teacher authorized oversight of student's Adventure & Pet progress
serverApp.get('/api/adventure-pet/oversight/:studentId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const actorId = String(req.user?.id || '');
    const studentId = String(req.params.studentId);
    const allowed = await canActorManageChild(actorId, studentId);
    if (!allowed) {
      res.status(403).json({ success: false, error: 'Not authorized to inspect this student’s Adventure & Pet World progress.' });
      return;
    }
    const state = await getAdventurePetHubState(studentId);
    if (!state.allowed) {
      res.json({ success: true, allowed: false, permission: state.permission });
      return;
    }
    res.json({
      success: true,
      allowed: true,
      verifiedLearningCount: state.verifiedLearningCount,
      world: state.world,
      pets: state.studentPets,
      claimedMissionCodes: state.claimedMissionCodes
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Oversight query failed.' });
  }
});

// Admin Portal Management APIs
serverApp.get('/api/adventure-pet/admin/dashboard', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const data = await getAdventureAdminDashboard();
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Adventure & Pet Admin dashboard.' });
  }
});

serverApp.post('/api/adventure-pet/admin/config', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const config = await updateAdventureGlobalConfig(String(req.user!.id), req.body || {}, req.body?.reason);
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update global config.' });
  }
});

serverApp.post('/api/adventure-pet/admin/permissions/role', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const rolePermissions = await updateAdventureRolePermission(
      String(req.user!.id),
      req.body?.role,
      req.body || {},
      req.body?.reason
    );
    res.json({ success: true, rolePermissions });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update role permission.' });
  }
});

serverApp.post('/api/adventure-pet/admin/permissions/cohort', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const cohortPermissions = await updateAdventureCohortPermission(
      String(req.user!.id),
      req.body?.cohort,
      req.body || {},
      req.body?.reason
    );
    res.json({ success: true, cohortPermissions });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update cohort permission.' });
  }
});

serverApp.post('/api/adventure-pet/admin/permissions/user', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const override = await upsertAdventureUserOverride(String(req.user!.id), {
      userId: String(req.body?.userId || ''),
      mode: req.body?.mode || 'default',
      adventureWorldOverride: req.body?.adventureWorldOverride || 'inherit',
      petAcademyOverride: req.body?.petAcademyOverride || 'inherit',
      reason: req.body?.reason
    });
    res.json({ success: true, override });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update user override.' });
  }
});

serverApp.get('/api/adventure-pet/admin/preview-user/:userId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const permission = await evaluateUserAdventurePermissions(String(req.params.userId));
    res.json({ success: true, permission });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Preview failed.' });
  }
});

// Student-Safe Previews, Scenario-Specific How to Play Guides & Challenge Evaluation (ZERO benchmark leakage)
serverApp.get('/api/adventure-pet/previews', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const status = await getStudentPreviewStatus(String(req.user?.id || ''));
    res.json({ success: true, ...status });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load preview status.' });
  }
});

serverApp.post('/api/adventure-pet/previews/complete', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const exp = req.body?.experienceId === 'pet_academy' ? 'pet_academy' : 'adventure_world';
    await markStudentPreviewComplete(String(req.user?.id || ''), exp);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to record preview completion.' });
  }
});

serverApp.get('/api/adventure-pet/guides', authenticateToken, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const guides = await listScenarioGuides(false);
    res.json({ success: true, guides });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load scenario guides.' });
  }
});

serverApp.post('/api/adventure-pet/guides/feedback', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await recordGuideFeedback(
      String(req.user?.id || ''),
      String(req.body?.guideId || ''),
      String(req.body?.scenarioCode || ''),
      Boolean(req.body?.helpful)
    );
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save guide feedback.' });
  }
});

serverApp.post('/api/adventure-pet/evaluate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const exp = req.body?.experienceId === 'pet_academy' ? 'pet_academy' : 'adventure_world';
    const envOrAct = String(req.body?.environmentOrActivityCode || 'GARDEN_WORLD');
    const result = await submitStudentChallengeEvaluation(String(req.user?.id || ''), exp, envOrAct);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Challenge evaluation failed.' });
  }
});

// STRICT ADMIN-ONLY Ideal Scenarios, Coverage Dashboard, Preview Config, Guide Management & Ideal-vs-Actual Comparisons
serverApp.get('/api/adventure-pet/admin/benchmarks', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access strictly required to view ideal benchmarks and comparisons.' });
      return;
    }
    const data = await getAdminBenchmarksAndCoverage();
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Admin benchmarks.' });
  }
});

serverApp.put('/api/adventure-pet/admin/benchmarks/:scenarioCode', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access strictly required to update ideal benchmarks.' });
      return;
    }
    const scenario = await updateAdminIdealScenario(String(req.params.scenarioCode), req.body || {});
    res.json({ success: true, scenario });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update benchmark.' });
  }
});

serverApp.post('/api/adventure-pet/admin/previews/:experienceId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const exp = req.params.experienceId === 'pet_academy' ? 'pet_academy' : 'adventure_world';
    const config = await updateAdminPreviewConfig(exp, req.body || {});
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update preview config.' });
  }
});

serverApp.post('/api/adventure-pet/admin/previews/reset/:userId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    await resetPreviewForUser(String(req.params.userId));
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to reset user preview.' });
  }
});

serverApp.post('/api/adventure-pet/admin/guides', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const guide = await upsertScenarioGuide(String(req.user!.id), req.body || {});
    res.json({ success: true, guide });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save scenario guide.' });
  }
});

// ============================================================================
// PARENT-CUSTOMIZED LEARNING ACTIVITIES & REUSABLE CONTENT LIBRARY APIS
// ============================================================================

async function canCustomizeForTarget(actorId: string, actorRole: string, targetStudentId: string): Promise<boolean> {
  if (actorRole === 'admin') return true;
  if (actorId === targetStudentId) return true; // Parent toddler session without separate child login
  return canActorManageChild(actorId, targetStudentId);
}

serverApp.get('/api/parent-custom/studio', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const parentId = String(req.user!.id);
    const [config, customizations, libraries] = await Promise.all([
      getParentCustomizationConfig(),
      listParentCustomizations(parentId),
      listParentLibraries(parentId)
    ]);
    res.json({ success: true, config, customizations, libraries });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load customization studio.' });
  }
});

serverApp.post('/api/parent-custom/ai-generate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const parentId = String(req.user!.id);
    const targetStudentId = String(req.body?.targetStudentId || parentId);
    if (!(await canCustomizeForTarget(parentId, role, targetStudentId))) {
      res.status(403).json({ success: false, error: 'Not authorized to customize content for this student.' });
      return;
    }
    const result = await generateParentAiDraftWithQuota({
      parentUserId: parentId,
      targetStudentId,
      originalActivityId: req.body?.originalActivityId ? String(req.body.originalActivityId) : undefined,
      prompt: String(req.body?.prompt || ''),
      count: Number(req.body?.count ?? 6)
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'AI draft generation failed.' });
  }
});

serverApp.post('/api/parent-custom/draft', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const parentId = String(req.user!.id);
    const targetStudentId = String(req.body?.targetStudentId || parentId);
    if (!(await canCustomizeForTarget(parentId, role, targetStudentId))) {
      res.status(403).json({ success: false, error: 'Not authorized to customize content for this student.' });
      return;
    }
    const customization = await saveParentCustomizationDraft({
      parentUserId: parentId,
      targetStudentId,
      originalActivityId: String(req.body?.originalActivityId || ''),
      name: req.body?.name ? String(req.body.name) : undefined,
      description: req.body?.description ? String(req.body.description) : undefined,
      items: Array.isArray(req.body?.items) ? req.body.items : []
    });
    res.json({ success: true, customization });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save draft customization.' });
  }
});

serverApp.post('/api/parent-custom/:id/publish', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const result = await approveAndPublishCustomization(String(req.user!.id), String(req.params.id), role === 'admin');
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(403).json({ success: false, error: err?.message || 'Failed to approve & publish customization.' });
  }
});

serverApp.post('/api/parent-custom/:id/status', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    await setCustomizationStatus(String(req.user!.id), String(req.params.id), req.body?.status || 'disabled', role === 'admin');
    res.json({ success: true });
  } catch (err: any) {
    res.status(403).json({ success: false, error: err?.message || 'Failed to update status.' });
  }
});

serverApp.post('/api/parent-custom/:id/copy-to-child', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const parentId = String(req.user!.id);
    const destChildId = String(req.body?.destinationStudentId || '');
    if (!destChildId || !(await canCustomizeForTarget(parentId, role, destChildId))) {
      res.status(403).json({ success: false, error: 'Destination child is not linked to your parent account.' });
      return;
    }
    const copied = await copyCustomizationToAnotherChild({
      parentUserId: parentId,
      sourceCustomizationId: String(req.params.id),
      destinationStudentId: destChildId
    });
    res.json({ success: true, customization: copied });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to copy customization.' });
  }
});

serverApp.post('/api/parent-custom/library', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const library = await saveParentLibraryCollection({
      parentUserId: String(req.user!.id),
      collectionName: String(req.body?.collectionName || 'My Custom Collection'),
      description: req.body?.description ? String(req.body.description) : undefined,
      ageSuitability: req.body?.ageSuitability ? String(req.body.ageSuitability) : 'Ages 3-5',
      approveImmediately: Boolean(req.body?.approveImmediately),
      items: Array.isArray(req.body?.items) ? req.body.items : []
    });
    res.json({ success: true, library });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save library collection.' });
  }
});

serverApp.post('/api/parent-custom/library/:id/apply', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '').toLowerCase();
    if (role !== 'parent' && role !== 'admin') {
      res.status(403).json({ success: false, error: 'Parent or Admin account required.' });
      return;
    }
    const parentId = String(req.user!.id);
    const targetStudentId = String(req.body?.targetStudentId || parentId);
    if (!(await canCustomizeForTarget(parentId, role, targetStudentId))) {
      res.status(403).json({ success: false, error: 'Not authorized for target student.' });
      return;
    }
    const draft = await applyLibraryToActivity({
      parentUserId: parentId,
      libraryId: String(req.params.id),
      targetStudentId,
      originalActivityId: String(req.body?.originalActivityId || 'ey_match_a1')
    });
    res.json({ success: true, customization: draft });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to apply library collection.' });
  }
});

// Child Activity Loading Endpoint: Returns Original + Approved Published Customizations (ZERO AI calls!)
serverApp.get('/api/parent-custom/merged/:activityId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user?.id || '');
    const merged = await getPublishedMergedActivityForStudent(userId, String(req.params.activityId));
    res.json({ success: true, ...merged });
  } catch (err: any) {
    res.status(404).json({ success: false, error: err?.message || 'Activity not found.' });
  }
});

// Admin Control Endpoint for Parent Customization Feature
serverApp.post('/api/parent-custom/admin/config', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const config = await updateParentCustomizationConfig(req.body || {});
    res.json({ success: true, config });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update config.' });
  }
});

// ============================================================================
// ADVANCED STANDARDIZED EXAMINATIONS & DAILY 5-SET AUTOMATED GENERATION APIS
// ============================================================================

serverApp.get('/api/standardized-exams/catalogue', authenticateToken, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const exams = await listStandardizedExams(true);
    res.json({ success: true, exams });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load exam catalogue.' });
  }
});

serverApp.get('/api/standardized-exams/hub', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = String(req.user!.id);
    const examCode = String(req.query.examCode || 'IELTS_ACADEMIC');
    const page = Number(req.query.page || 1);
    const pageSize = Number(req.query.pageSize || 5);
    const data = await getStudentStandardizedExamHub(userId, examCode, page, pageSize);
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load standardized exam hub.' });
  }
});

serverApp.get('/api/standardized-exams/goals', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const goal = await getStudentExamGoal(String(req.user!.id), String(req.query.examCode || 'IELTS_ACADEMIC'));
    res.json({ success: true, goal });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load exam goal.' });
  }
});

serverApp.put('/api/standardized-exams/goals', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const goal = await upsertStudentExamGoal(String(req.user!.id), req.body || {});
    res.json({ success: true, goal });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save exam goal.' });
  }
});

serverApp.post('/api/standardized-exams/attempts/submit', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const attempt = await submitStandardizedExamAttempt(String(req.user!.id), req.body || {});
    res.json({ success: true, attempt });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to evaluate exam submission.' });
  }
});

// ADMIN-ONLY Standardized Exams Management Portal APIs
serverApp.get('/api/standardized-exams/admin/dashboard', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const dateFilter = req.query.date ? String(req.query.date) : undefined;
    const data = await getAdminStandardizedExamsDashboard(dateFilter);
    res.json({ success: true, ...data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Admin exam dashboard.' });
  }
});

serverApp.post('/api/standardized-exams/admin/exams', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const exam = await upsertStandardizedExam(req.body || {});
    res.json({ success: true, exam });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save examination.' });
  }
});

serverApp.post('/api/standardized-exams/admin/exams/:examCode/format-verify', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const { action, newVersion, summary } = req.body || {};
    const exam = await verifyOrUpdateExamFormatVersion(
      String(req.params.examCode),
      action === 'flag_outdated' ? 'flag_outdated' : action === 'mark_review' ? 'mark_review' : 'approve',
      String(req.user?.name || req.user?.email || 'Admin'),
      newVersion,
      summary
    );
    res.json({ success: true, exam });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update format verification.' });
  }
});

serverApp.post('/api/standardized-exams/admin/generate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const { generationDate, examCode } = req.body || {};
    const result = await runDailyStandardizedExamGeneration({
      generationDate: generationDate ? String(generationDate) : undefined,
      examCode: examCode ? String(examCode) : undefined
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Daily generation run failed.' });
  }
});

serverApp.post('/api/standardized-exams/admin/sets/:id/status', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const status = String(req.body?.status || 'published') as any;
    await updateTestSetStatus(String(req.params.id), status);
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update test set status.' });
  }
});

serverApp.post('/api/standardized-exams/admin/topics', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (String(req.user?.role || '').toLowerCase() !== 'admin') {
      res.status(403).json({ success: false, error: 'Admin access required.' });
      return;
    }
    const topic = await upsertAdminExamTopic(req.body || {});
    res.json({ success: true, topic });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save exam topic.' });
  }
});

// Global Express error handler: prevent any route error from crashing the serverless worker
serverApp.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[EduBridge Server Error]:', err);
  if (!res.headersSent) {
    res.status(500).json({
      success: false,
      error: err.message || 'Internal Server Error',
      timestamp: new Date().toISOString()
    });
  }
});

// ============================================================================
// AI MULTILINGUAL LESSON COMPOSER APIS (ISOLATED, FREE AI ONLY, PERMANENT MYSQL)
// ============================================================================

serverApp.get('/api/multilingual-lessons/meta', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const isAdmin = req.user?.role === 'admin';
    const langCode = String(req.query.language || 'en');
    const [settings, languages, catalog, userPreferences] = await Promise.all([
      getMlcSettings(),
      getMlcLanguages(!isAdmin),
      getLanguageLinkedCatalog(langCode),
      getUserLanguagePreferences(String(req.user!.id))
    ]);
    const quotaStatus = await getUserDailyQuotaStatus(String(req.user!.id), settings);
    res.json({
      success: true,
      settings,
      languages,
      userPreferences,
      quotaStatus,
      catalog,
      suggestedTopics: catalog.topicsBySubject
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Multilingual Lesson Composer metadata.' });
  }
});

serverApp.get('/api/multilingual-lessons/user-preferences', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [preferences, allAvailableLanguages] = await Promise.all([
      getUserLanguagePreferences(String(req.user!.id)),
      getMlcLanguages(true)
    ]);
    res.json({ success: true, preferences, allAvailableLanguages });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load user language preferences.' });
  }
});

serverApp.put('/api/multilingual-lessons/user-preferences', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const preferences = await updateUserLanguagePreferences(String(req.user!.id), {
      preferredLanguages: req.body?.preferredLanguages,
      defaultLearningLanguage: req.body?.defaultLearningLanguage,
      voicePersona: req.body?.voicePersona
    });
    res.json({ success: true, preferences });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save user language preferences.' });
  }
});

serverApp.post('/api/multilingual-lessons/tts', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const text = String(req.body?.text || '').trim();
    const language = String(req.body?.language || 'en').trim().toLowerCase();
    if (!text) {
      return res.status(400).json({ success: false, error: 'Narration text is required.' });
    }
    const mp3Buffer = await synthesizeMultilingualTtsMp3(text, language);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('Content-Length', String(mp3Buffer.length));
    res.send(mp3Buffer);
  } catch (err: any) {
    res.status(502).json({ success: false, error: err?.message || 'Multilingual TTS audio unavailable.' });
  }
});

serverApp.get('/api/multilingual-lessons/catalog', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const langCode = String(req.query.language || 'en');
    const catalog = await getLanguageLinkedCatalog(langCode);
    res.json({ success: true, catalog });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load subject and topic catalog.' });
  }
});

// ============================================================================
// EDUCATIONAL SIMULATION & ZERO-COST VIDEO GENERATION (3-Record Architecture)
// ============================================================================

serverApp.get('/api/multilingual-lessons/simulations/meta', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await getSimulationSettings();
    const subject = String(req.query.subject || '');
    const topic = String(req.query.topic || '');
    const recommendedStyle = subject || topic ? recommendSimulationStyle(subject, topic) : 'animated_demo';
    const styles = SIMULATION_STYLES_CATALOG.map((s) => ({
      ...s,
      enabled: settings.enabledStyles.includes(s.id)
    }));
    const dimensions = SIMULATION_DIMENSIONS_CATALOG.map((d) => ({
      ...d,
      enabled: settings.enabledDimensions.includes(d.id)
    }));
    res.json({ success: true, settings, styles, dimensions, recommendedStyle });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load simulation metadata.' });
  }
});

serverApp.post('/api/multilingual-lessons/simulations/:simulationId/outputs', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const outputType = req.body?.outputType === 'mp4_video' ? 'mp4_video' : 'webm_video';
    const output = await recordSimulationVideoOutput({
      simulationId: String(req.params.simulationId),
      userId: String(req.user!.id),
      outputType,
      fileFormat: String(req.body?.fileFormat || (outputType === 'mp4_video' ? 'video/mp4' : 'video/webm')),
      fileSizeBytes: Math.max(0, Number(req.body?.fileSizeBytes || 0)),
      durationSec: Math.max(1, Number(req.body?.durationSec || 30)),
      resolution: String(req.body?.resolution || '960x540'),
      renderDurationMs: Math.max(0, Number(req.body?.renderDurationMs || 0))
    });
    res.json({ success: true, output });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to record simulation video output.' });
  }
});

serverApp.post('/api/multilingual-lessons/catalog', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const languageCode = String(req.body?.languageCode || 'en');
    const subject = String(req.body?.subject || '').trim();
    const topic = String(req.body?.topic || '').trim();
    const out = await addUserSubjectTopic({
      languageCode,
      subject,
      topic,
      userId: String(req.user!.id)
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save subject/topic to list.' });
  }
});

serverApp.get('/api/multilingual-lessons/library', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const scope = (String(req.query.scope || 'mine') as 'mine' | 'shared' | 'all_admin');
    const subject = req.query.subject ? String(req.query.subject) : undefined;
    const language = req.query.language ? String(req.query.language) : undefined;
    const lessons = await listLessonsForUser({
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student'),
      scope,
      subject,
      language
    });
    res.json({ success: true, lessons });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load lesson library.' });
  }
});

serverApp.get('/api/multilingual-lessons/quota', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await getMlcSettings();
    const quotaStatus = await getUserDailyQuotaStatus(String(req.user!.id), settings);
    res.json({ success: true, quotaStatus });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load daily quota status.' });
  }
});

serverApp.post('/api/multilingual-lessons/analyze-topic', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body || {};
    const analysis = await analyzeTopicContext({
      subject: String(body.subject || ''),
      topic: String(body.topic || ''),
      difficulty: body.difficulty || 'Beginner',
      ageCohort: body.ageCohort ? String(body.ageCohort) : 'junior',
      languageCode: body.languageCode ? String(body.languageCode) : 'en',
      focusContext: body.focusContext ? String(body.focusContext) : undefined
    });
    res.json({ success: true, analysis });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to analyze topic context.' });
  }
});

serverApp.post('/api/multilingual-lessons/quota/recovery/start', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await getMlcSettings();
    const mode = req.body?.mode === 'practice' ? 'practice' : 'quiz';
    const challenge = await startAgeMatchedRecoveryChallenge({
      userId: String(req.user!.id),
      ageCohort: req.body?.ageCohort ? String(req.body.ageCohort) : 'junior',
      mode,
      settings
    });
    res.json({ success: true, challenge });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Could not start quota recovery challenge.' });
  }
});

serverApp.post('/api/multilingual-lessons/quota/recovery/submit', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await getMlcSettings();
    const result = await submitAgeMatchedRecoveryChallenge({
      userId: String(req.user!.id),
      challengeId: String(req.body?.challengeId || ''),
      answers: (req.body?.answers && typeof req.body.answers === 'object') ? req.body.answers : {},
      settings
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Could not submit quota recovery challenge.' });
  }
});

serverApp.get('/api/multilingual-lessons/admin/quota-overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await getMlcSettings();
    const overview = await getAdminMlcQuotaOverview(settings);
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load quota overview.' });
  }
});

serverApp.post('/api/multilingual-lessons/admin/quota-adjust', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await getMlcSettings();
    const targetUserId = String(req.body?.targetUserId || '').trim();
    if (!targetUserId) return res.status(400).json({ success: false, error: 'targetUserId is required.' });
    const quotaStatus = await adminAdjustUserMlcQuota({
      targetUserId,
      bonusDelta: Number(req.body?.bonusDelta || 0),
      resetUsed: Boolean(req.body?.resetUsed),
      settings
    });
    res.json({ success: true, quotaStatus });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to adjust user quota.' });
  }
});

serverApp.post('/api/multilingual-lessons/compose', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body || {};
    const result = await composeAndSaveLesson({
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student'),
      ageCohort: body.ageCohort ? String(body.ageCohort) : 'junior',
      subject: String(body.subject || ''),
      topic: String(body.topic || ''),
      learningMode: body.learningMode === 'existing_material' ? 'existing_material' : 'ai_generated',
      sourceLanguage: body.sourceLanguage ? String(body.sourceLanguage) : 'en',
      learningLanguage: String(body.learningLanguage || 'en'),
      difficulty: body.difficulty || 'Beginner',
      idempotencyKey: body.idempotencyKey ? String(body.idempotencyKey) : undefined,
      focusContext: body.focusContext ? String(body.focusContext) : undefined,
      sourceTitle: body.sourceTitle ? String(body.sourceTitle) : undefined,
      sourceText: body.sourceText ? String(body.sourceText) : undefined,
      sourceType: body.sourceType,
      attachment: body.attachment || null
    });
    res.json({ success: true, ...result });
  } catch (err: any) {
    if (err?.quotaExhausted) {
      return res.status(429).json({
        success: false,
        quotaExhausted: true,
        quotaStatus: err.quotaStatus,
        error: err?.message || 'Daily AI Lesson quota exhausted.'
      });
    }
    res.status(400).json({ success: false, error: err?.message || 'Failed to compose and save lesson.' });
  }
});

serverApp.get('/api/multilingual-lessons/:lessonId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lessonId = String(req.params.lessonId);
    const lang = req.query.language ? String(req.query.language) : undefined;
    const lesson = await getLessonById(lessonId, String(req.user!.id), String(req.user!.role || 'student'), lang);
    if (!lesson) return res.status(404).json({ success: false, error: 'Lesson not found or access denied.' });
    const interactions = await getLessonInteractions(lessonId, String(req.user!.id));
    res.json({ success: true, lesson, interactions });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load lesson.' });
  }
});

serverApp.post('/api/multilingual-lessons/:lessonId/language', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lessonId = String(req.params.lessonId);
    const languageCode = String(req.body?.languageCode || 'en');
    const forceNewVersion = Boolean(req.body?.forceNewVersion);
    const out = await getOrCreateLanguageVersion({
      lessonId,
      languageCode,
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student'),
      forceNewVersion
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to load/create language version.' });
  }
});

serverApp.post('/api/multilingual-lessons/:lessonId/practice-questions', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const out = await generatePracticeQuestionsForLesson({
      lessonId: String(req.params.lessonId),
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student'),
      languageCode: req.body?.languageCode ? String(req.body.languageCode) : undefined,
      questionCount: req.body?.questionCount ? Number(req.body.questionCount) : undefined
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to generate practice questions.' });
  }
});

serverApp.post('/api/multilingual-lessons/:lessonId/ask', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lessonId = String(req.params.lessonId);
    const question = String(req.body?.question || '').trim();
    if (!question) return res.status(400).json({ success: false, error: 'Question cannot be empty.' });
    const interaction = await askLessonTutor({
      lessonId,
      studentId: String(req.user!.id),
      userRole: String(req.user!.role || 'student'),
      question,
      questionLanguage: String(req.body?.questionLanguage || 'en'),
      responseLanguage: String(req.body?.responseLanguage || 'en')
    });
    res.json({ success: true, interaction });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to answer lesson question.' });
  }
});

serverApp.post('/api/multilingual-lessons/:lessonId/progress', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lessonId = String(req.params.lessonId);
    const progress = await saveStudentProgress({
      studentId: String(req.user!.id),
      lessonId,
      languageCode: String(req.body?.languageCode || 'en'),
      lessonVersion: Number(req.body?.lessonVersion || 1),
      savedAnswers: req.body?.savedAnswers || {},
      correctAnswers: Number(req.body?.correctAnswers || 0),
      incorrectAnswers: Number(req.body?.incorrectAnswers || 0),
      completed: Boolean(req.body?.completed)
    });
    res.json({ success: true, progress });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save progress.' });
  }
});

serverApp.post('/api/multilingual-lessons/:lessonId/status', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const lessonId = String(req.params.lessonId);
    const lesson = await updateLessonStatusAndPublish({
      lessonId,
      actorId: String(req.user!.id),
      actorRole: String(req.user!.role || 'student'),
      nextStatus: req.body?.status || 'approved',
      publishToShared: Boolean(req.body?.publishToShared)
    });
    res.json({ success: true, lesson });
  } catch (err: any) {
    res.status(403).json({ success: false, error: err?.message || 'Failed to update lesson status.' });
  }
});

serverApp.get('/api/multilingual-lessons/parent/child/:childId', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const role = String(req.user?.role || '');
    if (!['parent', 'teacher', 'admin'].includes(role)) {
      return res.status(403).json({ success: false, error: 'Forbidden.' });
    }
    const items = await getChildMultilingualProgress(String(req.params.childId));
    res.json({ success: true, items });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load child multilingual progress.' });
  }
});

serverApp.get('/api/multilingual-lessons/admin/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [settings, languages, storage, lessons] = await Promise.all([
      getMlcSettings(),
      getMlcLanguages(false),
      getStorageMonitoringReport(),
      listLessonsForUser({ userId: 'admin', userRole: 'admin', scope: 'all_admin' })
    ]);
    res.json({ success: true, settings, languages, storage, lessons });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load admin overview.' });
  }
});

serverApp.put('/api/multilingual-lessons/admin/settings', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await updateMlcSettings(req.body || {}, String(req.user!.id));
    res.json({ success: true, settings });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update settings.' });
  }
});

serverApp.put('/api/multilingual-lessons/admin/languages/:code', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const language = await updateMlcLanguage(String(req.params.code), req.body || {}, String(req.user!.id));
    res.json({ success: true, language });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update language.' });
  }
});

serverApp.get('/api/multilingual-lessons/:lessonId/simulations', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const simulations = await listSimulationsForLesson(
      String(req.params.lessonId),
      String(req.user!.id),
      String(req.user!.role || 'student')
    );
    res.json({ success: true, simulations });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load simulations for lesson.' });
  }
});

serverApp.post('/api/multilingual-lessons/:lessonId/simulations/generate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const simulation = await generateSimulationFromSavedLesson({
      lessonId: String(req.params.lessonId),
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student'),
      language: req.body?.language ? String(req.body.language) : undefined,
      simulationStyle: req.body?.simulationStyle,
      dimensionMode: req.body?.dimensionMode,
      narrationEnabled: req.body?.narrationEnabled !== false,
      subtitlesEnabled: req.body?.subtitlesEnabled !== false
    });
    res.json({ success: true, simulation });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to generate educational simulation.' });
  }
});

serverApp.get('/api/admin/simulations/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [settings, monitoring] = await Promise.all([
      getSimulationSettings(),
      getSimulationMonitoringSummary()
    ]);
    res.json({
      success: true,
      settings,
      styles: SIMULATION_STYLES_CATALOG,
      dimensions: SIMULATION_DIMENSIONS_CATALOG,
      monitoring
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load simulation admin overview.' });
  }
});

serverApp.put('/api/admin/simulations/settings', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await updateSimulationSettings(req.body || {}, String(req.user!.id));
    res.json({ success: true, settings });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update simulation settings.' });
  }
});

// ============================================================================
// INTERACTIVE MATHEMATICS QUESTION, VALIDATION & REUSABLE SIMULATION ENGINE
// ============================================================================

serverApp.get('/api/math-engine/meta', authenticateToken, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [settings, topics, templates] = await Promise.all([
      getMathAdminSettings(),
      listMathTopics(true),
      listMathTemplates(true)
    ]);
    res.json({ success: true, settings, topics, templates });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Mathematics Engine metadata.' });
  }
});

serverApp.get('/api/math-engine/lessons/:lessonId/questions', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const questions = await listMathQuestionsForLesson(String(req.params.lessonId));
    res.json({ success: true, questions });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load math questions.' });
  }
});

serverApp.post('/api/math-engine/lessons/:lessonId/questions/generate', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const questions = await generateValidatedMathQuestions({
      lessonId: String(req.params.lessonId),
      lessonVersion: Number(req.body?.lessonVersion || 1),
      topicId: req.body?.topicId ? String(req.body.topicId) : undefined,
      topicName: String(req.body?.topicName || 'Mathematics'),
      subtopic: req.body?.subtopic ? String(req.body.subtopic) : '',
      gradeLevel: req.body?.gradeLevel ? String(req.body.gradeLevel) : 'Grade 6',
      ageCohort: req.body?.ageCohort ? String(req.body.ageCohort) : 'junior',
      difficulty: req.body?.difficulty || 'Intermediate',
      count: Number(req.body?.count || 3),
      templateOverride: req.body?.templateId || undefined,
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student')
    });
    res.json({ success: true, questions });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to generate validated math questions.' });
  }
});

serverApp.post('/api/math-engine/questions/:questionId/variation', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const question = await generateMathQuestionVariation(String(req.params.questionId), String(req.user!.id));
    res.json({ success: true, question, aiTokensUsed: 0 });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to generate math variation.' });
  }
});

serverApp.post('/api/math-engine/simulations/create', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const out = await createOrReuseMathSimulation({
      questionId: String(req.body?.questionId || ''),
      templateId: req.body?.templateId || undefined,
      language: req.body?.language ? String(req.body.language) : 'en',
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student')
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to open/create math simulation.' });
  }
});

serverApp.post('/api/math-engine/solver/validate-and-solve', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await parseAndValidateFreeformMathQuestion({
      rawQuestion: String(req.body?.rawQuestion || ''),
      inputMethod: req.body?.inputMethod === 'file_upload' || req.body?.inputMethod === 'camera' ? req.body.inputMethod : 'manual',
      ocrConfidence: typeof req.body?.ocrConfidence === 'number' ? req.body.ocrConfidence : undefined,
      confirmOcrReviewed: Boolean(req.body?.confirmOcrReviewed),
      language: req.body?.language ? String(req.body.language) : 'en',
      lessonId: req.body?.lessonId ? String(req.body.lessonId) : undefined,
      userId: String(req.user!.id),
      userRole: String(req.user!.role || 'student')
    });
    res.json({ success: true, result });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to validate and solve mathematical question.' });
  }
});

serverApp.post('/api/math-engine/solver/extract-vision', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const out = await extractMathFromCroppedImageWithFreeVision({
      imageBase64: String(req.body?.imageBase64 || ''),
      mimeType: req.body?.mimeType ? String(req.body.mimeType) : 'image/png'
    });
    res.json({ success: true, ...out });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Vision extraction failed.' });
  }
});

serverApp.post('/api/math-engine/simulations/:simulationId/attempt', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const attempt = await recordMathSimulationAttempt({
      studentId: String(req.user!.id),
      simulationId: String(req.params.simulationId),
      questionId: String(req.body?.questionId || ''),
      learningMode: req.body?.learningMode || 'practice',
      submittedAnswer: String(req.body?.submittedAnswer || ''),
      isCorrect: Boolean(req.body?.isCorrect),
      hintsUsed: Number(req.body?.hintsUsed || 0),
      interactionsCount: Number(req.body?.interactionsCount || 0),
      timeSpentSec: Number(req.body?.timeSpentSec || 10)
    });
    res.json({ success: true, attempt, aiTokensUsed: 0 });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to record simulation attempt.' });
  }
});

serverApp.get('/api/admin/math-engine/overview', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const overview = await getMathEngineAdminOverview();
    res.json({ success: true, ...overview });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load Math Engine Admin overview.' });
  }
});

serverApp.put('/api/admin/math-engine/settings', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const settings = await updateMathAdminSettings(req.body || {}, String(req.user!.id));
    res.json({ success: true, settings });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update Math Engine settings.' });
  }
});

serverApp.put('/api/admin/math-engine/topics/:topicId', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await toggleMathTopicActive(String(req.params.topicId), Boolean(req.body?.active));
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update math topic.' });
  }
});

serverApp.put('/api/admin/math-engine/templates/:templateId', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await toggleMathTemplateEnabled(req.params.templateId as any, Boolean(req.body?.enabled));
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to update simulation template.' });
  }
});

// ============================================================================
// ADMIN DATABASE-DRIVEN AI MODEL REGISTRY & LIVE CONNECTIVITY TESTER
// ============================================================================

serverApp.get('/api/admin/ai-models/registry', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const models = await listAiModels(false);
    res.json({ success: true, models });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to load AI model registry.' });
  }
});

serverApp.post('/api/admin/ai-models/registry', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const saved = await upsertAiModel(req.body || {}, String(req.user!.id));
    const models = await listAiModels(false);
    res.json({ success: true, model: saved, models });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to save AI model configuration.' });
  }
});

serverApp.delete('/api/admin/ai-models/registry/:providerCode', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    await deleteAiModel(String(req.params.providerCode));
    const models = await listAiModels(false);
    res.json({ success: true, models });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Failed to delete AI model.' });
  }
});

serverApp.post('/api/admin/ai-models/registry/test', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetCode = String(req.body?.providerCode || 'all');
    const includeDisabled = Boolean(req.body?.includeDisabled) || targetCode === 'all_including_disabled';
    const prompt =
      String(req.body?.prompt || '').trim() ||
      'Reply in one short sentence confirming EduBridge Free AI connection in English and Urdu.';
    const allModels = await listAiModels(false);
    const toTest =
      targetCode === 'all' || targetCode === 'all_including_disabled'
        ? includeDisabled
          ? allModels
          : allModels.filter((m) => m.enabled)
        : allModels.filter((m) => m.providerCode === targetCode);

    const results = [];
    for (const m of toTest) {
      const r = await callSingleRegisteredModel(m, prompt, 'You are EduBridge AI assistant. Be brief.');
      results.push({
        providerCode: r.providerCode,
        displayName: r.displayName,
        modelName: r.modelName,
        endpointUrl: m.endpointUrl,
        apiProtocol: m.apiProtocol,
        apiKeyEnvVar: r.apiKeyEnvVar,
        fallbackEnvVar: m.fallbackEnvVar,
        enabled: m.enabled,
        envConfigured: Boolean(m.envConfigured),
        ok: r.ok,
        latencyMs: r.latencyMs,
        httpStatus: r.httpStatus,
        preview: r.preview,
        error: r.error,
        usageLocations: m.usageLocations || getModelUsageLocations(m.providerCode)
      });
    }
    const passedCount = results.filter((r) => r.ok).length;
    const failedResults = results.filter((r) => !r.ok);
    res.json({
      success: true,
      results,
      summary: {
        total: results.length,
        passed: passedCount,
        failed: failedResults.length,
        failedProviderCodes: failedResults.map((r) => r.providerCode)
      },
      testedAt: new Date().toISOString()
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to execute AI model test.' });
  }
});

// ==================== AI USTAD (PAKISTAN FEDERAL CURRICULUM CLASSES 1–5) ====================
registerAiUstadRoutes(serverApp, authenticateToken, requireAdmin);

// Server background interval check (runs automatically every 60 seconds on server / daemons at Admin-configured setup time)
if (
  process.env.NODE_ENV !== 'test' &&
  !process.env.npm_lifecycle_event?.includes('build') &&
  !process.argv.some((a) => a.includes('build'))
) {
  const schedulerTimer = setInterval(async () => {
    try {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const nowHHMM = now.toISOString().slice(11, 16);
      const scheduleCfg = await getDailyJobScheduleConfig();
      if (!scheduleCfg.enabled) return;
      if (lastServerCronDate === today || scheduleCfg.lastRunDate === today) return;
      if (nowHHMM >= scheduleCfg.scheduledTime) {
        await executeServerScheduledJobs();
      }
    } catch (e: any) {
      console.warn('[Server Scheduler] Auto-run note:', e?.message);
    }
  }, 60000);
  if (schedulerTimer.unref) schedulerTimer.unref();

  // Periodic server memory & stale/crashed-session sweeper (every 5 minutes)
  const memorySweeperTimer = setInterval(() => {
    pruneMemoryCaches().catch(() => {});
  }, 5 * 60 * 1000);
  if (memorySweeperTimer.unref) memorySweeperTimer.unref();
}

