import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Layers,
  Loader2,
  Plus,
  Send,
  Trash2,
  XCircle
} from 'lucide-react';
import type {
  AiUstadBookCategoryApproval,
  AiUstadBookCategoryKey,
  AiUstadContentBlockType,
  AiUstadGeneratedLessonExplanation,
  AiUstadLanguageCode,
  AiUstadMediaAsset,
  AiUstadPageContentBlock,
  AiUstadStructuredPage,
  AiUstadTextbookRecord
} from '../../types/aiUstad';

interface Props {
  authHeaders: () => Record<string, string>;
  topics: Array<{ id: string; topicTitle: string; classId: string; subjectId: string }>;
  classes: Array<{ id: string; className: string }>;
  subjects: Array<{ id: string; subjectName: string }>;
  onContentPublished: () => void;
}

const BLOCK_TYPES: Array<{ value: AiUstadContentBlockType; label: string }> = [
  { value: 'page_heading', label: 'Page Heading' },
  { value: 'subheading', label: 'Subheading' },
  { value: 'introduction', label: 'Introduction' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'definition', label: 'Definition' },
  { value: 'learning_objective', label: 'Learning Objective' },
  { value: 'example', label: 'Example' },
  { value: 'number_expression', label: 'Number / Math Expression' },
  { value: 'instruction', label: 'Instruction' },
  { value: 'illustration_description', label: 'Illustration Description' },
  { value: 'diagram_description', label: 'Diagram Description' },
  { value: 'table', label: 'Table' },
  { value: 'exercise', label: 'Exercise' },
  { value: 'question', label: 'Question' },
  { value: 'answer', label: 'Answer (Admin Only)' },
  { value: 'important_note', label: 'Important Note' },
  { value: 'vocabulary', label: 'Vocabulary' },
  { value: 'summary', label: 'Summary' }
];

const STATUS_BADGE: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  under_review: 'bg-amber-100 text-amber-800',
  approved: 'bg-sky-100 text-sky-800',
  published: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  archived: 'bg-slate-200 text-slate-600'
};

