import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Briefcase,
  Compass,
  Flame,
  Gamepad2,
  Grid,
  History,
  Home,
  Languages,
  LayoutGrid,
  ListChecks,
  PawPrint,
  School,
  Settings,
  Sparkles,
  Trophy,
  User,
  X
} from 'lucide-react';
import type { UserAccount, UserProfile } from '../../../types';
import type { StudentTab } from '../StudentView';
import { useAppViewMode } from '../../../context/AppViewModeContext';

export type PrimaryStudentNavId = 'home' | 'learn' | 'practice' | 'games' | 'profile';

export interface PortalNotificationItem {
  id: string;
  title: string;
  subtitle?: string;
  meta?: string;
}

interface StudentPortalShellProps {
  profile: UserProfile;
  currentUser?: UserAccount | null;
  activeTab: StudentTab;
  aiUstadEligible?: boolean;
  unreadNotificationsCount?: number;
  notificationItems?: PortalNotificationItem[];
  headerTitle: string;
  headerSubtitle: string;
  isYoungLearner?: boolean;
  onSelectTab: (tab: StudentTab) => void;
  onOpenGames?: () => void;
  onOpenELearning?: () => void;
  onOpenAdventureWorld?: () => void;
  onOpenPetAcademy?: () => void;
  onOpenNotifications?: () => void;
  children: React.ReactNode;
}

