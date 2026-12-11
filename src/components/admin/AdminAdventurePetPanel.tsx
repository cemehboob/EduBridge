import React, { useState, useEffect } from 'react';
import {
  Compass,
  Shield,
  Users,
  Layers,
  History,
  AlertTriangle,
  Search,
  Eye,
  Trophy
} from 'lucide-react';
import { SEED_ADVENTURE_ENVIRONMENTS, SEED_ADVENTURE_OBJECTS, SEED_PET_ACCESSORIES } from '../../data/adventurePetCatalogueData';
import type {
  AdminIdealScenario,
  BenchmarkCriterion,
  IdealSceneObjectSpec,
  PreviewExperienceConfig,
  ScenarioEvaluationRecord,
  ScenarioGuideSection
} from '../../types/adventureBenchmarks';
import type { AgeCohortId, UserAccount, UserRole } from '../../types';
import { StorageService } from '../../services/storage';
import type {
  AdventureAuditLog,
  AdventureCohortPermission,
  AdventureGlobalConfig,
  AdventurePermissionDecision,
  AdventureRolePermission,
  AdventureUserOverride
} from '../../types/adventurePet';

interface AdminAdventurePetPanelProps {
  users?: UserAccount[];
}

const COHORT_LABELS: Record<AgeCohortId, string> = {
  early: 'Little Explorers (Ages 3–8)',
  junior: 'Junior Scholars (Ages 9–14)',
  academy: 'Academy (Ages 15–24)',
  pro: 'Professional (Ages 25–54)',
  senior: 'Golden Age (Ages 55+)'
};

