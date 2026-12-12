import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  LogOut,
  PlusCircle,
  School,
  Sparkles,
  User,
  Users,
  X
} from 'lucide-react';
import type { UserAccount } from '../../../types';
import { useAppViewMode } from '../../../context/AppViewModeContext';

export type TeacherMobileTab = 'dashboard' | 'classes' | 'exams' | 'evaluate' | 'profile';

interface TeacherPortalShellProps {
  currentUser?: UserAccount | null;
  activeTab: TeacherMobileTab;
  linkedStudentsCount: number;
  pendingCount?: number;
  onSelectTab: (tab: TeacherMobileTab) => void;
  onOpenELearning?: () => void;
  onOpenCreateQuestion?: () => void;
  onOpenUserGuide?: () => void;
  onOpenFeedback?: () => void;
  onLogout?: () => void;
  children: React.ReactNode;
}

export const TeacherPortalShell: React.FC<TeacherPortalShellProps> = ({
  currentUser,
  activeTab,
  linkedStudentsCount,
  pendingCount = 0,
  onSelectTab,
  onOpenELearning,
  onOpenCreateQuestion,
  onOpenUserGuide,
  onOpenFeedback,
  onLogout,
  children
}) => {
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { isMobileAppView } = useAppViewMode();

  const teacherName = currentUser?.name || 'Teacher';
  const initials = teacherName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const primaryItems: Array<{ id: TeacherMobileTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
    { id: 'classes', label: 'Classes', icon: <Users className="w-5 h-5" /> },
    { id: 'exams', label: 'Exams', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'evaluate', label: 'Evaluate', icon: <ClipboardCheck className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> }
  ];

  const additionalDestinations: Array<{ label: string; icon: React.ReactNode; onClick: () => void }> = [
    {
      label: 'My Students',
      icon: <Users className="w-5 h-5 text-[#00535E]" />,
      onClick: () => onSelectTab('classes')
    },
    ...(onOpenELearning
      ? [
          {
            label: 'Classrooms & Tasks',
            icon: <School className="w-5 h-5 text-[#00535E]" />,
            onClick: onOpenELearning
          },
          {
            label: 'AI Question Gen',
            icon: <Sparkles className="w-5 h-5 text-[#00535E]" />,
            onClick: onOpenELearning
          },
          {
            label: 'CSV / Excel & OCR',
            icon: <FileSpreadsheet className="w-5 h-5 text-[#0D7A5F]" />,
            onClick: onOpenELearning
          }
        ]
      : []),
    {
      label: 'New Question Item',
      icon: <PlusCircle className="w-5 h-5 text-[#00535E]" />,
      onClick: () => {
        onSelectTab('exams');
        onOpenCreateQuestion?.();
      }
    },
    {
      label: 'Cohort Analytics',
      icon: <BarChart3 className="w-5 h-5 text-[#B45309]" />,
      onClick: () => onSelectTab('profile')
    },
    {
      label: 'Tasks & Deadlines',
      icon: <ListChecks className="w-5 h-5 text-[#00535E]" />,
      onClick: () => onSelectTab('evaluate')
    },
    ...(onOpenUserGuide
      ? [{ label: 'User Guide', icon: <BookOpen className="w-5 h-5 text-[#00535E]" />, onClick: onOpenUserGuide }]
      : []),
    ...(onOpenFeedback
      ? [{ label: 'Help & Feedback', icon: <HelpCircle className="w-5 h-5 text-[#00535E]" />, onClick: onOpenFeedback }]
      : [])
  ];

  const tabTitles: Record<TeacherMobileTab, { title: string; subtitle: string }> = {
    dashboard: {
      title: teacherName,
      subtitle: 'Teacher Portal · Academic Overview'
    },
    classes: {
      title: 'Classes & Students',
      subtitle: `${linkedStudentsCount} OTP-linked ${linkedStudentsCount === 1 ? 'student' : 'students'}`
    },
    exams: {
      title: 'Assignments & Question Bank',
      subtitle: 'Curriculum builder, assessments & item bank'
    },
    evaluate: {
      title: 'Evaluate & Review',
      subtitle: 'Student attempts, written answers & tasks'
    },
    profile: {
      title: 'Cohort Analytics & Profile',
      subtitle: currentUser?.email || 'Teacher account & mastery telemetry'
    }
  };

  return (
    <div
      className={`stitch-student-shell min-h-[calc(100vh-4rem)] w-full rounded-2xl lg:rounded-3xl border border-[#BEC8CB]/50 overflow-x-clip ${
        isMobileAppView ? 'max-w-xl mx-auto shadow-sm' : ''
      }`}
    >
      <div className="flex w-full">
        {/* Desktop Web View Side Rail */}
        {!isMobileAppView && (
          <aside
            aria-label="Teacher Portal Sidebar Navigation"
            className="hidden sm:flex flex-col w-56 xl:w-64 shrink-0 bg-white border-r border-[#BEC8CB]/60 p-4 gap-5 sticky top-0 self-start min-h-[calc(100vh-4rem)]"
          >
          <div className="flex items-center gap-3 pb-3 border-b border-[#BEC8CB]/40">
            <div className="w-11 h-11 rounded-full bg-[#00535E] text-white font-bold flex items-center justify-center shrink-0 stitch-headline text-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3F484A] truncate">Teacher Portal</p>
              <p className="text-sm font-bold text-[#181C1D] truncate stitch-headline">{teacherName}</p>
            </div>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Primary Teacher Sections">
            <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#6F797B] mb-1">Academic</p>
            {primaryItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer min-h-[44px] ${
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

          <nav className="flex flex-col gap-1 pt-2 border-t border-[#BEC8CB]/40" aria-label="Teacher Tools">
            <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-[#6F797B] mb-1">Quick Tools</p>
            {additionalDestinations.slice(0, 6).map((dest) => (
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
          </nav>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="mt-auto flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold text-[#A7382D] bg-[#FFDAD6]/40 hover:bg-[#FFDAD6]/70 transition-colors cursor-pointer min-h-[44px]"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
          </aside>
        )}

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Sticky Stitch Teacher Header */}
          <header className="sticky top-0 z-30 bg-[#F7FAFA]/95 backdrop-blur-sm border-b border-[#BEC8CB]/60 px-4 sm:px-6 py-3.5">
            <div className="flex items-center justify-between gap-3 max-w-5xl mx-auto">
              <div className="flex items-center gap-3 min-w-0">
                {isMobileAppView && (
                  <button
                    type="button"
                    onClick={() => onSelectTab('profile')}
                    aria-label="Open Teacher Profile"
                    className="w-11 h-11 rounded-full bg-[#00535E] text-white font-bold flex items-center justify-center shrink-0 border border-[#BEC8CB] stitch-headline text-sm cursor-pointer"
                  >
                    {initials}
                  </button>
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#3F484A] truncate">{tabTitles[activeTab].subtitle}</p>
                  <h1 className="stitch-headline text-lg sm:text-xl font-bold text-[#181C1D] truncate">
                    {tabTitles[activeTab].title}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    title={
                      pendingCount > 0
                        ? `Pending Evaluations (${pendingCount}) — Click to view`
                        : 'Evaluations & Alerts — Click to view'
                    }
                    aria-label={`Pending evaluations, ${pendingCount}`}
                    aria-expanded={notifOpen}
                    className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white text-[#181C1D] border border-[#BEC8CB] hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                  >
                    <Bell className="w-5 h-5" aria-hidden="true" />
                    {pendingCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-[#A7382D] text-white stitch-mono text-[11px] font-bold">
                        {pendingCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} aria-hidden="true" />
                      <div
                        role="dialog"
                        aria-label="Teacher Notifications"
                        className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] z-50 bg-white rounded-2xl shadow-2xl border border-[#BEC8CB] overflow-hidden"
                      >
                        <div className="px-4 py-3 bg-[#F7FAFA] border-b border-[#BEC8CB]/60 flex items-center justify-between">
                          <p className="stitch-headline text-sm font-bold text-[#181C1D]">Evaluation Alerts</p>
                          <button
                            type="button"
                            onClick={() => setNotifOpen(false)}
                            aria-label="Close notifications"
                            className="p-1 rounded-full hover:bg-[#ECEEEF] text-[#3F484A] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="p-4 space-y-3 text-xs text-[#3F484A]">
                          <p>
                            {pendingCount > 0
                              ? `${pendingCount} assignment${pendingCount === 1 ? '' : 's'} awaiting evaluation or review.`
                              : 'No ungraded assignments right now.'}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onSelectTab('evaluate');
                            }}
                            className="w-full py-2 rounded-xl bg-[#00535E] hover:bg-[#0F6D7A] text-white font-bold cursor-pointer"
                          >
                            Open Evaluation Queue
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  title="Teacher Portal Menu — Click to open"
                  aria-label="Open Teacher Portal Menu"
                  aria-expanded={moreOpen}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white text-[#181C1D] border border-[#BEC8CB] hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <LayoutGrid className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          {/* Scrollable Main Content */}
          <main className={`flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 ${isMobileAppView ? 'stitch-safe-bottom' : 'pb-10'}`}>
            {children}
          </main>
        </div>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (Active in Mobile App View) */}
      {isMobileAppView && (
        <nav
          aria-label="Primary Teacher Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#BEC8CB]/70 shadow-[0_-4px_16px_rgba(24,28,29,0.06)]"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1.5 py-1">
            {primaryItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl transition-colors cursor-pointer ${
                    isActive ? 'text-[#00535E] font-bold' : 'text-[#3F484A] hover:text-[#181C1D]'
                  }`}
                >
                  <span className={`p-1 rounded-full ${isActive ? 'bg-[#DAE4E7]/80' : ''}`}>
                    {item.icon}
                  </span>
                  <span className="text-[11px] leading-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* More Menu Drawer (Bottom Sheet on Mobile, Centered Modal on Tablet/Desktop) */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="teacher-more-drawer-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-5"
        >
          <div className="w-full max-w-md bg-white rounded-t-2xl md:rounded-2xl p-5 shadow-xl border border-[#BEC8CB]/60 flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 id="teacher-more-drawer-title" className="stitch-headline text-lg font-bold text-[#181C1D]">
                Teacher Portal Menu
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close Teacher Portal Menu"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#F1F4F5] text-[#181C1D] hover:bg-[#E6E9E9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav aria-label="Additional Teacher Portal destinations" className="grid grid-cols-2 gap-2.5">
              {additionalDestinations.map((dest) => (
                <button
                  key={dest.label}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    dest.onClick();
                  }}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F1F4F5] hover:bg-[#E6E9E9] text-left min-h-[48px] transition-colors cursor-pointer"
                >
                  <span className="shrink-0">{dest.icon}</span>
                  <span className="text-xs font-semibold text-[#181C1D] leading-snug">{dest.label}</span>
                </button>
              ))}
            </nav>

            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#FFDAD6]/60 text-[#93000A] font-semibold text-sm hover:bg-[#FFDAD6] transition-colors cursor-pointer min-h-[48px]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