export const AdminAiUstadTextbooksPanel: React.FC<Props> = ({
  authHeaders,
  topics,
  classes,
  subjects,
  onContentPublished
}) => {
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [textbooks, setTextbooks] = useState<AiUstadTextbookRecord[]>([]);
  const [pages, setPages] = useState<AiUstadStructuredPage[]>([]);
  const [selectedTextbookId, setSelectedTextbookId] = useState<string>('tb_fed_c1_math');
  const [categoryApprovals, setCategoryApprovals] = useState<AiUstadBookCategoryApproval[]>([]);
  const [fullImportAllowed, setFullImportAllowed] = useState(false);
  const [mediaAssets, setMediaAssets] = useState<AiUstadMediaAsset[]>([]);
  const [lessonPreview, setLessonPreview] = useState<AiUstadGeneratedLessonExplanation | null>(null);

  // Stage 1: Register Textbook form
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [tbTitle, setTbTitle] = useState('');
  const [tbClassId, setTbClassId] = useState('cls_fed_1');
  const [tbSubjectId, setTbSubjectId] = useState('sub_math');
  const [tbPublisher, setTbPublisher] = useState('National Book Foundation (NBF)');
  const [tbEdition, setTbEdition] = useState('NCP 2022–2024');
  const [tbYear, setTbYear] = useState(2024);
  const [tbLang, setTbLang] = useState<AiUstadLanguageCode>('en');
  const [tbIsbn, setTbIsbn] = useState('');
  const [tbLicence, setTbLicence] = useState('Authorized Federal Government Textbook');
  const [tbPermission, setTbPermission] = useState<'authorized' | 'open_licensed' | 'pending_verification' | 'restricted'>('authorized');
  const [tbTotalPages, setTbTotalPages] = useState(98);

  // Stages 3–4: Structured Page Editor
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pgNumber, setPgNumber] = useState(7);
  const [pgHeading, setPgHeading] = useState('');
  const [pgTopicId, setPgTopicId] = useState(topics[0]?.id || 'top_c1_math_counting');
  const [pgLang, setPgLang] = useState<AiUstadLanguageCode>('en');
  const [pgRawText, setPgRawText] = useState('');
  const [pgBlocks, setPgBlocks] = useState<Array<Partial<AiUstadPageContentBlock>>>([
    { blockType: 'page_heading', blockTitle: 'Page Heading', contentText: '', verifiedByHuman: true }
  ]);
  const [savingPage, setSavingPage] = useState(false);

  const loadData = async (tbId?: string) => {
    setLoading(true);
    setError(null);
    const activeTb = tbId || selectedTextbookId || 'tb_fed_c1_math';
    try {
      const [tbRes, pgRes, appRes, medRes] = await Promise.all([
        fetch('/api/ai-ustad/admin/textbooks', { headers: authHeaders(), cache: 'no-store' }),
        fetch(`/api/ai-ustad/admin/pages${tbId ? `?textbookId=${encodeURIComponent(tbId)}` : ''}`, {
          headers: authHeaders(),
          cache: 'no-store'
        }),
        fetch(`/api/ai-ustad/admin/book-approvals?textbookId=${encodeURIComponent(activeTb)}`, {
          headers: authHeaders(),
          cache: 'no-store'
        }),
        fetch(`/api/ai-ustad/admin/media?textbookId=${encodeURIComponent(activeTb)}`, {
          headers: authHeaders(),
          cache: 'no-store'
        })
      ]);
      const tbData = await tbRes.json().catch(() => ({}));
      const pgData = await pgRes.json().catch(() => ({}));
      const appData = await appRes.json().catch(() => ({}));
      const medData = await medRes.json().catch(() => ({}));
      if (tbRes.ok && tbData.success) setTextbooks(tbData.textbooks || []);
      if (pgRes.ok && pgData.success) setPages(pgData.pages || []);
      if (appRes.ok && appData.success) {
        setCategoryApprovals(appData.allCategories || []);
        setFullImportAllowed(Boolean(appData.allowed));
      }
      if (medRes.ok && medData.success) setMediaAssets(medData.assets || []);
    } catch {
      setError('Failed to load Textbook Registry and Structured Pages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedTextbookId);
  }, [selectedTextbookId]);

  const handleCategoryApproval = async (categoryKey: AiUstadBookCategoryKey | 'ALL', status: 'approved' | 'rejected') => {
    setNotice(null);
    setError(null);
    const res = await fetch('/api/ai-ustad/admin/book-approvals', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(
        categoryKey === 'ALL'
          ? { textbookId: selectedTextbookId, approveAll: true }
          : { textbookId: selectedTextbookId, categoryKey, status }
      )
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setCategoryApprovals(data.allCategories || []);
      setFullImportAllowed(Boolean(data.allowed));
      setNotice(data.message || 'Category approval updated.');
    } else {
      setError(data.error || 'Could not update category approval.');
    }
  };

  const handlePreviewTeachingExplanation = async (pageId: string) => {
    setError(null);
    const res = await fetch(`/api/ai-ustad/admin/pages/${encodeURIComponent(pageId)}/teaching-explanation`, {
      headers: authHeaders(),
      cache: 'no-store'
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setLessonPreview(data.explanation);
    } else {
      setError(data.error || 'Could not generate teaching explanation preview.');
    }
  };

  const handleGenerateReusablePage13Practice = async () => {
    setNotice(null);
    setError(null);
    const res = await fetch('/api/ai-ustad/admin/structured-questions/q_struct_c1_p13_ex6/generate-practice', {
      method: 'POST',
      headers: authHeaders()
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(`Generated ${data.createdCount} reusable practice questions from Page 13 Exercise 6 (${data.skippedDuplicates} duplicates skipped)!`);
      onContentPublished();
    } else {
      setError(data.error || 'Could not generate reusable practice questions.');
    }
  };

  const handleRegisterTextbook = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    const res = await fetch('/api/ai-ustad/admin/textbooks', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        title: tbTitle,
        classId: tbClassId,
        subjectId: tbSubjectId,
        publisher: tbPublisher,
        edition: tbEdition,
        publicationYear: tbYear,
        languageCode: tbLang,
        isbn: tbIsbn || undefined,
        licenceReference: tbLicence,
        permissionStatus: tbPermission,
        totalPageCount: tbTotalPages
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(`Registered textbook "${data.textbook.title}" (v${data.textbook.contentVersion}).`);
      setTbTitle('');
      setTbIsbn('');
      setShowRegisterForm(false);
      setSelectedTextbookId(data.textbook.id);
      loadData();
    } else {
      setError(data.error || 'Could not register textbook.');
    }
  };

  const openPageForEdit = (p: AiUstadStructuredPage) => {
    setEditingPageId(p.id);
    setSelectedTextbookId(p.textbookId);
    setPgNumber(p.pageNumber);
    setPgHeading(p.pageHeading);
    setPgTopicId(p.topicId);
    setPgLang(p.pageLanguage);
    setPgRawText(p.rawExtractedText);
    setPgBlocks(p.blocks.map((b) => ({ ...b })));
    setNotice(`Loaded Page ${p.pageNumber} ("${p.pageHeading}") into Structured Page Editor.`);
  };

  const handleSaveStructuredPage = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPage(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch('/api/ai-ustad/admin/pages', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          pageId: editingPageId || undefined,
          textbookId: selectedTextbookId,
          topicId: pgTopicId,
          pageNumber: pgNumber,
          pageHeading: pgHeading,
          pageLanguage: pgLang,
          rawExtractedText: pgRawText,
          extractionMethod: 'manual',
          workflowStatus: 'under_review',
          blocks: pgBlocks.map((b, idx) => ({
            ...b,
            blockOrder: idx + 1,
            blockType: b.blockType || 'paragraph',
            blockTitle: b.blockTitle || `Block ${idx + 1}`,
            contentText: b.contentText || '',
            verifiedByHuman: Boolean(b.verifiedByHuman)
          }))
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setEditingPageId(data.page.id);
        const warnCount = (data.validation?.warnings || []).length;
        const errCount = (data.validation?.errors || []).length;
        setNotice(
          `Saved Page ${data.page.pageNumber} ("${data.page.pageHeading}") — Stage 5 Validation: ${errCount === 0 ? 'PASSED' : `${errCount} error(s)`}${warnCount > 0 ? `, ${warnCount} warning(s)` : ''}.`
        );
        if (errCount > 0) setError(data.validation.errors.join(' '));
        loadData();
      } else {
        setError(data.error || 'Could not save structured page.');
      }
    } finally {
      setSavingPage(false);
    }
  };

  const handlePageStatus = async (pageId: string, workflowStatus: string) => {
    setNotice(null);
    setError(null);
    const res = await fetch(`/api/ai-ustad/admin/pages/${encodeURIComponent(pageId)}/status`, {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ workflowStatus })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(`Page status updated -> ${workflowStatus.toUpperCase()}.`);
      loadData();
      onContentPublished();
    } else {
      setError(data.error || 'Status update failed.');
    }
  };

  const handlePublishPage = async (pageId: string) => {
    setNotice(null);
    setError(null);
    const res = await fetch(`/api/ai-ustad/admin/pages/${encodeURIComponent(pageId)}/publish`, {
      method: 'POST',
      headers: authHeaders()
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(`Published ${data.publishedChunkIds?.length || 0} verified structured blocks to MySQL RAG!`);
      loadData();
      onContentPublished();
    } else {
      setError(data.error || 'Publish failed.');
    }
  };

  const handleGenerateQuestions = async (pageId: string) => {
    setNotice(null);
    setError(null);
    const res = await fetch(`/api/ai-ustad/admin/pages/${encodeURIComponent(pageId)}/generate-questions`, {
      method: 'POST',
      headers: authHeaders()
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setNotice(
        `Generated ${data.createdCount} verified counting/math question(s) from Page blocks${data.skippedCount > 0 ? ` (${data.skippedCount} already existed)` : ''}!`
      );
      onContentPublished();
    } else {
      setError(data.error || 'Question generation failed.');
    }
  };

  if (loading && textbooks.length === 0) {
    return (
      <div className="p-4 text-xs text-slate-600 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
        <span>Loading Federal Textbook Registry &amp; Structured Pages...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      {notice && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-bold text-emerald-800">{notice}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 font-bold text-rose-800">{error}</div>}

      {/* STAGE 1: TEXTBOOK REGISTRY */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-black text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-emerald-700" />
              <span>Stage 1 · Federal Textbook Registry ({textbooks.length} registered)</span>
            </div>
            <p className="text-[11px] text-slate-500">
              Only authorized or open-licensed Federal textbooks may be imported and published. Re-registering an existing title automatically creates the next version without deleting historical records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRegisterForm((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Register Federal Textbook
          </button>
        </div>

        {showRegisterForm && (
          <form onSubmit={handleRegisterTextbook} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                required
                value={tbTitle}
                onChange={(e) => setTbTitle(e.target.value)}
                placeholder="Official Textbook Title (e.g., Mathematics Grade 1)"
                className="sm:col-span-2 p-2 rounded-lg border border-slate-300 font-semibold"
              />
              <select value={tbClassId} onChange={(e) => setTbClassId(e.target.value)} className="p-2 rounded-lg border border-slate-300">
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.className}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select value={tbSubjectId} onChange={(e) => setTbSubjectId(e.target.value)} className="p-2 rounded-lg border border-slate-300">
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.subjectName}</option>
                ))}
              </select>
              <input value={tbPublisher} onChange={(e) => setTbPublisher(e.target.value)} placeholder="Publisher" className="p-2 rounded-lg border border-slate-300" />
              <input value={tbEdition} onChange={(e) => setTbEdition(e.target.value)} placeholder="Edition" className="p-2 rounded-lg border border-slate-300" />
              <input type="number" value={tbYear} onChange={(e) => setTbYear(Number(e.target.value || 2024))} placeholder="Year" className="p-2 rounded-lg border border-slate-300" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select value={tbLang} onChange={(e) => setTbLang(e.target.value as AiUstadLanguageCode)} className="p-2 rounded-lg border border-slate-300">
                <option value="en">English (EN)</option>
                <option value="ur">Urdu (UR)</option>
              </select>
              <select value={tbPermission} onChange={(e) => setTbPermission(e.target.value as any)} className="p-2 rounded-lg border border-slate-300">
                <option value="authorized">Permission: Authorized</option>
                <option value="open_licensed">Permission: Open Licensed</option>
                <option value="pending_verification">Permission: Pending Verification</option>
                <option value="restricted">Permission: Restricted (Blocked)</option>
              </select>
              <input value={tbLicence} onChange={(e) => setTbLicence(e.target.value)} placeholder="Licence / Source Reference" className="p-2 rounded-lg border border-slate-300" />
              <input type="number" min={0} value={tbTotalPages} onChange={(e) => setTbTotalPages(Number(e.target.value || 0))} placeholder="Total Pages" className="p-2 rounded-lg border border-slate-300" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRegisterForm(false)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer">
                Save Textbook Record
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
          {textbooks.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setSelectedTextbookId(tb.id)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                selectedTextbookId === tb.id ? 'bg-emerald-50 border-emerald-400' : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-slate-900">{tb.title}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">v{tb.contentVersion}</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                {tb.publisher} · {tb.edition} · {tb.totalPageCount || '?'} pages · {tb.permissionStatus}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 2-PAGE PILOT DEMONSTRATION & CATEGORY APPROVAL GATE */}
      <div className={`p-4 rounded-2xl border space-y-3 ${fullImportAllowed ? 'bg-emerald-50/70 border-emerald-300' : 'bg-amber-50/70 border-amber-300'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-black text-slate-900 flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-emerald-700" />
              <span>2-Page Pilot Demonstration &amp; Per-Book Category Approval Gate ({selectedTextbookId})</span>
            </div>
            <p className="text-[11px] text-slate-600">
              Review Pilot Page 6 (Counting 1–4) &amp; Pilot Page 13 (Exercise 6 Picture Matching) below. Every unapproved category requires Admin approval before full book import can proceed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${fullImportAllowed ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white'}`}>
              {fullImportAllowed ? 'Approved for Full Import' : 'Approval Required Before Full Import'}
            </span>
            {!fullImportAllowed && (
              <button
                type="button"
                onClick={() => handleCategoryApproval('ALL', 'approved')}
                className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
              >
                Approve All Categories &amp; Unlock Full Import
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {categoryApprovals.map((cat) => (
            <div key={cat.categoryKey} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">{cat.categoryLabel}</div>
                <div className="text-[10px] text-slate-500">
                  Pilot Pages: {cat.pilotPageNumbers.join(', ')} · Status: <strong>{cat.status}</strong>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {cat.status !== 'approved' && (
                  <button
                    type="button"
                    onClick={() => handleCategoryApproval(cat.categoryKey, 'approved')}
                    className="px-2 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Approve
                  </button>
                )}
                {cat.status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => handleCategoryApproval(cat.categoryKey, 'rejected')}
                    className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3-LEVEL MEDIA ASSETS & NORMALIZED CROPS SUMMARY */}
      {mediaAssets.length > 0 && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-slate-900">
              3-Level Media Assets &amp; Normalized Crops ({mediaAssets.length} preserved — never stored in FULLTEXT)
            </div>
            <button
              type="button"
              onClick={handleGenerateReusablePage13Practice}
              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
            >
              Generate Reusable Practice (Page 13 Ex. 6)
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
            {mediaAssets.map((m) => (
              <div key={m.id} className="p-2 rounded-xl bg-white border border-slate-200 text-[11px] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-bold text-slate-900">{m.label}</span>
                  <div className="text-[10px] text-slate-500 font-mono truncate">
                    [{m.mediaLevel}] {m.fileRef} {m.cropCoords ? `· crop(${m.cropCoords.x},${m.cropCoords.y},${m.cropCoords.w},${m.cropCoords.h})` : ''}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                  {m.verificationStatus}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TEACHING EXPLANATION PREVIEW MODAL/CARD */}
      {lessonPreview && (
        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-2">
          <div className="flex items-center justify-between">
            <div className="font-black text-indigo-950">
              Picture-to-Teaching Explanation Preview — {lessonPreview.learningTopic} (Page {lessonPreview.pageNumber})
            </div>
            <button type="button" onClick={() => setLessonPreview(null)} className="text-indigo-700 font-bold underline cursor-pointer">
              Close
            </button>
          </div>
          <p className="text-indigo-900"><strong>Objective:</strong> {lessonPreview.learningObjective}</p>
          <p className="text-indigo-900"><strong>Introduction:</strong> {lessonPreview.introduction}</p>
          <div>
            <strong className="text-indigo-950">Simple Explanation Steps:</strong>
            <ul className="list-disc pl-5 text-indigo-900">
              {lessonPreview.simpleExplanationSteps.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </div>
          <div>
            <strong className="text-indigo-950">Worked Examples:</strong>
            <ul className="list-disc pl-5 text-indigo-900">
              {lessonPreview.workedExamples.map((ex, i) => <li key={i}>{ex}</li>)}
            </ul>
          </div>
          <p className="text-[11px] text-indigo-700 font-mono">Source: {lessonPreview.sourceTraceability}</p>
        </div>
      )}

      {/* STAGES 4–7: STRUCTURED PAGES LIST (INCLUDING CANONICAL CLASS 1 MATH PAGE 6 & PAGE 13) */}
      <div className="space-y-2.5">
        <div className="font-black text-slate-900 flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-emerald-700" />
          <span>Stages 4–7 · Structured Textbook Pages ({pages.length}) — Review, Validate &amp; Publish to MySQL RAG</span>
        </div>

        {pages.map((p) => (
          <div key={p.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-black text-slate-900">
                  Page {p.pageNumber}: {p.pageHeading}
                </span>
                <span className="ml-2 text-[10px] font-semibold text-slate-500">
                  [{p.textbookId} · v{p.contentVersion} · {p.blocks.length} structured blocks · {p.extractionMethod}]
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${STATUS_BADGE[p.workflowStatus] || 'bg-slate-100'}`}>
                  {p.workflowStatus}
                </span>
                <button
                  type="button"
                  onClick={() => handlePreviewTeachingExplanation(p.id)}
                  className="px-2.5 py-1 rounded-lg bg-violet-100 hover:bg-violet-200 text-violet-900 font-bold cursor-pointer"
                >
                  Teaching Preview
                </button>
                <button
                  type="button"
                  onClick={() => openPageForEdit(p)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Edit Blocks
                </button>
                {p.workflowStatus !== 'approved' && p.workflowStatus !== 'published' && (
                  <button
                    type="button"
                    onClick={() => handlePageStatus(p.id, 'approved')}
                    className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <FileCheck2 className="w-3 h-3" /> Validate &amp; Approve
                  </button>
                )}
                {(p.workflowStatus === 'approved' || p.workflowStatus === 'published') && (
                  <button
                    type="button"
                    onClick={() => handlePublishPage(p.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> Publish to RAG
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleGenerateQuestions(p.id)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                >
                  <HelpCircle className="w-3 h-3" /> Generate Verified Qs
                </button>
                {p.workflowStatus !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => handlePageStatus(p.id, 'rejected')}
                    className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3 h-3" /> Reject
                  </button>
                )}
              </div>
            </div>

            {p.validationWarnings?.length > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2 text-[11px]">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  {p.validationWarnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {p.blocks.map((b) => (
                <div key={b.id} className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-slate-900">
                      #{b.blockOrder} [{b.blockType}] {b.blockTitle}
                    </span>
                    {b.verifiedByHuman ? (
                      <span className="text-emerald-700 font-bold flex items-center gap-0.5 text-[10px]">
                        <CheckCircle2 className="w-3 h-3" /> Verified
                      </span>
                    ) : (
                      <span className="text-amber-700 font-bold text-[10px]">Unverified</span>
                    )}
                  </div>
                  <p className="text-slate-600 mt-0.5">{b.contentText}</p>
                  {b.objectQuantity !== null && b.objectQuantity !== undefined && (
                    <div className="mt-1 text-[10px] font-bold text-indigo-700">
                      Quantity: {b.objectQuantity} × {b.objectCategory} {b.mathRelationship ? `· ${b.mathRelationship}` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* STAGE 4: STRUCTURED PAGE & CONTENT BLOCK EDITOR */}
      <form onSubmit={handleSaveStructuredPage} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-black text-slate-900">
            {editingPageId ? `Edit Structured Page (Page ${pgNumber})` : 'Add New Structured Textbook Page (Manual / Verified OCR)'}
          </div>
          {editingPageId && (
            <button
              type="button"
              onClick={() => {
                setEditingPageId(null);
                setPgHeading('');
                setPgRawText('');
                setPgBlocks([{ blockType: 'page_heading', blockTitle: 'Heading', contentText: '', verifiedByHuman: true }]);
              }}
              className="text-[11px] font-bold text-slate-600 underline cursor-pointer"
            >
              + Create New Page Instead
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <select value={selectedTextbookId} onChange={(e) => setSelectedTextbookId(e.target.value)} className="p-2 rounded-xl border border-slate-300 bg-white">
            {textbooks.map((tb) => (
              <option key={tb.id} value={tb.id}>{tb.title} (v{tb.contentVersion})</option>
            ))}
          </select>
          <select value={pgTopicId} onChange={(e) => setPgTopicId(e.target.value)} className="p-2 rounded-xl border border-slate-300 bg-white">
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.topicTitle}</option>
            ))}
          </select>
          <input type="number" min={1} required value={pgNumber} onChange={(e) => setPgNumber(Number(e.target.value || 1))} placeholder="Page #" className="p-2 rounded-xl border border-slate-300 bg-white font-bold" />
          <input required value={pgHeading} onChange={(e) => setPgHeading(e.target.value)} placeholder="Page Heading (e.g., Counting 5 to 9)" className="p-2 rounded-xl border border-slate-300 bg-white font-semibold" />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700">Structured Content Blocks ({pgBlocks.length})</span>
            <button
              type="button"
              onClick={() =>
                setPgBlocks((prev) => [
                  ...prev,
                  { blockType: 'illustration_description', blockTitle: '', contentText: '', objectCategory: '', objectQuantity: null, verifiedByHuman: false }
                ])
              }
              className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Block
            </button>
          </div>

          {pgBlocks.map((blk, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-white border border-slate-200 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={blk.blockType || 'paragraph'}
                  onChange={(e) =>
                    setPgBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, blockType: e.target.value as AiUstadContentBlockType } : x)))
                  }
                  className="p-1.5 rounded-lg border border-slate-300"
                >
                  {BLOCK_TYPES.map((bt) => (
                    <option key={bt.value} value={bt.value}>{bt.label}</option>
                  ))}
                </select>
                <input
                  value={blk.blockTitle || ''}
                  onChange={(e) => setPgBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, blockTitle: e.target.value } : x)))}
                  placeholder="Block Title"
                  className="sm:col-span-2 p-1.5 rounded-lg border border-slate-300 font-semibold"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1 font-bold text-emerald-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(blk.verifiedByHuman)}
                      onChange={(e) => setPgBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, verifiedByHuman: e.target.checked } : x)))}
                    />
                    <span>Human Verified</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPgBlocks((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={blk.contentText || ''}
                onChange={(e) => setPgBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, contentText: e.target.value } : x)))}
                placeholder="Verified textbook text, illustration description, or worked example..."
                className="w-full p-2 rounded-lg border border-slate-300"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={blk.objectCategory || ''}
                  onChange={(e) => setPgBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, objectCategory: e.target.value } : x)))}
                  placeholder="Object Category (optional, e.g., teddy bear)"
                  className="p-1.5 rounded-lg border border-slate-300"
                />
                <input
                  type="number"
                  min={0}
                  value={blk.objectQuantity ?? ''}
                  onChange={(e) =>
                    setPgBlocks((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, objectQuantity: e.target.value === '' ? null : Number(e.target.value) } : x))
                    )
                  }
                  placeholder="Exact Object Count (optional)"
                  className="p-1.5 rounded-lg border border-slate-300"
                />
                <input
                  value={blk.mathRelationship || ''}
                  onChange={(e) => setPgBlocks((prev) => prev.map((x, i) => (i === idx ? { ...x, mathRelationship: e.target.value } : x)))}
                  placeholder="Math Relationship (optional, e.g., 5 = five stars)"
                  className="p-1.5 rounded-lg border border-slate-300"
                />
              </div>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={savingPage}
          className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold flex items-center gap-1.5 cursor-pointer"
        >
          {savingPage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileCheck2 className="w-3.5 h-3.5" />}
          <span>Save &amp; Run Stage 5 Validation</span>
        </button>
      </form>
    </div>
  );
};
