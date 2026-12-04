import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Upload, CheckCircle2, AlertTriangle, XCircle, Save, Trash2, FileSpreadsheet } from 'lucide-react';
import { apiService } from '../../services/apiService';

interface SpreadsheetImportPanelProps {
  assessmentType: string;
  defaultMarks: number;
  defaultDifficulty: string;
  defaultTopic: string;
  onImportValidQuestions: (questions: any[]) => void;
}

const TARGET_FIELDS = [
  { key: 'questionText', label: 'Question / Prompt *' },
  { key: 'type', label: 'Question Type' },
  { key: 'optionA', label: 'Option A' },
  { key: 'optionB', label: 'Option B' },
  { key: 'optionC', label: 'Option C' },
  { key: 'optionD', label: 'Option D' },
  { key: 'correctAnswer', label: 'Correct Answer' },
  { key: 'explanation', label: 'Explanation / Rubric' },
  { key: 'marks', label: 'Marks' },
  { key: 'difficulty', label: 'Difficulty' },
  { key: 'topic', label: 'Topic' },
  { key: 'reference', label: 'Reference / Passage' },
  { key: 'mediaUrl', label: 'Audio / Media URL' }
] as const;

const SUPPORTED_TYPES = new Set([
  'mcq',
  'true_false',
  'short_answer',
  'long_answer',
  'paragraph_writing',
  'reading_comprehension',
  'vocabulary',
  'grammar',
  'listening',
  'speaking',
  'written'
]);

