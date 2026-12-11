import React, { useState, useRef, useEffect } from 'react';
import {
  Flame,
  Heart,
  Zap,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  GraduationCap,
  Users,
  BookOpenCheck,
  ShieldAlert,
  HelpCircle,
  MessageSquare,
  User,
  UserPlus,
  SlidersHorizontal,
  LogOut,
  LogIn,
  ChevronDown,
  Calendar,
  Lock,
  BookOpen,
  Type,
  PanelLeft,
  Pin,
  PinOff,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Gamepad2,
  Compass
} from 'lucide-react';
import { UserProfile, UserRole, UserAccount, FontScale } from '../types';
import { sound } from '../utils/audio';

interface HeaderProps {
  profile: UserProfile;
  currentUser: UserAccount | null;
  activeRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  isOnline: boolean;
  onOpenSyncModal: () => void;
  onCelebrateStreak?: () => void;
  onOpenAuthModal: () => void;
  onOpenProfileModal: () => void;
  onOpenFeedbackModal: () => void;
  onOpenGuideModal: () => void;
  onOpenResourceVault: () => void;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  onLogout: () => void;
  feedbackTicketCount?: number;
  isKidMode?: boolean;
  onToggleKidMode?: () => void;
  onNavigateHome?: () => void;
  availableUsers?: UserAccount[];
  onSwitchUser?: (user: UserAccount) => void;
  onOpenRegister?: () => void;
  isELearningActive?: boolean;
  onOpenELearning?: () => void;
  isPlayAndLearnActive?: boolean;
  playAndLearnVisible?: boolean;
  onOpenPlayAndLearn?: () => void;
  isAdventurePetActive?: boolean;
  adventurePetVisible?: boolean;
  onOpenAdventurePet?: () => void;
  studentPortalLocked?: boolean;
  onOpenStudentPortal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  profile,
  currentUser,
  activeRole,
  onRoleChange,
  soundEnabled,
  onToggleSound,
  isOnline,
  onOpenSyncModal,
  onCelebrateStreak,
  onOpenAuthModal,
  onOpenProfileModal,
  onOpenFeedbackModal,
  onOpenGuideModal,
  onOpenResourceVault,
  fontScale,
  onFontScaleChange,
  onLogout,
  feedbackTicketCount = 0,
  isKidMode = false,
  onToggleKidMode,
  onNavigateHome,
  availableUsers = [],
  onSwitchUser,
  onOpenRegister,
  isELearningActive,
  onOpenELearning,
  isPlayAndLearnActive,
  playAndLearnVisible = true,
  onOpenPlayAndLearn,
  isAdventurePetActive,
  adventurePetVisible = false,
  onOpenAdventurePet,
  studentPortalLocked = false,
  onOpenStudentPortal
}) => {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [dockMode, setDockMode] = useState<'pinned_icons' | 'pinned_expanded' | 'hidden'>(() => {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_portal_dock_mode') : null;
      if (saved === 'pinned_icons' || saved === 'pinned_expanded' || saved === 'hidden') return saved;
    } catch {}
    return 'pinned_icons';
  });
  const [dockHoverOpen, setDockHoverOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const updateDockMode = (next: 'pinned_icons' | 'pinned_expanded' | 'hidden') => {
    setDockMode(next);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('edubridge_portal_dock_mode', next);
      }
    } catch {}
  };

  // Close User Menu automatically whenever a click or touch occurs outside of userMenuRef
  useEffect(() => {
    if (!isUserMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isUserMenuOpen]);

  const allRoles: { role: UserRole; label: string; icon: React.ReactNode }[] = [
    { role: 'student', label: 'Student', icon: <GraduationCap className="w-4 h-4" /> },
    { role: 'parent', label: 'Parent Portal', icon: <Users className="w-4 h-4" /> },
    { role: 'teacher', label: 'Teacher Studio', icon: <BookOpenCheck className="w-4 h-4" /> },
    { role: 'admin', label: 'Admin Cluster', icon: <ShieldAlert className="w-4 h-4" /> }
  ];

  // Role visibility boundary:
  // If user is Admin, they can inspect and switch between all portals.
  // If user is a student, parent, or teacher, only their authorized role is accessible;
  // Admin Cluster is strictly inaccessible and hidden.
  const isAdmin = currentUser?.role === 'admin';
  const visibleRoles = isAdmin
    ? allRoles
    : allRoles.filter((r) => r.role === (currentUser?.role || 'student'));

  const roleBadgeColors: Record<UserRole, string> = {
    student: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    parent: 'bg-amber-50 text-amber-700 border-amber-200',
    teacher: 'bg-purple-50 text-purple-700 border-purple-200',
    admin: 'bg-rose-50 text-rose-700 border-rose-200'
  };

  const portalItems: Array<{
    key: string;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    isActive: boolean;
    locked?: boolean;
    tooltip: string;
    onClick: () => void;
  }> = [];

  if (currentUser) {
    if (isAdmin) {
      for (const r of visibleRoles) {
        portalItems.push({
          key: `role_${r.role}`,
          label: r.label,
          shortLabel: r.label,
          icon: r.icon,
          isActive: !isELearningActive && !isPlayAndLearnActive && !isAdventurePetActive && activeRole === r.role,
          tooltip: `Switch to ${r.label}`,
          onClick: () => {
            sound.playClick();
            onRoleChange(r.role);
          }
        });
      }
    } else if (currentUser.role === 'parent' || currentUser.role === 'teacher') {
      portalItems.push({
        key: 'role_student',
        label: 'Learning App',
        shortLabel: 'Learning',
        icon: <GraduationCap className="w-4 h-4" />,
        isActive: !isELearningActive && activeRole === 'student',
        tooltip: 'Switch to Learning App',
        onClick: () => {
          sound.playClick();
          onRoleChange('student');
        }
      });
      portalItems.push({
        key: `role_${currentUser.role}`,
        label: currentUser.role === 'parent' ? 'Parent Portal' : 'Teacher Studio',
        shortLabel: currentUser.role === 'parent' ? 'Parent' : 'Teacher',
        icon: currentUser.role === 'parent' ? <Users className="w-4 h-4" /> : <BookOpenCheck className="w-4 h-4" />,
        isActive: !isELearningActive && activeRole === currentUser.role,
        tooltip: currentUser.role === 'parent' ? 'Switch to Parent Portal' : 'Switch to Teacher Studio',
        onClick: () => {
          sound.playClick();
          onRoleChange(currentUser.role);
        }
      });
    } else if (studentPortalLocked) {
      portalItems.push({
        key: 'student_locked',
        label: 'Student Portal (Locked)',
        shortLabel: 'Locked',
        icon: <Lock className="w-4 h-4 text-amber-600" />,
        isActive: false,
        locked: true,
        tooltip: 'Student Portal is locked by your linked Parent or Teacher. Use eLearning for assigned tasks.',
        onClick: () => {}
      });
    } else {
      portalItems.push({
        key: 'student_unlocked',
        label: 'Student Portal',
        shortLabel: 'Student',
        icon: <GraduationCap className="w-4 h-4" />,
        isActive: !isELearningActive,
        tooltip: 'Open Student Portal (Unlocked)',
        onClick: () => {
          sound.playClick();
          if (onOpenStudentPortal) onOpenStudentPortal();
          else onRoleChange('student');
        }
      });
    }

    if (onOpenELearning) {
      portalItems.push({
        key: 'elearning',
        label: 'Classrooms',
        shortLabel: 'Classrooms',
        icon: <Sparkles className="w-4 h-4" />,
        isActive: Boolean(isELearningActive) && !isPlayAndLearnActive,
        tooltip: 'Open Classrooms & eLearning Hub',
        onClick: () => {
          sound.playClick();
          onOpenELearning();
        }
      });
    }

    if (onOpenPlayAndLearn && playAndLearnVisible) {
      portalItems.push({
        key: 'play_and_learn',
        label: 'Play & Learn Studio',
        shortLabel: 'Play & Learn',
        icon: <Gamepad2 className="w-4 h-4" />,
        isActive: Boolean(isPlayAndLearnActive),
        tooltip: 'Open EduBridge Play & Learn Studio (100+ Age-Adaptive Games)',
        onClick: () => {
          sound.playClick();
          onOpenPlayAndLearn();
        }
      });
    }

    if (onOpenAdventurePet && adventurePetVisible) {
      portalItems.push({
        key: 'adventure_pet_world',
        label: 'Adventure & Pet World',
        shortLabel: 'Adventure & Pet World',
        icon: <Compass className="w-4 h-4" />,
        isActive: Boolean(isAdventurePetActive),
        tooltip: 'Open Adventure World & AI Pet Academy',
        onClick: () => {
          sound.playClick();
          onOpenAdventurePet();
        }
      });
    }
  }

  const isDockVisible = dockMode !== 'hidden' || dockHoverOpen;
  const isDockExpanded = dockMode === 'pinned_expanded';

  return (
    <>
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      <div className="w-full px-2.5 sm:px-4 lg:px-5">
        <div className="flex items-center justify-between min-h-16 py-1.5 gap-2">
          {/* Left: Dock Toggle + Logo & Tagline */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                updateDockMode(dockMode === 'hidden' ? 'pinned_icons' : 'hidden');
              }}
              className={`hidden md:inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer ${
                dockMode !== 'hidden'
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title={dockMode === 'hidden' ? 'Show & Stick Left Tools Bar' : 'Hide Left Tools Bar'}
              aria-label="Toggle Left Tools Bar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            {/* Logo & Tagline - Linked to Homepage (stops any ongoing test/practice/quiz) */}
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onNavigateHome?.();
              }}
              className="flex items-center gap-2 text-left group focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-2xl p-1 -m-1 transition-all cursor-pointer select-none"
              title="Return to EduBridge Homepage (stops any ongoing test/practice/quiz)"
              aria-label="EduBridge Homepage"
              data-testid="header-home-button"
            >
              <img
                src="/assets/helpandeducate_logo.jpg"
                alt="EduBridge Logo"
                className="w-9 h-9 rounded-xl object-cover shadow-sm group-hover:scale-105 group-hover:shadow-md transition-all border border-slate-200 bg-white shrink-0"
              />
              <div className="hidden sm:block leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors tracking-tight text-base whitespace-nowrap">
                    EduBridge
                  </span>
                  <span className="hidden 2xl:inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md whitespace-nowrap border border-indigo-100">
                    Self-Hosted Core
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 hidden 2xl:block whitespace-nowrap">
                  Bridging Learning, Skills and Future Success
                </p>
              </div>
            </button>

            {!currentUser && (
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl border border-slate-200 ml-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-bold text-slate-900 whitespace-nowrap">EduBridge Public Hub</span>
              </div>
            )}
          </div>

          {/* Center: Expanded Top Bar Portal Navigation (No Horizontal Scrollbar) */}
          {currentUser && portalItems.length > 0 && (
            <nav
              aria-label="Portal Navigation"
              className="hidden md:flex flex-1 min-w-0 flex-wrap items-center justify-center gap-1.5 py-0.5"
            >
              {portalItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  disabled={item.locked}
                  onClick={item.onClick}
                  title={item.tooltip}
                  aria-label={item.label}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                    item.locked
                      ? 'bg-amber-50 text-amber-800 border border-amber-200 cursor-not-allowed'
                      : item.isActive
                        ? 'bg-indigo-600 text-white shadow-sm cursor-pointer'
                        : 'bg-slate-50 text-slate-700 border border-slate-200 hover:text-indigo-700 hover:bg-indigo-50 hover:border-indigo-200 cursor-pointer'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span>{item.shortLabel}</span>
                </button>
              ))}
            </nav>
          )}

          {/* Right: Mobile-only Guide/Feedback, Full Mode & User Account Menu */}
          <div className="flex items-center gap-2 shrink-0">

            {/* Mobile-only User Guide & Feedback (Desktop moved to Left Vertical Bar) */}
            <button
              onClick={() => {
                sound.playClick();
                onOpenGuideModal();
              }}
              className="md:hidden flex items-center justify-center p-2 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-all cursor-pointer"
              title="Open Windows-Style User Manual & Architecture Docs"
              aria-label="User Guide"
            >
              <HelpCircle className="w-4 h-4 text-indigo-600" />
            </button>

            {currentUser && (
              <button
                onClick={() => {
                  sound.playClick();
                  onOpenFeedbackModal();
                }}
                className="md:hidden relative flex items-center justify-center p-2 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-all cursor-pointer"
                title="Feedback &amp; Admin Bug Report Mechanism"
                aria-label="Feedback"
              >
                <MessageSquare className="w-4 h-4 text-slate-600" />
                {feedbackTicketCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600 absolute -top-0.5 -right-0.5 ring-2 ring-white"></span>
                )}
              </button>
            )}

            {/* Full Mode Toggle (Always Visible After Login across All Screen Sizes & Roles) */}
            {currentUser && onToggleKidMode && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onToggleKidMode();
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer shadow-2xs ${
                  !isKidMode
                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs ring-2 ring-indigo-300'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
                title={!isKidMode ? 'Full Mode is Active (Click to switch to Kid Mode)' : 'Click to activate Full Mode'}
              >
                <span className="text-sm">{!isKidMode ? '🎓' : '🧸'}</span>
                <span className="inline font-extrabold">{!isKidMode ? 'Full Mode (Active)' : 'Switch to Full Mode'}</span>
              </button>
            )}

            {/* User Account / Profile Menu on the Right Side */}
            <div ref={userMenuRef} className="relative ml-auto sm:ml-1">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 p-1 pl-1.5 pr-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-all text-left cursor-pointer"
                  title="Click to expand User Account & Switcher Menu"
                >
                  <div className="relative">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-600 to-teal-500 text-white font-black text-[10px] flex items-center justify-center ring-2 ring-indigo-500/30">
                      {currentUser.name.slice(0, 2).toUpperCase()}
                    </div>
                    <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 border-2 border-white rounded-full"></span>
                  </div>
                  <div className="hidden sm:block text-left">
                    <div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1">
                      <span>{currentUser.name.split(' ')[0]}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold border ${roleBadgeColors[currentUser.role]}`}>
                        {currentUser.role}
                      </span>
                    </div>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`} />
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  {onOpenRegister && (
                    <button
                      onClick={() => {
                        sound.playClick();
                        onOpenRegister();
                      }}
                      className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50 shadow-2xs transition-all cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Create Account</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      sound.playClick();
                      onOpenAuthModal();
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-700 hover:to-teal-700 text-white shadow-xs transition-all cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                </div>
              )}

              {/* User Dropdown Menu - Auto-dismisses when clicking outside */}
              {isUserMenuOpen && currentUser && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 text-slate-800 text-xs animate-in fade-in zoom-in-95">
                  {/* User Header Details */}
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <div className="font-bold text-slate-900 text-sm">{currentUser.name}</div>
                    <div className="text-slate-500 text-[11px] truncate">{currentUser.email}</div>
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-600">
                      <span className={`px-1.5 py-0.5 rounded font-semibold border ${roleBadgeColors[currentUser.role]}`}>
                        Role: {currentUser.role}
                      </span>
                      {currentUser.dateOfBirth && (
                        <span className="flex items-center gap-1 text-slate-500">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          DOB: {currentUser.dateOfBirth}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick User Switcher Section - Admin-Only & Controlled by enableQuickUserSwitch Preference */}
                  {currentUser?.role === 'admin' && Boolean(currentUser?.preferences?.enableQuickUserSwitch) && availableUsers && availableUsers.length > 1 && (
                    <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/70">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block mb-1.5">
                        Quick Switch User:
                      </span>
                      <div className="space-y-1">
                        {availableUsers
                          .filter((u) => u.id !== currentUser.id)
                          .slice(0, 4)
                          .map((u) => (
                            <button
                              key={u.id}
                              onClick={() => {
                                sound.playClick();
                                setIsUserMenuOpen(false);
                                if (onSwitchUser) onSwitchUser(u);
                              }}
                              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-left transition-all cursor-pointer group"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[9px] flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                  {u.name.slice(0, 2).toUpperCase()}
                                </span>
                                <span className="font-semibold text-slate-800 text-[11px] truncate">{u.name}</span>
                              </div>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded font-semibold border shrink-0 ${roleBadgeColors[u.role]}`}>
                                {u.role}
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Menu Items */}
                  <div className="p-1 space-y-0.5">
                    <button
                      onClick={() => {
                        sound.playClick();
                        setIsUserMenuOpen(false);
                        onOpenProfileModal();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer text-left transition-colors"
                    >
                      <SlidersHorizontal className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900">Profile &amp; Preferences</div>
                        <div className="text-[10px] text-slate-400 font-normal">Theme presets, password security, exam targets</div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        sound.playClick();
                        setIsUserMenuOpen(false);
                        onOpenAuthModal();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer text-left transition-colors"
                    >
                      <User className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-bold text-slate-900">Switch Account / Sign In</div>
                        <div className="text-[10px] text-slate-400 font-normal">Switch between Student, Parent, Teacher, Admin</div>
                      </div>
                    </button>

                    {/* Mode Toggle Option inside User Menu */}
                    {onToggleKidMode && (
                      <button
                        onClick={() => {
                          sound.playClick();
                          setIsUserMenuOpen(false);
                          onToggleKidMode();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer text-left transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-base">{!isKidMode ? '🎓' : '🧸'}</span>
                          <div>
                            <div className="font-bold text-slate-900">Full Mode</div>
                            <div className="text-[10px] text-slate-400 font-normal">Switch between Full Academic Suite &amp; Kid Mode</div>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[11px] font-black border ${
                          !isKidMode
                            ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                            : 'bg-amber-100 text-amber-800 border-amber-300'
                        }`}>
                          {!isKidMode ? 'Enabled' : 'Kid Mode'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Sign Out Action */}
                  <div className="pt-1 mt-1 border-t border-slate-100 px-1">
                    <button
                      onClick={() => {
                        sound.playClick();
                        setIsUserMenuOpen(false);
                        onLogout();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-50 text-rose-600 font-semibold cursor-pointer text-left transition-colors"
                    >
                      <LogOut className="w-4 h-4 text-rose-500" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>

        </div>
      </div>

      {/* Mobile / Narrow Screen Second-Line Horizontal Interface Strip */}
      {currentUser && portalItems.length > 0 && (
        <nav
          aria-label="Mobile Portal Navigation"
          className="md:hidden border-t border-slate-100 bg-slate-50/90 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto"
        >
          {portalItems.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={item.locked}
              onClick={item.onClick}
              title={item.tooltip}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 ${
                item.locked
                  ? 'bg-amber-50 text-amber-800 border border-amber-200 cursor-not-allowed'
                  : item.isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-indigo-50'
              }`}
            >
              {item.icon}
              <span>{item.shortLabel}</span>
            </button>
          ))}
        </nav>
      )}
    </header>

    {/* Desktop Left-Side Pinnable / Collapsible Vertical Utility & Gamification Bar (Moved from Top Bar) */}
    <div
      className="hidden md:block fixed left-0 top-20 z-30"
      onMouseEnter={() => {
        if (dockMode === 'hidden') setDockHoverOpen(true);
      }}
      onMouseLeave={() => {
        if (dockMode === 'hidden') setDockHoverOpen(false);
      }}
    >
      {/* Subtle Peek Handle when Hidden */}
      {!isDockVisible && (
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            updateDockMode('pinned_icons');
          }}
          title="Show & Stick Left Tools Bar"
          aria-label="Show Left Tools Bar"
          className="flex items-center justify-center w-6 h-12 rounded-r-xl bg-white/95 border border-l-0 border-indigo-200 shadow-md text-indigo-600 hover:bg-indigo-600 hover:text-white transition-all cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      )}

      {/* Active Left Vertical Tools & Stats Rail */}
      {isDockVisible && (
        <aside
          aria-label="Tools and Status Bar"
          className={`ml-2 bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-lg rounded-2xl p-1.5 flex flex-col gap-1.5 transition-all duration-200 ${
            isDockExpanded ? 'w-44' : 'w-14'
          }`}
        >
          {/* Rail Header: Expand/Collapse + Stick/Hide Controls */}
          <div className={`flex items-center ${isDockExpanded ? 'justify-between px-1.5' : 'flex-col gap-1'} pb-1.5 mb-0.5 border-b border-slate-100`}>
            {isDockExpanded && (
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Tools</span>
            )}
            <div className={`flex items-center ${isDockExpanded ? 'gap-1' : 'flex-col gap-1'}`}>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  updateDockMode(isDockExpanded ? 'pinned_icons' : 'pinned_expanded');
                }}
                title={isDockExpanded ? 'Compact to Icon Rail' : 'Expand Tool Labels'}
                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
              >
                {isDockExpanded ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  updateDockMode(dockMode === 'hidden' ? 'pinned_icons' : 'hidden');
                  setDockHoverOpen(false);
                }}
                title={dockMode === 'hidden' ? 'Stick / Pin Left Bar' : 'Unpin & Hide Left Bar'}
                className={`p-1 rounded-lg transition cursor-pointer ${
                  dockMode !== 'hidden'
                    ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
                    : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                {dockMode !== 'hidden' ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Gamification metrics (Streak, XP, Hearts) */}
          {currentUser && activeRole === 'student' && (
            <>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  if (onCelebrateStreak) onCelebrateStreak();
                }}
                className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5' : 'flex-col justify-center py-1'} text-amber-600 font-bold text-xs bg-amber-50 hover:bg-amber-100 rounded-xl border border-amber-200/80 transition-all cursor-pointer`}
                title={`${profile.currentStreak} day streak! Click to celebrate with fireworks.`}
              >
                <Flame className="w-4 h-4 fill-amber-500 text-amber-500 animate-pulse shrink-0" />
                <span>{isDockExpanded ? `${profile.currentStreak} Streak` : profile.currentStreak}</span>
              </button>

              <div
                className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5 py-1.5' : 'flex-col justify-center py-1'} text-indigo-600 font-bold text-xs bg-indigo-50 rounded-xl border border-indigo-200/60`}
                title={`${profile.xp} total XP accumulated`}
              >
                <Zap className="w-4 h-4 fill-indigo-500 text-indigo-500 shrink-0" />
                <span className="truncate">{isDockExpanded ? `${profile.xp} XP` : profile.xp}</span>
              </div>

              <div
                className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5 py-1.5' : 'flex-col justify-center py-1'} text-rose-600 font-bold text-xs bg-rose-50 rounded-xl border border-rose-200/60`}
                title={`${profile.hearts} of ${profile.maxHearts} hearts available`}
              >
                <Heart className="w-4 h-4 fill-rose-500 text-rose-500 shrink-0" />
                <span>{profile.hearts}/{profile.maxHearts}</span>
              </div>
            </>
          )}

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onToggleSound}
            className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5' : 'justify-center'} h-9 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer text-xs font-bold`}
            title={soundEnabled ? 'Sound FX Enabled' : 'Sound FX Muted'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 shrink-0" /> : <VolumeX className="w-4 h-4 shrink-0" />}
            {isDockExpanded && <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>}
          </button>

          {/* Dynamic Font Scaler (A / A+ / A++) */}
          <div
            className={`w-full flex ${isDockExpanded ? 'flex-row justify-between' : 'flex-col'} items-center gap-0.5 rounded-xl bg-slate-100 p-0.5 border border-slate-200`}
            title="Dynamic Font Scaler (Accessibility First)"
          >
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onFontScaleChange('standard');
              }}
              className={`w-full px-1.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                fontScale === 'standard' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Standard Text Size (A)"
            >
              A
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onFontScaleChange('large');
              }}
              className={`w-full px-1.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                fontScale === 'large' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Large Text Size (A+)"
            >
              A+
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onFontScaleChange('xlarge');
              }}
              className={`w-full px-1.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                fontScale === 'xlarge' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Senior & Low-Vision Extra Large (A++)"
            >
              A++
            </button>
          </div>

          {/* Resource Vault */}
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenResourceVault();
              }}
              className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5' : 'justify-center'} h-9 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 transition-all cursor-pointer`}
              title="Open Universal Resource Vault (Printable Study Guides & Reference Sheets)"
            >
              <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
              {isDockExpanded && <span className="truncate">Resource Vault</span>}
            </button>
          )}

          {/* Offline Status Pill (Admin) */}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenSyncModal}
              className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5' : 'justify-center'} h-9 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
              }`}
              title="Admin Offline Storage, Backup & Multi-Machine Sync Console"
            >
              {isOnline ? <Wifi className="w-4 h-4 text-emerald-600 shrink-0" /> : <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />}
              {isDockExpanded && <span className="truncate">{isOnline ? 'Offline-Ready' : 'Offline Mode'}</span>}
            </button>
          )}

          {/* User Guide (Moved from Top Bar) */}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenGuideModal();
            }}
            className={`w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5' : 'justify-center'} h-9 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-all cursor-pointer`}
            title="Open Windows-Style User Manual & Architecture Docs"
            aria-label="User Guide"
          >
            <HelpCircle className="w-4 h-4 text-indigo-600 shrink-0" />
            {isDockExpanded && <span className="truncate">User Guide</span>}
          </button>

          {/* Feedback / Bug Report (Moved from Top Bar) */}
          {currentUser && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenFeedbackModal();
              }}
              className={`relative w-full flex items-center ${isDockExpanded ? 'justify-start gap-2 px-2.5' : 'justify-center'} h-9 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 transition-all cursor-pointer`}
              title="Feedback & Admin Bug Report Mechanism"
              aria-label="Feedback"
            >
              <MessageSquare className="w-4 h-4 text-slate-600 shrink-0" />
              {isDockExpanded && <span className="truncate">Feedback</span>}
              {feedbackTicketCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-indigo-600 absolute top-1 right-1 ring-2 ring-white"></span>
              )}
            </button>
          )}
        </aside>
      )}
    </div>
    </>
  );
};

