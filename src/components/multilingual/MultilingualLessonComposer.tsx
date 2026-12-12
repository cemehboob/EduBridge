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
  AlertCircle
} from 'lucide-react';
import type {
  MlcDifficulty,
  MlcGlobalSettings,
  MlcInteractionRecord,
  MlcLanguageConfig,
  MlcLearningMode,
  MlcLessonRecord
} from '../../types/multilingualLessons';
import { sound } from '../../utils/audio';

interface MultilingualLessonComposerProps {
  userId: string;
  userRole: string;
  ageCohort?: string;
}

export const MultilingualLessonComposer: React.FC<MultilingualLessonComposerProps> = ({
  userId,
  userRole,
  ageCohort = 'junior'
}) => {
  const [subTab, setSubTab] = useState<'compose' | 'reader' | 'library'>('compose');
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [settings, setSettings] = useState<MlcGlobalSettings | null>(null);
  const [languages, setLanguages] = useState<MlcLanguageConfig[]>([]);
  const [suggestedTopics, setSuggestedTopics] = useState<Record<string, string[]>>({});

  // Composer form state
  const [learningMode, setLearningMode] = useState<MlcLearningMode>('ai_generated');
  const [subject, setSubject] = useState('Science');
  const [topic, setTopic] = useState('Photosynthesis');
  const [customTopic, setCustomTopic] = useState('');
  const [sourceLanguage, setSourceLanguage] = useState('en');
  const [learningLanguage, setLearningLanguage] = useState('ur');
  const [responseLanguage, setResponseLanguage] = useState('ur');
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

  // AI Lesson Tutor state
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [askingTutor, setAskingTutor] = useState(false);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': userId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadMetaAndLibrary = async () => {
    setLoadingMeta(true);
    setErrorMsg(null);
    try {
      const [metaRes, mineRes, sharedRes] = await Promise.all([
        fetch('/api/multilingual-lessons/meta', { headers: authHeaders(), cache: 'no-store' }),
        fetch('/api/multilingual-lessons/library?scope=mine', { headers: authHeaders(), cache: 'no-store' }),
        fetch('/api/multilingual-lessons/library?scope=shared', { headers: authHeaders(), cache: 'no-store' })
      ]);
      const metaData = await metaRes.json().catch(() => ({}));
      const mineData = await mineRes.json().catch(() => ({}));
      const sharedData = await sharedRes.json().catch(() => ({}));

      if (metaData.success) {
        setSettings(metaData.settings);
        setLanguages(metaData.languages || []);
        setSuggestedTopics(metaData.suggestedTopics || {});
        if (metaData.languages?.length > 0 && !metaData.languages.some((l: MlcLanguageConfig) => l.code === learningLanguage)) {
          setLearningLanguage(metaData.languages[0].code);
          setResponseLanguage(metaData.languages[0].code);
        }
      }
      if (mineData.success) setMyLibrary(mineData.lessons || []);
      if (sharedData.success) setSharedLibrary(sharedData.lessons || []);
    } catch {
      setErrorMsg('Could not load Multilingual Lesson Composer configuration.');
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    loadMetaAndLibrary();
  }, [userId]);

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

  const handleComposeLesson = async (retryKey?: string) => {
    const chosenTopic = (customTopic.trim() || topic.trim());
    if (!subject || !chosenTopic) {
      setErrorMsg('Please select a subject and enter or choose a topic.');
      return;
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
          subject,
          topic: chosenTopic,
          learningMode,
          sourceLanguage,
          learningLanguage,
          difficulty,
          idempotencyKey,
          sourceTitle: sourceTitle.trim() || `${chosenTopic} Source`,
          sourceText: sourceText.trim(),
          sourceType: attachment ? 'uploaded_document' : 'pasted_text',
          attachment: attachment
            ? { fileName: attachment.fileName, mimeType: attachment.mimeType, base64Data: attachment.base64Data }
            : null
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.saved) {
        setErrorMsg(data.error || 'Lesson could not be saved to MySQL. You can safely retry without losing your inputs.');
        return;
      }
      sound.playSuccess();
      setActiveLesson(data.lesson);
      setInteractions([]);
      setSelectedAnswers({});
      setQuizSubmitted(false);
      setResponseLanguage(learningLanguage);
      setStatusBanner(
        data.reusedExisting
          ? 'Retrieved existing saved lesson from MySQL database (no duplicate created).'
          : 'Lesson generated via Free AI and permanently saved to MySQL database.'
      );
      setSubTab('reader');
      loadMetaAndLibrary();
    } catch {
      setErrorMsg('Network error while saving lesson to MySQL. Click Retry to try again safely.');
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
      setStatusBanner('Opened permanently saved lesson directly from MySQL database (0 AI tokens used).');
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
          ? `Switched to saved ${targetCode.toUpperCase()} version directly from MySQL (no regeneration).`
          : `Generated & saved new independent ${targetCode.toUpperCase()} version in MySQL — original language versions preserved.`
      );
    } finally {
      setSwitchingLang(false);
    }
  };

  const handleSubmitPractice = async () => {
    if (!activeLesson?.activeVersion) return;
    const qs = activeLesson.activeVersion.content.practiceQuestions;
    let correct = 0;
    let incorrect = 0;
    for (const q of qs) {
      if (selectedAnswers[q.id] === q.correctAnswer) correct += 1;
      else incorrect += 1;
    }
    setQuizSubmitted(true);
    setSavingProgress(true);
    try {
      await fetch(`/api/multilingual-lessons/${encodeURIComponent(activeLesson.id)}/progress`, {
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
      sound.playSuccess();
      setStatusBanner(`Progress saved permanently to MySQL (${correct}/${qs.length} correct).`);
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
            <span>AI Multilingual Lesson Composer · Free AI + Permanent MySQL Library</span>
          </div>
          <h2 className="stitch-headline text-xl font-bold text-[#181C1D]">
            Learn Any Subject in Your Preferred Language
          </h2>
          <p className="text-xs text-[#3F484A]">
            Generate structured lessons with examples, vocabulary, practice quizzes, bilingual view, and an interactive AI Tutor — saved permanently to MySQL.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[#F1F4F5] p-1 rounded-xl border border-[#BEC8CB]/60 shrink-0">
          {[
            { id: 'compose', label: 'Compose Lesson', icon: Sparkles },
            { id: 'reader', label: 'Active Lesson', icon: BookOpen },
            { id: 'library', label: `Library (${myLibrary.length})`, icon: Library }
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

      {/* ======================== 1. COMPOSE TAB ======================== */}
      {subTab === 'compose' && (
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#BEC8CB]/70 shadow-2xs space-y-5">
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
                Pick any subject, topic, language &amp; difficulty — Free AI composes a full 13-part lesson.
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
                Paste lesson text or upload a supported document — original source is preserved permanently in MySQL.
              </p>
            </button>
          </div>

          {/* Subject, Topic, Language & Difficulty */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#3F484A] block">A. Select Subject</label>
              <select
                value={subject}
                onChange={(e) => {
                  const nextSubj = e.target.value;
                  setSubject(nextSubj);
                  const first = suggestedTopics[nextSubj]?.[0] || '';
                  setTopic(first);
                  setCustomTopic('');
                }}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D]"
              >
                {(settings?.supportedSubjects || ['Science', 'Mathematics', 'English', 'Urdu', 'Arabic']).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#3F484A] block">B. Select Suggested Topic</label>
              <select
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  setCustomTopic('');
                }}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D]"
              >
                {subjectTopics.map((tp) => (
                  <option key={tp} value={tp}>{tp}</option>
                ))}
              </select>
            </div>

            {settings?.customTopicsAllowed !== false && (
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-bold text-[#3F484A] block">
                  Or Enter Custom Topic (Optional — overrides dropdown above)
                </label>
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  placeholder="e.g., Photosynthesis, Fractions, اسم فعل حرف, World War II..."
                  className="w-full px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs text-[#181C1D]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#3F484A] block">C. Learning / Explanation Language</label>
              <select
                value={learningLanguage}
                onChange={(e) => {
                  setLearningLanguage(e.target.value);
                  setResponseLanguage(e.target.value);
                }}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D]"
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name} ({l.nativeName}) {l.direction === 'rtl' ? '· RTL' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#3F484A] block">D. Learning Difficulty</label>
              <select
                value={difficulty}
                disabled={userRole === 'student' && settings?.studentsCanChangeDifficulty === false}
                onChange={(e) => setDifficulty(e.target.value as MlcDifficulty)}
                className="w-full px-3 py-2.5 min-h-[44px] rounded-xl border border-[#BEC8CB] bg-[#F7FAFA] text-xs font-bold text-[#181C1D] disabled:opacity-60"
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
                  Paste Existing Lesson Material (Preserved Separately in MySQL)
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
                  Stored permanently in MySQL (max {settings?.maxAttachmentMb || 5} MB).
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] font-semibold text-[#3F484A]">
              Uses Free AI models only · Saved permanently in EduBridge MySQL database.
            </span>
            <button
              type="button"
              disabled={generating}
              onClick={() => handleComposeLesson()}
              className="px-6 py-3 min-h-[48px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{generating ? 'Composing & Saving to MySQL...' : 'Generate My Lesson'}</span>
            </button>
          </div>
        </div>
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
                      title={isSaved ? 'Saved in MySQL — opens instantly' : 'Generate & save new independent language version'}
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

              {/* Practice Questions */}
              <section className="space-y-3 pt-2 border-t border-[#BEC8CB]/50">
                <h3 className="text-base font-bold text-[#00535E]">Practice Questions &amp; Explanations</h3>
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
                            onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`w-full p-2.5 min-h-[44px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                              isRtl ? 'text-right' : 'text-left'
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
                <div dir="ltr" className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingProgress}
                    onClick={handleSubmitPractice}
                    className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{savingProgress ? 'Saving Progress...' : 'Check Answers & Save Progress to MySQL'}</span>
                  </button>
                </div>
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
              onClick={loadMetaAndLibrary}
              className="px-3 py-2 min-h-[40px] rounded-xl bg-[#F7FAFA] border border-[#BEC8CB] text-xs font-bold text-[#00535E] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh from MySQL</span>
            </button>
          </div>

          {visibleLibrary.length === 0 ? (
            <p className="text-xs text-[#3F484A] py-6 text-center">
              No saved lessons in this library yet. Compose a lesson to store it permanently in MySQL.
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
