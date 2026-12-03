import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Printer,
  FileText,
  Search,
  CheckCircle2,
  Sparkles,
  BookOpen,
  Filter,
  RefreshCw,
  Plus,
  Database
} from 'lucide-react';
import { AgeCohortId, ResourceVaultItem } from '../../types';
import { resourceVaultItems as SEED_RESOURCE_VAULT_ITEMS } from '../../data/ageCohortsData';
import { StorageService } from '../../services/storage';
import { sound } from '../../utils/audio';

interface ResourceVaultModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCohort?: AgeCohortId;
}

export const ResourceVaultModal: React.FC<ResourceVaultModalProps> = ({
  isOpen,
  onClose,
  defaultCohort
}) => {
  const [selectedCohort, setSelectedCohort] = useState<string>(defaultCohort || 'all');
  const [searchQuery, setSearchQuery] = useState('');
  const [vaultItems, setVaultItems] = useState<ResourceVaultItem[]>(SEED_RESOURCE_VAULT_ITEMS);
  const [activeItem, setActiveItem] = useState<ResourceVaultItem>(SEED_RESOURCE_VAULT_ITEMS[0]);
  const [copied, setCopied] = useState(false);
  const [dbSource, setDbSource] = useState<'database' | 'seed'>('seed');
  const [loadingDb, setLoadingDb] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Study Guide');
  const [newCohort, setNewCohort] = useState<AgeCohortId>('academy');
  const [newBadge, setNewBadge] = useState('DB Resource');
  const [newDescription, setNewDescription] = useState('');
  const [newContent, setNewContent] = useState('');
  const [savingItem, setSavingItem] = useState(false);

  const activeUser = StorageService.getActiveUser();
  const canManageResources = activeUser?.role === 'admin' || activeUser?.role === 'teacher';

  const loadVaultFromDb = async () => {
    setLoadingDb(true);
    try {
      const res = await fetch('/api/resources');
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.success && Array.isArray(data.items) && data.items.length > 0) {
        setVaultItems(data.items);
        setDbSource(data.source === 'database' ? 'database' : 'seed');
        setActiveItem((prev) => data.items.find((i: ResourceVaultItem) => i.id === prev?.id) || data.items[0]);
      }
    } catch {
      setDbSource('seed');
    } finally {
      setLoadingDb(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadVaultFromDb();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredItems = vaultItems.filter((item) => {
    const matchesCohort = selectedCohort === 'all' || item.cohort === selectedCohort;
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCohort && matchesSearch;
  });

  const handleDownload = (item: ResourceVaultItem) => {
    sound.playClick();
    const blob = new Blob([item.printableContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = item.downloadFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    sound.playSuccess();
  };

  const handlePrint = () => {
    sound.playClick();
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>${activeItem.title} - EduBridge Resource Vault</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, monospace; padding: 30px; line-height: 1.6; color: #1e293b; }
            h1 { font-size: 20px; border-bottom: 2px solid #0284c7; padding-bottom: 8px; }
            pre { white-space: pre-wrap; font-family: monospace; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 13px; }
            .badge { display: inline-block; padding: 4px 10px; background: #e0f2fe; color: #0369a1; border-radius: 6px; font-size: 12px; font-weight: bold; margin-bottom: 12px; }
          </style>
        </head>
        <body>
          <div class="badge">${activeItem.cohortLabel}</div>
          <h1>${activeItem.title}</h1>
          <p><strong>Category:</strong> ${activeItem.category}</p>
          <pre>${activeItem.printableContent}</pre>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const handleCopy = () => {
    sound.playClick();
    navigator.clipboard.writeText(activeItem.printableContent);
    setCopied(true);
    sound.playSuccess();
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim() || !newContent.trim()) return;
    sound.playClick();
    setSavingItem(true);
    const cohortLabels: Record<AgeCohortId, string> = {
      early: 'Ages 5–8: Little Explorers',
      junior: 'Ages 9–14: Junior Scholars',
      academy: 'Ages 15–24: Academy & Exams',
      pro: 'Ages 25–54: Professional Fluency',
      senior: 'Ages 55+: Golden Age'
    };
    try {
      const res = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cohort: newCohort,
          cohortLabel: cohortLabels[newCohort],
          title: newTitle.trim(),
          category: newCategory.trim() || 'Study Guide',
          description: newDescription.trim(),
          badge: newBadge.trim() || 'DB Resource',
          printableContent: newContent
        })
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.success && Array.isArray(data.items)) {
        sound.playSuccess();
        setVaultItems(data.items);
        setDbSource('database');
        const created = data.items.find((i: ResourceVaultItem) => i.id === data.id);
        if (created) setActiveItem(created);
        setShowAddForm(false);
        setNewTitle('');
        setNewDescription('');
        setNewContent('');
      }
    } finally {
      setSavingItem(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-6xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-700 via-blue-600 to-teal-600 px-6 py-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center backdrop-blur-md">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black tracking-tight">EduBridge Universal Resource Vault</h2>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-white/20 text-white">
                  Ages 5 to 100+
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-400/20 border border-emerald-200/40 text-emerald-100">
                  <Database className="w-3 h-3" />
                  <span>{dbSource === 'database' ? 'Database Synced' : 'Seed Ready'}</span>
                </span>
              </div>
              <p className="text-xs text-blue-100">
                Curated printable study sheets, cheat-sheets, and offline references for all 5 developmental stages.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Close Vault"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/80 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-4 h-4 text-slate-500 shrink-0" />
            <select
              value={selectedCohort}
              onChange={(e) => {
                sound.playClick();
                setSelectedCohort(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Developmental Stages (Ages 5–100+)</option>
              <option value="early">🧸 Ages 5–8: Little Explorers</option>
              <option value="junior">🎒 Ages 9–14: Junior Scholars</option>
              <option value="academy">🎓 Ages 15–24: Academy &amp; Exams</option>
              <option value="pro">💼 Ages 25–54: Professional Fluency</option>
              <option value="senior">🌿 Ages 55+: Golden Age</option>
            </select>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search cheat-sheets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-white text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="button"
              onClick={() => { sound.playClick(); loadVaultFromDb(); }}
              disabled={loadingDb}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              title="Reload resources from database"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDb ? 'animate-spin' : ''}`} />
            </button>
            {canManageResources && (
              <button
                type="button"
                onClick={() => { sound.playClick(); setShowAddForm(!showAddForm); }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAddForm ? 'Close' : 'Add Resource'}</span>
              </button>
            )}
          </div>
        </div>

        {showAddForm && canManageResources && (
          <form onSubmit={handleCreateResource} className="p-4 bg-indigo-50/60 border-b border-indigo-200 space-y-2.5 shrink-0">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Resource Title *"
                className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs"
              />
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Category (e.g., IELTS Writing)"
                className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs"
              />
              <select
                value={newCohort}
                onChange={(e) => setNewCohort(e.target.value as AgeCohortId)}
                className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-bold"
              >
                <option value="early">Ages 5–8: Little Explorers</option>
                <option value="junior">Ages 9–14: Junior Scholars</option>
                <option value="academy">Ages 15–24: Academy &amp; Exams</option>
                <option value="pro">Ages 25–54: Professional Fluency</option>
                <option value="senior">Ages 55+: Golden Age</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Short description *"
                className="sm:col-span-2 px-3 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs"
              />
              <input
                type="text"
                value={newBadge}
                onChange={(e) => setNewBadge(e.target.value)}
                placeholder="Badge label"
                className="px-3 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs"
              />
            </div>
            <textarea
              rows={3}
              required
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Printable study sheet content *"
              className="w-full px-3 py-1.5 rounded-xl border border-indigo-200 bg-white text-xs font-mono"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingItem}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                {savingItem ? 'Saving to Database...' : 'Save Resource to Database'}
              </button>
            </div>
          </form>
        )}

        {/* Split Content: Left List / Right Preview */}
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          
          {/* List Sidebar */}
          <div className="md:col-span-5 border-r border-slate-200 overflow-y-auto p-3 space-y-2.5 bg-slate-50/50">
            {filteredItems.map((item) => {
              const isSelected = activeItem.id === item.id;
              const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim() || !newContent.trim()) return;
    sound.playClick();
    setSavingItem(true);
    const cohortLabels: Record<AgeCohortId, string> = {
      early: 'Ages 5–8: Little Explorers',
      junior: 'Ages 9–14: Junior Scholars',
      academy: 'Ages 15–24: Academy & Exams',
      pro: 'Ages 25–54: Professional Fluency',
      senior: 'Ages 55+: Golden Age'
    };
    try {
      const res = await fetch('/api/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cohort: newCohort,
          cohortLabel: cohortLabels[newCohort],
          title: newTitle.trim(),
          category: newCategory.trim() || 'Study Guide',
          description: newDescription.trim(),
          badge: newBadge.trim() || 'DB Resource',
          printableContent: newContent
        })
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.success && Array.isArray(data.items)) {
        sound.playSuccess();
        setVaultItems(data.items);
        setDbSource('database');
        const created = data.items.find((i: ResourceVaultItem) => i.id === data.id);
        if (created) setActiveItem(created);
        setShowAddForm(false);
        setNewTitle('');
        setNewDescription('');
        setNewContent('');
      }
    } finally {
      setSavingItem(false);
    }
  };

  return (
                <div
                  key={item.id}
                  onClick={() => {
                    sound.playClick();
                    setActiveItem(item);
                  }}
                  className={`p-3.5 rounded-2xl cursor-pointer transition-all border text-left ${
                    isSelected
                      ? 'bg-white border-indigo-500 shadow-md ring-2 ring-indigo-500/10'
                      : 'bg-white/80 border-slate-200 hover:border-slate-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                      {item.badge}
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">{item.cohortLabel.split(':')[0]}</span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 leading-snug">{item.title}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">{item.description}</p>
                </div>
              );
            })}
          </div>

          {/* Right Document Preview */}
          <div className="md:col-span-7 flex flex-col min-h-0 overflow-hidden bg-white">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-white shrink-0">
              <div>
                <span className="text-[10px] font-black uppercase text-indigo-600">{activeItem.category}</span>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight">{activeItem.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                >
                  {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <FileText className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy'}</span>
                </button>
                <button
                  onClick={handlePrint}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => handleDownload(activeItem)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>

            {/* Document Content View - Symmetric High-Contrast Document Paper */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 font-mono text-xs sm:text-sm leading-relaxed rounded-2xl m-3 whitespace-pre-wrap border resource-vault-sheet shadow-2xs selection:bg-indigo-500 selection:text-white">
              {activeItem.printableContent}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