export const AdminAdventurePetPanel: React.FC<AdminAdventurePetPanelProps> = ({ users = [] }) => {
  const [tab, setTab] = useState<'global' | 'roles_cohorts' | 'users' | 'catalogues' | 'benchmarks' | 'audit'>('global');
  const [benchData, setBenchData] = useState<{
    scenarios: AdminIdealScenario[];
    guides: ScenarioGuideSection[];
    coverage: Array<any>;
    previewConfigs: Record<'adventure_world' | 'pet_academy', PreviewExperienceConfig>;
    previewCompletionsCount: number;
    guideHelpfulStats: { helpful: number; notHelpful: number };
    recentEvaluations: ScenarioEvaluationRecord[];
  } | null>(null);
  const [selectedScenarioCode, setSelectedScenarioCode] = useState<string>('SCEN_GARDEN_WORLD');
  const [editingBenchmark, setEditingBenchmark] = useState<boolean>(false);
  const [editDraft, setEditDraft] = useState<AdminIdealScenario | null>(null);
  const [editBrushCode, setEditBrushCode] = useState<string>('COZY_COTTAGE');
  const [savingBenchmark, setSavingBenchmark] = useState<boolean>(false);
  const [config, setConfig] = useState<AdventureGlobalConfig | null>(null);
  const [rolePerms, setRolePerms] = useState<AdventureRolePermission[]>([]);
  const [cohortPerms, setCohortPerms] = useState<AdventureCohortPermission[]>([]);
  const [overrides, setOverrides] = useState<AdventureUserOverride[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdventureAuditLog[]>([]);
  const [metrics, setMetrics] = useState<{ worldsCount: number; petsAdoptedCount: number; missionClaimsCount: number; ledgerTxCount: number } | null>(null);
  const [catalogues, setCatalogues] = useState<any>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [previewUser, setPreviewUser] = useState<{ name: string; decision: AdventurePermissionDecision } | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const activeUser = StorageService.getActiveUser();
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = `Bearer ${token}`;
    if (activeUser?.id) h['X-User-Id'] = activeUser.id;
    return h;
  };

  const loadDashboard = async () => {
    try {
      const res = await fetch('/api/adventure-pet/admin/dashboard', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setConfig(data.globalConfig);
        setRolePerms(data.rolePermissions || []);
        setCohortPerms(data.cohortPermissions || []);
        setOverrides(data.userOverrides || []);
        setAuditLogs(data.auditLogs || []);
        setMetrics(data.metrics || null);
        setCatalogues(data.catalogues || null);
      }
      const bRes = await fetch('/api/adventure-pet/admin/benchmarks', { headers: authHeaders(), cache: 'no-store' });
      const bData = await bRes.json().catch(() => ({}));
      if (bRes.ok && bData.success) {
        setBenchData(bData);
      }
    } catch {}
  };

  const updatePreviewCfg = async (exp: 'adventure_world' | 'pet_academy', patch: Partial<PreviewExperienceConfig>) => {
    const res = await fetch(`/api/adventure-pet/admin/previews/${exp}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(patch)
    });
    if (res.ok) {
      setNotice(`Updated ${exp} preview settings.`);
      loadDashboard();
    }
  };

  const buildIdealGridMap = (idealObjects: IdealSceneObjectSpec[]): Map<string, { objectCode: string; minQty: number }> => {
    const cellMap = new Map<string, { objectCode: string; minQty: number }>();
    const occupied = new Set<string>();
    const placeOnFree = (objectCode: string, minQty: number) => {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 6; c++) {
          const k = `${c}_${r}`;
          if (!occupied.has(k)) {
            occupied.add(k);
            cellMap.set(k, { objectCode, minQty });
            return;
          }
        }
      }
    };
    for (const io of idealObjects || []) {
      const qty = Math.max(1, Number(io.minQty || 1));
      const coords = Array.isArray(io.positions) && io.positions.length > 0
        ? io.positions
        : io.suggestedX !== undefined && io.suggestedY !== undefined
          ? [{ x: io.suggestedX, y: io.suggestedY }]
          : [];
      let placed = 0;
      for (const pos of coords) {
        const k = `${pos.x}_${pos.y}`;
        if (!occupied.has(k)) {
          occupied.add(k);
          cellMap.set(k, { objectCode: io.objectCode, minQty: qty });
          placed++;
        }
      }
      while (placed < qty) {
        placeOnFree(io.objectCode, qty);
        placed++;
      }
    }
    return cellMap;
  };

  const startEditingBenchmark = (scenario: AdminIdealScenario) => {
    setEditDraft(JSON.parse(JSON.stringify(scenario)));
    setEditingBenchmark(true);
  };

  const toggleEditGridCell = (col: number, row: number) => {
    if (!editDraft) return;
    const objMapLocal = new Map(SEED_ADVENTURE_OBJECTS.map((o) => [o.code, o]));
    const cellMap = buildIdealGridMap(editDraft.idealObjects);
    const key = `${col}_${row}`;
    const existing = cellMap.get(key);
    if (editBrushCode === '__ERASE__' || (existing && existing.objectCode === editBrushCode)) {
      cellMap.delete(key);
    } else {
      cellMap.set(key, { objectCode: editBrushCode, minQty: 1 });
    }
    // Rebuild idealObjects grouped by objectCode with exact positions & minQty
    const grouped = new Map<string, Array<{ x: number; y: number }>>();
    for (const [k, v] of cellMap.entries()) {
      const [xStr, yStr] = k.split('_');
      const arr = grouped.get(v.objectCode) || [];
      arr.push({ x: Number(xStr), y: Number(yStr) });
      grouped.set(v.objectCode, arr);
    }
    const nextIdealObjects: IdealSceneObjectSpec[] = Array.from(grouped.entries()).map(([code, positions]) => ({
      objectCode: code,
      minQty: positions.length,
      suggestedX: positions[0].x,
      suggestedY: positions[0].y,
      positions
    }));
    const derivedCats = Array.from(
      new Set(
        nextIdealObjects
          .map((io) => objMapLocal.get(io.objectCode)?.category)
          .filter((c): c is NonNullable<typeof c> => Boolean(c))
      )
    );
    setEditDraft({
      ...editDraft,
      idealObjects: nextIdealObjects,
      requiredCategories: derivedCats.length > 0 ? derivedCats : editDraft.requiredCategories
    });
  };

  const saveEditedBenchmark = async () => {
    if (!editDraft) return;
    const weightSum = editDraft.scoringCriteria.reduce((acc, c) => acc + Number(c.weight || 0), 0);
    if (weightSum !== 100) {
      setNotice(`Cannot save: Scoring criteria weights must sum to 100% (currently ${weightSum}%).`);
      return;
    }
    setSavingBenchmark(true);
    try {
      const res = await fetch(`/api/adventure-pet/admin/benchmarks/${encodeURIComponent(editDraft.scenarioCode)}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(editDraft)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setNotice(`Saved benchmark ${editDraft.name} (v${data.scenario?.version ?? editDraft.version + 1}).`);
        setEditingBenchmark(false);
        setEditDraft(null);
        await loadDashboard();
      } else {
        setNotice(data.error || 'Failed to save benchmark.');
      }
    } finally {
      setSavingBenchmark(false);
    }
  };

  const explainCriterionFormula = (
    scenario: AdminIdealScenario,
    sc: BenchmarkCriterion,
    objMapLocal: Map<string, (typeof SEED_ADVENTURE_OBJECTS)[number]>
  ): string => {
    if (scenario.experienceId === 'pet_academy') {
      if (sc.key === 'required_objects') return '100% of weight once the student has adopted at least 1 active pet in AI Pet Academy.';
      if (sc.key === 'object_categories') {
        const target = scenario.minPetHappiness ?? 80;
        return `Proportional to average of (Happiness + Energy + Cleanliness) ÷ 3 compared to target ${target}% (caps at 100%).`;
      }
      if (sc.key === 'environment_elements') {
        const reqAcc = scenario.minPetAccessories ?? 1;
        return `Proportional to equipped accessories/habitats ÷ ${reqAcc} required item(s) (caps at 100%).`;
      }
      if (sc.key === 'objectives_completed') {
        const reqLvl = scenario.minPetLevel ?? 2;
        return `Proportional to pet Academy Level ÷ Level ${reqLvl} target (earned via Train & Explore XP).`;
      }
      return '100% of weight when Pet XP > 0 (40% baseline if adopted with 0 XP yet).';
    }
    if (sc.key === 'required_objects') {
      const list = scenario.idealObjects
        .map((io) => `${io.minQty}× ${objMapLocal.get(io.objectCode)?.name || io.objectCode}`)
        .join(', ');
      return `Equal partial credit across each required item (${list || 'any structure'}). Exact coordinates are NOT forced — creative placement counts!`;
    }
    if (sc.key === 'object_categories') {
      return `Equal credit for placing at least 1 item from each required category: ${(scenario.requiredCategories || []).join(', ') || 'any'}.`;
    }
    if (sc.key === 'environment_elements') {
      return `100% when student is actively building inside ${scenario.environmentOrActivityCode} with ≥ 1 structure placed (50% if empty).`;
    }
    if (sc.key === 'objectives_completed') {
      return `Proportional to total structures placed ÷ ${scenario.minTotalStructures} minimum structures (caps at 100%).`;
    }
    return 'Rewards spreading items across multiple rows & columns: min(100%, (distinctCols + distinctRows) ÷ 4 × 100%).';
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const updateGlobal = async (patch: Partial<AdventureGlobalConfig>, label: string) => {
    const res = await fetch('/api/adventure-pet/admin/config', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ ...patch, reason: label })
    });
    if (res.ok) {
      setNotice(`Saved: ${label}`);
      loadDashboard();
    }
  };

  const updateRole = async (role: UserRole, patch: Partial<AdventureRolePermission>) => {
    const res = await fetch('/api/adventure-pet/admin/permissions/role', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ role, ...patch, reason: `Admin role permission update (${role})` })
    });
    if (res.ok) {
      setNotice(`Updated ${role} role permissions.`);
      loadDashboard();
    }
  };

  const updateCohort = async (cohort: AgeCohortId, patch: Partial<AdventureCohortPermission>) => {
    const res = await fetch('/api/adventure-pet/admin/permissions/cohort', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ cohort, ...patch, reason: `Admin age-cohort permission update (${cohort})` })
    });
    if (res.ok) {
      setNotice(`Updated ${COHORT_LABELS[cohort]} permissions.`);
      loadDashboard();
    }
  };

  const setUserOverride = async (
    userId: string,
    mode: AdventureUserOverride['mode'],
    adv: AdventureUserOverride['adventureWorldOverride'] = 'inherit',
    pet: AdventureUserOverride['petAcademyOverride'] = 'inherit'
  ) => {
    const res = await fetch('/api/adventure-pet/admin/permissions/user', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        userId,
        mode,
        adventureWorldOverride: adv,
        petAcademyOverride: pet,
        reason: overrideReason.trim() || `Admin override -> ${mode}`
      })
    });
    if (res.ok) {
      setNotice(`Updated override for user ${userId} -> ${mode.toUpperCase()}.`);
      loadDashboard();
    }
  };

  const previewEffective = async (u: UserAccount) => {
    const res = await fetch(`/api/adventure-pet/admin/preview-user/${encodeURIComponent(u.id)}`, {
      headers: authHeaders(),
      cache: 'no-store'
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      setPreviewUser({ name: u.name, decision: data.permission });
    }
  };

  const filteredUsers = users
    .filter((u) => {
      if (!userSearch.trim()) return true;
      const q = userSearch.toLowerCase();
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q);
    })
    .slice(0, 10);

  return (
    <div className="bg-white rounded-3xl p-6 border border-emerald-200 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <Compass className="w-6 h-6 text-emerald-600" />
          <div>
            <h3 className="text-xl font-black text-slate-900">
              Adventure &amp; Pet World Governance
            </h3>
            <p className="text-xs text-slate-500">
              Global emergency controls, independent Adventure World &amp; AI Pet Academy toggles, 4-role &amp; 5-cohort permissions, individual overrides &amp; audit trail.
            </p>
          </div>
        </div>
        {notice && <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl">{notice}</span>}
      </div>

      {/* Metrics Strip */}
      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <span className="font-bold text-emerald-700 block">Active Student Worlds</span>
            <span className="text-xl font-black text-emerald-950">{metrics.worldsCount}</span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
            <span className="font-bold text-amber-700 block">Adopted Pets</span>
            <span className="text-xl font-black text-amber-950">{metrics.petsAdoptedCount}</span>
          </div>
          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
            <span className="font-bold text-indigo-700 block">Verified Mission Claims</span>
            <span className="text-xl font-black text-indigo-950">{metrics.missionClaimsCount}</span>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="font-bold text-slate-600 block">Ledger Transactions</span>
            <span className="text-xl font-black text-slate-900">{metrics.ledgerTxCount}</span>
          </div>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'global', label: 'Global & Maintenance', icon: <Shield className="w-4 h-4" /> },
          { id: 'roles_cohorts', label: 'Roles & 5 Age Groups', icon: <Layers className="w-4 h-4" /> },
          { id: 'users', label: `Individual Users (${overrides.length})`, icon: <Users className="w-4 h-4" /> },
          { id: 'catalogues', label: 'Catalogues & Missions', icon: <Compass className="w-4 h-4" /> },
          { id: 'benchmarks', label: `Ideal Benchmarks & Guides (${benchData?.scenarios?.length || 0})`, icon: <Trophy className="w-4 h-4" /> },
          { id: 'audit', label: `Audit Trail (${auditLogs.length})`, icon: <History className="w-4 h-4" /> }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              tab === t.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 1. Global Controls */}
      {tab === 'global' && config && (
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-black text-rose-950">Master Section Control (Precedence Level 2)</h4>
                <p className="text-rose-800">
                  Disabling the section immediately blocks both experiences without deleting any student worlds, pets, or ledger history.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => updateGlobal({ sectionEnabled: !config.sectionEnabled }, `Master section ${!config.sectionEnabled ? 'enabled' : 'disabled'}`)}
                className={`px-4 py-2 rounded-xl font-black cursor-pointer ${
                  config.sectionEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                }`}
              >
                Section: {config.sectionEnabled ? 'ENABLED' : 'DISABLED'}
              </button>
              <button
                onClick={() => updateGlobal({ menuVisible: !config.menuVisible }, `Top menu ${!config.menuVisible ? 'shown' : 'hidden'}`)}
                className={`px-4 py-2 rounded-xl font-black cursor-pointer ${
                  config.menuVisible ? 'bg-indigo-600 text-white' : 'bg-slate-600 text-white'
                }`}
              >
                Menu: {config.menuVisible ? 'VISIBLE' : 'HIDDEN'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
              <h4 className="font-black text-slate-900">🗺️ Adventure World (Independent Control)</h4>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => updateGlobal({ adventureWorldEnabled: !config.adventureWorldEnabled }, 'Toggle Adventure World')}
                  className={`px-3 py-1.5 rounded-xl font-black cursor-pointer ${
                    config.adventureWorldEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  }`}
                >
                  {config.adventureWorldEnabled ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  onClick={() => updateGlobal({ adventureMaintenance: !config.adventureMaintenance }, 'Toggle Adventure World Maintenance')}
                  className={`px-3 py-1.5 rounded-xl font-black cursor-pointer ${
                    config.adventureMaintenance ? 'bg-amber-500 text-white' : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  Maintenance: {config.adventureMaintenance ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <span className="text-[11px] font-black text-slate-600 block">Allowed Visual Models (User Switcher):</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['enable2d', '2D'],
                      ['enable25d', '2.5D'],
                      ['enable3d', '3D']
                    ] as const
                  ).map(([k, label]) => {
                    const active = config.adventureViewModes?.[k] !== false;
                    return (
                      <button
                        key={k}
                        onClick={() =>
                          updateGlobal(
                            { adventureViewModes: { ...config.adventureViewModes, [k]: !active } },
                            `Adventure World ${label} model ${!active ? 'enabled' : 'disabled'}`
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                          active ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {active ? '✓ ' : '✕ '}{label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
              <h4 className="font-black text-slate-900">🐾 AI Pet Academy (Independent Control)</h4>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => updateGlobal({ petAcademyEnabled: !config.petAcademyEnabled }, 'Toggle AI Pet Academy')}
                  className={`px-3 py-1.5 rounded-xl font-black cursor-pointer ${
                    config.petAcademyEnabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  }`}
                >
                  {config.petAcademyEnabled ? 'Enabled' : 'Disabled'}
                </button>
                <button
                  onClick={() => updateGlobal({ petMaintenance: !config.petMaintenance }, 'Toggle AI Pet Academy Maintenance')}
                  className={`px-3 py-1.5 rounded-xl font-black cursor-pointer ${
                    config.petMaintenance ? 'bg-amber-500 text-white' : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  Maintenance: {config.petMaintenance ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <span className="text-[11px] font-black text-slate-600 block">Allowed Visual Models (User Switcher):</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['enable2d', '2D'],
                      ['enable25d', '2.5D'],
                      ['enable3d', '3D']
                    ] as const
                  ).map(([k, label]) => {
                    const active = config.petViewModes?.[k] !== false;
                    return (
                      <button
                        key={k}
                        onClick={() =>
                          updateGlobal(
                            { petViewModes: { ...config.petViewModes, [k]: !active } },
                            `AI Pet Academy ${label} model ${!active ? 'enabled' : 'disabled'}`
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${
                          active ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {active ? '✓ ' : '✕ '}{label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center gap-3">
            <button
              onClick={() =>
                updateGlobal(
                  { disabledBehavior: config.disabledBehavior === 'hide' ? 'maintenance' : 'hide' },
                  'Toggle disabled behavior'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 font-black cursor-pointer"
            >
              When Disabled: {config.disabledBehavior === 'hide' ? 'Hide Completely' : 'Show Maintenance Message'}
            </button>
            <button
              onClick={() =>
                updateGlobal(
                  { allowIndividualGrantOverride: !config.allowIndividualGrantOverride },
                  'Toggle individual grant override policy'
                )
              }
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 font-black cursor-pointer"
            >
              Individual Grants Override Role: {config.allowIndividualGrantOverride ? 'ALLOWED' : 'BLOCKED'}
            </button>
            <button
              onClick={() => updateGlobal({ aiCompanionEnabled: !config.aiCompanionEnabled }, 'Toggle AI Companion')}
              className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 font-black cursor-pointer"
            >
              AI Companion Hints: {config.aiCompanionEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}

      {/* 2. Role & 5 Age-Cohort Permissions */}
      {tab === 'roles_cohorts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl border border-slate-200 space-y-2.5">
            <h4 className="font-black text-slate-900">User-Type (Role) Permissions</h4>
            {rolePerms.map((rp) => (
              <div key={rp.role} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black uppercase text-slate-800">{rp.role}</span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => updateRole(rp.role, { sectionAllowed: !rp.sectionAllowed })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${rp.sectionAllowed ? 'bg-emerald-600 text-white' : 'bg-rose-100 text-rose-800'}`}
                  >
                    Section: {rp.sectionAllowed ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => updateRole(rp.role, { adventureWorldAllowed: !rp.adventureWorldAllowed })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${rp.adventureWorldAllowed ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                  >
                    Adventure: {rp.adventureWorldAllowed ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => updateRole(rp.role, { petAcademyAllowed: !rp.petAcademyAllowed })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${rp.petAcademyAllowed ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'}`}
                  >
                    Pets: {rp.petAcademyAllowed ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-2xl border border-slate-200 space-y-2.5">
            <h4 className="font-black text-slate-900">5 Preserved Age-Group Permissions</h4>
            {cohortPerms.map((cp) => (
              <div key={cp.cohort} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-slate-800">{COHORT_LABELS[cp.cohort]}</span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => updateCohort(cp.cohort, { sectionAllowed: !cp.sectionAllowed })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${cp.sectionAllowed ? 'bg-emerald-600 text-white' : 'bg-rose-100 text-rose-800'}`}
                  >
                    Section: {cp.sectionAllowed ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => updateCohort(cp.cohort, { adventureWorldAllowed: !cp.adventureWorldAllowed })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${cp.adventureWorldAllowed ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'}`}
                  >
                    Adv: {cp.adventureWorldAllowed ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() => updateCohort(cp.cohort, { petAcademyAllowed: !cp.petAcademyAllowed })}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${cp.petAcademyAllowed ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600'}`}
                  >
                    Pet: {cp.petAcademyAllowed ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Individual User Overrides & Effective Permission Preview */}
      {tab === 'users' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user by name, email, or ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <input
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="Audit reason (optional)"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-300 font-semibold"
            />
          </div>

          {previewUser && (
            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
              <div className="font-black text-indigo-950">Effective Permission Preview: {previewUser.name}</div>
              <p className="text-indigo-800 mt-0.5">
                Section: <strong>{previewUser.decision.sectionAllowed ? 'ALLOWED' : 'BLOCKED'}</strong> •
                Menu: <strong>{previewUser.decision.menuVisible ? 'VISIBLE' : 'HIDDEN'}</strong> •
                Adventure: <strong>{previewUser.decision.adventureWorldAllowed ? 'ON' : 'OFF'}</strong> •
                Pets: <strong>{previewUser.decision.petAcademyAllowed ? 'ON' : 'OFF'}</strong> •
                Rule: <code className="font-mono">{previewUser.decision.precedenceRule}</code>
              </p>
            </div>
          )}

          <div className="space-y-2 max-h-72 overflow-y-auto">
            {filteredUsers.map((u) => {
              const ov = overrides.find((o) => o.userId === u.id);
              return (
                <div key={u.id} className="p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-black text-slate-900">{u.name}</span>{' '}
                    <span className="text-slate-500">({u.role} • {u.email})</span>
                    {ov && <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-black uppercase text-[10px]">{ov.mode}</span>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button onClick={() => previewEffective(u)} className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-bold flex items-center gap-1 cursor-pointer">
                      <Eye className="w-3 h-3" /> Preview
                    </button>
                    <button onClick={() => setUserOverride(u.id, 'grant', 'allow', 'allow')} className="px-2 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold cursor-pointer">Grant</button>
                    <button onClick={() => setUserOverride(u.id, 'hide_menu')} className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold cursor-pointer">Hide Menu</button>
                    <button onClick={() => setUserOverride(u.id, 'suspend')} className="px-2 py-1 rounded-lg bg-rose-100 text-rose-800 font-bold cursor-pointer">Suspend</button>
                    <button onClick={() => setUserOverride(u.id, 'default')} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer">Restore Default</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Catalogues & Missions */}
      {tab === 'catalogues' && catalogues && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
            <h4 className="font-black text-slate-900">Environments ({catalogues.environments?.length || 0})</h4>
            {(catalogues.environments || []).map((e: any) => (
              <div key={e.id} className="flex justify-between">
                <span>{e.icon} {e.name}</span>
                <span className="text-slate-500">{e.unlockCostCoins}c / {e.requiredLearningCount}L</span>
              </div>
            ))}
          </div>
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
            <h4 className="font-black text-slate-900">Pets ({catalogues.pets?.length || 0})</h4>
            {(catalogues.pets || []).map((p: any) => (
              <div key={p.id} className="flex justify-between">
                <span>{p.icon} {p.name}</span>
                <span className="text-slate-500">{p.unlockCostCoins}c / {p.requiredLearningCount}L</span>
              </div>
            ))}
          </div>
          <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5">
            <h4 className="font-black text-slate-900">Learning Missions ({catalogues.missions?.length || 0})</h4>
            {(catalogues.missions || []).map((m: any) => (
              <div key={m.id} className="flex justify-between">
                <span>🎯 {m.title}</span>
                <span className="text-emerald-700 font-bold">{m.requiredActivities} acts • +{m.rewardXp}XP</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4B. ADMIN-ONLY Ideal Scenarios, Coverage Dashboard, Preview Controls & Comparisons */}
      {tab === 'benchmarks' && benchData && (() => {
        const selectedScenario =
          benchData.scenarios.find((s) => s.scenarioCode === selectedScenarioCode) || benchData.scenarios[0] || null;
        const objMap = new Map(SEED_ADVENTURE_OBJECTS.map((o) => [o.code, o]));

        return (
          <div className="space-y-5 text-xs">
            {/* Preview Controls (3-5s One-Time Student Intro) */}
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-black text-indigo-950">🎬 Student One-Time Preview Settings (Strictly Separate from Benchmarks)</h4>
                <span className="font-bold text-indigo-800">
                  Completions: {benchData.previewCompletionsCount} • Guide Feedback: 👍 {benchData.guideHelpfulStats.helpful} / 👎 {benchData.guideHelpfulStats.notHelpful}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(['adventure_world', 'pet_academy'] as const).map((exp) => {
                  const pcfg = benchData.previewConfigs[exp];
                  return (
                    <div key={exp} className="p-3 rounded-xl bg-white border border-indigo-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-slate-900">{exp === 'adventure_world' ? '🗺️ Adventure World Preview' : '🐾 AI Pet Academy Preview'}</div>
                        <div className="text-[11px] text-slate-500">Duration: {pcfg.durationSec}s (3–5s allowed)</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {[3, 4, 5].map((sec) => (
                          <button
                            key={sec}
                            onClick={() => updatePreviewCfg(exp, { durationSec: sec })}
                            className={`px-2 py-1 rounded-lg font-black cursor-pointer ${pcfg.durationSec === sec ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                          >
                            {sec}s
                          </button>
                        ))}
                        <button
                          onClick={() => updatePreviewCfg(exp, { enabled: !pcfg.enabled })}
                          className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${pcfg.enabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}
                        >
                          {pcfg.enabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Benchmark & How to Play Coverage Matrix */}
            <div className="p-4 rounded-2xl border border-slate-200 space-y-2">
              <h4 className="font-black text-slate-900">📊 Benchmark &amp; Mandatory How to Play Coverage Dashboard</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                      <th className="py-2 pr-2">Scenario</th>
                      <th className="py-2 px-2">Experience</th>
                      <th className="py-2 px-2">Ideal Scene</th>
                      <th className="py-2 px-2">Scoring 100%</th>
                      <th className="py-2 px-2">Published Guide</th>
                      <th className="py-2 px-2">Threshold</th>
                      <th className="py-2 pl-2">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {benchData.coverage.map((c: any) => {
                      const isSel = selectedScenario?.scenarioCode === c.scenarioCode;
                      return (
                        <tr key={c.scenarioCode} className={isSel ? 'bg-amber-50/80' : 'hover:bg-slate-50'}>
                          <td className="py-2 pr-2 font-bold text-slate-900">{c.name}</td>
                          <td className="py-2 px-2">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${c.experienceId === 'pet_academy' ? 'bg-fuchsia-100 text-fuchsia-800' : 'bg-emerald-100 text-emerald-800'}`}>
                              {c.experienceId === 'pet_academy' ? '🐾 Pet Academy' : '🗺️ Adventure World'}
                            </span>
                          </td>
                          <td className="py-2 px-2">{c.hasIdealScene ? <span className="text-emerald-700 font-black">✓ Complete</span> : <span className="text-rose-600 font-black">✕ Missing</span>}</td>
                          <td className="py-2 px-2">{c.hasScoring100 ? <span className="text-emerald-700 font-black">✓ 100%</span> : <span className="text-rose-600 font-black">✕ Invalid</span>}</td>
                          <td className="py-2 px-2">{c.hasCompleteGuide ? <span className="text-emerald-700 font-black">✓ Published</span> : <span className="text-amber-600 font-black">✕ Required</span>}</td>
                          <td className="py-2 px-2 font-mono font-bold">≥ {c.qualifyingThresholdPct}%</td>
                          <td className="py-2 pl-2">
                            <button
                              onClick={() => {
                                setSelectedScenarioCode(c.scenarioCode);
                                setEditingBenchmark(false);
                                setEditDraft(null);
                              }}
                              className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${isSel ? 'bg-amber-500 text-white' : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100'}`}
                            >
                              {isSel ? 'Viewing' : 'View / Edit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Confidential Admin Ideal Scenario Viewer & Editor (ALL Adventure Worlds + AI Pet Academy) */}
            {selectedScenario && (() => {
              const activeScenario = editingBenchmark && editDraft ? editDraft : selectedScenario;
              const isPetScenario = activeScenario.experienceId === 'pet_academy';
              const envMeta = SEED_ADVENTURE_ENVIRONMENTS.find((e) => e.code === activeScenario.environmentOrActivityCode);
              const idealGridMap = buildIdealGridMap(activeScenario.idealObjects);
              const totalIdealPieces = activeScenario.idealObjects.reduce((s, io) => s + Math.max(1, io.minQty), 0);
              const weightTotal = activeScenario.scoringCriteria.reduce((s, c) => s + Number(c.weight || 0), 0);
              return (
                <div className="p-4 rounded-2xl border-2 border-amber-300 bg-amber-50/40 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                          Admin-Only Confidential Benchmark
                        </span>
                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${isPetScenario ? 'bg-fuchsia-100 text-fuchsia-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {isPetScenario ? '🐾 AI Pet Academy' : `${envMeta?.icon || '🗺️'} ${envMeta?.name || activeScenario.environmentOrActivityCode}`}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                          Difficulty: {activeScenario.difficulty}
                        </span>
                      </div>
                      <h4 className="text-sm font-black text-slate-900 mt-1.5">
                        {activeScenario.name} (v{activeScenario.version})
                      </h4>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 font-black">
                        Qualifying Threshold: ≥ {activeScenario.qualifyingThresholdPct}%
                      </span>
                      {!editingBenchmark ? (
                        <button
                          onClick={() => startEditingBenchmark(selectedScenario)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-black cursor-pointer hover:bg-indigo-700"
                        >
                          ✏️ Edit Ideal &amp; Scoring
                        </button>
                      ) : (
                        <>
                          <button
                            disabled={savingBenchmark || weightTotal !== 100}
                            onClick={saveEditedBenchmark}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black cursor-pointer hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {savingBenchmark ? 'Saving...' : '💾 Save Benchmark'}
                          </button>
                          <button
                            onClick={() => {
                              setEditingBenchmark(false);
                              setEditDraft(null);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-black cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Ideal Scene Summary (editable) */}
                  {editingBenchmark && editDraft ? (
                    <div className="grid md:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-amber-200">
                      <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Ideal Scene Reference Summary</label>
                        <input
                          type="text"
                          value={editDraft.idealSceneSummary}
                          onChange={(e) => setEditDraft({ ...editDraft, idealSceneSummary: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Qualifying %</label>
                          <input
                            type="number"
                            min={10}
                            max={100}
                            value={editDraft.qualifyingThresholdPct}
                            onChange={(e) => setEditDraft({ ...editDraft, qualifyingThresholdPct: Number(e.target.value) })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-black"
                          />
                        </div>
                        {!isPetScenario ? (
                          <div>
                            <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Min Total Items</label>
                            <input
                              type="number"
                              min={1}
                              max={24}
                              value={editDraft.minTotalStructures}
                              onChange={(e) => setEditDraft({ ...editDraft, minTotalStructures: Number(e.target.value) })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-black"
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Min Pet Level</label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={editDraft.minPetLevel ?? 2}
                              onChange={(e) => setEditDraft({ ...editDraft, minPetLevel: Number(e.target.value) })}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-black"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-slate-700 bg-white/80 px-3 py-2 rounded-xl border border-amber-200">
                      <strong>Ideal Scene Reference:</strong> {activeScenario.idealSceneSummary}
                    </p>
                  )}

                  {/* Visual Ideal Scene (Adventure World 6x4 Grid OR AI Pet Academy Sanctuary Target) + Required Checklist */}
                  <div className="grid lg:grid-cols-12 gap-4 items-start">
                    {!isPetScenario ? (
                      <>
                        <div className="lg:col-span-6 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-black text-slate-800">
                              🗺️ Ideal 6×4 Island Layout ({totalIdealPieces} Structures Placed)
                            </span>
                            {editingBenchmark && (
                              <span className="text-[10px] font-bold text-indigo-700">Click any tile to place/remove</span>
                            )}
                          </div>
                          {editingBenchmark && (
                            <div className="flex flex-wrap gap-1.5 p-2 rounded-xl bg-white border border-indigo-200">
                              {SEED_ADVENTURE_OBJECTS.map((obj) => (
                                <button
                                  key={obj.code}
                                  onClick={() => setEditBrushCode(obj.code)}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                    editBrushCode === obj.code
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50'
                                  }`}
                                >
                                  {obj.icon} {obj.name.split(' ')[0]}
                                </button>
                              ))}
                              <button
                                onClick={() => setEditBrushCode('__ERASE__')}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                                  editBrushCode === '__ERASE__'
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                🗑️ Eraser
                              </button>
                            </div>
                          )}
                          <div
                            className={`grid grid-cols-6 gap-1.5 p-2.5 rounded-2xl border-2 border-emerald-300 bg-gradient-to-br ${envMeta?.themeGradient || 'from-emerald-100 to-teal-50'}`}
                          >
                            {Array.from({ length: 4 }).map((_, row) =>
                              Array.from({ length: 6 }).map((__, col) => {
                                const cell = idealGridMap.get(`${col}_${row}`);
                                const def = cell ? objMap.get(cell.objectCode) : null;
                                return (
                                  <button
                                    key={`${col}_${row}`}
                                    type="button"
                                    disabled={!editingBenchmark}
                                    onClick={() => editingBenchmark && toggleEditGridCell(col, row)}
                                    title={def ? `${def.name} (${def.category}) — Req: ×${cell?.minQty}` : `Plot (${col + 1}, ${row + 1})`}
                                    className={`relative aspect-square rounded-xl flex flex-col items-center justify-center border transition ${
                                      def
                                        ? 'bg-white/95 border-emerald-400 shadow-sm'
                                        : 'bg-white/60 border-white/70'
                                    } ${editingBenchmark ? 'cursor-pointer hover:ring-2 hover:ring-indigo-500' : 'cursor-default'}`}
                                  >
                                    {def ? (
                                      <>
                                        <span className="text-xl leading-none">{def.icon}</span>
                                        <span className="text-[8px] font-black text-slate-700 truncate max-w-[92%] mt-0.5">
                                          {def.name.split(' ')[0]}
                                        </span>
                                        {cell && cell.minQty > 1 && (
                                          <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-indigo-600 text-white text-[8px] font-black leading-tight">
                                            ×{cell.minQty}
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      <span className="text-[9px] text-slate-400 font-bold">·</span>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* Exact Required Structures & Categories Checklist */}
                        <div className="lg:col-span-6 space-y-2.5 bg-white p-3.5 rounded-2xl border border-amber-200">
                          <h5 className="font-black text-slate-900 text-xs">✅ Required Structures &amp; Category Targets</h5>
                          <div className="grid sm:grid-cols-2 gap-1.5">
                            {activeScenario.idealObjects.map((io) => {
                              const def = objMap.get(io.objectCode);
                              return (
                                <div key={io.objectCode} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-base">{def?.icon || '🏗️'}</span>
                                    <div className="min-w-0">
                                      <div className="font-black text-slate-900 text-[11px] truncate">{def?.name || io.objectCode}</div>
                                      <div className="text-[10px] text-slate-500 capitalize">{def?.category || 'structure'}</div>
                                    </div>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-black text-[10px] shrink-0">
                                    ×{io.minQty}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2 text-[11px]">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold">
                              Required Categories: <strong>{(activeScenario.requiredCategories || []).join(', ')}</strong>
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 font-bold">
                              Min Total Structures: <strong>{activeScenario.minTotalStructures}</strong>
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      /* AI Pet Academy Visual Ideal Sanctuary Target Card */
                      <>
                        <div className="lg:col-span-6 p-4 rounded-2xl border-2 border-fuchsia-300 bg-gradient-to-br from-fuchsia-50 via-purple-50 to-sky-50 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-black text-fuchsia-950 text-xs">🐾 Ideal AI Pet Sanctuary Target State</span>
                            <span className="px-2 py-0.5 rounded-full bg-fuchsia-600 text-white text-[10px] font-black">
                              Level ≥ {activeScenario.minPetLevel ?? 2}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 bg-white/85 p-3 rounded-xl border border-fuchsia-200">
                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-100 to-fuchsia-100 flex items-center justify-center text-3xl border border-fuchsia-200">
                              🦉
                            </div>
                            <div className="flex-1 space-y-1.5">
                              <div className="font-black text-slate-900 text-xs">Adopted &amp; Active Companion (+ Equipped Gear)</div>
                              {(['Happiness', 'Energy', 'Cleanliness'] as const).map((bar) => (
                                <div key={bar} className="flex items-center gap-2 text-[10px]">
                                  <span className="w-20 font-bold text-slate-600">{bar}</span>
                                  <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                                    <div
                                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                                      style={{ width: `${activeScenario.minPetHappiness ?? 80}%` }}
                                    />
                                  </div>
                                  <span className="font-black text-emerald-700 w-10 text-right">≥ {activeScenario.minPetHappiness ?? 80}%</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {SEED_PET_ACCESSORIES.slice(0, 4).map((acc) => (
                              <span key={acc.code} className="px-2 py-1 rounded-lg bg-white border border-fuchsia-200 text-[10px] font-bold text-slate-700">
                                {acc.icon} {acc.name}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Pet Academy Editable Target Parameters */}
                        <div className="lg:col-span-6 bg-white p-3.5 rounded-2xl border border-fuchsia-200 space-y-2.5">
                          <h5 className="font-black text-slate-900 text-xs">✅ AI Pet Academy Ideal Target Rules</h5>
                          {editingBenchmark && editDraft ? (
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="text-[10px] font-black text-slate-500 block mb-1">Care Avg Target %</label>
                                <input
                                  type="number"
                                  min={10}
                                  max={100}
                                  value={editDraft.minPetHappiness ?? 80}
                                  onChange={(e) => setEditDraft({ ...editDraft, minPetHappiness: Number(e.target.value) })}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-black text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-black text-slate-500 block mb-1">Min Accessories</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={10}
                                  value={editDraft.minPetAccessories ?? 1}
                                  onChange={(e) => setEditDraft({ ...editDraft, minPetAccessories: Number(e.target.value) })}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-black text-xs"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-black text-slate-500 block mb-1">Min Pet Level</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={editDraft.minPetLevel ?? 2}
                                  onChange={(e) => setEditDraft({ ...editDraft, minPetLevel: Number(e.target.value) })}
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-black text-xs"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <div className="p-2.5 rounded-xl bg-fuchsia-50 border border-fuchsia-100">
                                <div className="text-[10px] text-fuchsia-700 font-bold">Pet Adopted</div>
                                <div className="font-black text-slate-900">≥ 1 Active Pet</div>
                              </div>
                              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                                <div className="text-[10px] text-emerald-700 font-bold">Care Balance Avg</div>
                                <div className="font-black text-slate-900">≥ {activeScenario.minPetHappiness ?? 80}%</div>
                              </div>
                              <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100">
                                <div className="text-[10px] text-indigo-700 font-bold">Equipped Gear</div>
                                <div className="font-black text-slate-900">≥ {activeScenario.minPetAccessories ?? 1} Accessory</div>
                              </div>
                              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-100">
                                <div className="text-[10px] text-amber-700 font-bold">Training Growth</div>
                                <div className="font-black text-slate-900">Level ≥ {activeScenario.minPetLevel ?? 2} &amp; XP &gt; 0</div>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Exact 100% Scoring Breakdown Table (Crystal-Clear Admin Guide) */}
                  <div className="bg-white rounded-2xl border border-amber-200 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h5 className="font-black text-slate-900 text-xs">🧮 How Students Earn Their Score (100% Formula Breakdown)</h5>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${weightTotal === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        Total Weight: {weightTotal}% {weightTotal === 100 ? '✓ Valid' : '✕ Must Equal 100%'}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                            <th className="py-1.5 pr-2">Scoring Criterion</th>
                            <th className="py-1.5 px-2 w-24">Weight</th>
                            <th className="py-1.5 pl-2">How Student Points Are Calculated</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeScenario.scoringCriteria.map((sc, idx) => (
                            <tr key={sc.key}>
                              <td className="py-2 pr-2 font-black text-slate-900">{sc.label}</td>
                              <td className="py-2 px-2">
                                {editingBenchmark && editDraft ? (
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={sc.weight}
                                    onChange={(e) => {
                                      const next = [...editDraft.scoringCriteria];
                                      next[idx] = { ...next[idx], weight: Number(e.target.value) };
                                      setEditDraft({ ...editDraft, scoringCriteria: next });
                                    }}
                                    className="w-16 px-2 py-1 rounded-lg border border-indigo-300 font-black text-center"
                                  />
                                ) : (
                                  <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-black">{sc.weight}%</span>
                                )}
                              </td>
                              <td className="py-2 pl-2 text-slate-600">{explainCriterionFormula(activeScenario, sc, objMap)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Reward Tiers Scale */}
                    <div className="pt-2 border-t border-slate-100 grid sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'bronze', label: `🥉 Bronze (${activeScenario.qualifyingThresholdPct}–64%)`, cls: 'bg-orange-50 border-orange-200 text-orange-900' },
                          { id: 'silver', label: '🥈 Silver (65–79%)', cls: 'bg-slate-50 border-slate-200 text-slate-800' },
                          { id: 'gold', label: '🥇 Gold (80–94%)', cls: 'bg-amber-50 border-amber-200 text-amber-900' },
                          { id: 'platinum', label: '💎 Platinum (95–100%)', cls: 'bg-indigo-50 border-indigo-200 text-indigo-900' }
                        ] as const
                      ).map((t) => {
                        const rw = activeScenario.tierRewards?.[t.id];
                        const resStr = rw?.resources
                          ? Object.entries(rw.resources)
                              .map(([k, v]) => `+${v} ${k}`)
                              .join(', ')
                          : '';
                        return (
                          <div key={t.id} className={`p-2 rounded-xl border text-[10px] ${t.cls}`}>
                            <div className="font-black">{t.label}</div>
                            <div className="mt-0.5 opacity-90">+{rw?.xp ?? 0} XP {resStr ? `• ${resStr}` : ''}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Admin Ideal-vs-Actual Student Evaluation Reports */}
            <div className="p-4 rounded-2xl border border-slate-200 space-y-2">
              <h4 className="font-black text-slate-900">🔍 Admin Ideal-vs-Actual Student Evaluations ({benchData.recentEvaluations.length})</h4>
              {benchData.recentEvaluations.length === 0 ? (
                <p className="text-slate-500">No student challenge submissions evaluated yet.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {benchData.recentEvaluations.map((ev) => (
                    <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-black text-slate-900">{ev.studentName}</span> •{' '}
                        <span className="font-bold text-indigo-700">{ev.scenarioCode} (v{ev.scenarioVersion})</span>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {ev.criterionResults.map((cr) => `${cr.label}: ${cr.earnedPoints}/${cr.weight}`).join(' | ')}
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`px-2.5 py-1 rounded-full font-black uppercase ${ev.qualified ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                          {ev.achievementScore}% • {ev.tier}
                        </span>
                        <div className="text-[10px] text-slate-500 mt-0.5">{ev.evaluatedAt.slice(0, 19).replace('T', ' ')}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* 5. Audit Trail */}
      {tab === 'audit' && (
        <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
          {auditLogs.length === 0 ? (
            <p className="text-slate-500">No permission changes recorded yet.</p>
          ) : (
            auditLogs.map((a) => (
              <div key={a.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-black uppercase text-indigo-700 mr-1.5">[{a.targetType}]</span>
                  <span className="font-bold text-slate-900">{a.targetId}</span>
                  {a.reason && <span className="text-slate-600 ml-1.5">— {a.reason}</span>}
                </div>
                <span className="font-mono text-[10px] text-slate-500">{a.createdAt.slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
