import React, { useEffect, useState } from 'react';
import { Database, Download, Upload, ShieldAlert, CheckCircle2, RefreshCw, Activity } from 'lucide-react';
import { apiService } from '../../services/apiService';

export const AdminDatabaseBackupPanel: React.FC = () => {
  const [tables, setTables] = useState<Array<{ tableName: string; estimatedRows: number }>>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [tableFilter, setTableFilter] = useState('');
  const [backupType, setBackupType] = useState<'full' | 'selected_tables' | 'structure_only' | 'data_only'>('full');
  const [exportFormat, setExportFormat] = useState<'sql' | 'json' | 'csv'>('sql');
  const [backups, setBackups] = useState<any[]>([]);
  const [restores, setRestores] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [restoreContent, setRestoreContent] = useState('');
  const [restoreFormat, setRestoreFormat] = useState<'sql' | 'json'>('json');
  const [expectedChecksum, setExpectedChecksum] = useState('');
  const [confirmLiveRestore, setConfirmLiveRestore] = useState(false);

  const loadAll = async () => {
    try {
      const [tblRes, histRes, monRes] = await Promise.all([
        apiService.backup.listTables(),
        apiService.backup.getHistory(),
        apiService.backup.getResourceMonitor()
      ]);
      if (tblRes?.success) setTables(tblRes.tables || []);
      if (histRes?.success) {
        setBackups(histRes.backups || []);
        setRestores(histRes.restores || []);
      }
      if (monRes?.success) setMetrics(monRes);
    } catch {}
  };

  useEffect(() => {
    loadAll();
  }, []);

  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleCreateBackup = async () => {
    setBusy(true);
    try {
      const res = await apiService.backup.create({
        backupType,
        exportFormat,
        selectedTables: backupType === 'selected_tables' || exportFormat === 'csv' ? selectedTables : undefined
      });
      if (res?.success && res.record) {
        flash('ok', `Backup ${res.record.id} created (${(res.record.byteSize / 1024).toFixed(1)} KB, SHA-256 ${res.record.checksumSha256.slice(0, 12)}...).`);
        loadAll();
      } else {
        flash('err', res?.error || 'Backup creation failed.');
      }
    } catch (e: any) {
      flash('err', e?.message || 'Backup creation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBackup = async (id: string) => {
    try {
      await apiService.backup.download(id);
    } catch (e: any) {
      flash('err', e?.message || 'Download failed.');
    }
  };

  const handleRestoreFileUpload = (file?: File | null) => {
    if (!file) return;
    setRestoreFormat(file.name.toLowerCase().endsWith('.sql') ? 'sql' : 'json');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setRestoreContent(reader.result);
    };
    reader.readAsText(file);
  };

  const handleRunRestore = async (dryRun: boolean) => {
    if (!restoreContent.trim()) {
      flash('err', 'Upload or paste a backup file first.');
      return;
    }
    if (!dryRun && !confirmLiveRestore) {
      flash('err', 'Please check the explicit Administrator confirmation box before live restore.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiService.backup.restore({
        content: restoreContent,
        format: restoreFormat,
        expectedChecksum: expectedChecksum.trim() || undefined,
        dryRun,
        confirmed: !dryRun
      });
      if (res?.record) {
        flash(res.record.status === 'rejected' ? 'err' : 'ok', res.record.validationResult);
        loadAll();
      }
    } catch (e: any) {
      flash('err', e?.message || 'Restore failed.');
    } finally {
      setBusy(false);
    }
  };

  const filteredTables = tables.filter(t => !tableFilter.trim() || t.tableName.toLowerCase().includes(tableFilter.toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-slate-800 to-indigo-800 rounded-3xl p-5 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Database className="w-7 h-7 text-indigo-300" />
          <div>
            <h2 className="text-lg font-extrabold">Database Backup, Restore &amp; Server Resource Monitor</h2>
            <p className="text-xs text-slate-200">
              Chunked streaming export, SHA-256 checksum validation, dry-run restore checks, and live memory/DB pool telemetry.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div className={`rounded-2xl px-4 py-2.5 text-xs font-bold border ${
          notice.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {notice.text}
        </div>
      )}

      {/* Live Server Memory & Resource Telemetry */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1"><Activity className="w-3.5 h-3.5 text-indigo-500" /> Heap Used</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{metrics.memory?.heapUsedMb} MB</div>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500">Process RSS</div>
            <div className="text-xl font-extrabold text-indigo-600 mt-1">{metrics.memory?.rssMb} MB</div>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500">Active Sessions</div>
            <div className="text-xl font-extrabold text-emerald-600 mt-1">{metrics.activeSessionsCount ?? 0}</div>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <div className="text-[10px] font-bold uppercase text-slate-500">DB Engine</div>
            <div className="text-xl font-extrabold text-slate-800 mt-1 uppercase">{metrics.dbEngine}</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Create Backup */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3 text-xs">
          <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Download className="w-4 h-4 text-indigo-600" />
            <span>Create &amp; Download Database Backup</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={backupType}
              onChange={e => setBackupType(e.target.value as any)}
              className="rounded-xl border border-slate-300 px-2.5 py-2"
            >
              <option value="full">Complete Database (Schema + Data)</option>
              <option value="selected_tables">Selected Tables</option>
              <option value="structure_only">Structure Only</option>
              <option value="data_only">Data Only</option>
            </select>
            <select
              value={exportFormat}
              onChange={e => setExportFormat(e.target.value as any)}
              className="rounded-xl border border-slate-300 px-2.5 py-2"
            >
              <option value="sql">SQL Dump (.sql)</option>
              <option value="json">JSON Manifest Bundle (.json)</option>
              <option value="csv">CSV Table Export (.csv)</option>
            </select>
          </div>

          <input
            type="text"
            value={tableFilter}
            onChange={e => setTableFilter(e.target.value)}
            placeholder="Filter table names..."
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5"
          />

          <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-2xl p-2 space-y-1 bg-slate-50">
            {filteredTables.map(t => (
              <label key={t.tableName} className="flex items-center justify-between px-2 py-1 rounded-lg hover:bg-white cursor-pointer">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedTables.includes(t.tableName)}
                    onChange={e =>
                      setSelectedTables(prev =>
                        e.target.checked ? [...prev, t.tableName] : prev.filter(x => x !== t.tableName)
                      )
                    }
                  />
                  <span className="font-semibold text-slate-800">{t.tableName}</span>
                </span>
                <span className="text-[10px] text-slate-500">~{t.estimatedRows} rows</span>
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleCreateBackup}
            className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Generating Backup...' : 'Generate Backup'}
          </button>

          {/* Backup History */}
          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-700">Recent Backups ({backups.length})</div>
            {backups.map(b => (
              <div key={b.id} className="rounded-xl border border-slate-200 p-2.5 flex items-center justify-between gap-2 bg-slate-50">
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">{b.id} · {b.backupType} ({b.exportFormat.toUpperCase()})</div>
                  <div className="text-[10px] text-slate-500">{b.recordCount} rows · {(b.byteSize / 1024).toFixed(1)} KB · SHA-256: {String(b.checksumSha256).slice(0, 12)}…</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadBackup(b.id)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                >
                  Download
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Restore Validation & Execution */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-3 text-xs">
          <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-rose-600" />
            <span>Database Restore &amp; Dry-Run Validation</span>
          </div>
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-amber-900 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              Always run <strong>Dry-Run Validation</strong> first. Live restoration automatically creates a pre-restore safety backup and blocks concurrent restore operations.
            </span>
          </div>

          <input
            type="file"
            accept=".sql,.json"
            onChange={e => handleRestoreFileUpload(e.target.files?.[0])}
            className="block w-full text-xs text-slate-600"
          />

          <input
            type="text"
            value={expectedChecksum}
            onChange={e => setExpectedChecksum(e.target.value)}
            placeholder="Optional SHA-256 checksum for integrity verification..."
            className="w-full rounded-xl border border-slate-300 px-3 py-1.5"
          />

          <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmLiveRestore}
              onChange={e => setConfirmLiveRestore(e.target.checked)}
            />
            <span>I confirm live database restoration (creates automatic safety backup first).</span>
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleRunRestore(true)}
              className="py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold cursor-pointer disabled:opacity-50"
            >
              Dry-Run Validate
            </button>
            <button
              type="button"
              disabled={busy || !confirmLiveRestore}
              onClick={() => handleRunRestore(false)}
              className="py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-40"
            >
              Execute Live Restore
            </button>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-1.5">
            <div className="font-bold text-slate-700">Restore Audit History ({restores.length})</div>
            {restores.map(r => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-2.5 bg-slate-50">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{r.id} · {r.status}</span>
                  <span className="text-[10px] text-slate-500">{r.durationMs} ms</span>
                </div>
                <div className="text-[11px] text-slate-600">{r.validationResult}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
