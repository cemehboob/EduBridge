/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * EduBridge Enterprise Core Architecture
 * PLATFORM: Web Application Only (Desktop & Responsive Web Browser)
 * NOTE: All mobileApp native wrappers, Capacitor/Cordova plugins, and mobile-only bridges
 * are deferred and commented out until the complete web application is verified and operational.
 */

import React, { useState, useEffect } from 'react';
import {
  UserRole,
  Lesson,
  ChatMessage,
  DailyTask,
  ResumeData,
  QuestionBankItem,
  CourseAssignment,
  AuditLog,
  UserAccount,
  FeatureFlag,
  UserFeedbackTicket,
  UserGuideArticle,
  FontScale,
  AgeCohortId,
  UserActivityRecord
} from './types';
import { StorageService } from './services/storage';
import { systemMetrics } from './data/initialData';
import { cohortQuizQuestions } from './data/cohortQuizzesData';
import { sound } from './utils/audio';
import { userAccountToProfile, calculateCohortFromDob, calculateEducationLevel } from './utils/userProfile';

import { Header } from './components/Header';
import { HomePage } from './components/home/HomePage';
import { StudentView, StudentTab } from './components/student/StudentView';
import { AIService } from './services/aiService';
import { apiService } from './services/apiService';
import { SpeechService } from './services/speechService';
import { ParentPortal } from './components/parent/ParentPortal';
import { TeacherPortal } from './components/teacher/TeacherPortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { ExerciseModal } from './components/common/ExerciseModal';
import { OfflineSyncModal } from './components/common/OfflineSyncModal';
import { CelebrationModal, CelebrationType } from './components/student/CelebrationModal';
import { AuthModal } from './components/auth/AuthModal';
import { ELearningHub } from './components/elearning/ELearningHub';
import { PlayLearnStudio } from './components/playLearn/PlayLearnStudio';
const AdventurePetHub = React.lazy(() =>
  import('./components/adventurePet/AdventurePetHub').then((m) => ({ default: m.AdventurePetHub }))
);
import { ProfileSetupModal } from './components/auth/ProfileSetupModal';
import { FeedbackModal } from './components/feedback/FeedbackModal';
import { BridgieAssistantWidget, AssistantNavTarget } from './components/assistant/BridgieAssistantWidget';
import { UserGuideModal } from './components/guide/UserGuideModal';
import { ResourceVaultModal } from './components/cohorts/ResourceVaultModal';
import { triggerCelebration } from './utils/celebration';
import { generateFivePracticeTestsBatch, generateOneHundredWordsBatch, generatePracticeTestsBatch } from './services/scheduleJobService';
import { IngestedItemRecord } from './types';
import { applyThemeToDom } from './utils/themeManager';
import { IeltsLearningTreeService } from './services/ieltsLearningTreeService';

