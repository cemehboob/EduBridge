import React, { useState, useEffect } from 'react';
import { UserPlus, Key, CheckCircle2, AlertCircle, Send, Search } from 'lucide-react';
import { sound } from '../../utils/audio';

export interface LinkedStudentRecord {
  id: string;
  name: string;
  username?: string;
  email: string;
  cohort: string;
  age?: number;
  portalLocked?: boolean;
  portalLockUpdatedBy?: string | null;
  activities: any[];
  questionAttempts?: any[];
  writtenResponses?: any[];
}

interface DirectoryStudent {
  id: string;
  name: string;
  username?: string;
  email: string;
  cohort: string;
}

interface StudentLinkManagerProps {
  guardianId: string;
  guardianName: string;
  guardianRole: 'parent' | 'teacher';
  onStudentLinked: (student: LinkedStudentRecord) => void;
}

export const StudentLinkManager: React.FC<StudentLinkManagerProps> = ({
  guardianId,
  guardianName,
  guardianRole,
  onStudentLinked
}) => {
  const [studentSearch, setStudentSearch] = useState('');
  const [directoryStudents, setDirectoryStudents] = useState<DirectoryStudent[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<DirectoryStudent[]>([]);
  const [manualEmail, setManualEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState<'select' | 'otp'>('select');
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const q = studentSearch.trim();
    if (!q) {
      setDirectoryStudents([]);
      return;
    }
    fetch(`/api/links/directory?role=student&q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && Array.isArray(d.users)) setDirectoryStudents(d.users);
      })
      .catch(() => {});
  }, [studentSearch]);

  const getHeaders = (): Record<string, string> => {
    const token = typeof localStorage !== 'undefined' ? localStorage.getItem('edubridge_auth_token') : null;
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-User-Id': guardianId
    };
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  };

  const toggleStudentSelection = (st: DirectoryStudent) => {
    sound.playClick();
    setSelectedStudents((prev) =>
      prev.some((s) => s.id === st.id) ? prev.filter((s) => s.id !== st.id) : [...prev, st]
    );
  };

  const targetEmails = Array.from(
    new Set([
      ...selectedStudents.map((s) => s.email.toLowerCase()),
      ...(manualEmail.trim() ? [manualEmail.trim().toLowerCase()] : [])
    ])
  );

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (targetEmails.length === 0) return;
    sound.playClick();
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/links/request-otp', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          studentEmails: targetEmails,
          requesterName: guardianName,
          requesterRole: guardianRole
        })
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        sound.playError();
        setErrorMsg(data.error || 'Could not send OTP to selected student(s).');
        return;
      }
      sound.playSuccess();
      setStatusMsg(data.message || `One 6-digit OTP sent for ${targetEmails.length} student(s). Enter it below to map all selected students.`);
      setStep('otp');
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Network error while requesting student OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim() || targetEmails.length === 0) return;
    sound.playClick();
    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/links/verify-otp', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          studentEmails: targetEmails,
          otp: otpCode.trim(),
          guardianId
        })
      });
      const data: any = await res.json().catch(() => ({}));
      const linkedList: any[] = Array.isArray(data.students) && data.students.length > 0
        ? data.students
        : data.student
        ? [data.student]
        : [];
      if (!res.ok || !data.success || linkedList.length === 0) {
        sound.playError();
        setErrorMsg(data.error || 'Invalid or expired 6-digit OTP.');
        return;
      }
      sound.playSuccess();
      setStatusMsg(data.message || `Verified & mapped ${linkedList.length} student(s) using single OTP!`);
      setStep('select');
      setSelectedStudents([]);
      setStudentSearch('');
      setManualEmail('');
      setOtpCode('');
      linkedList.forEach((st) => onStudentLinked({ ...st, activities: [] }));
    } catch (err: any) {
      sound.playError();
      setErrorMsg(err?.message || 'Network error while verifying student OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 border-2 border-indigo-100 shadow-xs space-y-4">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-2xl bg-indigo-50 text-indigo-600 shrink-0">
          <UserPlus className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-black text-slate-900">
            Search &amp; Map Students via Single Email OTP
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Search students by username, full name, or email address, select one or more students, and verify with a single 6-digit OTP.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {step === 'select' ? (
        <form onSubmit={handleRequestOtp} className="space-y-3">
          {/* Step 1: Search first by username, name, or email */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search student first by username, name, or email..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {studentSearch.trim() && (
              directoryStudents.length > 0 ? (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
                  {directoryStudents.map((st) => {
                    const checked = selectedStudents.some((s) => s.id === st.id);
                    return (
                      <label
                        key={st.id}
                        className={`w-full px-3 py-2 text-xs flex items-center justify-between hover:bg-indigo-50/70 transition-colors cursor-pointer ${
                          checked ? 'bg-indigo-50 font-bold text-indigo-900' : 'text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStudentSelection(st)}
                            className="w-3.5 h-3.5 text-indigo-600 rounded"
                          />
                          <span>
                            {st.name}{' '}
                            {st.username && <span className="text-indigo-600 font-mono text-[11px]">@{st.username}</span>}{' '}
                            <span className="text-slate-400 font-mono text-[11px]">({st.email})</span>
                          </span>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-indigo-600">{st.cohort}</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 px-1">
                  No students matched &ldquo;{studentSearch.trim()}&rdquo;. You can also enter an exact student email below.
                </p>
              )
            )}
          </div>

          {/* Selected Student Chips */}
          {selectedStudents.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
              <span className="text-[11px] font-bold text-indigo-900 mr-1">Selected ({selectedStudents.length}):</span>
              {selectedStudents.map((st) => (
                <span key={st.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-indigo-200 text-[11px] font-bold text-indigo-900">
                  <span>{st.name}</span>
                  <button
                    type="button"
                    onClick={() => toggleStudentSelection(st)}
                    className="text-rose-500 hover:text-rose-700 cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              value={manualEmail}
              onChange={(e) => setManualEmail(e.target.value)}
              placeholder="Optional: add student email directly..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={loading || targetEmails.length === 0}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? 'Sending...' : `Send 1 OTP for ${targetEmails.length || 0} Student(s)`}</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Key className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter single 6-digit OTP to map all selected students..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-indigo-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono font-bold tracking-widest"
              />
            </div>
            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              {loading ? 'Verifying...' : `Verify & Link (${targetEmails.length})`}
            </button>
            <button
              type="button"
              onClick={() => { setStep('select'); setOtpCode(''); setErrorMsg(null); }}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              Back
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
