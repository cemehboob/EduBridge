import React, { useState, useEffect } from 'react';
import { BarChart3, Download, FileSpreadsheet, RefreshCw } from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { apiService } from '../../services/apiService';
import { formatLocalDateTime } from '../../utils/dateTime';
import { sound } from '../../utils/audio';

export const AnalyticsExportPanel: React.FC<{ viewerRole: string }> = ({ viewerRole }) => {
  const [data, setData] = useState<{ summary: any; submissions: any[]; rewards: any[] }>({
    summary: { totalTasks: 0, totalSubmissions: 0, averagePercentage: 0, totalRewards: 0 },
    submissions: [],
    rewards: []
  });
  const [loading, setLoading] = useState(false);
  const [filterSubject, setFilterSubject] = useState('');
  const [filterGroup, setFilterGroup] = useState('');
  const [filterStudent, setFilterStudent] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await apiService.elearning.getAnalytics();
      if (res?.success) {
        setData({ summary: res.summary, submissions: res.submissions || [], rewards: res.rewards || [] });
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const filtered = data.submissions.filter((s) => {
    if (filterSubject && !String(s.subject || '').toLowerCase().includes(filterSubject.toLowerCase())) return false;
    if (filterGroup && !String(s.groupName || '').toLowerCase().includes(filterGroup.toLowerCase())) return false;
    if (filterStudent && !String(s.studentName || '').toLowerCase().includes(filterStudent.toLowerCase())) return false;
    if (dateFrom && String(s.submittedAt || '').slice(0, 10) < dateFrom) return false;
    if (dateTo && String(s.submittedAt || '').slice(0, 10) > dateTo) return false;
    return true;
  });

  const exportExcel = () => {
    sound.playClick();
    const rows = filtered.map((s) => ({
      Student: s.studentName,
      Email: s.studentEmail,
      Group: s.groupName,
      Subject: s.subject,
      Task: s.taskTitle,
      Attempt: s.attemptNumber,
      Marks: `${s.marksObtained}/${s.maxMarks}`,
      Percentage: `${s.percentage}%`,
      Status: s.evaluationStatus,
      Published: s.resultPublished ? 'Yes' : 'No',
      SubmittedAt: formatLocalDateTime(s.submittedAt),
      Feedback: s.overallFeedback || ''
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'eLearning Report');
    XLSX.writeFile(wb, `EduBridge_eLearning_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPdf = () => {
    sound.playClick();
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('EduBridge eLearning Performance Report', 14, 16);
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString()} | Role: ${viewerRole.toUpperCase()} | Records: ${filtered.length}`, 14, 23);
    let y = 32;
    filtered.slice(0, 35).forEach((s, idx) => {
      const line = `${idx + 1}. ${s.studentName} | ${s.taskTitle} (${s.groupName}) | ${s.marksObtained}/${s.maxMarks} (${s.percentage}%) | ${s.evaluationStatus}`;
      doc.text(line.slice(0, 105), 14, y);
      y += 6;
      if (y > 280) {
        doc.addPage();
        y = 16;
      }
    });
    doc.save(`EduBridge_eLearning_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const subjectBars = Object.entries(
    filtered.reduce<Record<string, { sum: number; count: number }>>((acc, s) => {
      const sub = s.subject || 'General';
      if (!acc[sub]) acc[sub] = { sum: 0, count: 0 };
      acc[sub].sum += Number(s.percentage || 0);
      acc[sub].count += 1;
      return acc;
    }, {})
  ).map(([subject, v]) => ({ subject, avg: Math.round(v.sum / Math.max(1, v.count)), count: v.count }));

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 block">
            Performance Analytics &amp; Exports
          </span>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
            <span>eLearning Analytics &amp; Reports</span>
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportExcel}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={exportPdf}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PDF (.pdf)</span>
          </button>
          <button
            type="button"
            onClick={loadAnalytics}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <input
          type="text"
          value={filterStudent}
          onChange={(e) => setFilterStudent(e.target.value)}
          placeholder="Filter by student..."
          className="px-3 py-2 rounded-xl border border-slate-300"
        />
        <input
          type="text"
          value={filterGroup}
          onChange={(e) => setFilterGroup(e.target.value)}
          placeholder="Filter by group..."
          className="px-3 py-2 rounded-xl border border-slate-300"
        />
        <input
          type="text"
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          placeholder="Filter by subject..."
          className="px-3 py-2 rounded-xl border border-slate-300"
        />
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-300"
        />
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
          <span className="text-[10px] font-bold uppercase text-indigo-700 block">Authorized Tasks</span>
          <span className="text-2xl font-black text-indigo-950">{data.summary.totalTasks}</span>
        </div>
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
          <span className="text-[10px] font-bold uppercase text-emerald-700 block">Filtered Submissions</span>
          <span className="text-2xl font-black text-emerald-950">{filtered.length}</span>
        </div>
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
          <span className="text-[10px] font-bold uppercase text-amber-700 block">Average Score</span>
          <span className="text-2xl font-black text-amber-950">
            {filtered.length > 0
              ? `${Math.round(filtered.reduce((a, s) => a + Number(s.percentage || 0), 0) / filtered.length)}%`
              : '0%'}
          </span>
        </div>
      </div>

      {/* Subject Performance Bar Chart & Rewards Breakdown */}
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <span className="text-xs font-extrabold text-slate-700 block">Subject-Wise Average Performance</span>
        {subjectBars.length === 0 ? (
          <p className="text-xs text-slate-500">No published submission scores yet for the selected filters.</p>
        ) : (
          subjectBars.map((b) => (
            <div key={b.subject} className="space-y-1 text-xs">
              <div className="flex justify-between font-bold text-slate-700">
                <span>{b.subject} ({b.count} submissions)</span>
                <span>{b.avg}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full bg-indigo-600 rounded-full" style={{ width: `${Math.min(100, b.avg)}%` }} />
              </div>
            </div>
          ))
        )}
      </div>

      {data.rewards && data.rewards.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
          <span className="text-xs font-extrabold text-amber-950 block">
            Appreciation &amp; Rewards Earned ({data.rewards.length})
          </span>
          {(['stars', 'medals', 'flowers', 'gifts', 'badges'] as const).map((cat) => {
            const count = data.rewards.filter((r) => r.categoryKey === cat).length;
            if (count === 0) return null;
            const pct = Math.round((count / data.rewards.length) * 100);
            return (
              <div key={cat} className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-amber-900 capitalize">
                  <span>{cat}</span>
                  <span>{count}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-amber-100 overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Submissions Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-500">
            <tr>
              <th className="py-2.5 px-3">Student</th>
              <th className="py-2.5 px-3">Task &amp; Group</th>
              <th className="py-2.5 px-3">Subject</th>
              <th className="py-2.5 px-3 text-center">Score</th>
              <th className="py-2.5 px-3 text-center">Status</th>
              <th className="py-2.5 px-3">Submitted</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-400">
                  No submissions match the selected filters.
                </td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{s.studentName}</td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold text-slate-800 block">{s.taskTitle}</span>
                    <span className="text-[10px] text-slate-500">{s.groupName}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{s.subject}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-indigo-700">
                    {s.marksObtained}/{s.maxMarks} ({s.percentage}%)
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase">
                      {s.evaluationStatus}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{formatLocalDateTime(s.submittedAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