export const StudentPortalShell: React.FC<StudentPortalShellProps> = ({
  profile,
  currentUser,
  activeTab,
  aiUstadEligible = false,
  unreadNotificationsCount = 0,
  notificationItems = [],
  headerTitle,
  headerSubtitle,
  isYoungLearner = false,
  onSelectTab,
  onOpenGames,
  onOpenELearning,
  onOpenAdventureWorld,
  onOpenPetAcademy,
  onOpenNotifications,
  children
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { isMobileAppView } = useAppViewMode();

  const activePrimary: PrimaryStudentNavId =
    activeTab === 'dashboard'
      ? 'home'
      : activeTab === 'academic' || activeTab === 'language' || activeTab === 'cohorts' || activeTab === 'vocab_quiz'
        ? 'learn'
        : activeTab === 'exam' || activeTab === 'solver'
          ? 'practice'
          : activeTab === 'profile'
            ? 'profile'
            : 'home';

  const initials = (currentUser?.name || profile.name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handlePrimaryClick = (id: PrimaryStudentNavId) => {
    if (id === 'home') onSelectTab('dashboard');
    else if (id === 'learn') onSelectTab('academic');
    else if (id === 'practice') onSelectTab('exam');
    else if (id === 'games') {
      if (onOpenGames) onOpenGames();
      else onSelectTab('cohorts');
    } else if (id === 'profile') onSelectTab('profile');
  };

  const primaryItems: Array<{ id: PrimaryStudentNavId; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'learn', label: 'Learn', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'practice', label: 'Practice', icon: <Award className="w-5 h-5" /> },
    { id: 'games', label: 'Games', icon: <Gamepad2 className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> }
  ];

  const additionalDestinations: Array<{ label: string; icon: React.ReactNode; onClick: () => void }> = [
    ...(aiUstadEligible
      ? [{ label: 'AI Ustad (Federal 1–5)', icon: <BookOpen className="w-5 h-5 text-emerald-700" />, onClick: () => onSelectTab('ai_ustad') }]
      : []),
    { label: 'AI Lesson Composer', icon: <Languages className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('lesson_composer') },
    { label: 'Student Tasks', icon: <ListChecks className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('planner') },
    {
      label: 'eLearning Classes',
      icon: <School className="w-5 h-5 text-[#00535E]" />,
      onClick: () => (onOpenELearning ? onOpenELearning() : onSelectTab('elearning'))
    },
    { label: 'AI STEM Tutor', icon: <Bot className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('tutor') },
    { label: 'AI Question Solver', icon: <Sparkles className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('solver') },
    { label: 'Progress Reports', icon: <BarChart3 className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('dashboard') },
    { label: 'Attempt History', icon: <History className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('dashboard') },
    { label: 'Universal Arena', icon: <Grid className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('cohorts') },
    { label: 'Vocabulary Quiz', icon: <BookOpen className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('vocab_quiz') },
    { label: 'Badges & Honors', icon: <Trophy className="w-5 h-5 text-[#B45309]" />, onClick: () => onSelectTab('badges') },
    { label: 'Leaderboard', icon: <Award className="w-5 h-5 text-[#0D7A5F]" />, onClick: () => onSelectTab('leaderboard') },
    ...(onOpenAdventureWorld
      ? [{ label: 'Adventure World', icon: <Compass className="w-5 h-5 text-[#0D7A5F]" />, onClick: onOpenAdventureWorld }]
      : []),
    ...(onOpenPetAcademy
      ? [{ label: 'AI Pet Academy', icon: <PawPrint className="w-5 h-5 text-[#B45309]" />, onClick: onOpenPetAcademy }]
      : []),
    { label: 'Career & Portfolio', icon: <Briefcase className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('career') },
    { label: 'Settings', icon: <Settings className="w-5 h-5 text-[#00535E]" />, onClick: () => onSelectTab('profile') }
  ];

  const touchBtnMin = isYoungLearner ? 'min-h-[48px] min-w-[48px]' : 'min-h-[44px] min-w-[44px]';

  return (
    <div
      className={`stitch-student-shell min-h-[calc(100vh-4rem)] w-full rounded-2xl lg:rounded-3xl border border-[#BEC8CB]/50 overflow-x-clip ${
        isMobileAppView ? 'max-w-xl mx-auto shadow-sm' : ''
      }`}
    >
      <div className="flex w-full">
        {/* Desktop Web View Side Navigation Rail */}
        {!isMobileAppView && (
          <aside
            aria-label="Student Portal Sidebar Navigation"
            className="hidden sm:flex flex-col w-56 xl:w-64 shrink-0 bg-white border-r border-[#BEC8CB]/60 p-4 gap-5 sticky top-0 self-start min-h-[calc(100vh-4rem)]"
          >
          <div className="flex items-center gap-3 pb-3 border-b border-[#BEC8CB]/40">
            <div className="w-11 h-11 rounded-full bg-[#00535E] text-white font-bold flex items-center justify-center shrink-0 stitch-headline text-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3F484A] truncate">{profile.ageCohort ? `${profile.ageCohort.toUpperCase()} Learner` : 'Student'}</p>
              <p className="text-sm font-bold text-[#181C1D] truncate stitch-headline">{currentUser?.name || profile.name}</p>
            </div>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Primary Student Sections">
            <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#6F797B] mb-1">Primary</p>
            {primaryItems.map((item) => {
              const isActive = activePrimary === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePrimaryClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${touchBtnMin} ${
                    isActive
                      ? 'bg-[#00535E] text-white shadow-xs'
                      : 'text-[#3F484A] hover:bg-[#F1F4F5] hover:text-[#181C1D]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <nav className="flex flex-col gap-1 pt-2 border-t border-[#BEC8CB]/40" aria-label="More Student Destinations">
            <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#6F797B] mb-1">Destinations</p>
            {additionalDestinations.slice(0, 8).map((dest) => (
              <button
                key={dest.label}
                type="button"
                onClick={dest.onClick}
                className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold text-[#3F484A] hover:bg-[#F1F4F5] hover:text-[#181C1D] transition-colors cursor-pointer min-h-[40px]"
              >
                {dest.icon}
                <span className="truncate">{dest.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#00535E] bg-[#DAE4E7]/60 hover:bg-[#DAE4E7] transition-colors cursor-pointer min-h-[40px]"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>All Destinations ({additionalDestinations.length})</span>
            </button>
          </nav>
          </aside>
        )}

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Sticky Stitch Student Header */}
          <header className="sticky top-0 z-30 bg-[#F7FAFA]/95 backdrop-blur-sm border-b border-[#BEC8CB]/60 px-4 sm:px-6 py-3.5">
            <div className="flex items-center justify-between gap-3 max-w-5xl mx-auto">
              <div className="flex items-center gap-3 min-w-0">
                {isMobileAppView && (
                  <button
                    type="button"
                    onClick={() => onSelectTab('profile')}
                    aria-label="Open Student Profile"
                    className="w-11 h-11 rounded-full bg-[#00535E] text-white font-bold flex items-center justify-center shrink-0 border border-[#BEC8CB] stitch-headline text-sm cursor-pointer"
                  >
                    {initials}
                  </button>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#3F484A] truncate">{headerSubtitle}</p>
                  <h1 className="stitch-headline text-lg sm:text-xl font-bold text-[#181C1D] truncate">{headerTitle}</h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Streak Pill */}
                <div
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FEF3C7] text-[#78350F]"
                  title={`Current learning streak: ${profile.currentStreak} day${profile.currentStreak === 1 ? '' : 's'}`}
                  aria-label={`${profile.currentStreak} day learning streak`}
                >
                  <Flame className="w-4 h-4 fill-current text-[#B45309]" aria-hidden="true" />
                  <span className="stitch-mono text-xs font-semibold">{profile.currentStreak}d</span>
                </div>

                {/* Notifications Button + Popover */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    title={
                      unreadNotificationsCount > 0
                        ? `Notifications & Pending Tasks (${unreadNotificationsCount} pending) — Click to view`
                        : 'Notifications & Tasks — Click to view'
                    }
                    aria-label={`Notifications, ${unreadNotificationsCount} pending`}
                    aria-expanded={notifOpen}
                    className={`relative inline-flex items-center justify-center rounded-full bg-white text-[#181C1D] border border-[#BEC8CB] hover:bg-[#F1F4F5] transition-colors cursor-pointer ${touchBtnMin}`}
                  >
                    <Bell className="w-5 h-5" aria-hidden="true" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-[#A7382D] text-white stitch-mono text-[11px] font-bold">
                        {unreadNotificationsCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setNotifOpen(false)}
                        aria-hidden="true"
                      />
                      <div
                        role="dialog"
                        aria-label="Notifications and Pending Tasks"
                        className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-50 bg-white rounded-2xl shadow-2xl border border-[#BEC8CB] overflow-hidden"
                      >
                        <div className="px-4 py-3 bg-[#F7FAFA] border-b border-[#BEC8CB]/60 flex items-center justify-between">
                          <div>
                            <p className="stitch-headline text-sm font-bold text-[#181C1D]">Notifications &amp; Tasks</p>
                            <p className="text-[11px] text-[#3F484A]">
                              {unreadNotificationsCount > 0
                                ? `${unreadNotificationsCount} pending daily task${unreadNotificationsCount === 1 ? '' : 's'}`
                                : 'All caught up!'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setNotifOpen(false)}
                            aria-label="Close notifications"
                            className="p-1.5 rounded-full hover:bg-[#ECEEEF] text-[#3F484A] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="max-h-72 overflow-y-auto divide-y divide-[#BEC8CB]/40">
                          {notificationItems.length > 0 ? (
                            notificationItems.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  if (onOpenNotifications) onOpenNotifications();
                                  else onSelectTab('planner');
                                }}
                                className="w-full px-4 py-3 text-left hover:bg-[#F1F4F5] transition-colors flex items-start justify-between gap-2 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#181C1D] leading-snug">{item.title}</p>
                                  {item.subtitle && (
                                    <p className="text-[11px] text-[#3F484A] mt-0.5 truncate">{item.subtitle}</p>
                                  )}
                                </div>
                                {item.meta && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#78350F] shrink-0">
                                    {item.meta}
                                  </span>
                                )}
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-6 text-center text-xs text-[#3F484A]">
                              No pending tasks or alerts right now.
                            </div>
                          )}
                        </div>

                        <div className="px-4 py-2.5 bg-[#F7FAFA] border-t border-[#BEC8CB]/60">
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (onOpenNotifications) onOpenNotifications();
                              else onSelectTab('planner');
                            }}
                            className="w-full py-2 rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            Open Student Tasks &amp; Study Plan
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* More Menu Button */}
                <button
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  title="All Student Destinations & Menu — Click to open"
                  aria-label="Open All Student Destinations"
                  aria-expanded={moreOpen}
                  className={`inline-flex items-center justify-center rounded-full bg-white text-[#181C1D] border border-[#BEC8CB] hover:bg-[#F1F4F5] transition-colors cursor-pointer ${touchBtnMin}`}
                >
                  <LayoutGrid className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          {/* Main Scrollable Viewport Content */}
          <main className={`flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 ${isMobileAppView ? 'stitch-safe-bottom' : 'pb-10'}`}>
            {children}
          </main>
        </div>
      </div>

      {/* Fixed Bottom Navigation Bar (Active in Mobile App View) */}
      {isMobileAppView && (
        <nav
          aria-label="Primary Student Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#BEC8CB]/70 stitch-nav-safe-bottom shadow-[0_-2px_12px_rgba(0,0,0,0.06)]"
        >
          <div className="grid grid-cols-5 items-center max-w-xl mx-auto px-1.5 py-1.5">
            {primaryItems.map((item) => {
              const isActive = activePrimary === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePrimaryClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#00535E] font-bold bg-[#DAE4E7]/45'
                      : 'text-[#3F484A] hover:text-[#181C1D]'
                  }`}
                >
                  {item.icon}
                  <span className="text-[11px] font-semibold leading-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* All Student Destinations Drawer (Bottom Sheet on Mobile / Modal on Tablet+) */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="stitch-more-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-end md:items-center justify-center p-0 md:p-5"
        >
          <div className="w-full max-w-lg bg-white rounded-t-3xl md:rounded-3xl p-5 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-y-auto stitch-nav-safe-bottom">
            <div className="flex items-center justify-between gap-3">
              <h2 id="stitch-more-drawer-title" className="stitch-headline text-lg font-bold text-[#181C1D]">
                All Student Destinations
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close destinations menu"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#F1F4F5] text-[#181C1D] hover:bg-[#ECEEEF] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav aria-label="Additional Student Portal destinations" className="grid grid-cols-2 gap-2.5">
              {additionalDestinations.map((dest) => (
                <button
                  key={dest.label}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    dest.onClick();
                  }}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F1F4F5] hover:bg-[#DAE4E7]/70 min-h-[48px] text-left transition-colors cursor-pointer"
                >
                  <span className="shrink-0">{dest.icon}</span>
                  <span className="text-xs sm:text-sm font-semibold text-[#181C1D] leading-snug">{dest.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
};
