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
  RefreshCw,
  BookOpen,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Box,
  Layers,
  Grid,
  X,
  ThumbsUp,
  ThumbsDown,
  Trophy,
  Volume2
} from 'lucide-react';
import { earlyYearsAudio } from '../../services/earlyYearsAudio';
import { useAppViewMode } from '../../context/AppViewModeContext';
import { AdventurePetMobileShell } from './mobile/AdventurePetMobileShell';
import type {
  PreviewExperienceConfig,
  ScenarioGuideSection,
  StudentPreviewStatus
} from '../../types/adventureBenchmarks';
import type {
  AdventureEnvironmentDef,
  AdventureMissionDef,
  AdventureObjectDef,
  AdventurePermissionDecision,
  AdventureViewMode,
  AdventureViewModePolicy,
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
  const { isMobileAppView } = useAppViewMode();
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

  // Admin-governed 2D / 2.5D / 3D View Modes & Interactive 3D Camera + Guide Modal
  const defaultPolicy: AdventureViewModePolicy = { enable2d: true, enable25d: true, enable3d: true, defaultMode: '2.5d' };
  const [advModePolicy, setAdvModePolicy] = useState<AdventureViewModePolicy>(defaultPolicy);
  const [petModePolicy, setPetModePolicy] = useState<AdventureViewModePolicy>(defaultPolicy);
  const [advViewMode, setAdvViewMode] = useState<AdventureViewMode>('2.5d');
  const [petViewMode, setPetViewMode] = useState<AdventureViewMode>('2.5d');
  const [camYaw, setCamYaw] = useState(-32);
  const [camTilt, setCamTilt] = useState(54);
  const [camZoom, setCamZoom] = useState(1);
  const [petYaw, setPetYaw] = useState(0);
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Separate One-Time 3-5s Student Previews, Scenario-Specific Guides & Challenge Evaluation
  const [previewStatus, setPreviewStatus] = useState<StudentPreviewStatus | null>(null);
  const [activePreview, setActivePreview] = useState<PreviewExperienceConfig | null>(null);
  const [previewCountdown, setPreviewCountdown] = useState<number>(4);
  const [scenarioGuides, setScenarioGuides] = useState<ScenarioGuideSection[]>([]);
  const [selectedGuideCode, setSelectedGuideCode] = useState<string>('SCEN_GARDEN_WORLD');
  const [guideFeedbackSent, setGuideFeedbackSent] = useState<Record<string, boolean>>({});
  const [submittingEval, setSubmittingEval] = useState(false);
  const [evalBanner, setEvalBanner] = useState<{ qualified: boolean; tier: string; feedback: string; xp: number } | null>(null);

  const pickAllowedMode = (desired: AdventureViewMode, policy: AdventureViewModePolicy): AdventureViewMode => {
    if (desired === '3d' && policy.enable3d) return '3d';
    if (desired === '2.5d' && policy.enable25d) return '2.5d';
    if (desired === '2d' && policy.enable2d) return '2d';
    if (policy.enable25d) return '2.5d';
    if (policy.enable3d) return '3d';
    return '2d';
  };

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
      if (data.adventureViewModes) {
        setAdvModePolicy(data.adventureViewModes);
        setAdvViewMode((prev) => pickAllowedMode(prev || data.adventureViewModes.defaultMode, data.adventureViewModes));
      }
      if (data.petViewModes) {
        setPetModePolicy(data.petViewModes);
        setPetViewMode((prev) => pickAllowedMode(prev || data.petViewModes.defaultMode, data.petViewModes));
      }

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

  const hasShownInLogin = (exp: 'adventure_world' | 'pet_academy') => {
    try {
      return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(`apw_preview_shown_${userId}_${exp}`) === '1';
    } catch {
      return false;
    }
  };

  const markShownInLogin = (exp: 'adventure_world' | 'pet_academy') => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(`apw_preview_shown_${userId}_${exp}`, '1');
      }
    } catch {}
  };

  useEffect(() => {
    loadHub();
    // Load separate student preview config (shows sample picture once per login for 3-5 seconds)
    fetch('/api/adventure-pet/previews', { headers: authHeaders(), cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success) {
          setPreviewStatus(d);
          if (d.adventureConfig?.enabled && !hasShownInLogin('adventure_world')) {
            setActivePreview(d.adventureConfig);
            setPreviewCountdown(d.adventureConfig.durationSec || 4);
          }
        }
      })
      .catch(() => {});
    fetch('/api/adventure-pet/guides', { headers: authHeaders(), cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.guides)) setScenarioGuides(d.guides);
      })
      .catch(() => {});
  }, [userId]);

  // Trigger once-per-login Pet Academy sample picture when switching to AI Pet Academy
  useEffect(() => {
    if (
      activeExp === 'pets' &&
      previewStatus &&
      previewStatus.petConfig?.enabled &&
      !hasShownInLogin('pet_academy') &&
      !activePreview
    ) {
      setActivePreview(previewStatus.petConfig);
      setPreviewCountdown(previewStatus.petConfig.durationSec || 4);
    }
  }, [activeExp, previewStatus]);

  // 3-5 second preview auto-close timer + once-per-login tracking + DB log
  useEffect(() => {
    if (!activePreview) return;
    if (previewCountdown <= 0) {
      const doneExp = activePreview.experienceId;
      markShownInLogin(doneExp);
      setActivePreview(null);
      setPreviewStatus((prev) =>
        prev
          ? {
              ...prev,
              adventureWorldCompleted: doneExp === 'adventure_world' ? true : prev.adventureWorldCompleted,
              petAcademyCompleted: doneExp === 'pet_academy' ? true : prev.petAcademyCompleted
            }
          : prev
      );
      fetch('/api/adventure-pet/previews/complete', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ experienceId: doneExp })
      }).catch(() => {});
      return;
    }
    const timer = setTimeout(() => setPreviewCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [activePreview, previewCountdown]);

  const openContextualGuide = () => {
    if (activeExp === 'pets') {
      setSelectedGuideCode('SCEN_PET_ADOPTION');
    } else {
      const envCode = world?.activeEnvironmentCode || 'GARDEN_WORLD';
      setSelectedGuideCode(`SCEN_${envCode}`);
    }
    setShowGuideModal(true);
  };

  const handleSubmitEvaluation = async (experienceId: 'adventure_world' | 'pet_academy') => {
    setSubmittingEval(true);
    try {
      const envOrAct = experienceId === 'adventure_world' ? (world?.activeEnvironmentCode || 'GARDEN_WORLD') : 'PET_CARE_TRAIN';
      const res = await fetch('/api/adventure-pet/evaluate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ experienceId, environmentOrActivityCode: envOrAct })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEvalBanner({
          qualified: Boolean(data.qualified),
          tier: String(data.tier || 'none'),
          feedback: String(data.studentFeedback || ''),
          xp: Number(data.rewardXp ?? 0)
        });
        if (data.rewardXp && onXpSynced) onXpSynced(data.rewardXp);
        await loadHub();
      } else {
        showToast(data.error || 'Could not evaluate right now.');
      }
    } finally {
      setSubmittingEval(false);
    }
  };

  const sendGuideFeedback = async (guide: ScenarioGuideSection, helpful: boolean) => {
    setGuideFeedbackSent((prev) => ({ ...prev, [guide.id]: true }));
    await fetch('/api/adventure-pet/guides/feedback', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ guideId: guide.id, scenarioCode: guide.scenarioCode, helpful })
    }).catch(() => {});
    showToast('Thank you for your feedback on this guide!');
  };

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

  const hubBody = (
    <div className="space-y-5 pb-10">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold">
          {toast}
        </div>
      )}

      {/* Once-Per-Login 3–5 Second Student Sample Picture Preview (Strictly Separate from Admin Benchmarks) */}
      {activePreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border-4 border-white">
            {/* Illustrated Sample Picture */}
            <div className="relative bg-gradient-to-b from-sky-300 via-sky-100 to-emerald-200 p-4">
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-slate-900/70 text-white text-[10px] font-black uppercase tracking-wider">
                Sample Preview • Hides in {previewCountdown}s
              </span>
              {activePreview.experienceId === 'adventure_world' ? (
                <svg viewBox="0 0 520 230" className="w-full h-48 sm:h-56 rounded-2xl shadow-inner" role="img" aria-label="Adventure World Sample Island Picture">
                  <defs>
                    <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#e0f2fe" />
                    </linearGradient>
                    <linearGradient id="grassGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#4ade80" />
                      <stop offset="100%" stopColor="#16a34a" />
                    </linearGradient>
                  </defs>
                  <rect width="520" height="230" rx="16" fill="url(#skyGrad)" />
                  {/* Sun & Clouds */}
                  <circle cx="455" cy="45" r="24" fill="#fde047" />
                  <g fill="#ffffff" opacity="0.9">
                    <ellipse cx="95" cy="44" rx="28" ry="12" />
                    <ellipse cx="115" cy="40" rx="20" ry="11" />
                    <ellipse cx="290" cy="36" rx="30" ry="11" />
                  </g>
                  {/* Floating 2.5D Island Base */}
                  <ellipse cx="260" cy="186" rx="205" ry="30" fill="#0369a1" opacity="0.22" />
                  <path d="M70 148 Q260 112 450 148 L430 176 Q260 206 90 176 Z" fill="#92400e" />
                  <ellipse cx="260" cy="146" rx="192" ry="40" fill="url(#grassGrad)" stroke="#dcfce7" strokeWidth="3" />
                  {/* River & Arch Bridge */}
                  <path d="M210 116 Q245 148 228 184" stroke="#38bdf8" strokeWidth="18" fill="none" strokeLinecap="round" />
                  <path d="M196 146 Q226 126 256 146" stroke="#b45309" strokeWidth="8" fill="none" strokeLinecap="round" />
                  {/* Cozy Cottage */}
                  <rect x="122" y="108" width="54" height="36" rx="4" fill="#fef3c7" stroke="#92400e" strokeWidth="2.5" />
                  <polygon points="114,110 149,82 184,110" fill="#ef4444" stroke="#991b1b" strokeWidth="2" />
                  <rect x="142" y="124" width="14" height="20" rx="2" fill="#92400e" />
                  {/* Trees & Flowers */}
                  <rect x="86" y="122" width="8" height="20" fill="#78350f" />
                  <circle cx="90" cy="112" r="18" fill="#15803d" />
                  <rect x="308" y="114" width="8" height="22" fill="#78350f" />
                  <circle cx="312" cy="102" r="20" fill="#166534" />
                  {/* Solar Lab & Wind Turbine */}
                  <rect x="348" y="108" width="56" height="34" rx="6" fill="#e0e7ff" stroke="#4338ca" strokeWidth="2.5" />
                  <rect x="358" y="116" width="16" height="12" rx="2" fill="#38bdf8" />
                  <rect x="380" y="116" width="16" height="12" rx="2" fill="#38bdf8" />
                  <line x1="426" y1="88" x2="426" y2="142" stroke="#475569" strokeWidth="4" />
                  <circle cx="426" cy="88" r="5" fill="#1e293b" />
                  <line x1="426" y1="88" x2="412" y2="74" stroke="#f8fafc" strokeWidth="3.5" />
                  <line x1="426" y1="88" x2="444" y2="84" stroke="#f8fafc" strokeWidth="3.5" />
                  <line x1="426" y1="88" x2="424" y2="106" stroke="#f8fafc" strokeWidth="3.5" />
                  {/* Flower dots */}
                  <circle cx="272" cy="154" r="5" fill="#f43f5e" />
                  <circle cx="286" cy="160" r="5" fill="#facc15" />
                  <circle cx="298" cy="152" r="5" fill="#a855f7" />
                </svg>
              ) : (
                <svg viewBox="0 0 520 230" className="w-full h-48 sm:h-56 rounded-2xl shadow-inner" role="img" aria-label="AI Pet Academy Sample Sanctuary Picture">
                  <defs>
                    <linearGradient id="petSky" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#a78bfa" />
                      <stop offset="100%" stopColor="#fef3c7" />
                    </linearGradient>
                  </defs>
                  <rect width="520" height="230" rx="16" fill="url(#petSky)" />
                  <ellipse cx="260" cy="182" rx="190" ry="38" fill="#86efac" stroke="#ffffff" strokeWidth="4" />
                  {/* Pet Pedestal & Happy Companion */}
                  <ellipse cx="260" cy="164" rx="72" ry="18" fill="#fef08a" stroke="#f59e0b" strokeWidth="2.5" />
                  <circle cx="260" cy="112" r="40" fill="#fb923c" stroke="#9a3412" strokeWidth="3" />
                  <polygon points="228,86 238,56 256,78" fill="#fb923c" stroke="#9a3412" strokeWidth="2.5" />
                  <polygon points="292,86 282,56 264,78" fill="#fb923c" stroke="#9a3412" strokeWidth="2.5" />
                  {/* Scholar Glasses */}
                  <circle cx="245" cy="108" r="11" fill="#ffffff" stroke="#1e293b" strokeWidth="3" />
                  <circle cx="275" cy="108" r="11" fill="#ffffff" stroke="#1e293b" strokeWidth="3" />
                  <line x1="256" y1="108" x2="264" y2="108" stroke="#1e293b" strokeWidth="3" />
                  <circle cx="245" cy="108" r="4" fill="#0f172a" />
                  <circle cx="275" cy="108" r="4" fill="#0f172a" />
                  <path d="M250 126 Q260 135 270 126" stroke="#7c2d12" strokeWidth="3" fill="none" strokeLinecap="round" />
                  {/* Cozy Bed & Toy Ball */}
                  <ellipse cx="140" cy="165" rx="34" ry="14" fill="#f472b6" stroke="#be185d" strokeWidth="2.5" />
                  <circle cx="385" cy="160" r="16" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
                  <text x="115" y="65" fontSize="24">✨</text>
                  <text x="380" y="65" fontSize="24">🎓</text>
                </svg>
              )}
            </div>

            <div className="p-5 text-center space-y-3">
              <h3 className="text-xl font-black text-slate-900">{activePreview.title}</h3>
              <p className="text-xs text-slate-600 font-semibold">{activePreview.tagline}</p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {activePreview.highlights.map((h, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 text-[11px] font-black">
                    {h}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPreviewCountdown(0)}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer"
              >
                Start Exploring Now →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly Evaluation Result Banner (Student-Safe — Never Exposes Hidden Benchmark Data) */}
      {evalBanner && (
        <div className={`rounded-3xl p-4 border-2 flex flex-wrap items-center justify-between gap-3 ${evalBanner.qualified ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-amber-50 border-amber-300 text-amber-950'}`}>
          <div className="flex items-center gap-3">
            <Trophy className={`w-7 h-7 shrink-0 ${evalBanner.qualified ? 'text-amber-500' : 'text-amber-600'}`} />
            <div>
              <div className="text-sm font-black">
                {evalBanner.qualified ? `🎉 ${evalBanner.tier.toUpperCase()} Achievement Unlocked!` : 'Keep Creating & Learning!'}
                {evalBanner.xp > 0 ? ` (+${evalBanner.xp} XP)` : ''}
              </div>
              <p className="text-xs font-semibold">{evalBanner.feedback}</p>
            </div>
          </div>
          <button onClick={() => setEvalBanner(null)} className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-black cursor-pointer">
            Dismiss
          </button>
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
            <button
              onClick={openContextualGuide}
              className="px-4 py-2 rounded-xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-900 flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <BookOpen className="w-4 h-4" /> How to Play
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
          {/* Interactive 2D / 2.5D / 3D World Stage */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {activeEnv?.icon} {activeEnv?.name || 'Garden World'}
                </h3>
                <p className="text-xs text-slate-500">
                  Select a building on the right, pick 2D / 2.5D / 3D view, and click any island plot to build!
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* Admin-Controlled 2D / 2.5D / 3D View Switcher */}
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs">
                  {advModePolicy.enable2d && (
                    <button
                      type="button"
                      onClick={() => setAdvViewMode('2d')}
                      className={`px-2.5 py-1 rounded-lg font-black flex items-center gap-1 cursor-pointer ${
                        advViewMode === '2d' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Grid className="w-3.5 h-3.5" /> 2D
                    </button>
                  )}
                  {advModePolicy.enable25d && (
                    <button
                      type="button"
                      onClick={() => setAdvViewMode('2.5d')}
                      className={`px-2.5 py-1 rounded-lg font-black flex items-center gap-1 cursor-pointer ${
                        advViewMode === '2.5d' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" /> 2.5D
                    </button>
                  )}
                  {advModePolicy.enable3d && (
                    <button
                      type="button"
                      onClick={() => setAdvViewMode('3d')}
                      className={`px-2.5 py-1 rounded-lg font-black flex items-center gap-1 cursor-pointer ${
                        advViewMode === '3d' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Box className="w-3.5 h-3.5" /> 3D
                    </button>
                  )}
                </div>
                <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                  {world.placedObjects.length} Built
                </span>
                <button
                  type="button"
                  disabled={submittingEval}
                  onClick={() => handleSubmitEvaluation('adventure_world')}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <Trophy className="w-3.5 h-3.5" /> {submittingEval ? 'Evaluating...' : 'Submit Challenge'}
                </button>
              </div>
            </div>

            {/* 3D Camera Orbit Controls (shown in 3D mode) */}
            {advViewMode === '3d' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-900 text-white text-xs">
                <span className="font-bold text-indigo-300">🎥 3D Camera Controls</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => setCamYaw((y) => y - 15)} className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-black flex items-center gap-1 cursor-pointer">
                    <RotateCcw className="w-3.5 h-3.5" /> Rotate L
                  </button>
                  <button type="button" onClick={() => setCamYaw((y) => y + 15)} className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-black flex items-center gap-1 cursor-pointer">
                    <RotateCw className="w-3.5 h-3.5" /> Rotate R
                  </button>
                  <button type="button" onClick={() => setCamTilt((t) => Math.max(25, Math.min(72, t - 6)))} className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-black cursor-pointer">
                    Tilt −
                  </button>
                  <button type="button" onClick={() => setCamTilt((t) => Math.max(25, Math.min(72, t + 6)))} className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-black cursor-pointer">
                    Tilt +
                  </button>
                  <button type="button" onClick={() => setCamZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))} className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer" title="Zoom In">
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => setCamZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))} className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer" title="Zoom Out">
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => { setCamYaw(-32); setCamTilt(54); setCamZoom(1); }} className="px-2.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 font-black cursor-pointer">
                    Reset
                  </button>
                </div>
              </div>
            )}

            {/* Scenic 2D / 2.5D Isometric / 3D Floating Island Stage */}
            <div
              className={`relative rounded-3xl bg-gradient-to-b ${activeEnv?.themeGradient || 'from-emerald-400 via-teal-300 to-sky-200'} border-4 border-white shadow-xl overflow-hidden flex items-center justify-center ${
                advViewMode === '2d' ? 'p-5 sm:p-7 min-h-[340px]' : 'p-6 sm:p-10 min-h-[430px]'
              }`}
              style={{ perspective: '1200px' }}
            >
              {/* Atmospheric Sky Decor (Sun/Stars + Clouds) */}
              <div className="pointer-events-none absolute top-3 left-5 text-3xl opacity-85 select-none">
                {activeEnv?.code === 'SPACE_STATION' ? '🪐' : '☀️'}
              </div>
              <div className="pointer-events-none absolute top-4 right-8 text-2xl opacity-75 select-none">
                {activeEnv?.code === 'SPACE_STATION' ? '✨' : '☁️'}
              </div>
              <div className="pointer-events-none absolute bottom-3 left-6 text-xl opacity-60 select-none">
                {activeEnv?.code === 'OCEAN_WORLD' ? '🐠' : '🦋'}
              </div>

              {/* Island Slab */}
              <div
                className="transition-transform duration-500 ease-out w-full max-w-[540px]"
                style={
                  advViewMode === '2d'
                    ? {}
                    : advViewMode === '2.5d'
                      ? {
                          transform: 'rotateX(48deg) rotateZ(-28deg) scale(0.92)',
                          transformStyle: 'preserve-3d'
                        }
                      : {
                          transform: `rotateX(${camTilt}deg) rotateZ(${camYaw}deg) scale(${camZoom * 0.9})`,
                          transformStyle: 'preserve-3d'
                        }
                }
              >
                <div
                  className={`grid grid-cols-6 gap-2 sm:gap-2.5 p-3 sm:p-4 rounded-3xl border-2 border-white/80 ${
                    advViewMode === '2d'
                      ? 'shadow-lg'
                      : 'shadow-[0_26px_40px_rgba(15,23,42,0.38)] border-b-[14px] border-b-emerald-900/40'
                  }`}
                  style={{
                    backgroundColor: activeEnv?.groundColor || '#bbf7d0',
                    transformStyle: advViewMode === '2d' ? 'flat' : 'preserve-3d'
                  }}
                >
                  {Array.from({ length: 4 }).map((_, row) =>
                    Array.from({ length: 6 }).map((__, col) => {
                      const placed = world.placedObjects.find((p) => p.x === col && p.y === row);
                      const def = placed ? objects.find((o) => o.code === placed.objectCode) : null;
                      const uprightStyle: React.CSSProperties =
                        advViewMode === '2d'
                          ? {}
                          : advViewMode === '2.5d'
                            ? { transform: 'rotateZ(28deg) rotateX(-48deg) translateY(-14px) scale(1.22)' }
                            : { transform: `rotateZ(${-camYaw}deg) rotateX(${-camTilt}deg) translateY(-18px) scale(1.32)` };
                      return (
                        <div
                          key={`${col}_${row}`}
                          onClick={() => handlePlaceObject(col, row)}
                          role="button"
                          tabIndex={0}
                          className={`group relative aspect-square rounded-2xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                            def
                              ? 'bg-gradient-to-b from-white/75 to-white/35 border-2 border-white shadow-md hover:scale-105'
                              : 'bg-white/35 hover:bg-white/75 border-2 border-dashed border-white/75 hover:border-indigo-500'
                          }`}
                          style={{ transformStyle: advViewMode === '2d' ? 'flat' : 'preserve-3d' }}
                          title={def ? `${def.name} — Click to replace` : 'Click to build selected structure here'}
                        >
                          {def ? (
                            <>
                              {/* Ground shadow under 2.5D/3D structure */}
                              {advViewMode !== '2d' && (
                                <span className="pointer-events-none absolute bottom-1.5 w-8 h-2.5 rounded-full bg-slate-900/25 blur-[2px]" />
                              )}
                              <div
                                style={uprightStyle}
                                className="flex flex-col items-center justify-center pointer-events-none transition-transform duration-300"
                              >
                                <span className="text-3xl sm:text-4xl drop-shadow-[0_6px_6px_rgba(0,0,0,0.28)]">
                                  {def.icon}
                                </span>
                                {advViewMode === '2d' && (
                                  <span className="text-[9px] font-black text-slate-800 bg-white/85 px-1.5 rounded-md mt-0.5 truncate max-w-[64px]">
                                    {def.name.split(' ')[0]}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={(e) => handleRemoveObject(e, placed!.uid)}
                                title="Remove structure"
                                className="opacity-0 group-hover:opacity-100 absolute top-0.5 right-0.5 p-1 rounded-lg bg-rose-600 text-white cursor-pointer z-20"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          ) : (
                            <span className="text-xs font-black text-slate-600/45 group-hover:text-indigo-700">+</span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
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

          {/* Right Panel: Building & Decoration Palette (Expands naturally to consume full column height) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-col gap-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Hammer className="w-4 h-4 text-indigo-600" /> Building &amp; Decoration Palette ({objects.length})
            </h3>
            <div className="space-y-2 flex-1">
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
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={submittingEval}
                      onClick={() => handleSubmitEvaluation('pet_academy')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Trophy className="w-3.5 h-3.5" /> {submittingEval ? 'Evaluating...' : 'Submit Pet Challenge'}
                    </button>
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

                {/* 2D / 2.5D / 3D Pet Sanctuary Switcher & Stage */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs">
                    {petModePolicy.enable2d && (
                      <button type="button" onClick={() => setPetViewMode('2d')} className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${petViewMode === '2d' ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}>2D</button>
                    )}
                    {petModePolicy.enable25d && (
                      <button type="button" onClick={() => setPetViewMode('2.5d')} className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${petViewMode === '2.5d' ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}>2.5D</button>
                    )}
                    {petModePolicy.enable3d && (
                      <button type="button" onClick={() => setPetViewMode('3d')} className={`px-2.5 py-1 rounded-lg font-black cursor-pointer ${petViewMode === '3d' ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}>3D</button>
                    )}
                  </div>
                  {petViewMode === '3d' && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <button type="button" onClick={() => setPetYaw((y) => y - 25)} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-black cursor-pointer">⟲ Spin L</button>
                      <button type="button" onClick={() => setPetYaw((y) => y + 25)} className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-black cursor-pointer">⟳ Spin R</button>
                    </div>
                  )}
                </div>

                <div
                  className="relative rounded-3xl p-8 bg-gradient-to-b from-sky-300 via-emerald-100 to-amber-100 border-4 border-white shadow-xl text-center space-y-3 overflow-hidden"
                  style={{ perspective: '900px' }}
                >
                  <div
                    className="inline-flex flex-col items-center transition-transform duration-500"
                    style={
                      petViewMode === '3d'
                        ? { transform: `rotateY(${petYaw}deg) scale(1.12)` }
                        : petViewMode === '2.5d'
                          ? { transform: 'rotateX(12deg) scale(1.06)' }
                          : {}
                    }
                  >
                    <div className="text-7xl sm:text-8xl drop-shadow-[0_12px_10px_rgba(0,0,0,0.22)] animate-bounce">
                      {activePetDef?.icon || '🐾'}
                    </div>
                    {petViewMode !== '2d' && (
                      <div className="w-36 h-6 rounded-full bg-emerald-600/25 border-2 border-white/60 shadow-inner -mt-2" />
                    )}
                  </div>
                  {activePet.equippedAccessories.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      {activePet.equippedAccessories.map((code) => {
                        const acc = accessories.find((a) => a.code === code);
                        return (
                          <span key={code} className="px-2.5 py-1 rounded-full bg-white/90 text-xs font-black shadow-2xs">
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
            <div className="space-y-2 flex-1">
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
      {/* Scenario-Specific Interactive How to Play & Help Centre Modal */}
      {showGuideModal && (() => {
        const advGuides = scenarioGuides.filter((g) => g.experienceId === 'adventure_world');
        const petGuides = scenarioGuides.filter((g) => g.experienceId === 'pet_academy');
        const currentGuide =
          scenarioGuides.find((g) => g.scenarioCode === selectedGuideCode) || scenarioGuides[0] || null;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-600" /> How to Play — Scenario Help Centre
                </h3>
                <button type="button" onClick={() => setShowGuideModal(false)} className="p-1.5 rounded-lg hover:bg-slate-200 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 flex-1 overflow-hidden">
                {/* Left Navigation Tree: Adventure World (All Environments) + AI Pet Academy */}
                <div className="border-r border-slate-100 p-4 overflow-y-auto space-y-4 bg-slate-50/50 text-xs">
                  <div className="space-y-1">
                    <div className="font-black uppercase tracking-wider text-emerald-700 text-[10px]">🗺️ Adventure World Guides</div>
                    {advGuides.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGuideCode(g.scenarioCode)}
                        className={`w-full text-left px-3 py-2 rounded-xl font-bold transition cursor-pointer ${
                          currentGuide?.id === g.id ? 'bg-emerald-600 text-white' : 'hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {g.title.replace(' — Playing Guide', '')}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <div className="font-black uppercase tracking-wider text-indigo-700 text-[10px]">🐾 AI Pet Academy Guides</div>
                    {petGuides.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGuideCode(g.scenarioCode)}
                        className={`w-full text-left px-3 py-2 rounded-xl font-bold transition cursor-pointer ${
                          currentGuide?.id === g.id ? 'bg-indigo-600 text-white' : 'hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {g.title.replace('AI Pet Academy — ', '').replace('Pet Care — ', '')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right Scenario-Specific Guide Content (All 8 Required Sections) */}
                <div className="md:col-span-2 p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
                  {currentGuide ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-lg font-black text-slate-900">{currentGuide.title}</h4>
                        <button
                          type="button"
                          onClick={() => earlyYearsAudio.speak(`${currentGuide.title}. ${currentGuide.introduction} ${currentGuide.objective}`)}
                          className="px-3 py-1.5 rounded-xl bg-violet-100 text-violet-800 font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" /> Read Aloud
                        </button>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-1">
                        <div className="font-black text-indigo-950">A. Introduction &amp; Objective</div>
                        <p>{currentGuide.introduction}</p>
                        <p className="font-bold text-indigo-900">🎯 Goal: {currentGuide.objective}</p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                        <div className="font-black text-emerald-950">B. Step-by-Step Instructions</div>
                        <ol className="list-decimal pl-5 space-y-1">
                          {currentGuide.stepByStep.map((s, i) => <li key={i}>{s}</li>)}
                        </ol>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                          <div className="font-black text-slate-900">C. Playing Rules</div>
                          <ul className="list-disc pl-4 space-y-1">
                            {currentGuide.playingRules.map((r, i) => <li key={i}>{r}</li>)}
                          </ul>
                        </div>
                        <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1">
                          <div className="font-black text-amber-950">D. Playing Tips</div>
                          <ul className="list-disc pl-4 space-y-1">
                            {currentGuide.playingTips.map((t, i) => <li key={i}>{t}</li>)}
                          </ul>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 space-y-1">
                          <div className="font-black text-sky-950">E. Controls &amp; Interface</div>
                          <ul className="list-disc pl-4 space-y-1">
                            {currentGuide.controls.map((c, i) => <li key={i}>{c}</li>)}
                          </ul>
                        </div>
                        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                          <div className="font-black text-rose-950">F. Common Mistakes to Avoid</div>
                          <ul className="list-disc pl-4 space-y-1">
                            {currentGuide.commonMistakes.map((m, i) => <li key={i}>{m}</li>)}
                          </ul>
                        </div>
                      </div>

                      <div className="p-3 rounded-2xl bg-violet-50 border border-violet-200">
                        <strong className="text-violet-950">🏆 Completion &amp; Rewards:</strong> {currentGuide.completionAndRewards}
                      </div>

                      {/* Student Guide Feedback */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="font-bold text-slate-600">Was this playing guide helpful?</span>
                        {guideFeedbackSent[currentGuide.id] ? (
                          <span className="font-black text-emerald-700">✓ Thank you for your feedback!</span>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => sendGuideFeedback(currentGuide, true)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-black flex items-center gap-1 cursor-pointer"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" /> Helpful
                            </button>
                            <button
                              type="button"
                              onClick={() => sendGuideFeedback(currentGuide, false)}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black flex items-center gap-1 cursor-pointer"
                            >
                              <ThumbsDown className="w-3.5 h-3.5" /> Needs More Detail
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-slate-500">Loading scenario guides...</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );

  if (isMobileAppView) {
    const activeViewMode = activeExp === 'pets' ? petViewMode : advViewMode;
    const activePolicy = activeExp === 'pets' ? petModePolicy : advModePolicy;
    return (
      <AdventurePetMobileShell
        userName={userName}
        activeExp={activeExp}
        adventureEnabled={permission?.adventureWorldAllowed !== false}
        petEnabled={permission?.petAcademyAllowed !== false}
        activeViewMode={activeViewMode}
        activePolicy={activePolicy}
        onSelectExp={(exp) => setActiveExp(exp)}
        onSelectViewMode={(mode) => {
          if (activeExp === 'pets') setPetViewMode(mode);
          else setAdvViewMode(mode);
        }}
        onOpenGuide={openContextualGuide}
        onRefresh={loadHub}
      >
        {hubBody}
      </AdventurePetMobileShell>
    );
  }

  return hubBody;
};
