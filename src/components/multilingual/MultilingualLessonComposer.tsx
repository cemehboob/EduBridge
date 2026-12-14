import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  Globe2,
  Languages,
  Library,
  Loader2,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  AlertCircle,
  Plus,
  Film
} from 'lucide-react';
import type {
  MlcDailyQuotaStatus,
  MlcDifficulty,
  MlcGlobalSettings,
  MlcInteractionRecord,
  MlcLanguageConfig,
  MlcLearningMode,
  MlcLessonRecord,
  MlcQuotaRecoveryChallenge,
  MlcTopicContextAnalysis
} from '../../types/multilingualLessons';
import type {
  LessonSimulationRecord,
  SimulationAdminSettings,
  SimulationDimensionMode,
  SimulationStyleId
} from '../../types/lessonSimulations';
import { LessonSimulationPlayer } from './LessonSimulationPlayer';
import { MathLessonStudioPanel } from './MathLessonStudioPanel';
import { MathQuestionSolverSection } from './MathQuestionSolverSection';
import { sound } from '../../utils/audio';

interface MultilingualLessonComposerProps {
  userId: string;
  userRole: string;
  ageCohort?: string;
}

const FALLBACK_LANGUAGES: MlcLanguageConfig[] = [
  { code: 'en', name: 'English', nativeName: 'English', direction: 'ltr', enabled: true, isDefault: true, testedApproved: true, lessonGenEnabled: true, translationEnabled: true, responseEnabled: true, ttsEnabled: true },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', direction: 'rtl', enabled: true, isDefault: false, testedApproved: true, lessonGenEnabled: true, translationEnabled: true, responseEnabled: true, ttsEnabled: true },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', direction: 'rtl', enabled: true, isDefault: false, testedApproved: true, lessonGenEnabled: true, translationEnabled: true, responseEnabled: true, ttsEnabled: true },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', direction: 'ltr', enabled: true, isDefault: false, testedApproved: true, lessonGenEnabled: true, translationEnabled: true, responseEnabled: true, ttsEnabled: true },
  { code: 'fr', name: 'French', nativeName: 'Français', direction: 'ltr', enabled: true, isDefault: false, testedApproved: true, lessonGenEnabled: true, translationEnabled: true, responseEnabled: true, ttsEnabled: true },
  { code: 'es', name: 'Spanish', nativeName: 'Español', direction: 'ltr', enabled: true, isDefault: false, testedApproved: true, lessonGenEnabled: true, translationEnabled: true, responseEnabled: true, ttsEnabled: true }
];