export default function App() {
  // Global ecosystem state with offline persistence (purge stale cache if previous session crashed/timed out)
  const [users, setUsers] = useState<UserAccount[]>(() => {
    if (StorageService.isSessionStaleAfterCrash()) {
      StorageService.clearUserSessionCache();
      apiService.setToken(null);
    }
    return StorageService.getUsers();
  });
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    return StorageService.getActiveUser();
  });
  const [authModalInitialTab, setAuthModalInitialTab] = useState<'login' | 'register' | 'forgot_password'>('login');
  const [featureFlags, setFeatureFlags] = useState<FeatureFlag[]>(() => StorageService.getFeatureFlags());
  const [feedbackTickets, setFeedbackTickets] = useState<UserFeedbackTicket[]>(() => StorageService.getFeedbackTickets());
  const [userGuideArticles] = useState<UserGuideArticle[]>(() => StorageService.getUserGuideArticles());

  // Modals for User Management, Feedback & Windows Guide
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isResourceVaultOpen, setIsResourceVaultOpen] = useState(false);

  // Dynamic Font Scaler (Accessibility First from AspireFree.md)
  const [fontScale, setFontScale] = useState<FontScale>(() => StorageService.getFontScale());

  // Apply Font Scaler class to documentElement
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('font-scale-standard', 'font-scale-large', 'font-scale-xlarge');
      document.documentElement.classList.add(`font-scale-${fontScale}`);
      StorageService.saveFontScale(fontScale);
    }
  }, [fontScale]);

  // Apply User Color Scheme, Theme Template & Font Scale (Accessibility & Customization)
  useEffect(() => {
    const activeScheme = currentUser?.preferences?.colorScheme || StorageService.getColorScheme();
    applyThemeToDom(activeScheme);
    if (currentUser?.preferences?.fontScale) {
      setFontScale(currentUser.preferences.fontScale);
    }
  }, [currentUser]);

  // Central Server Cross-Device Synchronization (throttled, visibility-aware, single-flight to protect server memory)
  useEffect(() => {
    let isMounted = true;
    let inFlight = false;
    let initialBootSynced = false;

    const executeSync = async (isInitial = false) => {
      if (inFlight) return;
      if (!isInitial && typeof document !== 'undefined' && document.hidden) return;
      inFlight = true;
      try {
        // Logged-out visitors only load public configurations once on mount; never poll in background
        if (!currentUser) {
          if (isInitial) {
            await StorageService.syncConfigurationsFromCloud();
            if (isMounted) {
              setFeatureFlags(StorageService.getFeatureFlags());
            }
          }
          return;
        }

        StorageService.touchSessionActivity();

        // 1. Establish session token once if missing (reuses existing valid token on server)
        if (isInitial || !apiService.getToken()) {
          await apiService.auth.ensureSession(currentUser);
          try {
            localStorage.setItem('edubridge_active_user_id', currentUser.id);
          } catch {}
        }

        // 2. Flush pending offline queue and pull bounded latest activities
        await StorageService.flushPendingSyncQueue();
        const res = await apiService.activities.getAll({
          userId: currentUser.role === 'admin' ? 'all' : currentUser.id,
          limit: 100
        });
        if (isMounted && res && Array.isArray(res.items)) {
          setActivities(res.items);
          StorageService.saveUserActivities(res.items);
        }

        // 3. Heavy config/tests/users sync runs once per login session (not on every periodic tick)
        if (!initialBootSynced) {
          initialBootSynced = true;
          await StorageService.syncConfigurationsFromCloud();
          await StorageService.syncTestsFromCloud();

          if (currentUser.role === 'admin') {
            try {
              const remoteUsers = await apiService.users.getAll();
              if (isMounted && remoteUsers && remoteUsers.length > 0) {
                setUsers(remoteUsers);
                StorageService.saveUsers(remoteUsers);
              }
            } catch (uErr: any) {
              console.warn('[App] User sync notice:', uErr.message);
            }
          }

          if (isMounted) {
            setFeatureFlags(StorageService.getFeatureFlags());
            setMockTests(StorageService.getMockTests());
          }
        }
      } catch {
        // Background sync
      } finally {
        inFlight = false;
      }
    };

    executeSync(true);

    if (!currentUser) {
      return () => {
        isMounted = false;
      };
    }

    // Periodic poller reduced from 4s to 60s and paused automatically while tab is hidden
    const syncInterval = setInterval(() => executeSync(false), 60000);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        if (StorageService.isSessionStaleAfterCrash()) {
          handleLogout();
          return;
        }
        executeSync(false);
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      isMounted = false;
      clearInterval(syncInterval);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [currentUser?.id]);

  const [profile, setProfile] = useState(() => StorageService.getProfile());
  const [activeRole, setActiveRole] = useState<UserRole>('student');
  const [celebrationModal, setCelebrationModal] = useState<{
    type: CelebrationType;
    title: string;
    subtitle: string;
  } | null>(null);
  const [units, setUnits] = useState(() => StorageService.getUnits());
  const [ieltsUnits, setIeltsUnits] = useState(() => StorageService.getIeltsUnits());
  const [mockTests, setMockTests] = useState(() => StorageService.getMockTests());
  const [academicTopics, setAcademicTopics] = useState(() => StorageService.getAcademicTopics());
  const [ollamaModels, setOllamaModels] = useState(() => StorageService.getOllamaModels());
  const [chatMessages, setChatMessages] = useState(() => StorageService.getChatMessages());
  const [dailyTasks, setDailyTasks] = useState(() => StorageService.getDailyTasks());
  const [revisions, setRevisions] = useState(() => StorageService.getRevisions());
  const [careerRoadmaps, setCareerRoadmaps] = useState(() => StorageService.getCareerRoadmaps());
  const [resume, setResume] = useState(() => StorageService.getResume());
  const [certificates, setCertificates] = useState(() => StorageService.getCertificates());
  const [childProgress, setChildProgress] = useState(() => StorageService.getChildProgress());
  const [assignments, setAssignments] = useState(() => StorageService.getAssignments());
  const [questionBank, setQuestionBank] = useState(() => StorageService.getQuestionBank());
  const [auditLogs, setAuditLogs] = useState(() => StorageService.getAuditLogs());
  const [scheduledJobs, setScheduledJobs] = useState(() => StorageService.getScheduledJobs());
  const [vocabularyWords, setVocabularyWords] = useState(() => StorageService.getVocabularyWords());
  const [ingestedLedger, setIngestedLedger] = useState<IngestedItemRecord[]>(() => StorageService.getIngestedItemsLedger());
  const [activities, setActivities] = useState<UserActivityRecord[]>(() => StorageService.getUserActivities());

  // Interactive Exercise runner state
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  // Active Student Tab & Global Home Navigation
  const [studentTab, setStudentTab] = useState<StudentTab>('dashboard');
  const [homeResetKey, setHomeResetKey] = useState<number>(0);
  const [isELearningView, setIsELearningView] = useState<boolean>(false);
  const [isPlayAndLearnView, setIsPlayAndLearnView] = useState<boolean>(false);
  const [playAndLearnVisible, setPlayAndLearnVisible] = useState<boolean>(true);
  const [isAdventurePetView, setIsAdventurePetView] = useState<boolean>(false);
  const [adventurePetVisible, setAdventurePetVisible] = useState<boolean>(false);
  const [hasUnsavedCvChanges, setHasUnsavedCvChanges] = useState<boolean>(false);

  useEffect(() => {
    if (!currentUser?.id) {
      setPlayAndLearnVisible(false);
      setIsPlayAndLearnView(false);
      return;
    }
    const portalCtx = isELearningView ? 'elearning' : (activeRole || currentUser.role || 'student');
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const headers: Record<string, string> = { 'X-User-Id': currentUser.id };
    if (token) headers.Authorization = `Bearer ${token}`;
    fetch(`/api/play-learn/access?portal=${encodeURIComponent(portalCtx)}`, { headers, cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d && d.success && d.access) {
          setPlayAndLearnVisible(Boolean(d.access.visibleInMenu && d.access.allowed));
          if (!d.access.allowed) setIsPlayAndLearnView(false);
        }
      })
      .catch(() => {});

    fetch('/api/adventure-pet/permissions', { headers, cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d && d.success && d.permission) {
          setAdventurePetVisible(Boolean(d.permission.menuVisible));
          if (!d.permission.sectionAllowed && !d.permission.maintenanceMode) {
            setIsAdventurePetView(false);
          }
        }
      })
      .catch(() => {});
  }, [currentUser?.id, activeRole, isELearningView]);

  const confirmLeaveUnsavedCv = (): boolean => {
    if (!hasUnsavedCvChanges) return true;
    if (typeof window === 'undefined') return true;
    const confirmed = window.confirm(
      'You have unsaved CV/Portfolio changes that have not been downloaded. If you switch to another interface without downloading Word (.doc) or PDF, you will lose your changes. Are you sure you want to leave?'
    );
    if (confirmed) {
      setHasUnsavedCvChanges(false);
    }
    return confirmed;
  };
  const [studentPortalLock, setStudentPortalLock] = useState<{
    hasGuardianLink: boolean;
    portalLocked: boolean;
    updatedByName?: string | null;
  }>({ hasGuardianLink: false, portalLocked: false });
  const [checkingStudentLock, setCheckingStudentLock] = useState<boolean>(() => Boolean(currentUser?.role === 'student'));

  const [pendingDeepTaskId, setPendingDeepTaskId] = useState<string | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        return sp.get('taskId');
      }
    } catch {}
    return null;
  });

  const clearDeepTaskParam = () => {
    setPendingDeepTaskId(null);
    try {
      if (typeof window !== 'undefined' && window.location.search.includes('taskId=')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('taskId');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch {}
  };

  useEffect(() => {
    if (!currentUser) {
      setStudentPortalLock({ hasGuardianLink: false, portalLocked: false });
      setCheckingStudentLock(false);
      setActiveRole('student');
      setIsELearningView(false);
      return;
    }

    setActiveRole('student');
    setStudentTab('dashboard');

    if (currentUser.role !== 'student') {
      setStudentPortalLock({ hasGuardianLink: false, portalLocked: false });
      setCheckingStudentLock(false);
      if (!pendingDeepTaskId) {
        setIsELearningView(false);
      }
      return;
    }

    let cancelled = false;
    setCheckingStudentLock(true);
    apiService.links
      .getMyPortalLock()
      .then((res) => {
        if (cancelled) return;
        const locked = Boolean(res?.portalLocked);
        setStudentPortalLock({
          hasGuardianLink: Boolean(res?.hasGuardianLink),
          portalLocked: locked,
          updatedByName: res?.updatedByName || null
        });
        if (locked) {
          setIsELearningView(true);
        } else if (!pendingDeepTaskId) {
          setIsELearningView(false);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingStudentLock(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (pendingDeepTaskId) {
      if (currentUser) {
        setIsELearningView(true);
      } else {
        setAuthModalInitialTab('login');
        setIsAuthModalOpen(true);
      }
    }
  }, [pendingDeepTaskId, currentUser?.id]);

  // Stop any active test/practice/quiz/speech and route directly to homepage
  const handleNavigateHome = () => {
    if (!confirmLeaveUnsavedCv()) return;
    sound.playClick();

    // 1. Immediately stop any active audio / speech recitation
    AIService.stopSpeaking();

    // 2. Stop/abort any running interactive lesson or exercise modal
    setActiveLesson(null);

    // 3. Dismiss all overlays/modals
    setIsSyncModalOpen(false);
    setIsAuthModalOpen(false);
    setIsProfileModalOpen(false);
    setIsFeedbackModalOpen(false);
    setIsGuideModalOpen(false);
    setIsResourceVaultOpen(false);
    setCelebrationModal(null);
    clearDeepTaskParam();

    // 4. Route home cleanly: locked students stay in their allowed eLearning portal; everyone else lands on Learning App
    if (currentUser?.role === 'student' && studentPortalLock.portalLocked) {
      setIsELearningView(true);
    } else {
      setIsELearningView(false);
      setActiveRole('student');
      setStudentTab('dashboard');
    }

    // 5. Trigger full reset signal to abort any ongoing test/mock/quiz sessions
    setHomeResetKey((prev) => prev + 1);
  };

  // Sync / Offline Modal
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Online / Offline detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Properly close user session and release speech/audio resources when closing the application
  useEffect(() => {
    let closedSent = false;
    const closeSessionOnExit = () => {
      if (closedSent) return;
      closedSent = true;
      try {
        SpeechService.stopSpeaking();
        SpeechService.stopListening();
      } catch {}
      try {
        const token = localStorage.getItem('edubridge_auth_token');
        const active = StorageService.getActiveUser();
        const userId = active?.id || currentUser?.id || null;
        if (token || userId) {
          const payload = JSON.stringify({ token, userId, reason: 'app_close' });
          if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
            navigator.sendBeacon('/api/auth/logout', new Blob([payload], { type: 'application/json' }));
          } else if (typeof fetch === 'function') {
            fetch('/api/auth/logout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: payload,
              keepalive: true
            }).catch(() => {});
          }
          localStorage.removeItem('edubridge_auth_token');
          localStorage.removeItem('edubridge_active_user');
        }
      } catch {}
    };

    window.addEventListener('pagehide', closeSessionOnExit);
    window.addEventListener('beforeunload', closeSessionOnExit);
    return () => {
      window.removeEventListener('pagehide', closeSessionOnExit);
      window.removeEventListener('beforeunload', closeSessionOnExit);
    };
  }, [currentUser?.id]);

  // Sync sound toggle to sound engine
  const handleToggleSound = () => {
    const nextState = !soundEnabled;
    setSoundEnabled(nextState);
    sound.enabled = nextState;
    if (nextState) sound.playClick();
  };

  // Reload state after backup import
  const refreshAllStateFromStorage = () => {
    setProfile(StorageService.getProfile());
    setUnits(StorageService.getUnits());
    setIeltsUnits(StorageService.getIeltsUnits());
    setMockTests(StorageService.getMockTests());
    setAcademicTopics(StorageService.getAcademicTopics());
    setCareerRoadmaps(StorageService.getCareerRoadmaps());
    setResume(StorageService.getResume());
    setCertificates(StorageService.getCertificates());
    setDailyTasks(StorageService.getDailyTasks());
    setRevisions(StorageService.getRevisions());
  };

  // Lesson handlers
  const handleStartLesson = (lesson: Lesson) => {
    setActiveLesson(lesson);
  };

  const handleCompleteLesson = (xpEarned: number, score: number) => {
    if (!activeLesson) return;

    const isIelts =
      activeLesson.id.startsWith('ielts_') ||
      ieltsUnits.some((u) => u.lessons.some((l) => l.id === activeLesson.id));

    if (isIelts) {
      if (activeLesson.id.startsWith('ielts_daily_')) {
        IeltsLearningTreeService.completeDailyMission(
          currentUser?.email || currentUser?.id || profile.email || 'default_student',
          activeLesson.id,
          score,
          profile
        );
      }

      const updatedIelts = ieltsUnits.map((u) => {
        const hasLesson = u.lessons.some((l) => l.id === activeLesson.id);
        if (!hasLesson) return u;
        return {
          ...u,
          lessons: u.lessons.map((l) =>
            l.id === activeLesson.id ? { ...l, completed: true, score } : l
          )
        };
      });

      const finalIelts = updatedIelts.map((u, idx, arr) => {
        if (idx > 0 && arr[idx - 1].lessons.every((l) => l.completed)) {
          return { ...u, locked: false };
        }
        return u;
      });

      setIeltsUnits(finalIelts);
      StorageService.saveIeltsUnits(finalIelts);
    } else {
      const updatedUnits = units.map((u) => {
        const hasLesson = u.lessons.some((l) => l.id === activeLesson.id);
        if (!hasLesson) return u;
        return {
          ...u,
          lessons: u.lessons.map((l) =>
            l.id === activeLesson.id ? { ...l, completed: true, score } : l
          )
        };
      });

      const finalUnits = updatedUnits.map((u, idx, arr) => {
        if (idx > 0 && arr[idx - 1].lessons.every((l) => l.completed)) {
          return { ...u, locked: false };
        }
        return u;
      });

      setUnits(finalUnits);
      StorageService.saveUnits(finalUnits);
    }

    // Officially record verified test conduction log
    StorageService.recordTestConduction({
      userEmail: profile.email,
      userName: profile.name,
      userRole: profile.role,
      cohort: profile.ageCohort || 'academy',
      testType: 'LESSON_UNIT',
      testId: activeLesson.id,
      testTitle: activeLesson.title,
      category: isIelts ? 'IELTS Academic Track (Band 8.0+)' : 'Spanish Language Track',
      score: `${score}%`,
      xpEarned,
      status: 'COMPLETED',
      details: `Completed interactive exercises with ${score}% proficiency.`
    });

    // Update profile XP & streak
    const wasGoalReachedBefore = profile.todayXp >= profile.dailyGoalXp;
    const newTodayXp = profile.todayXp + xpEarned;
    const newTotalXp = profile.xp + xpEarned;
    const isGoalReachedNow = newTodayXp >= profile.dailyGoalXp;

    const updatedProfile = {
      ...profile,
      todayXp: newTodayXp,
      xp: newTotalXp
    };
    setProfile(updatedProfile);
    StorageService.saveProfile(updatedProfile);

    // Record activity to user activity history board
    handleRecordActivity({
      userId: currentUser?.id || 'usr_student_01',
      userName: currentUser?.name || profile.name,
      type: 'lesson',
      title: `Completed Lesson: ${activeLesson.title}`,
      category: isIelts ? 'IELTS Academic' : 'Language Arts',
      score: `${score}%`,
      xpEarned,
      status: 'completed',
      details: `Achieved ${score}% accuracy in ${activeLesson.title} and earned +${xpEarned} XP.`,
      replayPayload: {
        tab: 'language',
        subId: activeLesson.id
      }
    });

    // Update child progress log for Parent Portal
    const updatedProgress = {
      ...childProgress,
      xpEarnedThisWeek: childProgress.xpEarnedThisWeek + xpEarned,
      weeklyHours: Number((childProgress.weeklyHours + 0.5).toFixed(1)),
      recentActivities: [
        {
          timestamp: 'Just now',
          activity: `Completed: ${activeLesson.title}`,
          result: `+${xpEarned} XP (${score}% Score)`
        },
        ...childProgress.recentActivities.slice(0, 4)
      ]
    };
    setChildProgress(updatedProgress);
    StorageService.saveChildProgress(updatedProgress);

    setActiveLesson(null);

    // Celebratory Confetti Animation triggers
    if (!wasGoalReachedBefore && isGoalReachedNow) {
      // User just crossed their Daily XP Goal!
      triggerCelebration('daily_goal');
      setCelebrationModal({
        type: 'goal_reached',
        title: 'Daily XP Goal Reached! 🎉',
        subtitle: `You earned ${newTodayXp} of ${profile.dailyGoalXp} XP today! Your daily learning goal is 100% complete and your streak is locked in.`
      });
    } else {
      // User completed a daily lesson maintaining their streak
      triggerCelebration('streak');
      setCelebrationModal({
        type: 'streak_completed',
        title: `Day ${profile.currentStreak} Streak Maintained! 🔥`,
        subtitle: `Awesome work completing "${activeLesson.title}"! Your daily habit momentum continues to grow.`
      });
    }
  };

  const handleMarkLessonCompleted = (lesson: Lesson, score = 95) => {
    setActiveLesson(lesson);
    setTimeout(() => {
      handleCompleteLesson(lesson.xpReward, score);
    }, 40);
  };

  // Chat messages handler
  const handleSendMessage = (msg: ChatMessage) => {
    const updated = [...chatMessages, msg];
    setChatMessages(updated);
    StorageService.saveChatMessages(updated);
  };

  // Study planner handlers
  const handleToggleDailyTask = (taskId: string) => {
    const updated = dailyTasks.map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    setDailyTasks(updated);
    StorageService.saveDailyTasks(updated);
  };

  const handleCompleteRevision = (revId: string) => {
    const updated = revisions.map((r) =>
      r.id === revId
        ? {
            ...r,
            retentionScore: 98,
            isOverdue: false,
            dueDate: 'In 7 days'
          }
        : r
    );
    setRevisions(updated);
    StorageService.saveRevisions(updated);
  };

  const handleAddTask = (newTask: Omit<DailyTask, 'id' | 'completed'>) => {
    const task: DailyTask = {
      ...newTask,
      id: `task_${Date.now()}`,
      completed: false
    };
    const updated = [task, ...dailyTasks];
    setDailyTasks(updated);
    StorageService.saveDailyTasks(updated);
  };

  // Resume handler
  const handleUpdateResume = (updated: ResumeData) => {
    setResume(updated);
    StorageService.saveResume(updated);
  };

  // Admin handlers
  const handleToggleModelStatus = (modelId: string) => {
    const updated = ollamaModels.map((m) =>
      m.id === modelId ? { ...m, status: m.status === 'online' ? ('standby' as const) : ('online' as const) } : m
    );
    setOllamaModels(updated);
    StorageService.saveOllamaModels(updated);
  };

  const handleUpdateModelTemp = (modelId: string, temp: number) => {
    const updated = ollamaModels.map((m) =>
      m.id === modelId ? { ...m, temperature: temp } : m
    );
    setOllamaModels(updated);
    StorageService.saveOllamaModels(updated);
  };

  // Teacher handlers
  const handleAddQuestion = (q: QuestionBankItem) => {
    const updated = [q, ...questionBank];
    setQuestionBank(updated);
    StorageService.saveQuestionBank(updated);
  };

  const handleAddAssignment = (a: CourseAssignment) => {
    const updated = [a, ...assignments];
    setAssignments(updated);
    StorageService.saveAssignments(updated);
  };

  // Scheduled Jobs handlers
  const syncScheduledJobsFromDatabase = async () => {
    try {
      const dbJobs = await apiService.jobs.getAll();
      if (Array.isArray(dbJobs) && dbJobs.length > 0) {
        const normalized = dbJobs.map((j: any) => ({
          ...j,
          enabled: j.enabled !== false,
          itemsGeneratedCount: typeof j.itemsGeneratedCount === 'number' ? j.itemsGeneratedCount : Number(j.itemsGeneratedCount || 0),
          status: j.status || 'idle'
        }));
        setScheduledJobs(normalized);
        StorageService.saveScheduledJobs(normalized);
        return normalized;
      }
    } catch {
      // Offline/fallback mode
    }
    return StorageService.getScheduledJobs();
  };

  const handleToggleJob = (jobId: string) => {
    const targetJob = scheduledJobs.find((j) => j.id === jobId);
    const nextEnabled = targetJob ? !targetJob.enabled : true;
    const updated = scheduledJobs.map((j) =>
      j.id === jobId ? { ...j, enabled: nextEnabled } : j
    );
    setScheduledJobs(updated);
    StorageService.saveScheduledJobs(updated);
    apiService.jobs.update(jobId, { enabled: nextEnabled }).catch(() => {});

    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      user: 'admin@edubridge.org',
      action: `ADMIN_CRON_TOGGLE: ${targetJob?.name} set to ${nextEnabled ? 'ACTIVE' : 'PAUSED'}`,
      category: 'DATABASE_SYNC',
      status: 'INFO'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  const syncStandardTestsFromDatabase = async () => {
    try {
      const dbTests = await apiService.tests.getAll();
      if (!Array.isArray(dbTests) || dbTests.length === 0) return;

      const dbMocks = dbTests.filter((t) => (t.testType || (t.exam ? 'mock' : 'practice')) === 'mock');
      if (dbMocks.length > 0) {
        setMockTests((prev) => {
          const map = new Map<string, any>();
          for (const t of dbMocks) map.set(t.id, t);
          for (const t of prev) {
            if (!map.has(t.id)) map.set(t.id, t);
          }
          const merged = Array.from(map.values());
          StorageService.saveMockTests(merged);
          return merged;
        });
      }

      const dbPractice = dbTests.filter((t) => t.testType === 'practice');
      if (dbPractice.length > 0) {
        const currentPractice = StorageService.getPracticeTests();
        const pMap = new Map<string, any>();
        for (const pt of dbPractice) pMap.set(pt.id, pt);
        for (const pt of currentPractice) {
          if (!pMap.has(pt.id)) pMap.set(pt.id, pt);
        }
        StorageService.savePracticeTests(Array.from(pMap.values()));
      }
    } catch {
      // Offline/fallback mode
    }
  };

  const handleRunScheduledJob = async (jobId: string) => {
    // 1. Trigger centralized database job execution directly in Prisma Postgres
    try {
      await apiService.jobs.run(jobId);
    } catch (e: any) {
      console.warn('[EduBridge Database Job Execution Note]', e.message);
    }

    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (jobId === 'job_exam_midnight_00') {
      // Generate at least 5 complete daily mock tests covering PTE, TOEFL, OET, DET, and Cambridge English
      const newMockTests = generateFivePracticeTestsBatch(Math.floor(mockTests.length / 5) + 1, timestamp);
      const updatedTests = [...mockTests, ...newMockTests];
      setMockTests(updatedTests);
      StorageService.saveMockTests(updatedTests);

      // Persist newly added mock tests to standard_tests database table
      for (const t of newMockTests) {
        apiService.tests.save(t).catch(() => {});
      }

      // Secondly: Multi-exam test generator adds practice tests as well!
      const newPracticeTests = generatePracticeTestsBatch(Math.floor(mockTests.length / 5) + 1, timestamp);
      const existingPracticeTests = StorageService.getPracticeTests();
      const updatedPracticeTests = [...newPracticeTests, ...existingPracticeTests];
      StorageService.savePracticeTests(updatedPracticeTests);

      // Persist newly added practice tests to standard_tests database table
      for (const pt of newPracticeTests) {
        apiService.tests.save(pt).catch(() => {});
      }

      // Record items into the Ingested Items Ledger with timestamp columns
      const currentLedger = StorageService.getIngestedItemsLedger();
      const newLedgerRecords: IngestedItemRecord[] = [
        ...newMockTests.map((t, idx) => ({
          id: `ing_mock_${Date.now()}_${idx}`,
          timestamp,
          jobId: 'job_exam_midnight_00',
          jobName: 'Nightly 00:00 Multi-Exam Test Generator',
          itemType: 'Mock Test' as const,
          itemTitle: t.title,
          categoryOrExam: t.exam,
          details: `${t.sections.length} Sections (${t.sections.map((s) => s.name).join(', ')}) · ${t.totalDurationMin} min`
        })),
        ...newPracticeTests.map((pt, idx) => ({
          id: `ing_pt_${Date.now()}_${idx}`,
          timestamp,
          jobId: 'job_exam_midnight_00',
          jobName: 'Nightly 00:00 Multi-Exam Test Generator',
          itemType: 'Practice Test' as const,
          itemTitle: pt.title,
          categoryOrExam: `${pt.category} (${pt.module})`,
          details: `${pt.difficulty} · ${pt.durationMinutes} min · Verified Answers & Explanations`
        }))
      ];
      const updatedLedger = [...newLedgerRecords, ...currentLedger];
      setIngestedLedger(updatedLedger);
      StorageService.saveIngestedItemsLedger(updatedLedger);

      const totalNewItems = newMockTests.length + newPracticeTests.length;
      const updatedJobs = scheduledJobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              itemsGeneratedCount: j.itemsGeneratedCount + totalNewItems,
              lastRunTimestamp: `Last executed: ${timestamp}`,
              status: 'completed' as const
            }
          : j
      );
      setScheduledJobs(updatedJobs);
      StorageService.saveScheduledJobs(updatedJobs);

      const newLog: AuditLog = {
        id: `log_${Date.now()}`,
        timestamp,
        user: 'cron_worker_00',
        action: `CRON_SCHEDULE_EXECUTE: Added ${newMockTests.length} mock tests and ${newPracticeTests.length} practice tests across PTE, TOEFL, OET, DET & Cambridge English to database`,
        category: 'EXAM_EVAL',
        status: 'SUCCESS'
      };
      const updatedLogs = [newLog, ...auditLogs];
      setAuditLogs(updatedLogs);
      StorageService.saveAuditLogs(updatedLogs);
    } else if (jobId === 'job_vocab_expansion_00' || jobId === 'job_vocab_midnight_01') {
      // Generate at least 100 rich vocabulary words with phonetics and CEFR levels
      const newWords = generateOneHundredWordsBatch(Math.floor(vocabularyWords.length / 100) + 1, timestamp);
      const updatedWords = [...vocabularyWords, ...newWords];
      setVocabularyWords(updatedWords);
      StorageService.saveVocabularyWords(updatedWords);

      // Convert vocabulary words into interactive cohort quizzes with authentic distractors and randomized options
      const newQuizzes = newWords.slice(0, 10).map((w, idx) => {
        const otherWords = newWords.filter((ow) => ow.word !== w.word && ow.definition !== w.definition);
        const distractorPool = otherWords.map((ow) => ow.definition);
        const chosenDistractors = distractorPool.slice(0, 3);
        if (chosenDistractors.length < 3) {
          chosenDistractors.push(
            `A provisional methodology distinct from ${w.word.toLowerCase()}`,
            `An unverified computational simulation parameter`,
            `A non-standard linguistic deviation`
          );
        }

        const rawOptions = [w.definition, ...chosenDistractors.slice(0, 3)];
        const shuffled = [...rawOptions];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        if (shuffled[0] === w.definition && shuffled.length > 1) {
          const targetIdx = 1 + Math.floor(Math.random() * (shuffled.length - 1));
          [shuffled[0], shuffled[targetIdx]] = [shuffled[targetIdx], shuffled[0]];
        }

        return {
          id: `quiz_vocab_${w.id}_${Date.now()}_${idx}`,
          cohort: (w.cefrLevel === 'C2' ? 'senior' : w.cefrLevel === 'C1' ? 'pro' : w.cefrLevel === 'B2' ? 'academy' : 'junior') as AgeCohortId,
          educationLevel: w.cefrLevel === 'C2' ? 'Graduate & Professional' : w.cefrLevel === 'C1' ? 'College & University' : 'High School',
          category: w.category,
          word: w.word,
          phonetic: w.phonetic,
          prompt: `Select the precise definition of "${w.word}" (${w.phonetic}):`,
          options: shuffled,
          correctAnswer: w.definition,
          explanation: `"${w.word}" (${w.partOfSpeech}): ${w.definition} Example: "${w.exampleSentence}"`,
          audioPrompt: `Define ${w.word}`,
          praise: `Great job mastering "${w.word}"!`
        };
      });
      apiService.quizzes.saveBatch(newQuizzes).catch(() => {});

      // Record items into the Ingested Items Ledger with timestamp columns
      const currentLedger = StorageService.getIngestedItemsLedger();
      const newLedgerRecords: IngestedItemRecord[] = newWords.slice(0, 10).map((w, idx) => ({
        id: `ing_word_${Date.now()}_${idx}`,
        timestamp,
        jobId: 'job_vocab_expansion_00',
        jobName: 'Nightly Vocabulary Vault Expansion',
        itemType: 'Vocabulary Word' as const,
        itemTitle: `${w.word} (${w.phonetic})`,
        categoryOrExam: `${w.category} (CEFR ${w.cefrLevel})`,
        details: w.definition
      }));
      const updatedLedger = [...newLedgerRecords, ...currentLedger];
      setIngestedLedger(updatedLedger);
      StorageService.saveIngestedItemsLedger(updatedLedger);

      const updatedJobs = scheduledJobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              itemsGeneratedCount: j.itemsGeneratedCount + newWords.length,
              lastRunTimestamp: `Last executed: ${timestamp}`,
              status: 'completed' as const
            }
          : j
      );
      setScheduledJobs(updatedJobs);
      StorageService.saveScheduledJobs(updatedJobs);

      const newLog: AuditLog = {
        id: `log_${Date.now()}`,
        timestamp,
        user: 'cron_worker_00',
        action: `CRON_SCHEDULE_EXECUTE: Added ${newWords.length} new vocabulary words and interactive quizzes to database`,
        category: 'DATABASE_SYNC',
        status: 'SUCCESS'
      };
      const updatedLogs = [newLog, ...auditLogs];
      setAuditLogs(updatedLogs);
      StorageService.saveAuditLogs(updatedLogs);
    } else if (jobId === 'job_quiz_generation_00' || jobId === 'job_quiz_midnight_02') {
      const cohorts: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];
      const newQuizzes: any[] = [];
      for (const c of cohorts) {
        const pool = cohortQuizQuestions.filter((q) => q.cohort === c);
        const chosen = pool.slice(0, 2);
        for (const baseQ of chosen) {
          const shuffled = [...baseQ.options];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          newQuizzes.push({
            ...baseQ,
            id: `quiz_daily_${c}_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
            options: shuffled
          });
        }
      }
      apiService.quizzes.saveBatch(newQuizzes).catch(() => {});

      const updatedJobs = scheduledJobs.map((j) =>
        j.id === jobId
          ? {
              ...j,
              itemsGeneratedCount: j.itemsGeneratedCount + newQuizzes.length,
              lastRunTimestamp: `Last executed: ${timestamp}`,
              status: 'completed' as const
            }
          : j
      );
      setScheduledJobs(updatedJobs);
      StorageService.saveScheduledJobs(updatedJobs);
    }

    // Refresh from authoritative database scheduled_jobs table after run
    await syncScheduledJobsFromDatabase();
  };

  // Automated background scheduler runner: syncs DB job status first, then auto-runs only if still due
  useEffect(() => {
    let timerId: any = null;
    const checkAndAutoRunScheduledJobs = async () => {
      const todayDate = new Date().toISOString().slice(0, 10);
      const jobs = await syncScheduledJobsFromDatabase();

      for (const job of jobs) {
        if (!job.enabled) continue;
        const lastDate = job.lastRunTimestamp?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
        if (!lastDate || lastDate < todayDate || job.lastRunTimestamp?.includes('2026-10-31')) {
          console.log(`[EduBridge Scheduler] Auto-running due daily job on deployment: ${job.name}`);
          try {
            await handleRunScheduledJob(job.id);
          } catch (e: any) {
            console.warn('[EduBridge Scheduler] Auto-run notice:', e.message);
          }
        }
      }
    };

    // Execute check and DB sync on application mount
    syncStandardTestsFromDatabase();
    checkAndAutoRunScheduledJobs();

    // Check periodically every 60 seconds for midnight UTC rollover
    timerId = setInterval(checkAndAutoRunScheduledJobs, 60000);
    return () => clearInterval(timerId);
  }, []);

  // Centralized User Activation & Synchronization Handler
  const activateUser = (user: UserAccount, isNewRegistration = false) => {
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const updatedUser: UserAccount = {
      ...user,
      lastLoginAt: timestamp
    };

    // Update or insert into users list
    const updatedUsers = users.some((u) => u.id === user.id)
      ? users.map((u) => (u.id === user.id ? updatedUser : u))
      : [updatedUser, ...users];

    setUsers(updatedUsers);
    StorageService.saveUsers(updatedUsers);

    // Set active user credentials
    setCurrentUser(updatedUser);
    StorageService.setActiveUser(updatedUser.id);
    StorageService.touchSessionActivity();

    // Synchronize complete learning history from server (supports cross-device & cache clear restoration)
    StorageService.syncUserFromServer(updatedUser.id).catch(() => {});

    // Derive complete, isolated UserProfile for the new user
    const newProfile = userAccountToProfile(updatedUser);
    setProfile(newProfile);
    StorageService.saveProfile(newProfile);

    // Always land on the Learning App portal on login (Parent, Teacher, Admin, unlocked Student).
    // Restricted/locked students are immediately routed to their allowed eLearning portal via the lock check.
    if (updatedUser.role === 'student') {
      setCheckingStudentLock(true);
    }
    setActiveRole('student');
    setStudentTab('dashboard');
    if (!pendingDeepTaskId) {
      setIsELearningView(false);
    }

    // Synchronize Font Scale preferences (e.g. Senior gets xlarge by default)
    const newScale: FontScale =
      updatedUser.preferences?.fontScale || (newProfile.ageCohort === 'senior' ? 'xlarge' : 'standard');
    setFontScale(newScale);
    StorageService.saveFontScale(newScale);

    // Synchronize Active Age Cohort
    StorageService.saveActiveCohort(newProfile.ageCohort || 'academy');

    // Synchronize Sound effects preference
    const soundPref = updatedUser.preferences?.soundEnabled ?? true;
    setSoundEnabled(soundPref);
    sound.enabled = soundPref;
    if (updatedUser.preferences?.beepTone) {
      sound.setBeepTone(updatedUser.preferences.beepTone);
    }

    // Close Auth modal
    setIsAuthModalOpen(false);

    // Record user login activity in central database activities table for live multi-machine admin visibility
    StorageService.recordUserActivity({
      userId: updatedUser.id,
      userName: updatedUser.name,
      userRole: updatedUser.role,
      cohort: updatedUser.cohort || 'academy',
      type: 'auth' as any,
      category: 'auth',
      action: isNewRegistration
        ? `Registered and joined EduBridge (${updatedUser.role.toUpperCase()})`
        : `Logged in to EduBridge (${updatedUser.role.toUpperCase()})`,
      title: `${updatedUser.name} Logged In`,
      module: 'Authentication',
      status: 'completed',
      score: 'Online',
      details: `${updatedUser.name} (${updatedUser.email}) authenticated as ${updatedUser.role.toUpperCase()}. User is active on the platform.`,
      relativeTime: 'Just now'
    });

    // Append Audit Trail
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: updatedUser.email,
      action: isNewRegistration
        ? `USER_REGISTERED: New account provisioned for ${updatedUser.name} (${updatedUser.role}) with cohort '${newProfile.ageCohort}'`
        : `USER_AUTHENTICATED: Switched active user to ${updatedUser.name} (${updatedUser.role}, ${newProfile.educationLevel})`,
      category: 'AUTH',
      status: 'SUCCESS'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  // User Management & RBAC Handlers
  const handleLogin = (user: UserAccount) => {
    activateUser(user, false);
  };

  const handleRegister = (newUser: UserAccount) => {
    activateUser(newUser, true);
  };

  const handleLogout = () => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith('apw_preview_shown_')) sessionStorage.removeItem(k);
        });
      }
    } catch {}
    const departingUser = currentUser;
    if (departingUser) {
      StorageService.recordUserActivity({
        userId: departingUser.id,
        userName: departingUser.name,
        userRole: departingUser.role,
        cohort: departingUser.cohort || 'academy',
        type: 'auth' as any,
        category: 'auth',
        action: `Logged out of EduBridge (${departingUser.role.toUpperCase()})`,
        title: `${departingUser.name} Logged Out`,
        module: 'Authentication',
        status: 'completed',
        score: 'Offline',
        details: `${departingUser.name} (${departingUser.email}) logged out of session.`,
        relativeTime: 'Just now'
      });
      apiService.auth.logout(departingUser.id).catch(() => {});
    }
    // Clear all browser/session caches and release user-scoped state in memory
    StorageService.setActiveUser(null);
    StorageService.clearUserSessionCache();
    apiService.setToken(null);
    setCurrentUser(null);
    setActivities([]);
    setAuditLogs([]);
    setUsers(StorageService.getUsers());
    setActiveRole('student');
    setIsELearningView(false);
    setStudentPortalLock({ hasGuardianLink: false, portalLocked: false });
    setCheckingStudentLock(false);
    clearDeepTaskParam();
    AIService.stopSpeaking();
    setActiveLesson(null);
  };

  const handleUpdateCurrentUser = (updatedUser: UserAccount) => {
    const prevUser = users.find((u) => u.id === updatedUser.id) || currentUser;
    const updated = users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    setUsers(updated);
    StorageService.saveUsers(updated);
    setCurrentUser(updatedUser);

    const newProfile = userAccountToProfile(updatedUser);
    setProfile(newProfile);
    StorageService.saveProfile(newProfile);

    if (updatedUser.preferences?.fontScale) {
      setFontScale(updatedUser.preferences.fontScale);
      StorageService.saveFontScale(updatedUser.preferences.fontScale);
    }
    if (updatedUser.preferences?.ageCohort) {
      StorageService.saveActiveCohort(updatedUser.preferences.ageCohort);
    }
    if (updatedUser.preferences?.colorScheme) {
      applyThemeToDom(updatedUser.preferences.colorScheme);
      StorageService.saveColorScheme(updatedUser.preferences.colorScheme);
    }

    const payload: Partial<UserAccount> = {
      name: updatedUser.name,
      dateOfBirth: updatedUser.dateOfBirth,
      preferences: updatedUser.preferences
    };
    if (updatedUser.password && updatedUser.password !== prevUser?.password) {
      payload.password = updatedUser.password;
    }
    // Only send country when it is being set from empty (or by admin); backend enforces the country lock authoritatively
    const prevCountry = String(prevUser?.country || '').trim();
    const nextCountry = String(updatedUser.country || '').trim();
    if (nextCountry && (!prevCountry || currentUser?.role === 'admin')) {
      payload.country = nextCountry;
    }

    apiService.users
      .update(updatedUser.id, payload)
      .then((savedUser) => {
        if (!savedUser || !savedUser.id) return;
        setUsers((prev) => {
          const synced = prev.map((u) => (u.id === savedUser.id ? { ...u, ...savedUser } : u));
          StorageService.saveUsers(synced);
          return synced;
        });
        setCurrentUser((prev) => (prev && prev.id === savedUser.id ? { ...prev, ...savedUser } : prev));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('edubridge:user-profile-synced', { detail: savedUser }));
        }
      })
      .catch((err) => {
        console.error('Failed to persist user profile update:', err);
      });
  };

  const handleFontScaleChange = (newScale: FontScale) => {
    setFontScale(newScale);
    StorageService.saveFontScale(newScale);
    if (currentUser) {
      const updatedUser: UserAccount = {
        ...currentUser,
        preferences: {
          ...currentUser.preferences,
          fontScale: newScale
        }
      };
      handleUpdateCurrentUser(updatedUser);
    }
  };

  const handleToggleSimplifiedInterface = (simplified: boolean) => {
    if (currentUser) {
      const updatedUser: UserAccount = {
        ...currentUser,
        preferences: {
          ...currentUser.preferences,
          simplifiedInterface: simplified
        }
      };
      handleUpdateCurrentUser(updatedUser);
    } else {
      setProfile((prev) => ({ ...prev, simplifiedInterface: simplified }));
    }
  };

  const handleUpdateTargetBand = (newBand: string) => {
    const updatedProfile = { ...profile, targetBand: newBand };
    setProfile(updatedProfile);
    StorageService.saveProfile(updatedProfile);

    if (currentUser) {
      const updatedUser: UserAccount = {
        ...currentUser,
        preferences: {
          ...currentUser.preferences,
          targetBand: newBand
        }
      };
      handleUpdateCurrentUser(updatedUser);
    }
  };

  const handleToggleUserStatus = (userId: string) => {
    const updated = users.map((u) => {
      if (u.id === userId) {
        const nextStatus = u.status === 'active' ? ('disabled' as const) : ('active' as const);
        return { ...u, status: nextStatus };
      }
      return u;
    });
    setUsers(updated);
    StorageService.saveUsers(updated);

    const targetUser = users.find((u) => u.id === userId);
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: currentUser?.email || 'admin@edubridge.org',
      action: `RBAC_STATUS_CHANGE: Toggled account status for ${targetUser?.name || userId}`,
      category: 'RBAC_CHANGE',
      status: 'INFO'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  const handleAddUser = async (newUser: UserAccount) => {
    // Authoritatively persist user directly in the database (do not silently swallow DB failures)
    const savedUser = await apiService.users.create(newUser);

    const updated = [savedUser, ...users.filter((u) => u.id !== savedUser.id && u.id !== newUser.id)];
    setUsers(updated);
    StorageService.saveUsers(updated);

    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: currentUser?.email || 'admin@edubridge.org',
      action: `USER_PROVISIONED: Admin created user account ${savedUser.email} with role '${savedUser.role}' in database`,
      category: 'RBAC_CHANGE',
      status: 'SUCCESS'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  const handleAdminUpdateUser = async (updatedUser: UserAccount) => {
    try {
      // Update user directly at the Prisma Postgres database level
      await apiService.users.update(updatedUser.id, updatedUser);
    } catch (err: any) {
      console.warn('[User DB Update Fallback]', err.message);
    }

    const updatedUsers = users.map((u) => (u.id === updatedUser.id ? updatedUser : u));
    setUsers(updatedUsers);
    StorageService.saveUsers(updatedUsers);

    // If currently logged-in user is updated, keep current session and active profile in sync
    if (currentUser && currentUser.id === updatedUser.id) {
      setCurrentUser(updatedUser);
      StorageService.setActiveUser(updatedUser.id);
      const newProfile = userAccountToProfile(updatedUser);
      setProfile(newProfile);
      StorageService.saveProfile(newProfile);
    }

    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: currentUser?.email || 'admin@edubridge.org',
      action: `USER_CREDENTIALS_UPDATED: Admin updated credentials for user ${updatedUser.name} (${updatedUser.email})`,
      category: 'RBAC_CHANGE',
      status: 'SUCCESS'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  const handleRefreshUsers = async () => {
    if (currentUser?.role === 'admin') {
      try {
        const remoteUsers = await apiService.users.getAll();
        if (remoteUsers && remoteUsers.length > 0) {
          setUsers(remoteUsers);
          StorageService.saveUsers(remoteUsers);
        }
      } catch (err: any) {
        console.warn('[App] Manual user sync notice:', err.message);
        throw err;
      }
    }
  };

  const handleRecordActivity = (act: Omit<UserActivityRecord, 'id' | 'timestamp'> & { timestamp?: string }) => {
    const newRecord = StorageService.recordUserActivity(act);
    setActivities(StorageService.getUserActivities());
    return newRecord;
  };

  const handleResetPassword = (email: string, newPassword: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const updatedUsers = users.map((u) => (u.email.toLowerCase() === cleanEmail ? { ...u, password: newPassword } : u));
    setUsers(updatedUsers);
    StorageService.saveUsers(updatedUsers);

    if (currentUser && currentUser.email.toLowerCase() === cleanEmail) {
      const updatedCurrent = { ...currentUser, password: newPassword };
      setCurrentUser(updatedCurrent);
    }

    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: cleanEmail,
      action: `PASSWORD_RESET_VIA_OTP: User successfully reset password using verified 6-digit email OTP`,
      category: 'AUTH',
      status: 'SUCCESS'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  const handleToggleFeatureFlag = (flagId: string) => {
    const updated = featureFlags.map((f) =>
      f.id === flagId ? { ...f, enabled: !f.enabled } : f
    );
    setFeatureFlags(updated);
    StorageService.saveFeatureFlags(updated);

    const changedFlag = featureFlags.find((f) => f.id === flagId);
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: currentUser?.email || 'admin@edubridge.org',
      action: `FEATURE_FLAG_TOGGLE: ${changedFlag?.name} set to ${!changedFlag?.enabled}`,
      category: 'RBAC_CHANGE',
      status: 'INFO'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  // Feedback Mechanism Handlers
  const handleSubmitFeedback = (newTicket: UserFeedbackTicket) => {
    const updated = [newTicket, ...feedbackTickets];
    setFeedbackTickets(updated);
    StorageService.saveFeedbackTickets(updated);
    fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newTicket)
    }).catch(() => {});

    // Add Audit Log
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: newTicket.userEmail,
      action: `FEEDBACK_DISPATCHED: ${newTicket.category} filed [${newTicket.subject}]. Email notification sent to admin mailing list (${newTicket.adminEmailRecipients.join(', ')})`,
      category: 'AUTH',
      status: 'INFO'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  const handleRespondFeedback = (
    ticketId: string,
    replyMessage: string,
    newStatus: 'Resolved' | 'Investigating'
  ) => {
    const updated = feedbackTickets.map((t) =>
      t.id === ticketId
        ? {
            ...t,
            status: newStatus,
            adminResponse: {
              respondedBy: currentUser?.name || 'Administrator Root',
              respondedAt: new Date().toLocaleString(),
              message: replyMessage
            }
          }
        : t
    );
    setFeedbackTickets(updated);
    StorageService.saveFeedbackTickets(updated);

    const targetTicket = feedbackTickets.find((t) => t.id === ticketId);
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString(),
      user: currentUser?.email || 'admin@edubridge.org',
      action: `FEEDBACK_RESPONSE_SENT: Admin responded to '${targetTicket?.subject}' with status ${newStatus}. User notification updated.`,
      category: 'AUTH',
      status: 'SUCCESS'
    };
    const updatedLogs = [newLog, ...auditLogs];
    setAuditLogs(updatedLogs);
    StorageService.saveAuditLogs(updatedLogs);
  };

  // Effective Role Boundary:
  // Non-admins can NEVER view the admin cluster.
  const isUserAdmin = currentUser?.role === 'admin';
  const effectiveRole = !isUserAdmin && activeRole === 'admin' ? (currentUser?.role || 'student') : activeRole;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      
      {/* Top Header */}
      <Header
        profile={profile}
        currentUser={currentUser}
        activeRole={effectiveRole}
        onRoleChange={(newRole) => {
          if (newRole !== activeRole && !confirmLeaveUnsavedCv()) return;
          const isGuardian = currentUser?.role === 'parent' || currentUser?.role === 'teacher';
          if (isUserAdmin || newRole === currentUser?.role || (isGuardian && newRole === 'student')) {
            setIsELearningView(false);
            setIsPlayAndLearnView(false);
            setIsAdventurePetView(false);
            setActiveRole(newRole);
          }
        }}
        isELearningActive={isELearningView}
        onOpenELearning={() => {
          if (!isELearningView && !confirmLeaveUnsavedCv()) return;
          setIsPlayAndLearnView(false);
          setIsAdventurePetView(false);
          setIsELearningView(true);
        }}
        isPlayAndLearnActive={isPlayAndLearnView}
        playAndLearnVisible={playAndLearnVisible}
        onOpenPlayAndLearn={() => {
          if (!isPlayAndLearnView && !confirmLeaveUnsavedCv()) return;
          setIsELearningView(false);
          setIsAdventurePetView(false);
          setIsPlayAndLearnView(true);
        }}
        isAdventurePetActive={isAdventurePetView}
        adventurePetVisible={adventurePetVisible}
        onOpenAdventurePet={() => {
          if (!isAdventurePetView && !confirmLeaveUnsavedCv()) return;
          setIsELearningView(false);
          setIsPlayAndLearnView(false);
          setIsAdventurePetView(true);
        }}
        studentPortalLocked={studentPortalLock.portalLocked}
        onOpenStudentPortal={() => {
          if (!studentPortalLock.portalLocked) {
            if ((isELearningView || isPlayAndLearnView || isAdventurePetView || activeRole !== 'student') && !confirmLeaveUnsavedCv()) return;
            setIsELearningView(false);
            setIsPlayAndLearnView(false);
            setIsAdventurePetView(false);
            setActiveRole('student');
          }
        }}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        isOnline={isOnline}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        onOpenAuthModal={() => {
          setAuthModalInitialTab('login');
          setIsAuthModalOpen(true);
        }}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onOpenFeedbackModal={() => setIsFeedbackModalOpen(true)}
        onOpenGuideModal={() => setIsGuideModalOpen(true)}
        onOpenResourceVault={() => setIsResourceVaultOpen(true)}
        fontScale={fontScale}
        onFontScaleChange={handleFontScaleChange}
        onLogout={() => {
          if (!confirmLeaveUnsavedCv()) return;
          handleLogout();
        }}
        isKidMode={currentUser?.preferences?.simplifiedInterface ?? (profile.ageCohort === 'early')}
        onToggleKidMode={() => handleToggleSimplifiedInterface(!(currentUser?.preferences?.simplifiedInterface ?? (profile.ageCohort === 'early')))}
        feedbackTicketCount={
          feedbackTickets.filter((t) =>
            t.status === 'Pending Review' ||
            (currentUser && t.userId === currentUser.id && t.adminResponse)
          ).length
        }
        onCelebrateStreak={() => {
          triggerCelebration('streak');
          setCelebrationModal({
            type: 'streak_completed',
            title: `${profile.currentStreak}-Day Streak Active! 🔥`,
            subtitle: 'Your daily learning habit is unbroken. Keep crushing your goals!'
          });
        }}
        onNavigateHome={handleNavigateHome}
        availableUsers={users}
        onSwitchUser={handleLogin}
        onOpenRegister={() => {
          setAuthModalInitialTab('register');
          setIsAuthModalOpen(true);
        }}
      />

      {/* Main Content View by Role (Strict RBAC Guarded) */}
      <div className="flex-1">
        {!currentUser ? (
          <HomePage
            onOpenSignIn={() => {
              setAuthModalInitialTab('login');
              setIsAuthModalOpen(true);
            }}
            onOpenRegister={() => {
              setAuthModalInitialTab('register');
              setIsAuthModalOpen(true);
            }}
            onOpenGuide={() => setIsGuideModalOpen(true)}
          />
        ) : (
          <div className="py-4 sm:py-6">
            {isAdventurePetView ? (
              <main className="w-full px-3 sm:px-4 lg:px-6">
                <React.Suspense
                  fallback={
                    <div className="p-10 bg-white rounded-3xl border border-slate-200 text-center font-bold text-slate-600">
                      Loading Adventure &amp; Pet World...
                    </div>
                  }
                >
                  <AdventurePetHub userId={currentUser.id} userName={currentUser.name} />
                </React.Suspense>
              </main>
            ) : isPlayAndLearnView ? (
              <main className="w-full px-3 sm:px-4 lg:px-6">
                <PlayLearnStudio
                  userId={currentUser.id}
                  userName={currentUser.name}
                  userRole={currentUser.role}
                  portalContext={isELearningView ? 'elearning' : (activeRole || currentUser.role || 'student')}
                />
              </main>
            ) : isELearningView ? (
              <main className="w-full px-3 sm:px-4 lg:px-6">
                <ELearningHub currentUser={currentUser} initialTaskId={pendingDeepTaskId} />
              </main>
            ) : currentUser?.role === 'student' && checkingStudentLock ? (
              <main className="max-w-xl mx-auto px-4 py-12">
                <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center text-xs font-bold text-slate-600">
                  Checking portal access...
                </div>
              </main>
            ) : effectiveRole === 'student' && studentPortalLock.portalLocked ? (
              <main className="max-w-2xl mx-auto px-4 py-12">
                <div className="bg-white rounded-3xl p-8 border border-amber-200 shadow-sm text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-xl">
                    🔒
                  </div>
                  <h2 className="text-xl font-black text-slate-900">Student Portal Locked</h2>
                  <p className="text-sm text-slate-600">
                    Your general Student Portal is currently locked by your linked Parent or Teacher
                    {studentPortalLock.updatedByName ? ` (${studentPortalLock.updatedByName})` : ''}. You can still access your assigned classrooms, tasks, and achievements in eLearning.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsELearningView(true)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
                  >
                    Open eLearning Hub
                  </button>
                </div>
              </main>
            ) : effectiveRole === 'student' && (
              <StudentView
                key={`${currentUser?.id || 'guest'}_${homeResetKey}`}
                activeTab={studentTab}
                onTabChange={(nextTab) => {
                  if (studentTab === 'career' && nextTab !== 'career' && !confirmLeaveUnsavedCv()) return;
                  setStudentTab(nextTab);
                }}
                onUnsavedCvChange={setHasUnsavedCvChanges}
                resetTrigger={homeResetKey}
                profile={profile}
                currentUser={currentUser}
                activities={activities}
                units={units}
                ieltsUnits={ieltsUnits}
                mockTests={mockTests}
                academicTopics={academicTopics}
                ollamaModels={ollamaModels}
                chatMessages={chatMessages}
                dailyTasks={dailyTasks}
                revisions={revisions}
                careerRoadmaps={careerRoadmaps}
                resume={resume}
                certificates={certificates}
                vocabularyWords={vocabularyWords}
                onStartLesson={handleStartLesson}
                onSendMessage={handleSendMessage}
                onToggleTask={handleToggleDailyTask}
                onCompleteRevision={handleCompleteRevision}
                onAddTask={handleAddTask}
                onUpdateResume={handleUpdateResume}
                onOpenResourceVault={() => setIsResourceVaultOpen(true)}
                onMarkLessonCompleted={handleMarkLessonCompleted}
                onRecordActivity={handleRecordActivity}
                onUpdateMockTests={setMockTests}
                onUpdateTargetBand={handleUpdateTargetBand}
                onCelebrate={(type) => {
                  if (type === 'daily_goal') {
                    const todayKey = 'edubridge_daily_goal_celebrated_' + new Date().toISOString().slice(0, 10);
                    if (localStorage.getItem(todayKey)) {
                      // Already celebrated daily goal today! Do not show modal repeatedly.
                      return;
                    }
                    localStorage.setItem(todayKey, 'true');
                  }
                  triggerCelebration(type);
                  setCelebrationModal({
                    type: type === 'daily_goal' ? 'goal_reached' : 'streak_completed',
                    title: type === 'daily_goal' ? 'Daily XP Goal Reached! 🎉' : `${profile.currentStreak}-Day Streak Milestone! 🔥`,
                    subtitle: type === 'daily_goal'
                      ? `You earned ${profile.todayXp} of ${profile.dailyGoalXp} XP today!`
                      : `Day ${profile.currentStreak} completed. Your habit consistency is world-class!`
                  });
                }}
                onToggleSimplifiedInterface={handleToggleSimplifiedInterface}
                onOpenELearning={() => setIsELearningView(true)}
                onOpenGames={playAndLearnVisible ? () => {
                  setIsAdventurePetView(false);
                  setIsPlayAndLearnView(true);
                } : undefined}
                onOpenAdventureWorld={adventurePetVisible ? () => {
                  setIsPlayAndLearnView(false);
                  setIsAdventurePetView(true);
                } : undefined}
                onOpenPetAcademy={adventurePetVisible ? () => {
                  setIsPlayAndLearnView(false);
                  setIsAdventurePetView(true);
                } : undefined}
                onOpenUserGuide={() => setIsGuideModalOpen(true)}
                onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                onLogout={handleLogout}
              />
            )}

            {!isELearningView && !isPlayAndLearnView && !isAdventurePetView && effectiveRole === 'parent' && (
              <main className="w-full px-2 sm:px-4 lg:px-6">
                <ParentPortal
                  progress={childProgress}
                  currentUser={currentUser}
                  onOpenELearning={() => setIsELearningView(true)}
                  onOpenPlayAndLearn={playAndLearnVisible ? () => {
                    setIsAdventurePetView(false);
                    setIsPlayAndLearnView(true);
                  } : undefined}
                  onOpenUserGuide={() => setIsGuideModalOpen(true)}
                  onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                  onLogout={handleLogout}
                />
              </main>
            )}

            {!isELearningView && !isPlayAndLearnView && !isAdventurePetView && effectiveRole === 'teacher' && (
              <main className="w-full px-2 sm:px-4 lg:px-6">
                <TeacherPortal
                  assignments={assignments}
                  questionBank={questionBank}
                  currentUser={currentUser}
                  onAddQuestion={handleAddQuestion}
                  onAddAssignment={handleAddAssignment}
                  onOpenELearning={() => setIsELearningView(true)}
                  onOpenUserGuide={() => setIsGuideModalOpen(true)}
                  onOpenFeedback={() => setIsFeedbackModalOpen(true)}
                  onLogout={handleLogout}
                />
              </main>
            )}

            {!isELearningView && !isPlayAndLearnView && !isAdventurePetView && effectiveRole === 'admin' && isUserAdmin && (
              <main className="w-full px-3 sm:px-4 lg:px-6">
                <AdminPortal
                  models={ollamaModels}
                  metrics={systemMetrics}
                  activities={activities}
                  auditLogs={auditLogs}
                  scheduledJobs={scheduledJobs}
                  vocabularyWords={vocabularyWords}
                  ingestedLedger={ingestedLedger}
                  users={users}
                  featureFlags={featureFlags}
                  feedbackTickets={feedbackTickets}
                  onToggleModelStatus={handleToggleModelStatus}
                  onUpdateModelTemp={handleUpdateModelTemp}
                  onToggleJob={handleToggleJob}
                  onRunScheduledJob={handleRunScheduledJob}
                  onToggleUserStatus={handleToggleUserStatus}
                  onAddUser={handleAddUser}
                  onUpdateUser={handleAdminUpdateUser}
                  onRefreshUsers={handleRefreshUsers}
                  onToggleFeatureFlag={handleToggleFeatureFlag}
                  onRespondFeedback={handleRespondFeedback}
                />
              </main>
            )}
          </div>
        )}
      </div>

      {/* Interactive Duolingo-style Exercise Modal */}
      {activeLesson && (
        <ExerciseModal
          lesson={activeLesson}
          initialHearts={profile.hearts}
          onClose={() => setActiveLesson(null)}
          onComplete={handleCompleteLesson}
        />
      )}

      {/* Offline Storage & Backup Modal */}
      <OfflineSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        isOnline={isOnline}
        onDataImported={refreshAllStateFromStorage}
      />

      {/* Milestone Celebration Confetti Modal */}
      {celebrationModal && (
        <CelebrationModal
          type={celebrationModal.type}
          title={celebrationModal.title}
          subtitle={celebrationModal.subtitle}
          xpEarnedToday={profile.todayXp}
          goalXp={profile.dailyGoalXp}
          streakDays={profile.currentStreak}
          onClose={() => setCelebrationModal(null)}
        />
      )}

      {/* User Authentication & Password Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        users={users}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onResetPassword={handleResetPassword}
        initialTab={authModalInitialTab}
      />

      {/* User Profile & Preferences Modal */}
      {currentUser && (
        <ProfileSetupModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          user={currentUser}
          onUpdateUser={handleUpdateCurrentUser}
        />
      )}

      {/* User Feedback & Admin Response Modal */}
      {currentUser && (
        <FeedbackModal
          isOpen={isFeedbackModalOpen}
          onClose={() => setIsFeedbackModalOpen(false)}
          currentUser={currentUser}
          tickets={feedbackTickets}
          onSubmitTicket={handleSubmitFeedback}
        />
      )}

      {/* Windows-Style Role-Aware User Guide */}
      <UserGuideModal
        isOpen={isGuideModalOpen}
        onClose={() => setIsGuideModalOpen(false)}
        userRole={currentUser?.role || 'student'}
        articles={userGuideArticles}
      />

      {/* Universal Resource Vault (Printable & Downloadable Study Guides) */}
      <ResourceVaultModal
        isOpen={isResourceVaultOpen}
        onClose={() => setIsResourceVaultOpen(false)}
      />

      {/* Bridgie — Application-Aware Virtual Assistant & Helpdesk */}
      <BridgieAssistantWidget
        isAuthenticated={Boolean(currentUser)}
        userRole={currentUser?.role || 'public'}
        pageContext={(() => {
          if (!currentUser) {
            return {
              portal: 'public',
              pageTitle: 'EduBridge Public Home Page',
              moduleName: 'Public Landing',
              isPublic: true
            };
          }
          if (isELearningView) {
            return {
              portal: 'elearning',
              pageTitle: 'eLearning Hub & Smart Assessment Builder',
              moduleName: 'eLearning Hub',
              isPublic: false
            };
          }
          if (activeRole === 'admin') {
            return {
              portal: 'admin',
              pageTitle: 'Admin Cluster',
              moduleName: 'Admin Portal',
              isPublic: false
            };
          }
          if (activeRole === 'parent') {
            return {
              portal: 'parent',
              pageTitle: 'Parent Portal',
              moduleName: 'Parent Oversight',
              isPublic: false
            };
          }
          if (activeRole === 'teacher') {
            return {
              portal: 'teacher',
              pageTitle: 'Teacher Studio',
              moduleName: 'Teacher Studio',
              isPublic: false
            };
          }
          const tabLabels: Record<string, string> = {
            dashboard: 'Activity Board & History',
            universal_arena: 'Universal Arena (5–100+)',
            solver: 'AI Question Solver',
            lessons: 'Language Trees',
            vocab: 'Vocab Quiz',
            exams: 'Exam Prep (IELTS/PTE)',
            badges: 'Badges & Honors',
            ai_tutor: 'AI Mentor Bridge (STEM Tutor)',
            academics: 'STEM Academics',
            leaderboard: 'Leaderboard & XP',
            planner: 'Study Planner',
            career: 'Career & Portfolio (CV Builder)'
          };
          return {
            portal: 'student',
            tab: studentTab,
            pageTitle: tabLabels[studentTab] || 'Learning App',
            moduleName: tabLabels[studentTab] || 'Learning App',
            isPublic: false
          };
        })()}
        onNavigate={(target: AssistantNavTarget) => {
          if (target.modal === 'feedback') {
            if (currentUser) {
              setIsFeedbackModalOpen(true);
            } else {
              const fbEl = document.getElementById('feedback-section') || document.querySelector('form');
              if (fbEl) fbEl.scrollIntoView({ behavior: 'smooth' });
            }
            return;
          }
          if (target.modal === 'guide') {
            setIsGuideModalOpen(true);
            return;
          }
          if (target.modal === 'resources') {
            setIsResourceVaultOpen(true);
            return;
          }
          if (!currentUser) {
            setIsAuthModalOpen(true);
            return;
          }
          if (!confirmLeaveUnsavedCv()) return;
          if (target.portal === 'elearning') {
            setIsELearningView(true);
            return;
          }
          if (target.portal === 'admin' && currentUser.role === 'admin') {
            setIsELearningView(false);
            setActiveRole('admin');
            return;
          }
          if (target.portal === 'parent' && (currentUser.role === 'parent' || currentUser.role === 'admin')) {
            setIsELearningView(false);
            setActiveRole('parent');
            return;
          }
          if (target.portal === 'teacher' && (currentUser.role === 'teacher' || currentUser.role === 'admin')) {
            setIsELearningView(false);
            setActiveRole('teacher');
            return;
          }
          if (target.portal === 'student') {
            setIsELearningView(false);
            setActiveRole('student');
            if (target.studentTab) {
              setStudentTab(target.studentTab as StudentTab);
            }
          }
        }}
        onOpenFeedbackModal={() => {
          if (currentUser) {
            setIsFeedbackModalOpen(true);
          } else {
            const fbEl = document.querySelector('form');
            if (fbEl) fbEl.scrollIntoView({ behavior: 'smooth' });
          }
        }}
      />

    </div>
  );
}
