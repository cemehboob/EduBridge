import React, { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from 'lucide-react';

export type ClassroomsTabId =
  | 'tasks'
  | 'classrooms'
  | 'assessments'
  | 'evaluation'
  | 'achievements'
  | 'analytics'
  | 'audit';

interface ClassroomsMobileShellProps {
  role: string;
  isCreator: boolean;
  activeTab: ClassroomsTabId;
  groupsCount: number;
  tasksCount: number;
  onSelectTab: (tab: ClassroomsTabId) => void;
  onRefresh: () => void;
  children: React.ReactNode;
}

export const ClassroomsMobileShell: React.FC<ClassroomsMobileShellProps> = ({
  role,
  isCreator,
  activeTab,
  groupsCount,
  tasksCount,
  onSelectTab,
  onRefresh,
  children
}) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const primaryTabs: Array<{ id: ClassroomsTabId; label: string; icon: React.ReactNode }> = isCreator
    ? [
        { id: 'tasks', label: 'Tasks', icon: <ClipboardCheck className="w-5 h-5" /> },
        { id: 'classrooms', label: 'Classes', icon: <Users className="w-5 h-5" /> },
        { id: 'assessments', label: 'Exams', icon: <FilePlus2 className="w-5 h-5" /> },
        { id: 'evaluation', label: 'Evaluate', icon: <CheckCircle2 className="w-5 h-5" /> }
      ]
    : [
        { id: 'tasks', label: 'Tasks', icon: <ClipboardCheck className="w-5 h-5" /> },
        { id: 'classrooms', label: 'Classes', icon: <Users className="w-5 h-5" /> },
        { id: 'achievements', label: 'Awards', icon: <Sparkles className="w-5 h-5" /> },
        { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-5 h-5" /> }
      ];

  const moreDestinations: Array<{ id: ClassroomsTabId; label: string; icon: React.ReactNode }> = isCreator
    ? [
        { id: 'tasks', label: 'Tasks Overview', icon: <ClipboardCheck className="w-5 h-5 text-[#00535E]" /> },
        { id: 'classrooms', label: 'Classrooms & Codes', icon: <Users className="w-5 h-5 text-[#00535E]" /> },
        { id: 'assessments', label: 'Assessments & AI', icon: <FilePlus2 className="w-5 h-5 text-[#00535E]" /> },
        { id: 'evaluation', label: 'Assign & Evaluate', icon: <CheckCircle2 className="w-5 h-5 text-[#0D7A5F]" /> },
        { id: 'analytics', label: 'Analytics & Export', icon: <BarChart3 className="w-5 h-5 text-[#B45309]" /> },
        { id: 'audit', label: 'Audit Trail', icon: <ShieldCheck className="w-5 h-5 text-[#00535E]" /> }
      ]
    : [
        { id: 'tasks', label: 'My Tasks', icon: <ClipboardCheck className="w-5 h-5 text-[#00535E]" /> },
        { id: 'classrooms', label: 'My Classrooms', icon: <Users className="w-5 h-5 text-[#00535E]" /> },
        { id: 'achievements', label: 'Achievements', icon: <Sparkles className="w-5 h-5 text-[#B45309]" /> },
        { id: 'analytics', label: 'My Analytics', icon: <BarChart3 className="w-5 h-5 text-[#0D7A5F]" /> }
      ];

  return (
    <div className="stitch-student-shell max-w-xl mx-auto min-h-[calc(100vh-4rem)] w-full rounded-2xl border border-[#BEC8CB]/60 shadow-sm overflow-x-clip flex flex-col">
      {/* Sticky Stitch Mobile Header */}
      <header className="sticky top-0 z-30 bg-[#F7FAFA]/95 backdrop-blur-sm border-b border-[#BEC8CB]/60 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#00535E] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#3F484A] truncate">
                Classrooms · {role.toUpperCase()}
              </p>
              <h1 className="stitch-headline text-base font-bold text-[#181C1D] truncate">
                {groupsCount} Classes · {tasksCount} Tasks
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh classrooms data"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white text-[#00535E] border border-[#BEC8CB] hover:bg-[#F1F4F5] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open Classrooms Menu"
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full bg-white text-[#181C1D] border border-[#BEC8CB] hover:bg-[#F1F4F5] cursor-pointer"
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Mobile Content */}
      <div className="flex-1 w-full px-3.5 pt-4 stitch-safe-bottom space-y-5">
        {children}
      </div>

      {/* Fixed 5-Slot Bottom Navigation Bar */}
      <nav
        aria-label="Primary Classrooms Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#BEC8CB]/70 shadow-[0_-4px_16px_rgba(24,28,29,0.06)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1.5 py-1">
          {primaryTabs.map((item) => {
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
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center min-h-[48px] gap-0.5 rounded-xl text-[#3F484A] hover:text-[#181C1D] cursor-pointer"
          >
            <span className="p-1 rounded-full">
              <LayoutGrid className="w-5 h-5" />
            </span>
            <span className="text-[11px] leading-tight">More</span>
          </button>
        </div>
      </nav>

      {/* More Bottom-Sheet Drawer */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="classrooms-more-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-5"
        >
          <div className="w-full max-w-md bg-white rounded-t-2xl md:rounded-2xl p-5 shadow-xl border border-[#BEC8CB]/60 flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 id="classrooms-more-title" className="stitch-headline text-lg font-bold text-[#181C1D]">
                Classrooms Menu
              </h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close Classrooms Menu"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#F1F4F5] text-[#181C1D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="grid grid-cols-2 gap-2.5">
              {moreDestinations.map((dest) => (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onSelectTab(dest.id);
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-xl text-left min-h-[48px] transition-colors cursor-pointer ${
                    activeTab === dest.id
                      ? 'bg-[#DAE4E7] text-[#00535E] font-bold'
                      : 'bg-[#F1F4F5] hover:bg-[#E6E9E9] text-[#181C1D] font-semibold'
                  }`}
                >
                  <span className="shrink-0">{dest.icon}</span>
                  <span className="text-xs leading-snug">{dest.label}</span>
                </button>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
};