export const MultilingualLessonComposer: React.FC<MultilingualLessonComposerProps> = ({
  userId,
  userRole,
  ageCohort = 'junior'
}) => {
  const [subTab, setSubTab] = useState<'compose' | 'reader' | 'library' | 'preferences'>('compose');
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [settings, setSettings] = useState<MlcGlobalSettings | null>(null);
  const [allLanguages, setAllLanguages] = useState<MlcLanguageConfig[]>(FALLBACK_LANGUAGES);
  const [preferredLangCodes, setPreferredLangCodes] = useState<string[]>(['en', 'ur', 'ar']);
  const [prefDefaultLang, setPrefDefaultLang] = useState<string>('en');
  const [prefVoicePersona, setPrefVoicePersona] = useState<string>('friendly_teacher');
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Active user languages: English is ALWAYS fixed & available by default + user-selected additional languages
  const languages = allLanguages.filter(
    (l) => l.code === 'en' || preferredLangCodes.includes(l.code)
  );
  const [subjectsList, setSubjectsList] = useState<string[]>([
    'Science', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science',
    'English', 'Urdu', 'Arabic', 'History', 'Geography', 'General Knowledge'
  ]);
  const [suggestedTopics, setSuggestedTopics] = useState<Record<string, string[]>>({});

  // Composer form state
  const [learningMode, setLearningMode] = useState<MlcLearningMode>('ai_generated');
  const [subject, setSubject] = useState('Science');
  const [newSubjectInput, setNewSubjectInput] = useState('');
  const [topic, setTopic] = useState('Photosynthesis');
  const [customTopic, setCustomTopic] = useState('');
  const [addingToCatalog, setAddingToCatalog] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState('en');
  const [learningLanguage, setLearningLanguage] = useState('en');
  const [responseLanguage, setResponseLanguage] = useState('en');
  const [difficulty, setDifficulty] = useState<MlcDifficulty>('Beginner');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [attachment, setAttachment] = useState<{ fileName: string; mimeType: string; base64Data: string; sizeKb: number } | null>(null);
  const [bilingualMode, setBilingualMode] = useState(false);

  // Generation & save state
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [lastIdempKey, setLastIdempKey] = useState<string>('');

  // Daily Quota & Topic Context Clarification state
  const [quotaStatus, setQuotaStatus] = useState<MlcDailyQuotaStatus | null>(null);
  const [focusContext, setFocusContext] = useState('');
  const [analyzingTopic, setAnalyzingTopic] = useState(false);
  const [topicAnalysis, setTopicAnalysis] = useState<MlcTopicContextAnalysis | null>(null);
  const [selectedFocusOptionId, setSelectedFocusOptionId] = useState<string | null>(null);

  // Age-Appropriate Quiz / Practice Quota Recovery state
  const [showRecoveryPanel, setShowRecoveryPanel] = useState(false);
  const [loadingRecovery, setLoadingRecovery] = useState(false);
  const [recoveryChallenge, setRecoveryChallenge] = useState<MlcQuotaRecoveryChallenge | null>(null);
  const [recoveryAnswers, setRecoveryAnswers] = useState<Record<string, string>>({});
  const [submittingRecovery, setSubmittingRecovery] = useState(false);
  const [recoveryResult, setRecoveryResult] = useState<{
    passed: boolean;
    scorePercent: number;
    correctAnswers: number;
    totalQuestions: number;
    bonusAwarded: number;
    message: string;
    review: Array<{ id: string; correct: boolean; correctAnswer: string; explanation: string }>;
  } | null>(null);

  // Active lesson & library
  const [activeLesson, setActiveLesson] = useState<MlcLessonRecord | null>(null);
  const [interactions, setInteractions] = useState<MlcInteractionRecord[]>([]);
  const [myLibrary, setMyLibrary] = useState<MlcLessonRecord[]>([]);
  const [sharedLibrary, setSharedLibrary] = useState<MlcLessonRecord[]>([]);
  const [libraryScope, setLibraryScope] = useState<'mine' | 'shared'>('mine');
  const [switchingLang, setSwitchingLang] = useState(false);

  // Practice quiz answers
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [savingProgress, setSavingProgress] = useState(false);
  const [generatingPractice, setGeneratingPractice] = useState(false);

  // AI Lesson Tutor state
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [askingTutor, setAskingTutor] = useState(false);

  // Educational Simulation Studio state (3-Record Separation: Lesson -> Simulation -> Video Output)
  const [simPanelOpen, setSimPanelOpen] = useState(false);
  const [simSettings, setSimSettings] = useState<SimulationAdminSettings | null>(null);
  const [simStyles, setSimStyles] = useState<Array<{ id: SimulationStyleId; label: string; description: string; enabled: boolean }>>([]);
  const [simStyle, setSimStyle] = useState<SimulationStyleId>('animated_demo');
  const [simDimensions, setSimDimensions] = useState<Array<{ id: SimulationDimensionMode; label: string; badge: string; description: string; enabled: boolean }>>([
    { id: '2d', label: '2D Flat Educational Diagram', badge: '2D', description: 'Crisp 2D view', enabled: true },
    { id: '2.5d', label: '2.5D Isometric Depth View', badge: '2.5D', description: 'Isometric depth view', enabled: true },
    { id: '3d', label: '3D Interactive Perspective Stage', badge: '3D', description: '3D perspective stage', enabled: true }
  ]);
  const [simDimension, setSimDimension] = useState<SimulationDimensionMode>('2.5d');
  const [simLang, setSimLang] = useState<string>('en');
  const [simNarration, setSimNarration] = useState<boolean>(true);
  const [simSubtitles, setSimSubtitles] = useState<boolean>(true);
  const [savedSimulations, setSavedSimulations] = useState<LessonSimulationRecord[]>([]);
  const [activeSimulation, setActiveSimulation] = useState<LessonSimulationRecord | null>(null);
  const [generatingSim, setGeneratingSim] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': userId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadCatalogForLanguage = async (langCode: string) => {
    try {
      const res = await fetch(`/api/multilingual-lessons/catalog?language=${encodeURIComponent(langCode)}`, {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.catalog) {
        if (Array.isArray(data.catalog.subjects) && data.catalog.subjects.length > 0) {
          setSubjectsList(data.catalog.subjects);
        }
        const map = data.catalog.topicsBySubject || {};
        setSuggestedTopics(map);
        const listForCurrent = map[subject] || [];
        if (listForCurrent.length > 0 && !listForCurrent.includes(topic)) {
          setTopic(listForCurrent[0]);
        }
      }
    } catch {}
  };

  const handleAddSubjectOrTopicToCatalog = async (subjVal: string, topicVal: string) => {
    const cleanSubj = subjVal.trim();
    const cleanTopic = topicVal.trim();
    if (!cleanSubj || !cleanTopic) {
      setErrorMsg('Enter both a Subject and a Topic to add to the list.');
      return;
    }
    setAddingToCatalog(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/multilingual-lessons/catalog', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          languageCode: learningLanguage,
          subject: cleanSubj,
          topic: cleanTopic
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not add item to the list.');
        return;
      }
      if (data.catalog) {
        setSubjectsList(data.catalog.subjects || subjectsList);
        setSuggestedTopics(data.catalog.topicsBySubject || suggestedTopics);
      }
      setSubject(cleanSubj);
      setTopic(cleanTopic);
      setNewSubjectInput('');
      setCustomTopic('');
      sound.playSuccess();
      setStatusBanner(`Added "${cleanTopic}" under "${cleanSubj}" for ${learningLanguage.toUpperCase()}.`);
    } finally {
      setAddingToCatalog(false);
    }
  };

  const loadMetaAndLibrary = async (langOverride?: string) => {
    setLoadingMeta(true);
    setErrorMsg(null);
    const activeLang = langOverride || learningLanguage;
    try {
      const [metaRes, mineRes, sharedRes] = await Promise.all([
        fetch(`/api/multilingual-lessons/meta?language=${encodeURIComponent(activeLang)}`, { headers: authHeaders(), cache: 'no-store' }),
        fetch('/api/multilingual-lessons/library?scope=mine', { headers: authHeaders(), cache: 'no-store' }),
        fetch('/api/multilingual-lessons/library?scope=shared', { headers: authHeaders(), cache: 'no-store' })
      ]);
      const metaData = await metaRes.json().catch(() => ({}));
      const mineData = await mineRes.json().catch(() => ({}));
      const sharedData = await sharedRes.json().catch(() => ({}));

      if (metaData.success) {
        setSettings(metaData.settings);
        if (metaData.quotaStatus) {
          setQuotaStatus(metaData.quotaStatus);
        }
        const loadedLangs: MlcLanguageConfig[] =
          Array.isArray(metaData.languages) && metaData.languages.length > 0
            ? metaData.languages
            : FALLBACK_LANGUAGES;
        setAllLanguages(loadedLangs);

        let userPrefCodes = ['en', 'ur', 'ar'];
        if (metaData.userPreferences && Array.isArray(metaData.userPreferences.preferredLanguages)) {
          userPrefCodes = Array.from(new Set(['en', ...metaData.userPreferences.preferredLanguages]));
          setPreferredLangCodes(userPrefCodes);
          const defL = metaData.userPreferences.defaultLearningLanguage || 'en';
          setPrefDefaultLang(defL);
          if (metaData.userPreferences.voicePersona) {
            setPrefVoicePersona(metaData.userPreferences.voicePersona);
            try {
              localStorage.setItem('edubridge_sim_voice_persona', metaData.userPreferences.voicePersona);
            } catch {}
          }
          if (!langOverride && userPrefCodes.includes(defL)) {
            setLearningLanguage(defL);
            setResponseLanguage(defL);
          }
        }

        if (metaData.catalog?.subjects?.length) {
          setSubjectsList(metaData.catalog.subjects);
        }
        const topicMap = metaData.catalog?.topicsBySubject || metaData.suggestedTopics || {};
        setSuggestedTopics(topicMap);
        if (!userPrefCodes.includes(activeLang)) {
          setLearningLanguage('en');
          setResponseLanguage('en');
        }
      }
      if (mineData.success) setMyLibrary(mineData.lessons || []);
      if (sharedData.success) setSharedLibrary(sharedData.lessons || []);
    } catch {
      setAllLanguages(FALLBACK_LANGUAGES);
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleTogglePreferredLanguage = (code: string) => {
    if (code === 'en') return; // English is fixed & always available
    setPreferredLangCodes((prev) => {
      const next = prev.includes(code)
        ? prev.filter((c) => c !== code)
        : [...prev, code];
      const safe = Array.from(new Set(['en', ...next]));
      if (!safe.includes(prefDefaultLang)) {
        setPrefDefaultLang('en');
      }
      return safe;
    });
  };

  const handleSaveUserPreferences = async () => {
    setSavingPrefs(true);
    setErrorMsg(null);
    try {
      const payload = {
        preferredLanguages: Array.from(new Set(['en', ...preferredLangCodes])),
        defaultLearningLanguage: preferredLangCodes.includes(prefDefaultLang) ? prefDefaultLang : 'en',
        voicePersona: prefVoicePersona
      };
      const res = await fetch('/api/multilingual-lessons/user-preferences', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.preferences) {
        throw new Error(data.error || 'Failed to save language preferences.');
      }
      setPreferredLangCodes(data.preferences.preferredLanguages);
      setPrefDefaultLang(data.preferences.defaultLearningLanguage);
      setPrefVoicePersona(data.preferences.voicePersona);
      try {
        localStorage.setItem('edubridge_sim_voice_persona', data.preferences.voicePersona);
      } catch {}
      if (!data.preferences.preferredLanguages.includes(learningLanguage)) {
        setLearningLanguage('en');
        setResponseLanguage('en');
      }
      sound.playSuccess();
      setStatusBanner(
        `Saved your Language Preferences (${data.preferences.preferredLanguages.length} active languages — English fixed + ${data.preferences.preferredLanguages.length - 1} selected).`
      );
    } catch (e: any) {
      setErrorMsg(e?.message || 'Could not save language preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  useEffect(() => {
    loadMetaAndLibrary();
  }, [userId]);

  // Load saved simulations & recommended style whenever a saved lesson is opened
  useEffect(() => {
    if (!activeLesson?.id) {
      setSavedSimulations([]);
      setActiveSimulation(null);
      setSimPanelOpen(false);
      return;
    }
    const lessonLang = activeLesson.activeVersion?.languageCode || activeLesson.defaultLanguage || 'en';
    setSimLang(lessonLang);
    setSimError(null);

    let cancelled = false;
    (async () => {
      try {
        const [metaRes, listRes] = await Promise.all([
          fetch(
            `/api/multilingual-lessons/simulations/meta?subject=${encodeURIComponent(activeLesson.subject)}&topic=${encodeURIComponent(activeLesson.topic)}`,
            { headers: authHeaders(), cache: 'no-store' }
          ),
          fetch(`/api/multilingual-lessons/${activeLesson.id}/simulations`, {
            headers: authHeaders(),
            cache: 'no-store'
          })
        ]);
        if (cancelled) return;
        const metaData = await metaRes.json().catch(() => ({}));
        const listData = await listRes.json().catch(() => ({}));
        if (metaRes.ok && metaData.success) {
          setSimSettings(metaData.settings || null);
          if (Array.isArray(metaData.styles)) setSimStyles(metaData.styles);
          if (Array.isArray(metaData.dimensions) && metaData.dimensions.length > 0) {
            setSimDimensions(metaData.dimensions);
            const enabledDims = metaData.dimensions.filter((d: any) => d.enabled);
            const defDim = metaData.settings?.defaultDimension;
            if (defDim && enabledDims.some((d: any) => d.id === defDim)) {
              setSimDimension(defDim);
            } else if (enabledDims.length > 0) {
              setSimDimension(enabledDims[0].id);
            }
          }
          if (metaData.recommendedStyle) setSimStyle(metaData.recommendedStyle);
        }
        if (listRes.ok && listData.success && Array.isArray(listData.simulations)) {
          setSavedSimulations(listData.simulations);
          setActiveSimulation(listData.simulations[0] || null);
        }
      } catch {
        // Non-fatal: lesson reader stays fully usable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeLesson?.id]);

  const handleGeneratePracticeQuestions = async () => {
    if (!activeLesson?.id || !activeLesson.activeVersion) return;
    setGeneratingPractice(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/multilingual-lessons/${activeLesson.id}/practice-questions`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          languageCode: activeLesson.activeVersion.languageCode
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.lesson) {
        throw new Error(data.error || 'Could not generate practice questions.');
      }
      setActiveLesson(data.lesson);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setStatusBanner(`Generated ${data.practiceQuestions?.length || 0} unique Practice Questions & Explanations and saved them to this lesson.`);
      sound.playSuccess();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate practice questions.');
    } finally {
      setGeneratingPractice(false);
    }
  };

  const handleGenerateSimulation = async () => {
    if (!activeLesson?.id) return;
    setGeneratingSim(true);
    setSimError(null);
    try {
      const res = await fetch(`/api/multilingual-lessons/${activeLesson.id}/simulations/generate`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          language: simLang,
          simulationStyle: simStyle,
          dimensionMode: simDimension,
          narrationEnabled: simNarration,
          subtitlesEnabled: simSubtitles
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.simulation) {
        throw new Error(data.error || 'Could not generate educational simulation.');
      }
      const created: LessonSimulationRecord = data.simulation;
      setSavedSimulations((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      setActiveSimulation(created);
      setSimPanelOpen(true);
      sound.playSuccess();
    } catch (err: any) {
      setSimError(err?.message || 'Simulation generation failed.');
    } finally {
      setGeneratingSim(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxMb = settings?.maxAttachmentMb || 5;
    if (file.size > maxMb * 1024 * 1024) {
      setErrorMsg(`File exceeds the Admin limit of ${maxMb} MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64Data = result.includes(',') ? result.split(',')[1] : result;
      setAttachment({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
        sizeKb: Math.max(1, Math.round(file.size / 1024))
      });
      if (file.name.endsWith('.txt') || file.name.endsWith('.md')) {
        file.text().then((txt) => {
          if (txt && !sourceText.trim()) setSourceText(txt.slice(0, 6000));
        }).catch(() => {});
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartRecoveryChallenge = async (mode: 'quiz' | 'practice') => {
    setLoadingRecovery(true);
    setErrorMsg(null);
    setRecoveryResult(null);
    setRecoveryAnswers({});
    setShowRecoveryPanel(true);
    try {
      const res = await fetch('/api/multilingual-lessons/quota/recovery/start', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ ageCohort, mode })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.challenge) {
        setErrorMsg(data.error || 'Could not start recovery challenge.');
        return;
      }
      setRecoveryChallenge(data.challenge);
    } catch {
      setErrorMsg('Network error starting recovery challenge.');
    } finally {
      setLoadingRecovery(false);
    }
  };

  const handleSubmitRecoveryChallenge = async () => {
    if (!recoveryChallenge) return;
    const unanswered = recoveryChallenge.questions.filter((q) => !recoveryAnswers[q.id]).length;
    if (unanswered > 0) {
      setErrorMsg(`Please answer all ${recoveryChallenge.questions.length} questions before submitting (${unanswered} remaining).`);
      return;
    }
    setSubmittingRecovery(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/multilingual-lessons/quota/recovery/submit', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          challengeId: recoveryChallenge.challengeId,
          answers: recoveryAnswers
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not submit recovery challenge.');
        return;
      }
      if (data.quotaStatus) setQuotaStatus(data.quotaStatus);
      setRecoveryResult({
        passed: Boolean(data.passed),
        scorePercent: Number(data.scorePercent || 0),
        correctAnswers: Number(data.correctAnswers || 0),
        totalQuestions: Number(data.totalQuestions || 0),
        bonusAwarded: Number(data.bonusAwarded || 0),
        message: String(data.message || ''),
        review: Array.isArray(data.review) ? data.review : []
      });
      if (data.passed) {
        sound.playSuccess();
        setStatusBanner(data.message);
      }
    } catch {
      setErrorMsg('Network error submitting recovery challenge.');
    } finally {
      setSubmittingRecovery(false);
    }
  };

  const handleComposeLesson = async (retryKey?: string, bypassContextCheck = false) => {
    const chosenSubject = (newSubjectInput.trim() || subject.trim());
    const chosenTopic = (customTopic.trim() || topic.trim());
    if (!chosenSubject || !chosenTopic) {
      setErrorMsg('Please select or enter both a Subject and a Topic.');
      return;
    }

    // 1. Check daily quota before consuming any AI call
    if (quotaStatus?.exhausted) {
      setShowRecoveryPanel(true);
      setErrorMsg(
        `Daily AI Lesson quota reached (${quotaStatus.usedCount}/${quotaStatus.totalAllowed}). Complete an age-appropriate Quiz or Practice below to earn +${quotaStatus.recoveryBonus} more lessons today.`
      );
      return;
    }

    // 2. Analyze topic context first (Mode A) so vague topics don't waste AI tokens
    if (
      !retryKey &&
      !bypassContextCheck &&
      learningMode === 'ai_generated' &&
      settings?.requireTopicClarification !== false &&
      focusContext.trim().length < 12
    ) {
      setAnalyzingTopic(true);
      setErrorMsg(null);
      try {
        const aRes = await fetch('/api/multilingual-lessons/analyze-topic', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            subject: chosenSubject,
            topic: chosenTopic,
            difficulty,
            ageCohort,
            languageCode: learningLanguage,
            focusContext: focusContext.trim()
          })
        });
        const aData = await aRes.json().catch(() => ({}));
        if (aRes.ok && aData?.success && aData.analysis && !aData.analysis.isWellDefined) {
          setTopicAnalysis(aData.analysis);
          setSelectedFocusOptionId(null);
          setAnalyzingTopic(false);
          return;
        }
      } catch {
        // Proceed cleanly if analyzer is temporarily unreachable
      } finally {
        setAnalyzingTopic(false);
      }
    }

    setGenerating(true);
    setErrorMsg(null);
    setStatusBanner(null);
    const idempotencyKey = retryKey || `mlc_${userId}_${Date.now()}`;
    setLastIdempKey(idempotencyKey);

    try {
      const res = await fetch('/api/multilingual-lessons/compose', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          ageCohort,
          subject: chosenSubject,
          topic: chosenTopic,
          learningMode,
          sourceLanguage,
          learningLanguage,
          difficulty,
          idempotencyKey,
          focusContext: focusContext.trim() || undefined,
          sourceTitle: sourceTitle.trim() || `${chosenTopic} Source`,
          sourceText: sourceText.trim(),
          sourceType: attachment ? 'uploaded_document' : 'pasted_text',
          attachment: attachment
            ? { fileName: attachment.fileName, mimeType: attachment.mimeType, base64Data: attachment.base64Data }
            : null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (data.quotaStatus) {
        setQuotaStatus(data.quotaStatus);
      }
      if (res.status === 429 || data.quotaExhausted) {
        setShowRecoveryPanel(true);
        setErrorMsg(data.error || 'Daily AI Lesson quota exhausted. Complete a Quiz or Practice below to earn more quota.');
        return;
      }
      if (!res.ok || !data.success || !data.saved) {
        setErrorMsg(data.error || 'Lesson could not be saved. You can safely retry without losing your inputs.');
        return;
      }
      sound.playSuccess();
      setActiveLesson(data.lesson);
      setInteractions([]);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setResponseLanguage(learningLanguage);
      setSubject(chosenSubject);
      setTopic(chosenTopic);
      setNewSubjectInput('');
      setCustomTopic('');
      setFocusContext('');
      setTopicAnalysis(null);
      setSelectedFocusOptionId(null);
      setStatusBanner(
        data.reusedExisting
          ? 'Opened your existing saved lesson.'
          : 'Your lesson is ready and saved to your Learning Library.'
      );
      setSubTab('reader');
      loadMetaAndLibrary(learningLanguage);
    } catch {
      setErrorMsg('Network error while saving lesson. Click Safe Retry to try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenSavedLesson = async (lessonId: string, lang?: string) => {
    setErrorMsg(null);
    setStatusBanner(null);
    try {
      const q = lang ? `?language=${encodeURIComponent(lang)}` : '';
      const res = await fetch(`/api/multilingual-lessons/${encodeURIComponent(lessonId)}${q}`, {
        headers: authHeaders(),
        cache: 'no-store'
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.lesson) {
        setErrorMsg(data.error || 'Could not open saved lesson.');
        return;
      }
      setActiveLesson(data.lesson);
      setInteractions(data.interactions || []);
      setSelectedAnswers(data.lesson.progress?.savedAnswers || {});
      setQuizSubmitted(data.lesson.progress?.completionStatus === 'completed');
      setResponseLanguage(data.lesson.activeVersion?.languageCode || data.lesson.defaultLanguage || 'en');
      setStatusBanner('Opened your saved lesson from the Learning Library.');
      setSubTab('reader');
    } catch {
      setErrorMsg('Failed to retrieve saved lesson from database.');
    }
  };

  const handleSwitchLessonLanguage = async (targetCode: string) => {
    if (!activeLesson) return;
    setSwitchingLang(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/multilingual-lessons/${encodeURIComponent(activeLesson.id)}/language`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ languageCode: targetCode })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not switch language version.');
        return;
      }
      await handleOpenSavedLesson(activeLesson.id, targetCode);
      setStatusBanner(
        data.fromDatabase
          ? `Switched to your saved ${targetCode.toUpperCase()} lesson version.`
          : `Created & saved new ${targetCode.toUpperCase()} version — previous language versions are preserved.`
      );
    } finally {
      setSwitchingLang(false);
    }
  };

  const handleSubmitPractice = async () => {
    if (!activeLesson?.activeVersion || quizSubmitted) return;
    const qs = activeLesson.activeVersion.content.practiceQuestions;
    const unansweredCount = qs.filter((q) => !selectedAnswers[q.id]).length;
    if (unansweredCount > 0) {
      setErrorMsg(
        `Please select an option for all ${qs.length} practice questions before saving (${unansweredCount} remaining).`
      );
      return;
    }
    setErrorMsg(null);
    let correct = 0;
    let incorrect = 0;
    for (const q of qs) {
      if (selectedAnswers[q.id] === q.correctAnswer) correct += 1;
      else incorrect += 1;
    }
    setSavingProgress(true);
    try {
      const res = await fetch(`/api/multilingual-lessons/${encodeURIComponent(activeLesson.id)}/progress`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          languageCode: activeLesson.activeVersion.languageCode,
          lessonVersion: activeLesson.activeVersion.versionNumber,
          savedAnswers: selectedAnswers,
          correctAnswers: correct,
          incorrectAnswers: incorrect,
          completed: true
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not save practice progress.');
        return;
      }
      setQuizSubmitted(true);
      sound.playSuccess();
      setStatusBanner(`Practice submitted and locked (${correct}/${qs.length} correct). Answers can no longer be modified.`);
    } finally {
      setSavingProgress(false);
    }
  };

  const handleAskTutor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson || !tutorQuestion.trim()) return;
    setAskingTutor(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/multilingual-lessons/${encodeURIComponent(activeLesson.id)}/ask`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          question: tutorQuestion.trim(),
          questionLanguage: activeLesson.activeVersion?.languageCode || 'en',
          responseLanguage
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not get AI Tutor response.');
        return;
      }
      setInteractions((prev) => [...prev, data.interaction]);
      setTutorQuestion('');
    } finally {
      setAskingTutor(false);
    }
  };

  const handleTeacherPublish = async (publishToShared: boolean) => {
    if (!activeLesson) return;
    try {
      const res = await fetch(`/api/multilingual-lessons/${encodeURIComponent(activeLesson.id)}/status`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          status: publishToShared ? 'published' : 'approved',
          publishToShared
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Could not update approval status.');
        return;
      }
      setActiveLesson(data.lesson);
      setStatusBanner(
        publishToShared
          ? 'Lesson approved and published to the Shared Learning Library!'
          : 'Lesson marked as Approved.'
      );
      loadMetaAndLibrary();
    } catch {
      setErrorMsg('Failed to update lesson status.');
    }
  };

  if (loadingMeta) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-[#BEC8CB]/70 text-center space-y-2">
        <Loader2 className="w-7 h-7 text-[#00535E] animate-spin mx-auto" />
        <p className="text-sm font-bold text-[#181C1D]">Loading AI Multilingual Lesson Composer...</p>
      </div>
    );
  }

  if (settings && !settings.enabled) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-[#BEC8CB]/70 text-center space-y-2">
        <Languages className="w-8 h-8 text-[#6F797B] mx-auto" />
        <h3 className="stitch-headline text-lg font-bold text-[#181C1D]">AI Multilingual Lesson Composer Disabled</h3>
        <p className="text-xs text-[#3F484A]">An administrator has temporarily disabled this module.</p>
      </div>
    );
  }

  const activeLangCode = activeLesson?.activeVersion?.languageCode || 'en';
  const rtlClass = activeLangCode === 'ur' ? 'mlc-rtl-ur' : activeLangCode === 'ar' ? 'mlc-rtl-ar' : '';
  const isRtl = activeLangCode === 'ur' || activeLangCode === 'ar';
  const subjectTopics = suggestedTopics[subject] || [];
  const visibleLibrary = libraryScope === 'mine' ? myLibrary : sharedLibrary;

  return (
    <div className="w-full space-y-5">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00535E]">
            <Languages className="w-4 h-4" />
            <span>AI Multilingual Lesson Composer</span>
          </div>
          <h2 className="stitch-headline text-xl font-bold text-[#181C1D]">
            Learn Any Subject in Your Preferred Language
          </h2>
          <p className="text-xs text-[#3F484A]">
            Select your language first, choose or add any subject and topic, and generate structured lessons with examples, vocabulary, practice quizzes, and an AI Tutor.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[#F1F4F5] p-1 rounded-xl border border-[#BEC8CB]/60 shrink-0">
          {[
            { id: 'compose', label: 'Compose Lesson', icon: Sparkles },
            { id: 'reader', label: 'Active Lesson', icon: BookOpen },
            { id: 'library', label: `Library (${myLibrary.length})`, icon: Library },
            { id: 'preferences', label: `Languages (${languages.length})`, icon: Globe2 }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSubTab(t.id as any);
                }}
                className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id ? 'bg-[#00535E] text-white shadow-2xs' : 'text-[#3F484A] hover:bg-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusBanner && (
        <div className="p-3.5 rounded-xl bg-[#D2F4E8]/80 border border-[#0D7A5F]/30 text-xs font-bold text-[#064030] flex items-center gap-2">
          <Database className="w-4 h-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#FFDAD6]/80 border border-[#A7382D]/30 text-xs font-bold text-[#93000A] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          {lastIdempKey && (
            <button
              type="button"
              onClick={() => handleComposeLesson(lastIdempKey)}
              className="px-3 py-1.5 rounded-lg bg-[#A7382D] text-white text-xs font-bold cursor-pointer"
            >
              Safe Retry
            </button>
          )}
        </div>
      )}

      {/* ======================== 4. USER LANGUAGE PREFERENCES ======================== */}
      {subTab === 'preferences' && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#BEC8CB]/70 shadow-2xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#BEC8CB]/50 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#00535E] flex items-center gap-2">
                <Globe2 className="w-5 h-5" />
                <span>User Language &amp; Voice Preferences</span>
              </h3>
              <p className="text-xs text-[#3F484A] mt-0.5">
                <strong>English</strong> is fixed and always available by default. Select any additional languages below that you want available across Lesson Composer, Language Versions, AI Tutor, and Simulation Voice-Over.
              </p>
            </div>
            <button
              type="button"
              disabled={savingPrefs}
              onClick={handleSaveUserPreferences}
              className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingPrefs ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>

          {/* Multi-Select Translatable Languages Grid */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#181C1D]">
              Available Translatable &amp; Voice-Enabled Languages ({languages.length} of {allLanguages.length} selected)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {allLanguages.map((lang) => {
                const isFixedEn = lang.code === 'en';
                const selected = isFixedEn || preferredLangCodes.includes(lang.code);
                return (
                  <button
                    key={lang.code}
                    type="button"
                    disabled={isFixedEn}
                    onClick={() => handleTogglePreferredLanguage(lang.code)}
                    className={`text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                      isFixedEn
                        ? 'bg-[#D2F4E8]/60 border-[#0D7A5F] cursor-default'
                        : selected
                          ? 'bg-[#00535E]/10 border-[#00535E] shadow-2xs cursor-pointer'
                          : 'bg-[#F7FAFA] border-[#BEC8CB]/70 hover:bg-white cursor-pointer'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-[#181C1D] flex items-center gap-1.5">
                        <span>{lang.name}</span>
                        <span className="text-[#00535E]">({lang.nativeName})</span>
                      </div>
                      <div className="text-[10px] text-[#3F484A] mt-0.5 flex items-center gap-1.5">
                        <span className="uppercase font-bold">{lang.code}</span>
                        <span>·</span>
                        <span>{lang.direction === 'rtl' ? 'RTL Script' : 'LTR Script'}</span>
                        <span>·</span>
                        <span>Voice-Over Ready</span>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                        isFixedEn
                          ? 'bg-[#0D7A5F] text-white'
                          : selected
                            ? 'bg-[#00535E] text-white'
                            : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {isFixedEn ? 'FIXED' : selected ? 'SELECTED' : 'ADD +'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Default Language & Default Voice Persona */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#BEC8CB]/50">
            <div>
              <label className="block text-xs font-bold text-[#181C1D] mb-1">
                Default Learning Language
              </label>
              <select
                value={prefDefaultLang}
                onChange={(e) => setPrefDefaultLang(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#BEC8CB] bg-white text-xs font-semibold text-[#181C1D]"
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.nativeName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#181C1D] mb-1">
                Preferred Simulation Voice Persona
              </label>
              <select
                value={prefVoicePersona}
                onChange={(e) => setPrefVoicePersona(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#BEC8CB] bg-white text-xs font-semibold text-[#181C1D]"
              >
                <option value="friendly_teacher">Friendly Teacher — Clear, warm classroom explanation</option>
                <option value="warm_storyteller">Warm Storyteller — Gentle, expressive narrative pace</option>
                <option value="energetic_coach">Energetic Coach — Upbeat, motivating study coach</option>
                <option value="calm_mentor">Calm Mentor — Steady, deep academic mentor</option>
                <option value="bridgie_guide">Bridgie Playful Guide — Cheerful, kid-friendly companion</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ======================== 1. COMPOSE TAB ======================== */}
      {subTab === 'compose' && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#BEC8CB]/70 shadow-2xs space-y-5">
          {/* TOP OF SECTION: Language Selection (Links Subjects & Topics below) */}
          <div className="p-4 rounded-2xl bg-[#DAE4E7]/45 border border-[#00535E]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="mlc-top-language-select" className="text-xs font-bold uppercase tracking-wider text-[#00535E] flex items-center gap-1.5">
                  <Globe2 className="w-4 h-4" />
                  <span>Step 1 · Select Learning / Explanation Language</span>
                </label>
                {quotaStatus && (
                  <div
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-bold ${
                      quotaStatus.exhausted
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : quotaStatus.remainingCount <= 2
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : 'bg-white border-[#00535E]/30 text-[#00535E]'
                    }`}
                    title={`Daily AI Lesson Composer quota resets automatically each day (${quotaStatus.quotaDate}). Base limit: ${quotaStatus.dailyLimit}${quotaStatus.bonusGranted > 0 ? ` + ${quotaStatus.bonusGranted} earned bonus` : ''}.`}
                  >
                    <span>
                      Daily Quota: {quotaStatus.usedCount} / {quotaStatus.totalAllowed} used
                    </span>
                    <span className="opacity-60">·</span>
                    <span>{quotaStatus.remainingCount} left</span>
                    <span className="hidden sm:inline text-[10px] font-semibold opacity-75">(Resets daily)</span>
                    {quotaStatus.exhausted && quotaStatus.canRecoverMore && (
                      <button
                        type="button"
                        onClick={() => setShowRecoveryPanel(true)}
                        className="ml-1 px-2 py-0.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold cursor-pointer"
                      >
                        Earn +{quotaStatus.recoveryBonus}
                      </button>
                    )}
                  </div>
                )}
              </div>
              <span className="text-[11px] font-semibold text-[#3F484A]">
                Subjects &amp; topics below link to this language
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {languages.map((l) => {
                const active = learningLanguage === l.code;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setLearningLanguage(l.code);
                      setResponseLanguage(l.code);
                      loadCatalogForLanguage(l.code);
                    }}
                    className={`px-3 py-2 min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00535E] text-white border-[#00535E] shadow-2xs'
                        : 'bg-white text-[#181C1D] border-[#BEC8CB] hover:bg-[#F1F4F5]'
                    }`}
                  >
                    {l.name} ({l.nativeName})
                  </button>
                );
              })}
            </div>

            <select
              id="mlc-top-language-select"
              value={learningLanguage}
              onChange={(e) => {
                const nextLang = e.target.value;
                setLearningLanguage(nextLang);
                setResponseLanguage(nextLang);
                loadCatalogForLanguage(nextLang);
              }}
              className="w-full sm:w-80 px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-white text-xs font-bold text-[#181C1D]"
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} ({l.nativeName}) {l.direction === 'rtl' ? '· RTL' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLearningMode('ai_generated')}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                learningMode === 'ai_generated'
                  ? 'border-[#00535E] bg-[#DAE4E7]/40'
                  : 'border-[#BEC8CB]/70 bg-[#F7FAFA] hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm text-[#181C1D]">
                <Sparkles className="w-4 h-4 text-[#00535E]" />
                <span>Mode A: Generate New Lesson with AI</span>
              </div>
              <p className="text-xs text-[#3F484A] mt-1">
                Pick or add any subject, topic &amp; difficulty — AI composes a full structured lesson in your selected language.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setLearningMode('existing_material')}
              className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                learningMode === 'existing_material'
                  ? 'border-[#00535E] bg-[#DAE4E7]/40'
                  : 'border-[#BEC8CB]/70 bg-[#F7FAFA] hover:bg-white'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm text-[#181C1D]">
                <FileText className="w-4 h-4 text-[#00535E]" />
                <span>Mode B: Learn from Existing Material</span>
              </div>
              <p className="text-xs text-[#3F484A] mt-1">
                Paste lesson text or upload a supported document — your original source is preserved alongside the lesson.
              </p>
            </button>
          </div>

          {/* User-Expandable Subject, Topic & Difficulty (Linked to Selected Language) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#3F484A] block">
                A. Select Subject ({learningLanguage.toUpperCase()} List)
              </label>
              <select
                value={subject}
                onChange={(e) => {
                  const nextSubj = e.target.value;
                  setSubject(nextSubj);
                  setNewSubjectInput('');
                  const first = suggestedTopics[nextSubj]?.[0] || '';
                  setTopic(first);
                  setCustomTopic('');
                  setTopicAnalysis(null);
                  setSelectedFocusOptionId(null);
                }}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D]"
              >
                {subjectsList.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="text"
                value={newSubjectInput}
                onChange={(e) => setNewSubjectInput(e.target.value)}
                placeholder="Or type a new Subject to add to this language list..."
                className="w-full px-3 py-2 min-h-[40px] rounded-xl border border-[#BEC8CB] bg-white text-xs text-[#181C1D]"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#3F484A] block">
                B. Select Topic ({subjectTopics.length} in {learningLanguage.toUpperCase()} List)
              </label>
              <select
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  setCustomTopic('');
                  setTopicAnalysis(null);
                  setSelectedFocusOptionId(null);
                }}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D]"
              >
                {subjectTopics.length > 0 ? (
                  subjectTopics.map((tp) => (
                    <option key={tp} value={tp}>{tp}</option>
                  ))
                ) : (
                  <option value="">No saved topics yet — enter a new topic below</option>
                )}
              </select>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => {
                    setCustomTopic(e.target.value);
                    setTopicAnalysis(null);
                    setSelectedFocusOptionId(null);
                  }}
                  placeholder="Enter new topic (saved to list for this language)..."
                  className="flex-1 px-3 py-2 min-h-[40px] rounded-xl border border-[#BEC8CB] bg-white text-xs text-[#181C1D]"
                />
                <button
                  type="button"
                  disabled={addingToCatalog || (!customTopic.trim() && !newSubjectInput.trim())}
                  onClick={() => handleAddSubjectOrTopicToCatalog(newSubjectInput.trim() || subject, customTopic.trim() || topic)}
                  className="px-3 py-2 min-h-[40px] rounded-xl bg-[#DAE4E7] hover:bg-[#BEC8CB] disabled:opacity-50 text-[#00535E] text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  title="Save this Subject & Topic permanently to the selected language list"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-[#3F484A] block">C. Learning Difficulty</label>
              <select
                value={difficulty}
                disabled={userRole === 'student' && settings?.studentsCanChangeDifficulty === false}
                onChange={(e) => setDifficulty(e.target.value as MlcDifficulty)}
                className="w-full sm:w-72 px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D] disabled:opacity-60"
              >
                {(['Beginner', 'Basic', 'Intermediate', 'Advanced'] as MlcDifficulty[]).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Mode B: Existing Material Input */}
          {learningMode === 'existing_material' && (
            <div className="p-4 rounded-2xl bg-[#F7FAFA] border border-[#BEC8CB]/70 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#3F484A] block mb-1">Source Title</label>
                  <input
                    type="text"
                    value={sourceTitle}
                    onChange={(e) => setSourceTitle(e.target.value)}
                    placeholder="e.g., Grade 5 Science Chapter 3 Notes"
                    className="w-full px-3 py-2 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#3F484A] block mb-1">Original Content Language</label>
                  <select
                    value={sourceLanguage}
                    onChange={(e) => setSourceLanguage(e.target.value)}
                    className="w-full px-3 py-2 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-white text-xs font-bold"
                  >
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#3F484A] block mb-1">
                  Paste Existing Lesson Material (Preserved Separately)
                </label>
                <textarea
                  rows={4}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Paste textbook notes, class handouts, or an existing lesson here..."
                  className="w-full p-3 rounded-xl border border-[#BEC8CB] bg-white text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl bg-white border border-[#BEC8CB] text-xs font-bold text-[#00535E] hover:bg-[#DAE4E7]/50 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{attachment ? `${attachment.fileName} (${attachment.sizeKb} KB)` : 'Upload Document (PDF / DOCX / TXT)'}</span>
                  <input
                    type="file"
                    accept=".txt,.md,.pdf,.doc,.docx"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                <span className="text-[11px] text-[#3F484A]">
                  Maximum file size: {settings?.maxAttachmentMb || 5} MB.
                </span>
              </div>
            </div>
          )}

          {/* Quota Exhausted -> Age-Appropriate Quiz / Practice Recovery Panel */}
          {(quotaStatus?.exhausted || showRecoveryPanel) && quotaStatus && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/80 border-2 border-amber-300 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {quotaStatus.exhausted
                        ? `Daily Quota Reached (${quotaStatus.usedCount}/${quotaStatus.totalAllowed})`
                        : `Earn Bonus Lesson Quota (${quotaStatus.remainingCount} left today)`}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 mt-1">
                    {quotaStatus.canRecoverMore
                      ? `Complete an age-appropriate Quiz or Guided Practice (pass at ≥ ${quotaStatus.recoveryMinPassPercent}%) to unlock +${quotaStatus.recoveryBonus} extra AI Lesson generations today. Tries used today: ${quotaStatus.recoveryTriesToday}/${quotaStatus.recoveryMaxDailyTries} · Claims earned: ${quotaStatus.recoveryClaimsToday}/${quotaStatus.recoveryMaxDailyClaims}. Every attempt generates brand-new questions. Quota resets automatically every day.`
                      : `You have reached today's recovery limit (${quotaStatus.recoveryTriesToday}/${quotaStatus.recoveryMaxDailyTries} tries · ${quotaStatus.recoveryClaimsToday}/${quotaStatus.recoveryMaxDailyClaims} claims). Your daily quota of ${quotaStatus.dailyLimit} lessons resets automatically tomorrow.`}
                  </p>
                </div>
                {!quotaStatus.exhausted && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowRecoveryPanel(false);
                      setRecoveryChallenge(null);
                      setRecoveryResult(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 text-[11px] font-bold cursor-pointer"
                  >
                    Close
                  </button>
                )}
              </div>

              {quotaStatus.canRecoverMore && !recoveryChallenge && (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={loadingRecovery}
                    onClick={() => handleStartRecoveryChallenge('quiz')}
                    className="px-4 py-2.5 rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {loadingRecovery ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    <span>Take Age-Matched Quiz (+{quotaStatus.recoveryBonus} Quota)</span>
                  </button>
                  <button
                    type="button"
                    disabled={loadingRecovery}
                    onClick={() => handleStartRecoveryChallenge('practice')}
                    className="px-4 py-2.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-400 text-amber-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4 text-amber-700" />
                    <span>Complete Guided Practice (+{quotaStatus.recoveryBonus} Quota)</span>
                  </button>
                </div>
              )}

              {recoveryChallenge && (
                <div className="bg-white rounded-2xl p-4 border border-amber-200 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <h4 className="text-sm font-black text-[#00535E]">{recoveryChallenge.title}</h4>
                      <p className="text-[11px] text-slate-600">
                        Score ≥ {recoveryChallenge.passingPercent}% to earn +{recoveryChallenge.bonusQuota} extra AI Lesson generations today.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRecoveryChallenge(null);
                        setRecoveryResult(null);
                      }}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="space-y-3">
                    {recoveryChallenge.questions.map((q, idx) => {
                      const rev = recoveryResult?.review.find((r) => r.id === q.id);
                      return (
                        <div key={q.id} className="p-3 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB]/70 space-y-2">
                          <div className="text-xs font-bold text-[#181C1D]">
                            {idx + 1}. {q.question}
                          </div>
                          {q.hint && !recoveryResult && (
                            <div className="text-[11px] text-[#00535E] bg-[#DAE4E7]/50 px-2.5 py-1 rounded-lg">
                              Hint: {q.hint}
                            </div>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {q.options.map((opt) => {
                              const picked = recoveryAnswers[q.id] === opt;
                              const isCorrectOpt = rev && rev.correctAnswer === opt;
                              const isWrongPicked = rev && picked && !rev.correct;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={Boolean(recoveryResult)}
                                  onClick={() => setRecoveryAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                  className={`text-left px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                                    isCorrectOpt
                                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                                      : isWrongPicked
                                        ? 'bg-rose-50 border-rose-400 text-rose-900'
                                        : picked
                                          ? 'bg-[#00535E] border-[#00535E] text-white'
                                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {rev && (
                            <div className={`text-[11px] font-semibold ${rev.correct ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {rev.correct ? '✓ Correct — ' : `✗ Correct answer: ${rev.correctAnswer} — `}
                              {rev.explanation}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {recoveryResult ? (
                    <div
                      className={`p-3 rounded-xl border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                        recoveryResult.passed
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-rose-50 border-rose-300 text-rose-900'
                      }`}
                    >
                      <span>{recoveryResult.message}</span>
                      {recoveryResult.passed ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShowRecoveryPanel(false);
                            setRecoveryChallenge(null);
                            setRecoveryResult(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Continue to Lesson Composer
                        </button>
                      ) : quotaStatus.canRecoverMore ? (
                        <button
                          type="button"
                          onClick={() => handleStartRecoveryChallenge(recoveryChallenge.mode)}
                          className="px-3 py-1.5 rounded-lg bg-[#00535E] text-white text-xs font-bold cursor-pointer"
                        >
                          Try Brand-New Set ({quotaStatus.remainingRecoveryTries} {quotaStatus.remainingRecoveryTries === 1 ? 'try' : 'tries'} left)
                        </button>
                      ) : (
                        <span className="text-[11px] font-bold text-rose-800">
                          Max daily tries reached ({quotaStatus.recoveryMaxDailyTries}/{quotaStatus.recoveryMaxDailyTries}) · Resets tomorrow
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={submittingRecovery}
                        onClick={handleSubmitRecoveryChallenge}
                        className="px-5 py-2.5 rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        {submittingRecovery ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        <span>Submit &amp; Claim +{recoveryChallenge.bonusQuota} Quota</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bottom Row: Topic Context & Focus Assistant (left empty area) + Generate My Lesson button (right) */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-end justify-between gap-4 pt-2 border-t border-[#BEC8CB]/40">
            {/* Left side: Topic Context / Clarification Assistant beside Generate My Lesson */}
            <div className="flex-1 space-y-2.5">
              {topicAnalysis && !topicAnalysis.isWellDefined ? (
                <div className="p-3.5 rounded-2xl bg-amber-50/90 border-2 border-amber-300 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>Clarify Topic Context Before Generating (Saves Your Daily Quota)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleComposeLesson(undefined, true)}
                      disabled={generating}
                      className="text-[11px] font-bold text-[#00535E] underline hover:text-[#0F6D7A] shrink-0 cursor-pointer"
                    >
                      Generate broad overview anyway
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-900/90 leading-relaxed">{topicAnalysis.reason}</p>

                  {/* Suggested Focused Topic Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {topicAnalysis.suggestedOptions.map((opt) => {
                      const active = selectedFocusOptionId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            setSelectedFocusOptionId(opt.id);
                            setFocusContext(opt.focusContext);
                          }}
                          className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                            active
                              ? 'bg-[#00535E] border-[#00535E] text-white shadow-xs'
                              : 'bg-white border-amber-200 hover:border-[#00535E] text-[#181C1D]'
                          }`}
                        >
                          <div className="text-xs font-bold flex items-center justify-between gap-1">
                            <span>{opt.label}</span>
                            {active && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                          </div>
                          <div className={`text-[10px] mt-0.5 ${active ? 'text-white/85' : 'text-slate-600'}`}>
                            {opt.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-amber-950 mb-1">
                      Or Enter Your Own Specific Context / Learning Goal:
                    </label>
                    <input
                      type="text"
                      value={focusContext}
                      onChange={(e) => {
                        setFocusContext(e.target.value);
                        setSelectedFocusOptionId(null);
                      }}
                      placeholder="e.g., Focus on Mars rovers and how rockets escape gravity for Grade 5..."
                      className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs text-[#181C1D]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#3F484A] block">
                    D. Specific Focus / Context <span className="font-normal text-slate-500">(Optional — helps AI generate exact context on first try)</span>
                  </label>
                  <input
                    type="text"
                    value={focusContext}
                    onChange={(e) => setFocusContext(e.target.value)}
                    placeholder="e.g., Focus on real-world examples, key formulas, or a specific sub-topic..."
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] focus:bg-white text-xs text-[#181C1D]"
                  />
                </div>
              )}
            </div>

            {/* Right side: Generate My Lesson CTA */}
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <button
                type="button"
                disabled={generating || analyzingTopic || Boolean(quotaStatus?.exhausted)}
                onClick={() => handleComposeLesson()}
                className="w-full lg:w-auto px-6 py-3 min-h-[48px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                {generating || analyzingTopic ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {analyzingTopic
                    ? 'Analyzing Topic Context...'
                    : generating
                      ? 'Composing & Saving Lesson...'
                      : quotaStatus?.exhausted
                        ? 'Daily Quota Reached'
                        : focusContext.trim().length >= 12
                          ? 'Confirm & Generate Focused Lesson'
                          : 'Generate My Lesson'}
                </span>
              </button>
              {topicAnalysis && !topicAnalysis.isWellDefined && focusContext.trim().length >= 12 && (
                <span className="text-[10px] font-bold text-emerald-700">
                  ✓ Context selected — ready to generate!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Additional Independent Mathematics Question Solver & Interactive Simulation (Only when Mathematics is selected) */}
      {subTab === 'compose' && subject.toLowerCase().includes('math') && (
        <MathQuestionSolverSection
          language={learningLanguage}
          lessonId={activeLesson?.id}
          authHeaders={authHeaders()}
        />
      )}

      {/* ======================== 2. ACTIVE LESSON READER & TUTOR ======================== */}
      {subTab === 'reader' && (
        !activeLesson || !activeLesson.activeVersion ? (
          <div className="bg-white rounded-2xl p-8 border border-[#BEC8CB]/70 text-center space-y-2">
            <BookOpen className="w-8 h-8 text-[#6F797B] mx-auto" />
            <p className="text-sm font-bold text-[#181C1D]">No lesson open yet</p>
            <p className="text-xs text-[#3F484A]">Compose a new lesson or open one from your Saved Library.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Lesson Control Bar: Language Version Switcher + Bilingual Toggle + Teacher Approval */}
            <div className="bg-white rounded-2xl p-4 border border-[#BEC8CB]/70 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#3F484A] flex items-center gap-1">
                  <Globe2 className="w-4 h-4 text-[#00535E]" />
                  Language Version:
                </span>
                {languages.map((l) => {
                  const isCurrent = activeLangCode === l.code;
                  const isSaved = activeLesson.availableLanguages.includes(l.code);
                  return (
                    <button
                      key={l.code}
                      type="button"
                      disabled={switchingLang}
                      onClick={() => handleSwitchLessonLanguage(l.code)}
                      className={`px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#00535E] text-white border-[#00535E]'
                          : isSaved
                            ? 'bg-[#D2F4E8]/70 text-[#064030] border-[#0D7A5F]/30 hover:bg-[#D2F4E8]'
                            : 'bg-[#F7FAFA] text-[#3F484A] border-[#BEC8CB] hover:bg-[#ECEEEF]'
                      }`}
                      title={isSaved ? 'Saved version — opens instantly' : 'Generate & save new language version'}
                    >
                      {l.nativeName} {isSaved ? '✓' : '+'}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {settings?.bilingualModeEnabled && (
                  <button
                    type="button"
                    onClick={() => setBilingualMode(!bilingualMode)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border cursor-pointer ${
                      bilingualMode
                        ? 'bg-[#FEF3C7] text-[#78350F] border-[#B45309]/40'
                        : 'bg-white text-[#3F484A] border-[#BEC8CB]'
                    }`}
                  >
                    {bilingualMode ? 'Bilingual Mode: ON' : 'Bilingual Mode: OFF'}
                  </button>
                )}

                {(!simSettings || simSettings.enabled) && (
                  <button
                    type="button"
                    onClick={() => setSimPanelOpen((o) => !o)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                      simPanelOpen
                        ? 'bg-[#00535E] text-white border-[#00535E]'
                        : 'bg-gradient-to-r from-[#0284C7] to-[#0D9488] text-white border-transparent hover:opacity-95'
                    }`}
                    title="Convert this saved lesson into an animated interactive educational simulation"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>
                      {savedSimulations.length > 0
                        ? `Educational Simulation (${savedSimulations.length})`
                        : 'Generate Simulation'}
                    </span>
                  </button>
                )}

                {['teacher', 'admin'].includes(userRole) && (
                  <button
                    type="button"
                    onClick={() => handleTeacherPublish(true)}
                    className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#0D7A5F] hover:bg-[#0D7A5F]/90 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Approve &amp; Publish to Shared Library</span>
                  </button>
                )}
              </div>
            </div>

            {/* ======================== EDUCATIONAL SIMULATION STUDIO ======================== */}
            {simPanelOpen && (!simSettings || simSettings.enabled) && (
              <section className="bg-white rounded-2xl p-4 sm:p-5 border-2 border-[#0D9488]/30 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#00535E] flex items-center gap-2">
                      <Film className="w-5 h-5 text-[#0D9488]" />
                      <span>Educational Simulation Studio</span>
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Interactive animated demonstration generated from your saved lesson ({activeLesson.subject} · {activeLesson.topic}).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSimPanelOpen(false)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-lg border border-slate-200"
                  >
                    Hide Studio
                  </button>
                </div>

                {/* Simulation Generator Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Visual Mode (Admin Controlled)
                    </label>
                    <div className="flex items-center gap-1.5">
                      {simDimensions
                        .filter((d) => d.enabled)
                        .map((dim) => (
                          <button
                            key={dim.id}
                            type="button"
                            onClick={() => setSimDimension(dim.id)}
                            title={dim.description}
                            className={`flex-1 py-2 px-2 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                              simDimension === dim.id
                                ? 'bg-[#00535E] text-white border-[#00535E] shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {dim.badge}
                          </button>
                        ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Simulation Style
                    </label>
                    <select
                      value={simStyle}
                      onChange={(e) => setSimStyle(e.target.value as SimulationStyleId)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    >
                      {(simStyles.length > 0
                        ? simStyles.filter((s) => s.enabled)
                        : [
                            { id: 'animated_demo' as SimulationStyleId, label: 'Animated Concept Demonstration', enabled: true },
                            { id: 'math_visualization' as SimulationStyleId, label: 'Mathematics Visual Proof', enabled: true },
                            { id: 'scientific_demo' as SimulationStyleId, label: 'Scientific Process Simulation', enabled: true },
                            { id: 'step_by_step_visual' as SimulationStyleId, label: 'Step-by-Step Visual Breakdown', enabled: true }
                          ]
                      ).map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Simulation Language
                    </label>
                    <select
                      value={simLang}
                      onChange={(e) => setSimLang(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    >
                      {languages.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.name} ({l.nativeName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col justify-center gap-1.5 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={simNarration}
                        onChange={(e) => setSimNarration(e.target.checked)}
                        className="accent-teal-600"
                      />
                      Voice Narration (Browser TTS)
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={simSubtitles}
                        onChange={(e) => setSimSubtitles(e.target.checked)}
                        className="accent-teal-600"
                      />
                      Synchronized Subtitles
                    </label>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={generatingSim}
                      onClick={handleGenerateSimulation}
                      className="w-full py-2.5 px-3 rounded-xl bg-[#00535E] hover:bg-[#00424B] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {generatingSim ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Directing Simulation...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Generate Simulation</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {simError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{simError}</span>
                  </div>
                )}

                {/* Saved Simulations Selector */}
                {savedSimulations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600">Saved Simulations:</span>
                    {savedSimulations.map((sim, idx) => (
                      <button
                        key={sim.id}
                        type="button"
                        onClick={() => setActiveSimulation(sim)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                          activeSimulation?.id === sim.id
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        #{savedSimulations.length - idx} · {(sim.dimensionMode || '2.5d').toUpperCase()} · {sim.language.toUpperCase()} · {sim.simulationStyle.replace(/_/g, ' ')}
                      </button>
                    ))}
                  </div>
                )}

                {/* Interactive Simulation Player */}
                {activeSimulation ? (
                  <LessonSimulationPlayer
                    simulation={activeSimulation}
                    mp4ExportEnabled={simSettings?.mp4ExportEnabled !== false}
                    assessmentsEnabled={simSettings?.assessmentsEnabled !== false}
                    maxDurationMinutes={simSettings?.maxDurationMinutes ?? 3}
                    enabledDimensions={simDimensions.filter((d) => d.enabled).map((d) => d.id)}
                    authHeaders={authHeaders()}
                    onOutputRecorded={(out) => {
                      setActiveSimulation((prev) =>
                        prev ? { ...prev, outputs: [out, ...(prev.outputs || [])] } : prev
                      );
                    }}
                  />
                ) : (
                  <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-600">
                    Click <strong>Generate Simulation</strong> above to create an interactive visual demonstration from this saved lesson.
                  </div>
                )}
              </section>
            )}

            {/* ======================== INTERACTIVE MATHEMATICS ENGINE STUDIO ======================== */}
            {activeLesson.subject.toLowerCase().includes('math') && (
              <MathLessonStudioPanel
                lessonId={activeLesson.id}
                lessonVersion={activeLesson.activeVersion.versionNumber}
                topicName={activeLesson.topic}
                language={activeLangCode}
                ageCohort={ageCohort}
                authHeaders={authHeaders()}
              />
            )}

            {/* Structured Lesson Content (Scoped RTL for Urdu/Arabic) */}
            <article
              dir={isRtl ? 'rtl' : 'ltr'}
              className={`bg-white rounded-2xl p-5 sm:p-7 border border-[#BEC8CB]/70 shadow-2xs space-y-5 ${rtlClass}`}
            >
              <div className="border-b border-[#BEC8CB]/50 pb-4 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold" dir="ltr">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#DAE4E7] text-[#00535E]">{activeLesson.subject}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#78350F]">{activeLesson.difficulty}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#D2F4E8] text-[#064030]">
                    Status: {activeLesson.status.replace('_', ' ')} · v{activeLesson.activeVersion.versionNumber}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F1F4F5] text-[#3F484A]">
                    AI-Generated Practice Material
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#181C1D]">
                  {activeLesson.activeVersion.content.title}
                </h2>
                <p className="text-sm text-[#3F484A]">{activeLesson.activeVersion.content.introduction}</p>
              </div>

              {bilingualMode && activeLesson.activeVersion.content.bilingualSummary && (
                <div dir="ltr" className="p-4 rounded-xl bg-[#FEF3C7]/40 border border-[#B45309]/30 space-y-1.5 text-left">
                  <p className="text-xs font-bold text-[#78350F] uppercase">Bilingual Companion (English)</p>
                  <p className="text-xs text-[#181C1D]">{activeLesson.activeVersion.content.bilingualSummary.englishIntro}</p>
                  <ul className="list-disc pl-5 text-xs text-[#3F484A] space-y-0.5">
                    {activeLesson.activeVersion.content.bilingualSummary.englishMainPoints.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeLesson.originalMaterial && (
                <div dir="ltr" className="p-4 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB] space-y-1 text-left">
                  <p className="text-xs font-bold text-[#00535E]">
                    Preserved Original Source Material (v{activeLesson.originalMaterial.contentVersion})
                    {activeLesson.originalMaterial.attachmentFileName ? ` · 📎 ${activeLesson.originalMaterial.attachmentFileName}` : ''}
                  </p>
                  <p className="text-xs text-[#3F484A] whitespace-pre-wrap max-h-36 overflow-y-auto">
                    {activeLesson.originalMaterial.originalText}
                  </p>
                </div>
              )}

              <section className="space-y-2">
                <h3 className="text-base font-bold text-[#00535E]">Learning Objectives</h3>
                <ul className="list-disc px-5 space-y-1 text-sm text-[#181C1D]">
                  {activeLesson.activeVersion.content.learningObjectives.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-[#00535E]">Detailed Explanation</h3>
                <p className="text-sm text-[#181C1D] whitespace-pre-wrap">
                  {activeLesson.activeVersion.content.mainExplanation}
                </p>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-[#00535E]">Step-by-Step Learning</h3>
                <ol className="list-decimal px-5 space-y-1.5 text-sm text-[#181C1D]">
                  {activeLesson.activeVersion.content.stepByStepExplanation.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-[#00535E]">Practical Examples</h3>
                <div className="space-y-2">
                  {activeLesson.activeVersion.content.practicalExamples.map((ex, i) => (
                    <div key={i} className="p-3 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB]/60 text-sm text-[#181C1D]">
                      {ex}
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-2">
                <h3 className="text-base font-bold text-[#00535E]">Important Vocabulary</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeLesson.activeVersion.content.importantVocabulary.map((v, i) => (
                    <div key={i} className="p-3 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB]/60 space-y-0.5">
                      <p className="text-sm font-bold text-[#00535E]">
                        {v.term}{' '}
                        {bilingualMode && v.englishGloss && v.englishGloss !== v.term && (
                          <span className="text-xs font-normal text-[#3F484A]">({v.englishGloss})</span>
                        )}
                      </p>
                      <p className="text-xs text-[#3F484A]">{v.meaning}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="p-4 rounded-xl bg-[#DAE4E7]/40 border border-[#00535E]/20 space-y-1.5">
                <h3 className="text-sm font-bold text-[#00535E]">Lesson Summary</h3>
                <p className="text-sm text-[#181C1D]">{activeLesson.activeVersion.content.summary}</p>
              </section>

              {/* Practice Questions (On-Demand Generation) */}
              <section className="space-y-3 pt-2 border-t border-[#BEC8CB]/50">
                <div dir="ltr" className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#00535E]">Practice Questions &amp; Explanations</h3>
                  {activeLesson.activeVersion.content.practiceQuestions.length === 0 && (
                    <button
                      type="button"
                      disabled={generatingPractice}
                      onClick={handleGeneratePracticeQuestions}
                      className="px-4 py-2.5 min-h-[42px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                    >
                      {generatingPractice ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Generating Practice Questions...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Generate Practice Questions &amp; Explanations</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {activeLesson.activeVersion.content.practiceQuestions.length === 0 ? (
                  <div dir="ltr" className="p-4 rounded-xl bg-[#F7FAFA] border border-dashed border-[#BEC8CB] text-xs text-[#3F484A] flex flex-wrap items-center justify-between gap-3">
                    <span>
                      Lesson generated up to <strong>Lesson Summary</strong>. Ready to test your understanding? Click{' '}
                      <strong>Generate Practice Questions &amp; Explanations</strong> to create unique practice questions in this language.
                    </span>
                  </div>
                ) : (
                  <>
                    {activeLesson.activeVersion.content.practiceQuestions.map((q, idx) => {
                      const chosen = selectedAnswers[q.id];
                      const isCorrect = chosen === q.correctAnswer;
                      return (
                        <div key={q.id} className="p-4 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB]/70 space-y-2.5">
                          <p className="text-sm font-bold text-[#181C1D]">
                            {idx + 1}. {q.question}
                          </p>
                          <div className="space-y-1.5">
                            {q.options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() => {
                                  if (quizSubmitted) return;
                                  setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt }));
                                }}
                                className={`w-full p-2.5 min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                                  isRtl ? 'text-right' : 'text-left'
                                } ${
                                  quizSubmitted ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'
                                } ${
                                  chosen === opt
                                    ? 'bg-[#00535E] text-white border-[#00535E]'
                                    : 'bg-white text-[#181C1D] border-[#BEC8CB] hover:bg-[#ECEEEF]'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                          {quizSubmitted && (
                            <div
                              className={`p-3 rounded-xl text-xs font-semibold ${
                                isCorrect ? 'bg-[#D2F4E8] text-[#064030]' : 'bg-[#FFDAD6] text-[#93000A]'
                              }`}
                            >
                              <p>{isCorrect ? '✓ Correct!' : `✗ Correct Answer: ${q.correctAnswer}`}</p>
                              <p className="mt-1 font-normal">{q.explanation}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div dir="ltr" className="flex flex-wrap items-center justify-between gap-2">
                      {quizSubmitted ? (
                        <div className="ml-auto px-4 py-2.5 rounded-xl bg-[#D2F4E8] border border-[#0D7A5F]/30 text-[#064030] text-xs font-bold flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Practice Submitted &amp; Locked (Answers Cannot Be Modified)</span>
                        </div>
                      ) : (
                        <>
                          <span className="text-xs font-semibold text-[#3F484A]">
                            Selected:{' '}
                            <strong>
                              {activeLesson.activeVersion.content.practiceQuestions.filter((q) => Boolean(selectedAnswers[q.id])).length} /{' '}
                              {activeLesson.activeVersion.content.practiceQuestions.length}
                            </strong>{' '}
                            (all questions required before saving)
                          </span>
                          <button
                            type="button"
                            disabled={savingProgress}
                            onClick={handleSubmitPractice}
                            className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{savingProgress ? 'Saving Progress...' : 'Check Answers & Save Progress'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </section>

              {activeLesson.activeVersion.content.sourceAttributionNote && (
                <p className="text-[11px] text-[#6F797B] italic pt-2 border-t border-[#BEC8CB]/40">
                  {activeLesson.activeVersion.content.sourceAttributionNote}
                </p>
              )}
            </article>

            {/* Ask AI About This Lesson (Multilingual AI Tutor with Independent Response Language) */}
            <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-[#00535E]" />
                  <div>
                    <h3 className="stitch-headline text-base font-bold text-[#181C1D]">Ask AI About This Lesson</h3>
                    <p className="text-[11px] text-[#3F484A]">
                      Ask in any language and switch the Response Language anytime without regenerating the lesson.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-[#3F484A]">Response Language:</label>
                  <select
                    value={responseLanguage}
                    onChange={(e) => setResponseLanguage(e.target.value)}
                    className="px-2.5 py-1.5 min-h-[38px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold"
                  >
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>{l.name} ({l.nativeName})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {interactions.map((item) => {
                  const ansRtl = item.responseLanguage === 'ur' || item.responseLanguage === 'ar';
                  return (
                    <div key={item.id} className="space-y-1.5">
                      <div className="p-3 rounded-xl bg-[#DAE4E7]/50 text-xs text-[#181C1D]">
                        <span className="font-bold text-[#00535E]">You: </span>
                        {item.question}
                      </div>
                      <div
                        dir={ansRtl ? 'rtl' : 'ltr'}
                        className={`p-3 rounded-xl bg-[#F7FAFA] border border-[#BEC8CB]/60 text-xs text-[#181C1D] ${
                          item.responseLanguage === 'ur' ? 'mlc-rtl-ur' : item.responseLanguage === 'ar' ? 'mlc-rtl-ar' : ''
                        }`}
                      >
                        <span className="font-bold text-[#0D7A5F]">AI Tutor ({item.responseLanguage.toUpperCase()}): </span>
                        {item.response}
                      </div>
                    </div>
                  );
                })}
                {interactions.length === 0 && (
                  <p className="text-xs text-[#6F797B] italic">
                    Ask a question about this lesson — e.g., "Explain with another example" or "آسان مثال دیں".
                  </p>
                )}
              </div>

              <form onSubmit={handleAskTutor} className="flex gap-2">
                <input
                  type="text"
                  value={tutorQuestion}
                  onChange={(e) => setTutorQuestion(e.target.value)}
                  placeholder="Ask a follow-up question in English, Urdu, Arabic, or any enabled language..."
                  className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs"
                />
                <button
                  type="submit"
                  disabled={askingTutor || !tutorQuestion.trim()}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {askingTutor ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Ask</span>
                </button>
              </form>
            </div>
          </div>
        )
      )}

      {/* ======================== 3. PERMANENT MYSQL LIBRARY ======================== */}
      {subTab === 'library' && (
        <div className="bg-white rounded-2xl p-5 border border-[#BEC8CB]/70 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLibraryScope('mine')}
                className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                  libraryScope === 'mine' ? 'bg-[#00535E] text-white' : 'bg-[#F1F4F5] text-[#3F484A]'
                }`}
              >
                My Saved Library ({myLibrary.length})
              </button>
              {settings?.sharedLibraryEnabled !== false && (
                <button
                  type="button"
                  onClick={() => setLibraryScope('shared')}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                    libraryScope === 'shared' ? 'bg-[#00535E] text-white' : 'bg-[#F1F4F5] text-[#3F484A]'
                  }`}
                >
                  Approved Shared Library ({sharedLibrary.length})
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => loadMetaAndLibrary()}
              className="px-3 py-2 min-h-[40px] rounded-xl bg-[#F7FAFA] border border-[#BEC8CB] text-xs font-bold text-[#00535E] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Library</span>
            </button>
          </div>

          {visibleLibrary.length === 0 ? (
            <p className="text-xs text-[#3F484A] py-6 text-center">
              No saved lessons in this library yet. Compose a lesson to add it to your Learning Library.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleLibrary.map((l) => (
                <div
                  key={l.id}
                  className="p-4 rounded-2xl bg-[#F7FAFA] border border-[#BEC8CB]/70 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-[#00535E]">{l.subject} · {l.difficulty}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[#BEC8CB] text-[#3F484A]">
                        {l.status.replace('_', ' ')}
                      </span>
                    </div>
                    <h4 className="stitch-headline text-sm font-bold text-[#181C1D]">{l.title}</h4>
                    <p className="text-[11px] text-[#3F484A]">
                      Languages saved: {l.availableLanguages.map((c) => c.toUpperCase()).join(', ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenSavedLesson(l.id)}
                    className="w-full py-2 min-h-[40px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-xs font-bold cursor-pointer"
                  >
                    Open Saved Lesson (No AI Regeneration)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