export const SpreadsheetImportPanel: React.FC<SpreadsheetImportPanelProps> = ({
  assessmentType,
  defaultMarks,
  defaultDifficulty,
  defaultTopic,
  onImportValidQuestions
}) => {
  const [filename, setFilename] = useState('');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [templates, setTemplates] = useState<any[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [validRows, setValidRows] = useState<any[]>([]);
  const [invalidRows, setInvalidRows] = useState<Array<{ rowNumber: number; reason: string; raw: Record<string, any> }>>([]);
  const [validated, setValidated] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    apiService.elearning.builder
      .getImportTemplates()
      .then((list) => setTemplates(list || []))
      .catch(() => {});
  }, []);

  const loadWorksheet = (wb: XLSX.WorkBook, sheetName: string) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
    const detectedHeaders = rows.length > 0 ? Object.keys(rows[0]) : [];
    setSelectedSheet(sheetName);
    setHeaders(detectedHeaders);
    setRawRows(rows);
    setValidated(false);

    // Auto-guess column mapping (prefer Question_Text/Description/Prompt over Question_ID)
    const auto: Record<string, string> = {};
    const exactQText = detectedHeaders.find((h) => {
      const low = h.toLowerCase().trim().replace(/[\s-]+/g, '_');
      return ['question_text', 'question_description', 'question', 'prompt', 'question_prompt'].includes(low);
    });
    if (exactQText) {
      auto.questionText = exactQText;
    }

    for (const h of detectedHeaders) {
      const low = h.toLowerCase().trim();
      const norm = low.replace(/[\s-]+/g, '_');
      const isIdOrMeta = /(^|_)(id|no|num|number|type|mark|marks|diff|difficulty|topic)($|_)/.test(norm);
      if (!auto.questionText && !isIdOrMeta && (low.includes('question') || low.includes('prompt') || low.includes('description'))) {
        auto.questionText = h;
      } else if (!auto.type && low.includes('type')) auto.type = h;
      else if (!auto.optionA && (low === 'a' || low.includes('option a') || low.includes('option_a'))) auto.optionA = h;
      else if (!auto.optionB && (low === 'b' || low.includes('option b') || low.includes('option_b'))) auto.optionB = h;
      else if (!auto.optionC && (low === 'c' || low.includes('option c') || low.includes('option_c'))) auto.optionC = h;
      else if (!auto.optionD && (low === 'd' || low.includes('option d') || low.includes('option_d'))) auto.optionD = h;
      else if (!auto.correctAnswer && (low.includes('correct') || low === 'answer' || low === 'key')) auto.correctAnswer = h;
      else if (!auto.explanation && (low.includes('explain') || low.includes('rubric'))) auto.explanation = h;
      else if (!auto.marks && low.includes('mark')) auto.marks = h;
      else if (!auto.difficulty && low.includes('diff')) auto.difficulty = h;
      else if (!auto.topic && low.includes('topic')) auto.topic = h;
      else if (!auto.reference && (low.includes('ref') || low.includes('passage'))) auto.reference = h;
      else if (!auto.mediaUrl && (low.includes('audio') || low.includes('media'))) auto.mediaUrl = h;
    }
    setMapping(auto);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    setStatusMsg(null);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: 'array' });
      setWorkbook(wb);
      setSheetNames(wb.SheetNames || []);
      if (wb.SheetNames.length > 0) {
        loadWorksheet(wb, wb.SheetNames[0]);
      }
    } catch (err: any) {
      setStatusMsg(`Could not parse spreadsheet: ${err?.message || 'Invalid file format'}`);
    }
  };

  const validateMappedRows = (rowsToCheck = rawRows) => {
    const valids: any[] = [];
    const invalids: Array<{ rowNumber: number; reason: string; raw: Record<string, any> }> = [];
    const seenQuestions = new Set<string>();

    if (!mapping.questionText) {
      setStatusMsg('Please map the "Question / Prompt *" column before validating.');
      return;
    }

    rowsToCheck.forEach((row, idx) => {
      const rowNum = idx + 2;
      const qText = String(row[mapping.questionText] || '').trim();
      if (!qText) {
        invalids.push({ rowNumber: rowNum, reason: 'Blank question row', raw: row });
        return;
      }
      if (seenQuestions.has(qText.toLowerCase())) {
        invalids.push({ rowNumber: rowNum, reason: 'Duplicate question in file', raw: row });
        return;
      }
      seenQuestions.add(qText.toLowerCase());

      const rawTypeVal = String((mapping.type ? row[mapping.type] : '') || assessmentType || 'mcq')
        .trim()
        .toLowerCase()
        .replace(/[\s/]+/g, '_');
      const typeAliases: Record<string, string> = {
        multiple_choice: 'mcq',
        choice: 'mcq',
        tf: 'true_false',
        true_or_false: 'true_false',
        essay: 'paragraph_writing',
        writing: 'paragraph_writing',
        paragraph: 'paragraph_writing',
        short: 'short_answer',
        long: 'long_answer'
      };
      const rowType = typeAliases[rawTypeVal] || rawTypeVal;

      if (!SUPPORTED_TYPES.has(rowType)) {
        invalids.push({ rowNumber: rowNum, reason: `Unsupported question type "${rowType}"`, raw: row });
        return;
      }

      const opts = [mapping.optionA, mapping.optionB, mapping.optionC, mapping.optionD]
        .map((col) => (col ? String(row[col] || '').trim() : ''))
        .filter(Boolean);

      let correct = mapping.correctAnswer ? String(row[mapping.correctAnswer] || '').trim() : '';
      // Map letter shortcuts A/B/C/D to option text
      if (['a', 'b', 'c', 'd'].includes(correct.toLowerCase()) && opts.length > 0) {
        const optIdx = correct.toLowerCase().charCodeAt(0) - 97;
        if (opts[optIdx]) correct = opts[optIdx];
      }

      if (rowType === 'mcq') {
        if (opts.length < 2) {
          invalids.push({ rowNumber: rowNum, reason: 'MCQ requires at least 2 options', raw: row });
          return;
        }
        if (!correct || !opts.some((o) => o.toLowerCase() === correct.toLowerCase())) {
          invalids.push({ rowNumber: rowNum, reason: `Invalid or missing correct answer "${correct}"`, raw: row });
          return;
        }
      } else if (rowType === 'true_false') {
        if (!['true', 'false'].includes(correct.toLowerCase())) {
          invalids.push({ rowNumber: rowNum, reason: 'True/False row must have "True" or "False" as answer', raw: row });
          return;
        }
      }

      valids.push({
        id: `impq_${Date.now()}_${idx + 1}`,
        type: rowType,
        questionText: qText,
        options: rowType === 'true_false' ? ['True', 'False'] : opts,
        correctAnswer: correct,
        explanation: mapping.explanation ? String(row[mapping.explanation] || '').trim() : '',
        rubric: ['paragraph_writing', 'speaking', 'long_answer', 'written'].includes(rowType)
          ? mapping.explanation
            ? String(row[mapping.explanation] || '').trim()
            : ''
          : undefined,
        marks: Number((mapping.marks ? row[mapping.marks] : '') || defaultMarks || 1) || 1,
        difficulty: String((mapping.difficulty ? row[mapping.difficulty] : '') || defaultDifficulty),
        topic: String((mapping.topic ? row[mapping.topic] : '') || defaultTopic),
        reference: mapping.reference ? String(row[mapping.reference] || '').trim() : '',
        mediaUrl: mapping.mediaUrl ? String(row[mapping.mediaUrl] || '').trim() : '',
        draftApproved: true
      });
    });

    setValidRows(valids);
    setInvalidRows(invalids);
    setValidated(true);
    setStatusMsg(`Validation complete: ${valids.length} valid, ${invalids.length} invalid.`);
  };

  const handleConfirmImport = async () => {
    if (validRows.length === 0) return;
    onImportValidQuestions(validRows);
    try {
      await apiService.elearning.builder.recordImportJob({
        filename: filename || 'import.xlsx',
        worksheetName: selectedSheet,
        totalRows: rawRows.length,
        validRows: validRows.length,
        invalidRows: invalidRows.length,
        importedRows: validRows.length,
        mapping,
        errors: invalidRows.map((ir) => ({
          rowNumber: ir.rowNumber,
          errorReason: ir.reason,
          rawRow: ir.raw
        }))
      });
    } catch {}
    setStatusMsg(`Imported ${validRows.length} valid questions into assessment draft.${invalidRows.length > 0 ? ` (${invalidRows.length} invalid rows skipped & reported.)` : ''}`);
  };

  return (
    <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-sky-700" />
          <span className="font-black text-sky-950">CSV / Excel (.xlsx, .xls) Dynamic Question Import</span>
        </div>
        <label className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold cursor-pointer inline-flex items-center gap-1.5">
          <Upload className="w-3.5 h-3.5" />
          Upload CSV / Excel
          <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFileChange} className="hidden" />
        </label>
      </div>

      {statusMsg && (
        <div className="p-2.5 rounded-xl bg-white border border-sky-200 text-slate-700 font-semibold">
          {statusMsg}
        </div>
      )}

      {workbook && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-700">File: {filename}</span>
            {sheetNames.length > 1 && (
              <select
                value={selectedSheet}
                onChange={(e) => loadWorksheet(workbook, e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                {sheetNames.map((s) => (
                  <option key={s} value={s}>
                    Worksheet: {s}
                  </option>
                ))}
              </select>
            )}
            <span className="text-slate-500">({rawRows.length} rows detected)</span>
          </div>

          {/* Saved Templates */}
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="font-bold text-slate-700">Mapping Templates:</span>
            {templates.map((t) => (
              <div key={t.id} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setMapping(t.mapping || {})}
                  className="font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  {t.templateName}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiService.elearning.builder.deleteImportTemplate(t.id);
                    setTemplates((prev) => prev.filter((x) => x.id !== t.id));
                  }}
                  className="text-rose-500 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="New template name..."
              className="px-2 py-1 rounded-lg border border-slate-300"
            />
            <button
              type="button"
              onClick={async () => {
                if (!templateName.trim()) return;
                const res = await apiService.elearning.builder.saveImportTemplate({
                  templateName: templateName.trim(),
                  assessmentType,
                  mapping
                });
                if (res?.template) {
                  setTemplates((prev) => [res.template, ...prev.filter((p) => p.templateName !== res.template.templateName)]);
                  setTemplateName('');
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3 h-3" /> Save Mapping
            </button>
          </div>

          {/* Column Mapping Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {TARGET_FIELDS.map((f) => (
              <div key={f.key} className="bg-white p-2 rounded-xl border border-slate-200">
                <label className="block font-bold text-slate-600 mb-1">{f.label}</label>
                <select
                  value={mapping[f.key] || ''}
                  onChange={(e) => {
                    setMapping((prev) => ({ ...prev, [f.key]: e.target.value }));
                    setValidated(false);
                  }}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">-- Not Mapped --</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Sample Data Preview */}
          {rawRows.length > 0 && (
            <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 p-2">
              <div className="font-bold text-slate-700 mb-1">Sample Rows (First 3):</div>
              <table className="w-full text-[11px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    {headers.slice(0, 6).map((h) => (
                      <th key={h} className="py-1 pr-2">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rawRows.slice(0, 3).map((r, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      {headers.slice(0, 6).map((h) => (
                        <td key={h} className="py-1 pr-2 truncate max-w-[160px]">{String(r[h] || '')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => validateMappedRows()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
            >
              Validate Mapped Rows
            </button>
            {validated && validRows.length > 0 && (
              <button
                type="button"
                onClick={handleConfirmImport}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Import {validRows.length} Valid Questions
              </button>
            )}
          </div>

          {/* Valid / Invalid Summary */}
          {validated && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="font-black text-emerald-900 flex items-center gap-1.5 mb-1">
                  <CheckCircle2 className="w-4 h-4" /> Valid Questions ({validRows.length})
                </div>
                <ul className="space-y-1 max-h-40 overflow-y-auto text-[11px] text-emerald-900">
                  {validRows.slice(0, 15).map((v, idx) => (
                    <li key={idx} className="truncate">
                      {idx + 1}. [{v.type}] {v.questionText}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                <div className="font-black text-rose-900 flex items-center gap-1.5 mb-1">
                  {invalidRows.length > 0 ? <XCircle className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4 text-emerald-600" />}
                  Invalid Records ({invalidRows.length})
                </div>
                {invalidRows.length === 0 ? (
                  <p className="text-[11px] text-emerald-700 font-semibold">No errors detected.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto text-[11px]">
                    {invalidRows.map((inv, idx) => (
                      <div key={idx} className="p-1.5 rounded-lg bg-white border border-rose-200">
                        <div className="font-bold text-rose-700">Row {inv.rowNumber}: {inv.reason}</div>
                        {mapping.questionText && (
                          <input
                            type="text"
                            value={String(inv.raw[mapping.questionText] || '')}
                            onChange={(e) => {
                              const next = [...rawRows];
                              next[inv.rowNumber - 2] = { ...next[inv.rowNumber - 2], [mapping.questionText]: e.target.value };
                              setRawRows(next);
                            }}
                            className="mt-1 w-full px-2 py-1 rounded border border-slate-300 text-[11px]"
                            placeholder="Fix question text and click Validate again"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
