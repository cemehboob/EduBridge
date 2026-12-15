import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  Globe,
  HelpCircle,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sliders,
  AlertTriangle,
  Upload,
  Trash2,
  Layers
} from 'lucide-react';
import { AdminAiUstadTextbooksPanel } from './AdminAiUstadTextbooksPanel';
import { StorageService } from '../../services/storage';
import {
  chunkPagesIntoRagChunks,
  extractBookFileInBrowser,
  type GeneratedDraftChunk
} from '../../utils/aiUstadBookChunker';
import type {
  AiUstadAccessAuditEvent,
  AiUstadContentChunk,
  AiUstadSettings
} from '../../types/aiUstad';

const GRADE_LEVEL_OPTIONS = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10'
];

export const AdminAiUstadPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'overview' | 'textbooks_pages' | 'upload_book' | 'chunks' | 'questions' | 'rag_test' | 'access' | 'settings'>('overview');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [settings, setSettings] = useState<AiUstadSettings | null>(null);
  const [overview, setOverview] = useState<any>(null);

  // New Chunk form
  const [chunkTopicId, setChunkTopicId] = useState('top_c1_math_counting');
  const [chunkGrade, setChunkGrade] = useState('Grade 1');
  const [chunkBookRef, setChunkBookRef] = useState('');
  const [chunkLang, setChunkLang] = useState<'en' | 'ur'>('en');
  const [chunkTitle, setChunkTitle] = useState('');
  const [chunkBody, setChunkBody] = useState('');
  const [chunkPage, setChunkPage] = useState('');

  // New Question form
  const [qTopicId, setQTopicId] = useState('top_c1_math_counting');
  const [qType, setQType] = useState<'mcq' | 'true_false' | 'fill_blank' | 'short_answer'>('mcq');
  const [qLang, setQLang] = useState<'en' | 'ur'>('en');
  const [qText, setQText] = useState('');
  const [qOptionsRaw, setQOptionsRaw] = useState('');
  const [qAnswerKey, setQAnswerKey] = useState('');
  const [qExplanation, setQExplanation] = useState('');

  // RAG Tester
  const [ragQuery, setRagQuery] = useState('jama samjhao');
  const [ragLang, setRagLang] = useState<'en' | 'ur'>('en');
  const [ragResults, setRagResults] = useState<any[] | null>(null);
  const [ragMeta, setRagMeta] = useState<{ detectedRomanUrdu: boolean; normalizedQuery: string } | null>(null);

  // Full Book / Chapter Upload & Auto-Chunker state
  const [bookTopicId, setBookTopicId] = useState('');
  const [bookGrade, setBookGrade] = useState('Grade 1');
  const [bookReference, setBookReference] = useState('');
  const [bookLang, setBookLang] = useState<'en' | 'ur'>('en');
  const [bookChunkSize, setBookChunkSize] = useState(650);
  const [bookChunkOverlap, setBookChunkOverlap] = useState(80);
  const [bookStartPage, setBookStartPage] = useState('');
  const [bookEndPage, setBookEndPage] = useState('');
  const [bookAutoApprove, setBookAutoApprove] = useState(false);
  const [bookFileName, setBookFileName] = useState<string | null>(null);
  const [bookExtracting, setBookExtracting] = useState(false);
  const [bookProgressMsg, setBookProgressMsg] = useState<string | null>(null);
  const [bookScannedPages, setBookScannedPages] = useState<number[]>([]);
  const [draftChunks, setDraftChunks] = useState<GeneratedDraftChunk[]>([]);
  const [importingChunks, setImportingChunks] = useState(false);
  const [pendingGateCategories, setPendingGateCategories] = useState<Array<{ categoryKey: string; categoryLabel: string; status: string }>>([]);
  const extractAbortRef = useRef<AbortController | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Id': activeUser?.id || 'usr_admin_04'
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/ai-ustad/admin/overview', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'Failed to load AI Ustad Admin overview.');
        return;
      }
      setOverview(data);
      setSettings(data.settings || null);
    } catch {
      setError('Network error loading AI Ustad Admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const updateSetting = async (patch: Partial<AiUstadSettings>) => {
    setNotice(null);
    setError(null);
    const res = await fetch('/api/ai-ustad/admin/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(patch)
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setSettings(data.settings);
      setNotice('AI Ustad settings saved and audited.');
    } else {
      setError(data.error || 'Could not update settings.');
    }
  };

  const handleAddChunk = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const topics: any[] = overview?.curriculumTree?.topics || [];
    const top = topics.find((t) => t.id === chunkTopicId);
    const res = await fetch('/api/ai-ustad/admin/chunks', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        classId: top?.classId || 'cls_fed_1',
        subjectId: top?.subjectId || 'sub_math',
        chapterId: top?.chapterId || 'ch_c1_math_1',
        topicId: chunkTopicId,
        languageCode: chunkLang,
        chunkTitle,
        originalContent: chunkBody,
        sourcePage: chunkPage || 'Admin Entry',
        bookReference: chunkBookRef.trim() || undefined,
        gradeLevel: chunkGrade,
        approvalStatus: 'pending_review'
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setChunkTitle('');
      setChunkBody('');
      setChunkPage('');
      setChunkBookRef('');
      setNotice('Added new Federal curriculum chunk (Pending Review). Approve it below to publish into MySQL RAG.');
      loadOverview();
    } else {
      setError(data.error || 'Could not add chunk.');
    }
  };

  const handleApproveChunk = async (chunkId: string, approvalStatus: 'approved' | 'rejected') => {
    const res = await fetch(`/api/ai-ustad/admin/chunks/${encodeURIComponent(chunkId)}/approve`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ approvalStatus })
    });
    if (res.ok) {
      setNotice(`Chunk ${chunkId} marked as ${approvalStatus}.`);
      loadOverview();
    }
  };

  const handleBulkApproveAllPending = async () => {
    setNotice(null);
    setError(null);
    const res = await fetch('/api/ai-ustad/admin/chunks/bulk-approve', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(`Approved ${data.updatedCount} pending Federal curriculum chunks into MySQL RAG!`);
      loadOverview();
    } else {
      setError(data.error || 'Bulk approval failed.');
    }
  };

  const handleBookFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    setBookFileName(file.name);
    const cleanedName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const effectiveBookRef = bookReference.trim() || cleanedName;
    if (!bookReference.trim()) {
      setBookReference(cleanedName);
    }
    setBookExtracting(true);
    setBookScannedPages([]);
    setDraftChunks([]);
    setBookProgressMsg(`Reading ${file.name} in browser...`);
    const controller = new AbortController();
    extractAbortRef.current = controller;
    const parsedStart = Number(bookStartPage) > 0 ? Number(bookStartPage) : undefined;
    const parsedEnd = Number(bookEndPage) > 0 ? Number(bookEndPage) : undefined;
    try {
      const extracted = await extractBookFileInBrowser(file, {
        languageCode: bookLang,
        enableOcrFallback: true,
        startPage: parsedStart,
        endPage: parsedEnd,
        signal: controller.signal,
        onProgress: ({ currentPage, totalPages, mode }) => {
          setBookProgressMsg(
            mode === 'ocr'
              ? `OCR scanning Page ${currentPage} of ${totalPages} (Scanned / NBF image PDF — running on-device in browser)...`
              : `Extracting Page ${currentPage} of ${totalPages} from ${file.name}...`
          );
        }
      });
      setBookScannedPages(extracted.scannedPages);
      const topicsList: any[] = overview?.curriculumTree?.topics || [];
      const selectedTop = bookTopicId ? topicsList.find((t) => t.id === bookTopicId) : null;
      const generated = chunkPagesIntoRagChunks({
        pages: extracted.pages,
        chunkSizeChars: bookChunkSize,
        chunkOverlapChars: bookChunkOverlap,
        defaultSection: selectedTop?.topicTitle || effectiveBookRef
      });
      setDraftChunks(generated);
      if (generated.length === 0) {
        setError(
          extracted.scannedPages.length > 0
            ? `Could not extract readable text from "${file.name}" even after browser OCR (pages may be pure illustrations or blank). Try selecting a specific page range with text or paste verified text manually under RAG Chunks.`
            : `No extractable curriculum text was found in "${file.name}".`
        );
      } else {
        setNotice(
          `Generated ${generated.length} formula-safe RAG chunks from ${extracted.pages.length} processed page(s) of "${file.name}"${extracted.ocrPagesCount > 0 ? ` (${extracted.ocrPagesCount} page(s) read via built-in browser OCR)` : ''}${extracted.stoppedEarly ? ' [stopped early by admin]' : ''}. Review below and click Import to save into MySQL.`
        );
      }
    } catch (e: any) {
      setError(e?.message || 'Failed to extract book file.');
    } finally {
      extractAbortRef.current = null;
      setBookExtracting(false);
      setBookProgressMsg(null);
    }
  };

  const handleImportDraftChunks = async (skipGateAfterApprove = false) => {
    if (draftChunks.length === 0) return;
    if (!bookReference.trim()) {
      setError('Please enter a Book Reference / Title before importing chunks into MySQL.');
      return;
    }

    // Enforce 2-Page Pilot Demonstration & Per-Book Category Approval Gate before full book import
    const bookGateKey = bookReference.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48) || 'tb_fed_c1_math';
    if (!skipGateAfterApprove && draftChunks.length > 4) {
      try {
        const gateRes = await fetch(
          `/api/ai-ustad/admin/book-approvals?textbookId=${encodeURIComponent(bookGateKey)}&bookTitle=${encodeURIComponent(bookReference.trim())}`,
          { headers: authHeaders(), cache: 'no-store' }
        );
        const gateData = await gateRes.json().catch(() => ({}));
        if (gateRes.ok && gateData.success && !gateData.allowed) {
          setPendingGateCategories(gateData.unapprovedCategories || []);
          setError(
            gateData.message ||
              'Full book import requires Admin approval for all pilot categories first. Please review and approve below to continue.'
          );
          return;
        }
      } catch {
        // Continue if check fails
      }
    }
    setPendingGateCategories([]);
    setImportingChunks(true);
    setError(null);
    setNotice(null);
    const topicsList: any[] = overview?.curriculumTree?.topics || [];
    const top = bookTopicId ? topicsList.find((t) => t.id === bookTopicId) : null;
    const BATCH_SIZE = 15; // Hostinger-safe small batches
    let totalImported = 0;
    let totalSkipped = 0;
    let activeTopicId = bookTopicId;
    let createdTopicTitle: string | null = null;

    try {
      for (let i = 0; i < draftChunks.length; i += BATCH_SIZE) {
        const slice = draftChunks.slice(i, i + BATCH_SIZE);
        setBookProgressMsg(
          `Uploading batch ${Math.floor(i / BATCH_SIZE) + 1} of ${Math.ceil(draftChunks.length / BATCH_SIZE)} (${Math.min(i + BATCH_SIZE, draftChunks.length)}/${draftChunks.length} chunks)...`
        );
        const res = await fetch('/api/ai-ustad/admin/chunks/bulk-import', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            autoApprove: bookAutoApprove,
            chunks: slice.map((c) => ({
              ...(top ? { classId: top.classId, subjectId: top.subjectId, chapterId: top.chapterId } : {}),
              topicId: activeTopicId || undefined,
              languageCode: bookLang,
              contentType: c.contentType,
              chunkTitle: c.chunkTitle,
              originalContent: c.originalContent,
              sourcePage: c.sourcePage,
              sourceSection: c.sourceSection,
              bookReference: bookReference.trim(),
              gradeLevel: bookGrade
            }))
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Batch upload failed at chunk ${i + 1}.`);
        }
        if (!activeTopicId && data.resolvedTopicId) {
          activeTopicId = String(data.resolvedTopicId);
        }
        if (data.createdTopic?.topicTitle) {
          createdTopicTitle = String(data.createdTopic.topicTitle);
        }
        totalImported += Number(data.importedCount || 0);
        totalSkipped += Number(data.skippedDuplicates || 0);
      }

      setDraftChunks([]);
      setBookFileName(null);
      setNotice(
        `${createdTopicTitle ? `Auto-created Topic "${createdTopicTitle}" and imported ` : 'Successfully imported '}${totalImported} Federal curriculum chunks into MySQL${totalSkipped > 0 ? ` (${totalSkipped} duplicates skipped)` : ''}${bookAutoApprove ? ' — Approved & live in MySQL RAG!' : ' — saved as Pending Review in RAG Chunks tab.'}`
      );
      loadOverview();
    } catch (e: any) {
      setError(e?.message || 'Bulk chunk import failed.');
    } finally {
      setImportingChunks(false);
      setBookProgressMsg(null);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const opts = qOptionsRaw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch('/api/ai-ustad/admin/questions', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        topicId: qTopicId,
        questionType: qType,
        languageCode: qLang,
        questionText: qText,
        options: opts.length > 0 ? opts : undefined,
        answerKey: qAnswerKey,
        explanation: qExplanation
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setQText('');
      setQOptionsRaw('');
      setQAnswerKey('');
      setQExplanation('');
      setNotice('Added validated question to Federal Curriculum bank.');
      loadOverview();
    } else {
      setError(data.error || 'Could not add question.');
    }
  };

  const handleTestRag = async () => {
    setError(null);
    const res = await fetch('/api/ai-ustad/admin/rag/test', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ query: ragQuery, languageCode: ragLang })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setRagResults(data.chunks || []);
      setRagMeta({ detectedRomanUrdu: Boolean(data.detectedRomanUrdu), normalizedQuery: String(data.normalizedQuery || '') });
    } else {
      setError(data.error || 'RAG test failed.');
    }
  };

  if (loading && !overview) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-slate-200 flex items-center gap-2 text-xs text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
        <span>Loading AI Ustad Management Portal (Pakistan Federal Curriculum · Classes 1–5)...</span>
      </div>
    );
  }

  const topics: any[] = overview?.curriculumTree?.topics || [];
  const chunks: AiUstadContentChunk[] = overview?.chunks || [];
  const questions: any[] = overview?.questions || [];
  const stats = overview?.countryStats;
  const report = overview?.reporting;
  const audits: AiUstadAccessAuditEvent[] = overview?.recentAudits || [];

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="w-4 h-4" />
            <span>AI Ustad · Pakistan Federal Curriculum (Classes 1–5) · MySQL RAG</span>
          </div>
          <h3 className="text-lg font-black text-slate-900 mt-0.5">
            Federal Curriculum Governance, RAG Knowledge Base &amp; Pakistan-Only Access Policy
          </h3>
          <p className="text-[11px] text-slate-500">
            Admin country exception active: Administrators can manage AI Ustad from any country. Non-admin access is strictly restricted to registered Pakistan (PK) accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'overview', label: 'Reports & Coverage', icon: <Database className="w-3.5 h-3.5" /> },
          { id: 'textbooks_pages', label: 'Textbooks & Pages', icon: <Layers className="w-3.5 h-3.5" /> },
          { id: 'upload_book', label: 'Upload Book / Auto-Chunk', icon: <Upload className="w-3.5 h-3.5" /> },
          { id: 'access', label: 'Pakistan Access Policy', icon: <Globe className="w-3.5 h-3.5" /> },
          { id: 'chunks', label: `RAG Chunks (${chunks.length})`, icon: <BookOpen className="w-3.5 h-3.5" /> },
          { id: 'questions', label: `Questions (${questions.length})`, icon: <HelpCircle className="w-3.5 h-3.5" /> },
          { id: 'rag_test', label: 'Test MySQL RAG', icon: <Search className="w-3.5 h-3.5" /> },
          { id: 'settings', label: 'Learning Config', icon: <Sliders className="w-3.5 h-3.5" /> }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as any)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === t.id ? 'bg-emerald-700 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {notice && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">{notice}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">{error}</div>}

      {/* 1. OVERVIEW & REPORTING */}
      {subTab === 'overview' && report && stats && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-emerald-700 font-bold block">Eligible PK Users</span>
              <span className="text-2xl font-black text-emerald-900">{stats.eligiblePakistanNonAdmin}</span>
              <span className="text-[10px] text-emerald-700 block">Registered Country = Pakistan</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600 font-bold block">Federal Classes 1–5</span>
              <span className="text-2xl font-black text-slate-900">{report.totalTopics} Topics</span>
              <span className="text-[10px] text-slate-500 block">Provincial boards disabled</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-slate-600 font-bold block">Approved RAG Chunks</span>
              <span className="text-2xl font-black text-indigo-700">{report.totalApprovedChunks}</span>
              <span className="text-[10px] text-slate-500 block">{report.chunksAwaitingApproval} awaiting approval</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
              <span className="text-amber-800 font-bold block">Missing Content Flags</span>
              <span className="text-2xl font-black text-amber-900">{report.missingContentTextbooksCount}</span>
              <span className="text-[10px] text-amber-700 block">{report.totalValidatedQuestions} validated Qs</span>
            </div>
          </div>

          {report.missingContentTextbooks?.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
              <div className="font-black text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Flagged Textbooks Awaiting Verified Federal Content</span>
              </div>
              {report.missingContentTextbooks.map((tb: any) => (
                <div key={tb.id} className="text-amber-800">
                  • <strong>{tb.title}</strong> ({tb.edition}) — {tb.licenceReference}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 1A. STRUCTURED TEXTBOOK REGISTRY & 7-STAGE PAGE REVIEW */}
      {subTab === 'textbooks_pages' && (
        <AdminAiUstadTextbooksPanel
          authHeaders={authHeaders}
          topics={topics}
          classes={overview?.curriculumTree?.classes || []}
          subjects={overview?.curriculumTree?.subjects || []}
          onContentPublished={loadOverview}
        />
      )}

      {/* 1B. UPLOAD FULL BOOK / CHAPTER -> FORMULA-SAFE AUTO-CHUNKER */}
      {subTab === 'upload_book' && (
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
            <div className="font-black text-emerald-900 flex items-center gap-1.5">
              <Upload className="w-4 h-4" />
              <span>Upload Authorized Federal Book or Chapter (PDF / TXT / MD) → Automatic Smart Chunker</span>
            </div>
            <p className="text-emerald-800">
              Extracts text page-by-page inside your browser (zero heavy RAM load on Hostinger), preserves exact page numbers, flags any scanned image-only pages automatically, splits cleanly without cutting math formulas, and uploads in safe batches to MySQL.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">
                Grade <span className="text-rose-500">*</span>
              </span>
              <select
                value={bookGrade}
                onChange={(e) => setBookGrade(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                {GRADE_LEVEL_OPTIONS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 lg:col-span-2">
              <span className="font-bold text-slate-700 block">
                Book Reference / Title <span className="text-rose-500">*</span>
              </span>
              <input
                type="text"
                required
                value={bookReference}
                onChange={(e) => setBookReference(e.target.value)}
                placeholder="e.g., English Grade 1 — Federal Textbook Board / NBF (NCP 2022–2024)"
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <label className="space-y-1 lg:col-span-2">
              <span className="font-bold text-slate-700 block">Target Federal Topic</span>
              <select
                value={bookTopicId}
                onChange={(e) => setBookTopicId(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="">— Auto-create Topic from File Import —</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.topicTitle}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Book Language</span>
              <select
                value={bookLang}
                onChange={(e) => setBookLang(e.target.value as 'en' | 'ur')}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="en">English (EN)</option>
                <option value="ur">Urdu (UR)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Chunk Size</span>
              <input
                type="number"
                min={250}
                max={1500}
                value={bookChunkSize}
                onChange={(e) => setBookChunkSize(Number(e.target.value || 650))}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
              />
            </label>
            <label className="space-y-1">
              <span className="font-bold text-slate-700 block">Overlap</span>
              <input
                type="number"
                min={0}
                max={300}
                value={bookChunkOverlap}
                onChange={(e) => setBookChunkOverlap(Number(e.target.value || 80))}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white font-bold"
              />
            </label>
            <div className="space-y-1">
              <span className="font-bold text-slate-700 block">Page Range (Opt.)</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  placeholder="1"
                  value={bookStartPage}
                  onChange={(e) => setBookStartPage(e.target.value)}
                  className="w-1/2 p-2.5 rounded-xl border border-slate-300 bg-white font-bold text-center"
                />
                <span className="text-slate-400 font-bold">–</span>
                <input
                  type="number"
                  min={1}
                  placeholder="All"
                  value={bookEndPage}
                  onChange={(e) => setBookEndPage(e.target.value)}
                  className="w-1/2 p-2.5 rounded-xl border border-slate-300 bg-white font-bold text-center"
                />
              </div>
            </div>
          </div>

          <label className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-emerald-300 bg-slate-50 hover:bg-emerald-50/40 transition-colors cursor-pointer text-center gap-1.5">
            <Upload className="w-6 h-6 text-emerald-700" />
            <span className="font-black text-slate-800">
              {bookExtracting ? (bookProgressMsg || 'Extracting pages...') : bookFileName ? `Selected: ${bookFileName} (click to choose another)` : 'Click to Select Federal Book / Chapter File (.PDF, .TXT, .MD, .PNG, .JPG)'}
            </span>
            <span className="text-[11px] text-slate-500">
              Supports digital PDFs AND scanned/NBF image PDFs (automatic on-device browser OCR with watermark cleanup — zero server load)
            </span>
            <input
              type="file"
              accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp"
              disabled={bookExtracting || importingChunks}
              onChange={(e) => {
                handleBookFileSelected(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
              className="hidden"
            />
          </label>

          {bookProgressMsg && (
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 font-bold flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{bookProgressMsg}</span>
              </div>
              {bookExtracting && (
                <button
                  type="button"
                  onClick={() => extractAbortRef.current?.abort()}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  Stop &amp; Use Extracted Pages So Far
                </button>
              )}
            </div>
          )}

          {bookScannedPages.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 space-y-1">
              <div className="font-black flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Scanned / Image-Only Pages Detected ({bookScannedPages.length} page(s))</span>
              </div>
              <p>
                Page(s) <strong>{bookScannedPages.slice(0, 20).join(', ')}{bookScannedPages.length > 20 ? '…' : ''}</strong> had no selectable text layer and were skipped automatically to protect MySQL RAG quality. Enter text for those pages manually in <em>RAG Chunks</em> if needed.
              </p>
            </div>
          )}

          {pendingGateCategories.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-2.5">
              <div className="font-black text-amber-950 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Admin Category Approval Required Before Full Book Import ({pendingGateCategories.length} pending)</span>
              </div>
              <p className="text-amber-900">
                Before importing the full book <strong>{bookReference}</strong>, confirm you have reviewed the 2-page pilot demonstration (Counting + Picture-Matching under <em>Textbooks &amp; Pages</em>) and approve the pending categories below:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pendingGateCategories.map((c) => (
                  <span key={c.categoryKey} className="px-2.5 py-1 rounded-full bg-white border border-amber-300 text-amber-900 font-bold text-[11px]">
                    {c.categoryLabel} ({c.status})
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const bookGateKey = bookReference.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 48) || 'tb_fed_c1_math';
                    const res = await fetch('/api/ai-ustad/admin/book-approvals', {
                      method: 'PUT',
                      headers: authHeaders(),
                      body: JSON.stringify({ textbookId: bookGateKey, bookTitle: bookReference.trim(), approveAll: true })
                    });
                    if (res.ok) {
                      setPendingGateCategories([]);
                      setError(null);
                      handleImportDraftChunks(true);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
                >
                  Approve All Categories &amp; Continue Full Book Import
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('textbooks_pages')}
                  className="px-3.5 py-2 rounded-xl bg-white border border-amber-400 text-amber-900 font-bold cursor-pointer"
                >
                  Review 2-Page Pilot Demo First
                </button>
              </div>
            </div>
          )}

          {draftChunks.length > 0 && (
            <div className="space-y-3 border border-slate-200 rounded-2xl p-4 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <div className="font-black text-slate-900 text-sm">
                    Preview Generated Chunks ({draftChunks.length} ready)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Edit any title/text or remove unwanted cover/table-of-contents chunks before importing into MySQL.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bookAutoApprove}
                      onChange={(e) => setBookAutoApprove(e.target.checked)}
                      className="w-4 h-4 accent-emerald-700"
                    />
                    <span>Approve immediately on import</span>
                  </label>
                  <button
                    type="button"
                    disabled={importingChunks}
                    onClick={() => handleImportDraftChunks(false)}
                    className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {importingChunks ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>Import {draftChunks.length} Chunks to MySQL</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {draftChunks.map((dc, idx) => (
                  <div key={dc.tempId} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={dc.chunkTitle}
                        onChange={(e) =>
                          setDraftChunks((prev) =>
                            prev.map((x) => (x.tempId === dc.tempId ? { ...x, chunkTitle: e.target.value } : x))
                          )
                        }
                        className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-900"
                      />
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        #{idx + 1} · {dc.sourcePage} · {dc.contentType} · {dc.originalContent.length}c
                      </span>
                      <button
                        type="button"
                        onClick={() => setDraftChunks((prev) => prev.filter((x) => x.tempId !== dc.tempId))}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove this chunk"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={dc.originalContent}
                      onChange={(e) =>
                        setDraftChunks((prev) =>
                          prev.map((x) => (x.tempId === dc.tempId ? { ...x, originalContent: e.target.value, charCount: e.target.value.length } : x))
                        )
                      }
                      className="w-full p-2 rounded-lg border border-slate-200 bg-white text-[11px] text-slate-700"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. PAKISTAN ACCESS POLICY & ELIGIBILITY AUDIT */}
      {subTab === 'access' && stats && (
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
            <div className="font-black text-emerald-900">Enforced Non-Negotiable Country Access Policy</div>
            <ul className="list-disc pl-5 text-emerald-800 space-y-0.5">
              <li><strong>Non-Admin Allowed Country:</strong> Pakistan (PK) ONLY — verified server-side from authoritative <code>users.country</code>.</li>
              <li><strong>Admin Country Exception:</strong> Always enabled from any country for QA and curriculum management.</li>
              <li><strong>Missing / Unknown Country:</strong> Denied for all non-admin users until updated in User Preferences.</li>
              <li><strong>Foreign Countries:</strong> Hidden from UI navigation AND blocked with HTTP 403 on every <code>/api/ai-ustad/*</code> endpoint.</li>
            </ul>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="font-bold text-emerald-700">Eligible (Pakistan)</div>
              <div className="text-xl font-black text-emerald-900">{stats.eligiblePakistanNonAdmin}</div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
              <div className="font-bold text-rose-700">Ineligible (Other Countries)</div>
              <div className="text-xl font-black text-rose-900">{stats.ineligibleForeignNonAdmin}</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <div className="font-bold text-amber-800">Missing Country</div>
              <div className="text-xl font-black text-amber-900">{stats.missingCountryNonAdmin}</div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
              <div className="font-bold text-indigo-700">Admins (Any Country)</div>
              <div className="text-xl font-black text-indigo-900">{stats.adminUsersAnyCountry}</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-black text-slate-800">Recent Access &amp; Audit Events ({audits.length})</div>
            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {audits.length === 0 ? (
                <div className="p-3 text-slate-500 italic">No audit events recorded yet.</div>
              ) : (
                audits.map((a) => (
                  <div key={a.id} className="p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{a.action}</span> ·{' '}
                      <span className="font-mono text-[10px] text-slate-500">{a.userId} ({a.userRole} · {a.registeredCountry || 'empty'})</span>
                      <div className="text-[11px] text-slate-600">{a.detail}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        a.outcome === 'denied' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {a.outcome}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. RAG CONTENT CHUNKS */}
      {subTab === 'chunks' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleAddChunk} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="font-black text-slate-800 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-700" /> Add Federal Curriculum Content Chunk
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <select value={chunkGrade} onChange={(e) => setChunkGrade(e.target.value)} className="p-2 rounded-xl border border-slate-300 bg-white font-semibold">
                {GRADE_LEVEL_OPTIONS.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <input value={chunkBookRef} onChange={(e) => setChunkBookRef(e.target.value)} placeholder="Book Reference (e.g. English Grade 1 — NBF)" className="p-2 rounded-xl border border-slate-300 bg-white lg:col-span-2" />
              <input value={chunkPage} onChange={(e) => setChunkPage(e.target.value)} placeholder="Source Page (e.g. Page 22)" className="p-2 rounded-xl border border-slate-300 bg-white" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select value={chunkTopicId} onChange={(e) => setChunkTopicId(e.target.value)} className="p-2 rounded-xl border border-slate-300 bg-white">
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.topicTitle}</option>
                ))}
              </select>
              <select value={chunkLang} onChange={(e) => setChunkLang(e.target.value as any)} className="p-2 rounded-xl border border-slate-300 bg-white">
                <option value="en">English (EN)</option>
                <option value="ur">Urdu (UR)</option>
              </select>
            </div>
            <input required value={chunkTitle} onChange={(e) => setChunkTitle(e.target.value)} placeholder="Chunk Title" className="w-full p-2 rounded-xl border border-slate-300 bg-white" />
            <textarea required rows={3} value={chunkBody} onChange={(e) => setChunkBody(e.target.value)} placeholder="Verified Federal curriculum explanation or worked example..." className="w-full p-2 rounded-xl border border-slate-300 bg-white" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer">
              Save Chunk to MySQL (Pending Approval)
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-slate-800">Stored Federal Curriculum Chunks ({chunks.length})</div>
            {chunks.some((c) => c.approvalStatus !== 'approved') && (
              <button
                type="button"
                onClick={handleBulkApproveAllPending}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve All Pending ({chunks.filter((c) => c.approvalStatus !== 'approved').length})</span>
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-80 overflow-y-auto">
            {chunks.map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5 flex-1">
                  <div className="font-bold text-slate-900">
                    {c.chunkTitle}{' '}
                    <span className="font-mono text-[10px] text-slate-500">
                      [{c.gradeLevel || 'Grade 1'} · {c.bookReference || c.textbookId} · {c.languageCode.toUpperCase()} · {c.sourcePage}]
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-2">{c.originalContent}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${c.approvalStatus === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {c.approvalStatus}
                  </span>
                  {c.approvalStatus !== 'approved' && (
                    <button type="button" onClick={() => handleApproveChunk(c.id, 'approved')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                      Approve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. QUESTION BANK */}
      {subTab === 'questions' && (
        <div className="space-y-4 text-xs">
          <form onSubmit={handleAddQuestion} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="font-black text-slate-800">Add Verified Federal Question</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select value={qTopicId} onChange={(e) => setQTopicId(e.target.value)} className="p-2 rounded-xl border border-slate-300 bg-white">
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>{t.topicTitle}</option>
                ))}
              </select>
              <select value={qType} onChange={(e) => setQType(e.target.value as any)} className="p-2 rounded-xl border border-slate-300 bg-white">
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="true_false">True / False</option>
                <option value="fill_blank">Fill in the Blank</option>
                <option value="short_answer">Short Answer</option>
              </select>
              <select value={qLang} onChange={(e) => setQLang(e.target.value as any)} className="p-2 rounded-xl border border-slate-300 bg-white">
                <option value="en">English</option>
                <option value="ur">Urdu</option>
              </select>
            </div>
            <input required value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Question text..." className="w-full p-2 rounded-xl border border-slate-300 bg-white" />
            {(qType === 'mcq' || qType === 'true_false') && (
              <textarea rows={3} value={qOptionsRaw} onChange={(e) => setQOptionsRaw(e.target.value)} placeholder="Options (one per line)..." className="w-full p-2 rounded-xl border border-slate-300 bg-white" />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input required value={qAnswerKey} onChange={(e) => setQAnswerKey(e.target.value)} placeholder="Exact Answer Key" className="p-2 rounded-xl border border-slate-300 bg-white" />
              <input required value={qExplanation} onChange={(e) => setQExplanation(e.target.value)} placeholder="Explanation shown after submission" className="p-2 rounded-xl border border-slate-300 bg-white" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer">
              Save Verified Question
            </button>
          </form>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {questions.map((q) => (
              <div key={q.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{q.questionText}</span>
                  <div className="text-[10px] text-slate-500">Key: {q.answerKey} · Type: {q.questionType} · {q.languageCode.toUpperCase()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. TEST MYSQL RAG */}
      {subTab === 'rag_test' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <input
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              placeholder="Test English, Urdu, or Roman Urdu query (e.g. 'jama samjhao', 'kasar', 'vowels')..."
              className="flex-1 min-w-[220px] p-2.5 rounded-xl border border-slate-300"
            />
            <select value={ragLang} onChange={(e) => setRagLang(e.target.value as any)} className="p-2.5 rounded-xl border border-slate-300 bg-white">
              <option value="en">EN</option>
              <option value="ur">UR</option>
            </select>
            <button type="button" onClick={handleTestRag} className="px-4 py-2.5 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer">
              Run MySQL RAG Test
            </button>
          </div>
          {ragMeta && (
            <div className="text-[11px] text-slate-600">
              Roman Urdu detected: <strong>{ragMeta.detectedRomanUrdu ? 'Yes' : 'No'}</strong> · Expanded tokens: <code>{ragMeta.normalizedQuery}</code>
            </div>
          )}
          {ragResults && (
            <div className="space-y-2">
              {ragResults.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                  No verified Federal chunks matched — AI Ustad will safely refuse rather than hallucinate.
                </div>
              ) : (
                ragResults.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="font-bold text-slate-900 flex justify-between">
                      <span>{c.chunkTitle}</span>
                      <span className="text-emerald-700">Score: {c.relevanceScore}</span>
                    </div>
                    <p className="text-slate-700">{c.originalContent}</p>
                    <div className="text-[10px] text-slate-500">Source: {c.textbookTitle} · {c.sourceSection} ({c.sourcePage})</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. LEARNING CONFIGURATION */}
      {subTab === 'settings' && settings && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                ['enabled', 'AI Ustad Globally Enabled'],
                ['allowStudentRole', 'Allow Pakistan Students'],
                ['allowParentRole', 'Allow Pakistan Parents'],
                ['allowTeacherRole', 'Allow Pakistan Teachers'],
                ['enforceSequentialUnlock', 'Sequential Topic Unlocking'],
                ['placementAssessmentEnabled', 'Foundational Placement Enabled']
              ] as Array<[keyof AiUstadSettings, string]>
            ).map(([k, label]) => (
              <label key={k} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="font-bold text-slate-800">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings[k])}
                  onChange={(e) => updateSetting({ [k]: e.target.checked })}
                  className="w-4 h-4 accent-emerald-700"
                />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-slate-700 block">Mastery Pass Percentage (%)</span>
              <input
                type="number"
                min={40}
                max={100}
                value={settings.masteryPassPercentage}
                onChange={(e) => updateSetting({ masteryPassPercentage: Number(e.target.value || 70) })}
                className="w-full p-2 rounded-lg border border-slate-300 bg-white font-bold"
              />
            </label>
            <label className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-slate-700 block">Checkpoint Question Count</span>
              <input
                type="number"
                min={3}
                max={10}
                value={settings.checkpointQuestionCount}
                onChange={(e) => updateSetting({ checkpointQuestionCount: Number(e.target.value || 4) })}
                className="w-full p-2 rounded-lg border border-slate-300 bg-white font-bold"
              />
            </label>
            <label className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-slate-700 block">Allowed Non-Admin Country</span>
              <input disabled value="Pakistan (PK) — Locked" className="w-full p-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-bold" />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
