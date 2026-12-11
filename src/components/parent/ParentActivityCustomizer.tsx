import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  BookMarked,
  Copy,
  Eye,
  Save,
  ShieldCheck
} from 'lucide-react';
import { SEED_EARLY_YEARS_ACTIVITIES } from '../../data/earlyYearsActivitiesData';
import type {
  ParentActivityCustomization,
  ParentContentLibrary,
  ParentCustomizationAdminConfig
} from '../../types/parentCustomization';

interface LinkedChildOption {
  id: string;
  name: string;
}

interface ParentActivityCustomizerProps {
  parentUserId: string;
  parentName: string;
  linkedChildren: LinkedChildOption[];
}

interface DraftObjectRow {
  objectName: string;
  objectLabel: string;
  emoji: string;
  audioText: string;
  category: string;
  countingQuantity?: number;
  distractors?: Array<{ label: string; emoji: string }>;
}

export const ParentActivityCustomizer: React.FC<ParentActivityCustomizerProps> = ({
  parentUserId,
  parentName,
  linkedChildren
}) => {
  const [subTab, setSubTab] = useState<'customize' | 'library'>('customize');
  const [config, setConfig] = useState<ParentCustomizationAdminConfig | null>(null);
  const [customizations, setCustomizations] = useState<ParentActivityCustomization[]>([]);
  const [libraries, setLibraries] = useState<ParentContentLibrary[]>([]);

  const childOptions: LinkedChildOption[] = [
    { id: parentUserId, name: `${parentName.split(' ')[0]}'s Toddler Session (Ages 3–5)` },
    ...linkedChildren
  ];

  const [selectedActivityId, setSelectedActivityId] = useState<string>(SEED_EARLY_YEARS_ACTIVITIES[0].id);
  const [selectedChildId, setSelectedChildId] = useState<string>(childOptions[0].id);
  const [aiPrompt, setAiPrompt] = useState('Add apples, bananas, mangoes, cars, buses and balls');
  const [aiCount, setAiCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [quotaInfo, setQuotaInfo] = useState<{ used: number; limit: number } | null>(null);

  // Manual add inputs
  const [manualName, setManualName] = useState('');
  const [manualEmoji, setManualEmoji] = useState('🍎');
  const [manualAudio, setManualAudio] = useState('');

  // Active draft review list
  const [draftItems, setDraftItems] = useState<DraftObjectRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Library reuse form
  const [libName, setLibName] = useState('');
  const [applyActivityMap, setApplyActivityMap] = useState<Record<string, string>>({});
  const [copyChildMap, setCopyChildMap] = useState<Record<string, string>>({});

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': parentUserId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const loadStudio = async () => {
    try {
      const res = await fetch('/api/parent-custom/studio', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setConfig(data.config);
        setCustomizations(data.customizations || []);
        setLibraries(data.libraries || []);
      }
    } catch {}
  };

  useEffect(() => {
    loadStudio();
  }, [parentUserId]);

  const selectedOriginal = SEED_EARLY_YEARS_ACTIVITIES.find((a) => a.id === selectedActivityId) || SEED_EARLY_YEARS_ACTIVITIES[0];

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    setGenerating(true);
    setNotice(null);
    try {
      const res = await fetch('/api/parent-custom/ai-generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          originalActivityId: selectedActivityId,
          targetStudentId: selectedChildId,
          prompt: aiPrompt.trim(),
          count: aiCount
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDraftItems((prev) => {
          const seen = new Set(prev.map((p) => p.objectName.toLowerCase()));
          const merged = [...prev];
          for (const it of data.items || []) {
            if (!seen.has(it.objectName.toLowerCase())) {
              merged.push(it);
              seen.add(it.objectName.toLowerCase());
            }
          }
          return merged;
        });
        setQuotaInfo({ used: data.quotaUsedToday, limit: data.quotaLimit });
        setNotice(`Generated ${data.items?.length || 0} DRAFT objects. Review, edit, or approve before publishing!`);
      } else {
        setNotice(data.error || 'AI generation failed.');
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleAddManual = () => {
    if (!manualName.trim()) return;
    setDraftItems((prev) => [
      ...prev,
      {
        objectName: manualName.trim(),
        objectLabel: manualName.trim(),
        emoji: manualEmoji.trim() || '🌟',
        audioText: manualAudio.trim() || manualName.trim(),
        category: 'manual',
        countingQuantity: (prev.length % 5) + 1
      }
    ]);
    setManualName('');
    setManualAudio('');
  };

  const handleSaveDraft = async (andPublish: boolean) => {
    if (draftItems.length === 0) {
      setNotice('Add at least one object (via AI or manually) before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/parent-custom/draft', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          originalActivityId: selectedActivityId,
          targetStudentId: selectedChildId,
          name: `${selectedOriginal.title} (Custom)`,
          items: draftItems
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setNotice(data.error || 'Failed to save draft.');
        return;
      }

      if (andPublish) {
        const pRes = await fetch(`/api/parent-custom/${encodeURIComponent(data.customization.id)}/publish`, {
          method: 'POST',
          headers: authHeaders()
        });
        const pData = await pRes.json();
        if (pRes.ok && pData.success) {
          setNotice(`Approved & Published v${pData.publishedVersionNumber}! Your child will now see these objects inside ${selectedOriginal.title}.`);
        } else {
          setNotice(pData.error || 'Saved as Draft, but publish failed.');
        }
      } else {
        setNotice('Saved as Draft! Review and click Approve & Publish when ready.');
      }
      await loadStudio();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (draftItems.length === 0) {
      setNotice('Generate or add objects first to save them into your Reusable Library.');
      return;
    }
    const name = libName.trim() || `${selectedOriginal.title} Collection`;
    const res = await fetch('/api/parent-custom/library', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        collectionName: name,
        ageSuitability: 'Ages 3-5',
        approveImmediately: true,
        items: draftItems
      })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setLibName('');
      setNotice(`Saved "${name}" to My Activity Content Library! You can reuse it across other activities or children.`);
      await loadStudio();
    } else {
      setNotice(data.error || 'Failed to save library collection.');
    }
  };

  const handlePublishExisting = async (custId: string) => {
    const res = await fetch(`/api/parent-custom/${encodeURIComponent(custId)}/publish`, {
      method: 'POST',
      headers: authHeaders()
    });
    if (res.ok) {
      setNotice('Customization approved & published!');
      await loadStudio();
    }
  };

  const handleToggleDisable = async (c: ParentActivityCustomization) => {
    const next = c.status === 'disabled' ? 'published' : 'disabled';
    const res = await fetch(`/api/parent-custom/${encodeURIComponent(c.id)}/status`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ status: next })
    });
    if (res.ok) {
      setNotice(`Customization ${next === 'disabled' ? 'disabled (original activity untouched)' : 're-enabled'}.`);
      await loadStudio();
    }
  };

  const handleCopyToChild = async (custId: string) => {
    const destId = copyChildMap[custId] || childOptions[0].id;
    const res = await fetch(`/api/parent-custom/${encodeURIComponent(custId)}/copy-to-child`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ destinationStudentId: destId })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setNotice('Created independent DRAFT copy for destination child! Review & Approve to publish.');
      await loadStudio();
    } else {
      setNotice(data.error || 'Copy failed.');
    }
  };

  const handleApplyLibrary = async (libraryId: string) => {
    const targetAct = applyActivityMap[libraryId] || SEED_EARLY_YEARS_ACTIVITIES[0].id;
    const res = await fetch(`/api/parent-custom/library/${encodeURIComponent(libraryId)}/apply`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        originalActivityId: targetAct,
        targetStudentId: selectedChildId
      })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setSubTab('customize');
      setNotice('Library collection applied as a new DRAFT customization! Review & click Approve & Publish.');
      await loadStudio();
    } else {
      setNotice(data.error || 'Failed to apply library collection.');
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-indigo-200 p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-xs font-black uppercase tracking-wider text-indigo-600 flex items-center gap-1">
            <ShieldCheck className="w-4 h-4" /> Isolated Child-Specific Personalization
          </span>
          <h3 className="text-xl font-black text-slate-900">
            Customize Learning Activities &amp; Content Library
          </h3>
          <p className="text-xs text-slate-500">
            Add familiar fruits, animals, vehicles, or vocabulary to toddler activities with AI or manually. Original global activities are never modified, and AI drafts require your approval before publishing.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSubTab('customize')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer ${
              subTab === 'customize' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            ✨ Customize Activities ({customizations.length})
          </button>
          <button
            onClick={() => setSubTab('library')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              subTab === 'library' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <BookMarked className="w-4 h-4" /> My Content Library ({libraries.length})
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs font-bold text-indigo-900">
          {notice}
        </div>
      )}

      {subTab === 'customize' && (
        <div className="space-y-5">
          {/* Step 1: Select Activity & Child */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-black text-slate-700 block mb-1">1. Select Existing Activity</label>
              <select
                value={selectedActivityId}
                onChange={(e) => setSelectedActivityId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
              >
                {SEED_EARLY_YEARS_ACTIVITIES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.category.replace('_', ' ')} • {a.rounds.length} original rounds)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-black text-slate-700 block mb-1">2. Select Target Child</label>
              <select
                value={selectedChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
              >
                {childOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Original Activity Preview (Read-Only) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div className="font-black text-slate-800">
              Original Activity (Read-Only — Never Modified): {selectedOriginal.title}
            </div>
            <p className="text-slate-600">{selectedOriginal.description}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {selectedOriginal.rounds.map((r) => (
                <span key={r.id} className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold">
                  {r.visualDisplay || '🧩'} {r.prompt}
                </span>
              ))}
            </div>
          </div>

          {/* Step 2: AI Generation + Manual Add */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {/* AI Generator */}
            <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-black text-violet-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-violet-600" /> AI-Assisted Object Generator
                </h4>
                {quotaInfo && (
                  <span className="text-[10px] font-bold text-violet-700">
                    AI Quota Today: {quotaInfo.used}/{quotaInfo.limit}
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Add apples, bananas, mangoes, cars, buses and balls"
                className="w-full px-3 py-2 rounded-xl border border-violet-300 bg-white font-semibold"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-bold text-violet-900">
                  Count:
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={aiCount}
                    onChange={(e) => setAiCount(Number(e.target.value))}
                    className="w-16 px-2 py-1 rounded-lg border border-violet-300 bg-white font-black"
                  />
                </label>
                <button
                  type="button"
                  disabled={generating || config?.aiGenerationEnabled === false}
                  onClick={handleGenerateAi}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white font-black cursor-pointer"
                >
                  {generating ? 'Generating Draft...' : '✨ Generate Draft with AI'}
                </button>
              </div>
            </div>

            {/* Manual Object Entry */}
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
              <h4 className="font-black text-emerald-950 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-600" /> Add Object Manually (No AI Quota Used)
              </h4>
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  placeholder="Object (e.g. Mango)"
                  className="col-span-2 px-3 py-2 rounded-xl border border-emerald-300 bg-white font-semibold"
                />
                <input
                  value={manualEmoji}
                  onChange={(e) => setManualEmoji(e.target.value)}
                  placeholder="Emoji 🥭"
                  className="px-3 py-2 rounded-xl border border-emerald-300 bg-white text-center text-base"
                />
              </div>
              <div className="flex gap-2">
                <input
                  value={manualAudio}
                  onChange={(e) => setManualAudio(e.target.value)}
                  placeholder="Spoken audio label (optional)"
                  className="flex-1 px-3 py-2 rounded-xl border border-emerald-300 bg-white font-semibold"
                />
                <button
                  type="button"
                  onClick={handleAddManual}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>

          {/* Step 3: Draft Preview & Approval Panel */}
          {draftItems.length > 0 && (
            <div className="p-4 rounded-2xl border-2 border-amber-300 bg-amber-50/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-black text-amber-950 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-amber-700" /> Draft Review ({draftItems.length} Parent-Added Objects — Not Yet Published)
                </h4>
                <button
                  type="button"
                  onClick={() => setDraftItems([])}
                  className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  Clear Draft
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {draftItems.map((it, idx) => (
                  <div key={`${it.objectName}_${idx}`} className="p-2.5 rounded-xl bg-white border border-amber-200 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-2xl">{it.emoji}</span>
                      <div className="min-w-0">
                        <input
                          value={it.objectLabel}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, objectLabel: e.target.value, objectName: e.target.value } : row))
                            )
                          }
                          className="font-black text-slate-900 border-b border-dashed border-slate-300 w-full focus:outline-none"
                        />
                        <div className="text-[10px] text-slate-500">🔊 {it.audioText}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDraftItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200">
                <div className="flex items-center gap-2">
                  <input
                    value={libName}
                    onChange={(e) => setLibName(e.target.value)}
                    placeholder="Collection name (e.g. My Fruits)"
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={handleSaveToLibrary}
                    className="px-3.5 py-2 rounded-xl bg-emerald-100 text-emerald-900 font-black text-xs cursor-pointer hover:bg-emerald-200"
                  >
                    📚 Save to Library
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveDraft(false)}
                    className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-black text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Draft Only
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveDraft(true)}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve &amp; Publish
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Existing Saved Customizations */}
          {customizations.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                Your Saved Child Customizations ({customizations.length})
              </h4>
              <div className="space-y-2">
                {customizations.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-slate-900">{c.originalActivityTitle}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            c.status === 'published'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.status === 'disabled'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.status} • v{c.versionNumber}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {c.items.map((it) => `${it.emoji} ${it.objectLabel}`).join(' • ')}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.status !== 'published' && (
                        <button
                          onClick={() => handlePublishExisting(c.id)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black cursor-pointer"
                        >
                          Approve &amp; Publish
                        </button>
                      )}
                      <button
                        onClick={() => handleToggleDisable(c)}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 text-slate-800 font-bold cursor-pointer"
                      >
                        {c.status === 'disabled' ? 'Enable' : 'Disable'}
                      </button>
                      {childOptions.length > 1 && (
                        <div className="flex items-center gap-1">
                          <select
                            value={copyChildMap[c.id] || childOptions[0].id}
                            onChange={(e) => setCopyChildMap((m) => ({ ...m, [c.id]: e.target.value }))}
                            className="px-2 py-1.5 rounded-xl border border-slate-300 bg-white text-[11px] font-bold"
                          >
                            {childOptions.map((ch) => (
                              <option key={ch.id} value={ch.id}>{ch.name}</option>
                            ))}
                          </select>
                          <button
                            onClick={() => handleCopyToChild(c.id)}
                            className="px-2.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-800 font-black flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> Copy
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reusable Private Content Library Tab */}
      {subTab === 'library' && (
        <div className="space-y-3 text-xs">
          {libraries.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200 text-slate-500 font-bold">
              No saved collections yet. Generate or add objects in &ldquo;Customize Activities&rdquo; and click &ldquo;Save to Library&rdquo; to reuse them across activities and children!
            </div>
          ) : (
            libraries.map((lib) => (
              <div key={lib.id} className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-black text-slate-900 text-sm">
                    📚 {lib.collectionName} <span className="text-xs font-bold text-emerald-700">({lib.items.length} items • Used {lib.usageCount}×)</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1">
                    {lib.items.map((it) => `${it.emoji} ${it.objectLabel}`).join(' • ')}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={applyActivityMap[lib.id] || SEED_EARLY_YEARS_ACTIVITIES[0].id}
                    onChange={(e) => setApplyActivityMap((m) => ({ ...m, [lib.id]: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    {SEED_EARLY_YEARS_ACTIVITIES.map((a) => (
                      <option key={a.id} value={a.id}>{a.title}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleApplyLibrary(lib.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
                  >
                    Use in Activity →
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
