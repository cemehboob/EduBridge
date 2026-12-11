import React, { useState, useEffect } from 'react';
import {
  Compass,
  Heart,
  Lock,
  Sparkles,
  Award,
  Hammer,
  CheckCircle2,
  Trash2,
  RefreshCw
} from 'lucide-react';
import type {
  AdventureEnvironmentDef,
  AdventureMissionDef,
  AdventureObjectDef,
  AdventurePermissionDecision,
  PetAccessoryDef,
  PetCatalogueDef,
  ResourceLedgerEntry,
  StudentPetRecord,
  StudentWorldState
} from '../../types/adventurePet';

interface AdventurePetHubProps {
  userId: string;
  userName: string;
  onXpSynced?: (deltaXp: number) => void;
}

const RESOURCE_META = [
  { key: 'wood', label: 'Wood', icon: '🪵', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  { key: 'stone', label: 'Stone', icon: '🪨', cls: 'bg-slate-100 text-slate-800 border-slate-300' },
  { key: 'seeds', label: 'Seeds', icon: '🌱', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
  { key: 'water', label: 'Water', icon: '💧', cls: 'bg-sky-50 text-sky-900 border-sky-200' },
  { key: 'energy', label: 'Energy', icon: '⚡', cls: 'bg-violet-50 text-violet-900 border-violet-200' },
  { key: 'coins', label: 'Coins', icon: '🪙', cls: 'bg-yellow-50 text-yellow-900 border-yellow-300' }
] as const;

export const AdventurePetHub: React.FC<AdventurePetHubProps> = ({ userId, userName, onXpSynced }) => {
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState<{ reason: string; maintenance: boolean } | null>(null);
  const [permission, setPermission] = useState<AdventurePermissionDecision | null>(null);
  const [activeExp, setActiveExp] = useState<'adventure' | 'pets' | 'missions'>('adventure');

  const [world, setWorld] = useState<StudentWorldState | null>(null);
  const [pets, setPets] = useState<StudentPetRecord[]>([]);
  const [environments, setEnvironments] = useState<AdventureEnvironmentDef[]>([]);
  const [objects, setObjects] = useState<AdventureObjectDef[]>([]);
  const [petCatalogue, setPetCatalogue] = useState<PetCatalogueDef[]>([]);
  const [accessories, setAccessories] = useState<PetAccessoryDef[]>([]);
  const [missions, setMissions] = useState<AdventureMissionDef[]>([]);
  const [verifiedLearningCount, setVerifiedLearningCount] = useState(0);
  const [claimedMissions, setClaimedMissions] = useState<string[]>([]);
  const [recentLedger, setRecentLedger] = useState<ResourceLedgerEntry[]>([]);
  const [aiCompanionEnabled, setAiCompanionEnabled] = useState(true);

  const [selectedBuildCode, setSelectedBuildCode] = useState<string>('COZY_COTTAGE');
  const [selectedPetId, setSelectedPetId] = useState<string | null>(null);
  const [adoptNickname, setAdoptNickname] = useState('');
  const [companionNote, setCompanionNote] = useState<string>(
    'Welcome! Complete EduBridge quizzes and games to earn verified building resources & unlock rare pets!'
  );
  const [toast, setToast] = useState<string | null>(null);

  const authHeaders = () => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = { 'Content-Type': 'application/json', 'X-User-Id': userId };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3400);
  };

  const loadHub = async () => {
    setLoading(true);
    setBlocked(null);
    try {
      const res = await fetch('/api/adventure-pet/hub', { headers: authHeaders(), cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success || !data.allowed) {
        setBlocked({
          reason: data.error || data.permission?.reason || 'Adventure & Pet World is currently unavailable.',
          maintenance: Boolean(data.permission?.maintenanceMode)
        });
        return;
      }
      setPermission(data.permission);
      setWorld(data.world);
      const adoptedList: StudentPetRecord[] = Array.isArray(data.studentPets) ? data.studentPets : [];
      setPets(adoptedList);
      setEnvironments(data.environments || []);
      setObjects(data.objects || []);
      setPetCatalogue(data.petCatalogue || []);
      setAccessories(data.accessories || []);
      setMissions(data.missions || []);
      setVerifiedLearningCount(Number(data.verifiedLearningCount ?? 0));
      setClaimedMissions(data.claimedMissionCodes || []);
      setRecentLedger(data.recentLedger || []);
      setAiCompanionEnabled(data.aiCompanionEnabled !== false);

      if (data.permission && !data.permission.adventureWorldAllowed && data.permission.petAcademyAllowed) {
        setActiveExp('pets');
      }
      if (adoptedList.length > 0 && !selectedPetId) {
        setSelectedPetId(adoptedList[0].id);
      }
    } catch {
      setBlocked({ reason: 'Unable to connect to Adventure & Pet World service.', maintenance: false });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHub();
  }, [userId]);

  const handleSelectOrUnlockEnv = async (envCode: string) => {
    const res = await fetch('/api/adventure-pet/world/environment', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ envCode })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setWorld(data.world);
      showToast('World environment updated!');
    } else {
      showToast(data.error || 'Could not unlock environment.');
    }
  };

  const handlePlaceObject = async (x: number, y: number) => {
    const res = await fetch('/api/adventure-pet/world/place', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ objectCode: selectedBuildCode, x, y })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setWorld(data.world);
      showToast('Built on your island!');
    } else {
      showToast(data.error || 'Could not build here.');
    }
  };

  const handleRemoveObject = async (e: React.MouseEvent, uid: string) => {
    e.stopPropagation();
    const res = await fetch('/api/adventure-pet/world/remove', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ uid })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setWorld(data.world);
      showToast('Tile cleared.');
    }
  };

  const handleAdoptPet = async (petCode: string, defaultName: string) => {
    const res = await fetch('/api/adventure-pet/pets/adopt', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ petCode, nickname: adoptNickname.trim() || defaultName })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setAdoptNickname('');
      setSelectedPetId(data.pet.id);
      showToast(`Adopted ${data.pet.nickname}!`);
      await loadHub();
    } else {
      showToast(data.error || 'Unable to adopt pet.');
    }
  };

  const handleCareAction = async (petId: string, action: 'feed' | 'play' | 'groom' | 'rest' | 'train' | 'adventure') => {
    const res = await fetch('/api/adventure-pet/pets/care', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ petId, action })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setCompanionNote(data.companionNote);
      setPets((prev) => prev.map((p) => (p.id === petId ? data.pet : p)));
    } else {
      showToast(data.error || 'Care action failed.');
    }
  };

  const handleEquipAccessory = async (petId: string, accessoryCode: string) => {
    const res = await fetch('/api/adventure-pet/pets/accessory', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ petId, accessoryCode })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setWorld(data.world);
      setPets((prev) => prev.map((p) => (p.id === petId ? data.pet : p)));
      showToast('Accessory equipped!');
    } else {
      showToast(data.error || 'Could not equip accessory.');
    }
  };

  const handleClaimMission = async (missionCode: string) => {
    const res = await fetch('/api/adventure-pet/missions/claim', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ missionCode })
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setWorld(data.world);
      if (data.xpAwarded && onXpSynced) onXpSynced(data.xpAwarded);
      showToast(data.message);
      await loadHub();
    } else {
      showToast(data.error || 'Mission claim rejected.');
    }
  };

  if (loading) {
    return (
      <div className="p-10 bg-white rounded-3xl border border-slate-200 text-center">
        <p className="font-bold text-slate-600">Loading Adventure &amp; Pet World...</p>
      </div>
    );
  }

  if (blocked) {
    return (
      <div className="max-w-xl mx-auto bg-white border-2 border-amber-200 rounded-3xl p-8 text-center space-y-3">
        <Lock className="w-10 h-10 text-amber-600 mx-auto" />
        <h3 className="text-xl font-black text-slate-900">
          {blocked.maintenance ? 'Maintenance in Progress' : 'Adventure & Pet World Unavailable'}
        </h3>
        <p className="text-sm font-bold text-slate-600">{blocked.reason}</p>
      </div>
    );
  }

  const activeEnv = environments.find((e) => e.code === world?.activeEnvironmentCode) || environments[0];
  const studentPetsList = pets.filter((p: any) => p && typeof p.nickname === 'string');
  const activePet = studentPetsList.find((p) => p.id === selectedPetId) || studentPetsList[0] || null;
  const activePetDef = activePet ? petCatalogue.find((c) => c.code === activePet.petCode) : null;

  return (
    <div className="space-y-5 pb-10">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold">
          {toast}
        </div>
      )}

      {/* Top Banner + Resource Bar */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
              <Compass className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-emerald-100 block">
                EduBridge Adventure &amp; Pet World • Verified Learning Progress: {verifiedLearningCount} Activities
              </span>
              <h2 className="text-2xl sm:text-3xl font-black">
                {userName.split(' ')[0]}&apos;s World &amp; Pet Sanctuary
              </h2>
            </div>
          </div>

          {/* Experience Switcher (Independent Permissions Enforced) */}
          <div className="flex flex-wrap gap-2">
            {permission?.adventureWorldAllowed && (
              <button
                onClick={() => setActiveExp('adventure')}
                className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                  activeExp === 'adventure' ? 'bg-white text-emerald-800 shadow-sm' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                🗺️ Adventure World
              </button>
            )}
            {permission?.petAcademyAllowed && (
              <button
                onClick={() => setActiveExp('pets')}
                className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                  activeExp === 'pets' ? 'bg-white text-emerald-800 shadow-sm' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                🐾 AI Pet Academy ({studentPetsList.length})
              </button>
            )}
            <button
              onClick={() => setActiveExp('missions')}
              className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                activeExp === 'missions' ? 'bg-white text-emerald-800 shadow-sm' : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              🎯 Learning Missions
            </button>
          </div>
        </div>

        {/* Live Resource Balances */}
        {world && (
          <div className="flex flex-wrap gap-2">
            {RESOURCE_META.map((r) => (
              <div key={r.key} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-black ${r.cls}`}>
                <span>{r.icon}</span>
                <span>{r.label}: {world.balances[r.key] ?? 0}</span>
              </div>
            ))}
          </div>
        )}

        {aiCompanionEnabled && (
          <div className="bg-white/15 rounded-2xl px-4 py-2.5 text-xs font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>🦉 Companion Guide: {companionNote}</span>
          </div>
        )}
      </div>

      {/* ====================================================== */}
      {/* EXPERIENCE A: ADVENTURE WORLD (2.5D LIGHTWEIGHT CANVAS) */}
      {/* ====================================================== */}
      {activeExp === 'adventure' && permission?.adventureWorldAllowed && world && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* 2.5D Interactive World Grid */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {activeEnv?.icon} {activeEnv?.name || 'Garden World'}
                </h3>
                <p className="text-xs text-slate-500">
                  Select a building or decoration on the right, then click any grid plot to build your 2.5D world!
                </p>
              </div>
              <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                {world.placedObjects.length} Structures Built
              </span>
            </div>

            {/* Layered 2.5D Isometric-Style Stage */}
            <div
              className={`relative rounded-3xl p-5 sm:p-7 bg-gradient-to-b ${activeEnv?.themeGradient || 'from-emerald-400 via-teal-300 to-sky-200'} border-4 border-white shadow-inner overflow-hidden`}
            >
              <div
                className="grid grid-cols-6 gap-2.5 p-3 rounded-2xl shadow-xl border-b-8 border-black/15"
                style={{ backgroundColor: activeEnv?.groundColor || '#bbf7d0' }}
              >
                {Array.from({ length: 4 }).map((_, row) =>
                  Array.from({ length: 6 }).map((__, col) => {
                    const placed = world.placedObjects.find((p) => p.x === col && p.y === row);
                    const def = placed ? objects.find((o) => o.code === placed.objectCode) : null;
                    return (
                      <div
                        key={`${col}_${row}`}
                        onClick={() => handlePlaceObject(col, row)}
                        role="button"
                        tabIndex={0}
                        className="group relative aspect-square rounded-2xl bg-white/45 hover:bg-white/80 border-2 border-dashed border-white/70 hover:border-indigo-500 flex flex-col items-center justify-center transition-all cursor-pointer shadow-xs"
                        title={def ? `${def.name} (click to replace)` : 'Click to build here'}
                      >
                        {def ? (
                          <>
                            <span className="text-3xl sm:text-4xl drop-shadow-sm transition-transform group-hover:-translate-y-1">
                              {def.icon}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleRemoveObject(e, placed!.uid)}
                              title="Remove structure"
                              className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 rounded-lg bg-rose-600 text-white cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </>
                        ) : (
                          <span className="text-xs font-black text-slate-500/50 group-hover:text-indigo-600">+</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Environment Switcher & Unlock Shop */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                World Environments ({world.unlockedEnvironments.length}/{environments.length} Unlocked)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {environments.map((env) => {
                  const unlocked = world.unlockedEnvironments.includes(env.code);
                  const isCurrent = world.activeEnvironmentCode === env.code;
                  return (
                    <button
                      key={env.id}
                      onClick={() => handleSelectOrUnlockEnv(env.code)}
                      className={`p-3 rounded-2xl border-2 text-left text-xs transition-all cursor-pointer ${
                        isCurrent
                          ? 'border-emerald-500 bg-emerald-50'
                          : unlocked
                            ? 'border-slate-200 bg-white hover:border-indigo-400'
                            : 'border-dashed border-slate-300 bg-slate-50 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{env.icon}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${unlocked ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {isCurrent ? 'Active' : unlocked ? 'Visit' : `🔒 ${env.unlockCostCoins}🪙`}
                        </span>
                      </div>
                      <div className="font-black text-slate-900 mt-1">{env.name}</div>
                      {!unlocked && (
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Requires {env.requiredLearningCount} learning activities
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Building & Decoration Palette */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Hammer className="w-4 h-4 text-indigo-600" /> Building &amp; Decoration Palette
            </h3>
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {objects.map((obj) => {
                const isSel = selectedBuildCode === obj.code;
                const costText = Object.entries(obj.cost)
                  .map(([k, v]) => `${v} ${k}`)
                  .join(' • ');
                return (
                  <button
                    key={obj.id}
                    onClick={() => setSelectedBuildCode(obj.code)}
                    className={`w-full p-3 rounded-2xl border-2 text-left text-xs transition-all cursor-pointer flex items-center gap-3 ${
                      isSel ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-indigo-300 bg-slate-50/50'
                    }`}
                  >
                    <span className="text-3xl shrink-0">{obj.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-black text-slate-900">{obj.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{obj.description}</div>
                      <div className="text-[10px] font-bold text-indigo-700 mt-0.5">
                        Cost: {costText}
                        {obj.requiredLearningCount > 0 ? ` • ${obj.requiredLearningCount}L` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================== */}
      {/* EXPERIENCE B: AI PET ACADEMY (POSITIVE CARE & GROWTH)  */}
      {/* ====================================================== */}
      {activeExp === 'pets' && permission?.petAcademyAllowed && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Active Pet Sanctuary */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
            {activePet ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-black text-slate-900">
                      {activePetDef?.icon || '🐾'} {activePet.nickname} (Level {activePet.level})
                    </h3>
                    <p className="text-xs text-slate-500">
                      XP: {activePet.xp} • Positive Growth Sanctuary (Pets never get hurt or lost!)
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {studentPetsList.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setSelectedPetId(p.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                          p.id === activePet.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.nickname}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2.5D Pet Stage */}
                <div className="rounded-3xl p-8 bg-gradient-to-b from-sky-200 via-emerald-100 to-amber-100 border-4 border-white shadow-inner text-center space-y-3">
                  <div className="text-7xl sm:text-8xl animate-bounce inline-block">
                    {activePetDef?.icon || '🐾'}
                  </div>
                  {activePet.equippedAccessories.length > 0 && (
                    <div className="flex justify-center gap-2">
                      {activePet.equippedAccessories.map((code) => {
                        const acc = accessories.find((a) => a.code === code);
                        return (
                          <span key={code} className="px-2.5 py-1 rounded-full bg-white/80 text-xs font-black shadow-2xs">
                            {acc?.icon} {acc?.name || code}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Positive Stat Meters */}
                <div className="grid grid-cols-3 gap-3 text-xs">
                  {[
                    { label: 'Happiness', val: activePet.happiness, bar: 'bg-rose-500' },
                    { label: 'Energy', val: activePet.energy, bar: 'bg-amber-500' },
                    { label: 'Cleanliness', val: activePet.cleanliness, bar: 'bg-sky-500' }
                  ].map((s) => (
                    <div key={s.label} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex justify-between font-black text-slate-700">
                        <span>{s.label}</span>
                        <span>{s.val}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div className={`h-full ${s.bar} transition-all`} style={{ width: `${s.val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Care & Training Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {(
                    [
                      ['feed', '🫐 Feed'],
                      ['play', '⚽ Play'],
                      ['groom', '✨ Groom'],
                      ['rest', '😴 Rest'],
                      ['train', '🎓 Train'],
                      ['adventure', '🗺️ Explore']
                    ] as const
                  ).map(([act, label]) => (
                    <button
                      key={act}
                      onClick={() => handleCareAction(activePet.id, act)}
                      className="py-2.5 px-2 rounded-2xl bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-900 border border-indigo-200 text-xs font-black transition-all cursor-pointer"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Accessories & Habitats */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Pet Accessories, Toys &amp; Habitats
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {accessories.map((acc) => {
                      const owned = activePet.equippedAccessories.includes(acc.code);
                      return (
                        <button
                          key={acc.id}
                          onClick={() => handleEquipAccessory(activePet.id, acc.code)}
                          className={`p-2.5 rounded-2xl border text-left text-xs cursor-pointer ${
                            owned ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200 hover:border-indigo-400'
                          }`}
                        >
                          <div className="text-2xl">{acc.icon}</div>
                          <div className="font-black text-slate-900 mt-0.5">{acc.name}</div>
                          <div className="text-[10px] font-bold text-slate-500">
                            {owned ? 'Equipped ✓' : `${acc.costCoins}🪙 • ${acc.requiredLearningCount}L`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div className="py-12 text-center space-y-3">
                <Heart className="w-12 h-12 text-rose-500 mx-auto" />
                <h3 className="text-xl font-black text-slate-900">Adopt Your First Academy Pet!</h3>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  Choose a companion from the Adoption Centre on the right to start caring, training, and growing together through your learning journey.
                </p>
              </div>
            )}
          </div>

          {/* Right Panel: Pet Adoption Centre */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900">🐾 Pet Adoption Centre</h3>
            <input
              value={adoptNickname}
              onChange={(e) => setAdoptNickname(e.target.value)}
              placeholder="Give your new pet a nickname..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            />
            <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
              {petCatalogue.map((pet) => (
                <div key={pet.id} className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="text-3xl">{pet.icon}</span>
                    <div>
                      <div className="font-black text-slate-900">{pet.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {pet.unlockCostCoins === 0 ? 'Free Starter' : `${pet.unlockCostCoins}🪙`} • {pet.requiredLearningCount} Learning Acts
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAdoptPet(pet.code, pet.name)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer shrink-0"
                  >
                    Adopt
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================== */}
      {/* LEARNING MISSIONS & RESOURCE LEDGER                    */}
      {/* ====================================================== */}
      {activeExp === 'missions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" /> Verified Learning Missions
              </h3>
              <button onClick={loadHub} className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Progress
              </button>
            </div>
            <div className="space-y-3">
              {missions.map((m) => {
                const claimed = claimedMissions.includes(m.code);
                const ready = verifiedLearningCount >= m.requiredActivities;
                const rewardsText = Object.entries(m.rewardResources)
                  .map(([k, v]) => `+${v} ${k}`)
                  .join(' • ');
                return (
                  <div key={m.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-1 flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-black uppercase text-[10px]">{m.missionType}</span>
                        <span className="font-black text-slate-900 text-sm">{m.title}</span>
                      </div>
                      <p className="text-slate-600">{m.description}</p>
                      <p className="font-bold text-emerald-700">Rewards: {rewardsText} • +{m.rewardXp} XP</p>
                      <p className="text-[11px] font-bold text-slate-500">
                        Verified Progress: {Math.min(verifiedLearningCount, m.requiredActivities)} / {m.requiredActivities} activities
                      </p>
                    </div>
                    <button
                      disabled={claimed || !ready}
                      onClick={() => handleClaimMission(m.code)}
                      className={`px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5 ${
                        claimed
                          ? 'bg-emerald-100 text-emerald-800 cursor-default'
                          : ready
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                            : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Claimed
                        </>
                      ) : ready ? (
                        'Claim Reward'
                      ) : (
                        'Complete Learning First'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900">Resource Transaction Ledger</h3>
            <div className="space-y-2 max-h-96 overflow-y-auto text-xs">
              {recentLedger.length === 0 ? (
                <p className="text-slate-500">No resource transactions recorded yet.</p>
              ) : (
                recentLedger.map((tx) => (
                  <div key={tx.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                    <div>
                      <div className="font-bold text-slate-900">{tx.source}</div>
                      <div className="text-[10px] text-slate-500">{tx.createdAt.slice(0, 19).replace('T', ' ')}</div>
                    </div>
                    <span className={`font-black ${tx.direction === 'credit' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {tx.direction === 'credit' ? '+' : '-'}{tx.amount} {tx.resourceType}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
