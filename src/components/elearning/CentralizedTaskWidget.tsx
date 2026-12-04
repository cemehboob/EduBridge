import React, { useState, useEffect } from 'react';
import { ClipboardList, Clock, ArrowRight, Filter, X, RefreshCw } from 'lucide-react';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { PaginationBar } from '../common/PaginationBar';
import { sound } from '../../utils/audio';

interface CentralizedTaskWidgetProps {
  viewerRole: 'student' | 'parent' | 'teacher' | 'admin';
  onOpenTask?: (task: any) => void;
  onOpenELearning?: () => void;
}

export const CentralizedTaskWidget: React.FC<CentralizedTaskWidgetProps> = ({
  viewerRole,
  onOpenTask,
  onOpenELearning
}) => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(false);

  const [showAllModal, setShowAllModal] = useState<boolean>(false);
  const [allPage, setAllPage] = useState<number>(1);
  const [allTasks, setAllTasks] = useState<any[]>([]);
  const [allTotal, setAllTotal] = useState<number>(0);

  const loadTop5 = async (sf = statusFilter) => {
    setLoading(true);
    try {
      const res = await apiService.elearning.getTasks({ status: sf, page: 1, pageSize: 5 });
      setTasks((res.items || []).slice(0, 5));
      setTotal(res.total || 0);
    } catch {
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const loadPaginatedAll = async (p = allPage, sf = statusFilter) => {
    try {
      const res = await apiService.elearning.getTasks({ status: sf, page: p, pageSize: 5 });
      setAllTasks(res.items || []);
      setAllTotal(res.total || 0);
    } catch {}
  };

  useEffect(() => {
    loadTop5(statusFilter);
  }, [statusFilter]);

  useEffect(() => {
    if (showAllModal) {
      loadPaginatedAll(allPage, statusFilter);
    }
  }, [showAllModal, allPage, statusFilter]);

  const sourceBadge = (source: string) => {
    if (source === 'parent') return { label: 'Assigned by Parent', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    if (source === 'student_self') return { label: 'Self-Assigned', cls: 'bg-teal-50 text-teal-800 border-teal-200' };
    return { label: 'Assigned by Teacher', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
  };

  const renderTaskRow = (t: any) => {
    const src = sourceBadge(t.taskSource);
    return (
      <div
        key={t.id}
        className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white transition-colors"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${src.cls}`}>
              {src.label}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-slate-200/70 text-slate-700 text-[10px] font-bold uppercase">
              {String(t.assessmentCategory || 'sample_test').replace('_', ' ')}
            </span>
            {t.groupName && (
              <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold">
                {t.groupName}
              </span>
            )}
            <span className="font-black text-xs text-slate-900 truncate">{t.title}</span>
          </div>
          {t.description && <p className="text-[11px] text-slate-500 line-clamp-1">{t.description}</p>}
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 font-mono">
            <span>By: {t.ownerName}</span>
            <span>Assigned: {formatLocalDateTime(t.publishedAt || t.createdAt)}</span>
            {t.deadlineAt && (
              <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                <Clock className="w-3 h-3" />
                Due: {formatLocalDateTime(t.deadlineAt)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase">
            {t.lifecycleStatus}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
            {t.submissionStatus} · {String(t.resultStatus || '').replace('_', ' ')}
          </span>
          {onOpenTask && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenTask(t);
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>{viewerRole === 'student' ? (t.submissionStatus === 'submitted' ? 'View Status' : 'Open Task') : 'Manage'}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 block">
            Centralized Task Dashboard · Latest 5
          </span>
          <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-indigo-600" />
            <span>Assigned &amp; Active Learning Tasks ({total})</span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => {
                sound.playClick();
                setStatusFilter(e.target.value);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
            >
              <option value="all">All Tasks</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="submitted">Submitted</option>
              <option value="under_review">Under Review</option>
              <option value="completed">Completed</option>
              <option value="expired">Expired</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              loadTop5(statusFilter);
            }}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            title="Refresh Tasks"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {total > 5 && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setAllPage(1);
                setShowAllModal(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold cursor-pointer"
            >
              View All ({total})
            </button>
          )}
          {onOpenELearning && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenELearning();
              }}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              Open eLearning
            </button>
          )}
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
          No tasks in this filter yet. Visit the <strong>eLearning</strong> tab to join classrooms or assign assessments.
        </div>
      ) : (
        <div className="space-y-2.5">{tasks.map(renderTaskRow)}</div>
      )}

      {showAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <h4 className="font-black text-slate-900 text-base">All Assigned Tasks ({allTotal})</h4>
              <button
                type="button"
                onClick={() => setShowAllModal(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5 flex-1">
              {allTasks.map(renderTaskRow)}
            </div>
            <PaginationBar
              totalItems={allTotal}
              currentPage={allPage}
              pageSize={5}
              onPageChange={(p) => setAllPage(p)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
