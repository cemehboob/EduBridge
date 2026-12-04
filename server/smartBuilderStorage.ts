import crypto from 'crypto';
import { getSql, isDbConfigured } from './db';

const memDocs = new Map<string, any>();
const memPages = new Map<string, any>();
const memTemplates = new Map<string, any>();
const memImportJobs = new Map<string, any>();
const memImportErrors = new Map<string, any[]>();
const memAiLogs: any[] = [];
const memValidations = new Map<string, any[]>();

function getDateKeyInTimezone(tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: tz || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export const SmartBuilderStorage = {
  // ── Source Documents & Pages ──
  createSourceDocument: async (doc: {
    id: string;
    ownerId: string;
    ownerRole: string;
    assessmentId?: string;
    originalFilename: string;
    sanitizedName: string;
    storagePath: string;
    mimeType: string;
    fileSizeBytes: number;
    sourceKind: string;
    pageCount: number;
    retentionDays?: number;
  }) => {
    const now = new Date().toISOString();
    const record = {
      ...doc,
      retentionDays: doc.retentionDays || 90,
      status: 'uploaded',
      createdAt: now,
      updatedAt: now
    };
    if (!isDbConfigured()) {
      memDocs.set(record.id, record);
      return record;
    }
    const sql = getSql();
    await sql`
      INSERT INTO elearning_source_documents (
        id, owner_id, owner_role, assessment_id, original_filename, sanitized_name,
        storage_path, mime_type, file_size_bytes, source_kind, page_count, retention_days,
        status, created_at, updated_at
      ) VALUES (
        ${record.id}, ${record.ownerId}, ${record.ownerRole}, ${record.assessmentId || null},
        ${record.originalFilename}, ${record.sanitizedName}, ${record.storagePath},
        ${record.mimeType}, ${record.fileSizeBytes}, ${record.sourceKind}, ${record.pageCount},
        ${record.retentionDays}, ${record.status}, ${now}, ${now}
      )
    `;
    return record;
  },

  upsertSourcePage: async (page: {
    id?: string;
    documentId: string;
    pageNumber: number;
    rotationDeg?: number;
    ocrEngine?: string;
    rawOcrText?: string;
    approvedText?: string;
    confidenceScore?: number;
    uncertainMarkers?: string;
    isHandwritten?: boolean;
    isApproved?: boolean;
    approvedBy?: string;
  }) => {
    const now = new Date().toISOString();
    const id = page.id || `sp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    if (!isDbConfigured()) {
      const key = `${page.documentId}:${page.pageNumber}`;
      const existing = memPages.get(key) || {};
      const merged = {
        ...existing,
        id: existing.id || id,
        documentId: page.documentId,
        pageNumber: page.pageNumber,
        rotationDeg: page.rotationDeg ?? existing.rotationDeg ?? 0,
        ocrEngine: page.ocrEngine ?? existing.ocrEngine ?? null,
        rawOcrText: page.rawOcrText ?? existing.rawOcrText ?? null,
        approvedText: page.approvedText ?? existing.approvedText ?? null,
        confidenceScore: page.confidenceScore ?? existing.confidenceScore ?? null,
        uncertainMarkers: page.uncertainMarkers ?? existing.uncertainMarkers ?? null,
        isHandwritten: page.isHandwritten ?? existing.isHandwritten ?? false,
        isApproved: page.isApproved ?? existing.isApproved ?? false,
        approvedBy: page.approvedBy ?? existing.approvedBy ?? null,
        approvedAt: page.isApproved ? now : existing.approvedAt ?? null,
        createdAt: existing.createdAt || now,
        updatedAt: now
      };
      memPages.set(key, merged);
      return merged;
    }

    const sql = getSql();
    const existingRows = await sql`
      SELECT * FROM elearning_source_pages
      WHERE document_id = ${page.documentId} AND page_number = ${page.pageNumber}
      LIMIT 1
    `;
    if (existingRows.length > 0) {
      const ex = existingRows[0];
      const nextApproved = page.isApproved ?? Boolean(ex.is_approved);
      await sql`
        UPDATE elearning_source_pages
        SET rotation_deg = ${page.rotationDeg ?? ex.rotation_deg},
            ocr_engine = ${page.ocrEngine ?? ex.ocr_engine},
            raw_ocr_text = ${page.rawOcrText ?? ex.raw_ocr_text},
            approved_text = ${page.approvedText ?? ex.approved_text},
            confidence_score = ${page.confidenceScore ?? ex.confidence_score},
            uncertain_markers = ${page.uncertainMarkers ?? ex.uncertain_markers},
            is_handwritten = ${page.isHandwritten ?? Boolean(ex.is_handwritten)},
            is_approved = ${nextApproved},
            approved_by = ${page.approvedBy ?? ex.approved_by},
            approved_at = ${page.isApproved ? now : ex.approved_at},
            updated_at = ${now}
        WHERE id = ${ex.id}
      `;
      return {
        id: ex.id,
        documentId: page.documentId,
        pageNumber: page.pageNumber,
        rawOcrText: page.rawOcrText ?? ex.raw_ocr_text,
        approvedText: page.approvedText ?? ex.approved_text,
        confidenceScore: page.confidenceScore ?? ex.confidence_score,
        uncertainMarkers: page.uncertainMarkers ?? ex.uncertain_markers,
        isHandwritten: page.isHandwritten ?? Boolean(ex.is_handwritten),
        isApproved: nextApproved
      };
    }

    await sql`
      INSERT INTO elearning_source_pages (
        id, document_id, page_number, rotation_deg, ocr_engine, raw_ocr_text,
        approved_text, confidence_score, uncertain_markers, is_handwritten,
        is_approved, approved_by, approved_at, created_at, updated_at
      ) VALUES (
        ${id}, ${page.documentId}, ${page.pageNumber}, ${page.rotationDeg ?? 0},
        ${page.ocrEngine || null}, ${page.rawOcrText || null}, ${page.approvedText || null},
        ${page.confidenceScore ?? null}, ${page.uncertainMarkers || null},
        ${Boolean(page.isHandwritten)}, ${Boolean(page.isApproved)},
        ${page.approvedBy || null}, ${page.isApproved ? now : null}, ${now}, ${now}
      )
    `;
    return {
      id,
      documentId: page.documentId,
      pageNumber: page.pageNumber,
      rawOcrText: page.rawOcrText || null,
      approvedText: page.approvedText || null,
      confidenceScore: page.confidenceScore ?? null,
      uncertainMarkers: page.uncertainMarkers || null,
      isHandwritten: Boolean(page.isHandwritten),
      isApproved: Boolean(page.isApproved)
    };
  },

  getDocumentById: async (docId: string) => {
    if (!isDbConfigured()) {
      const doc = memDocs.get(docId);
      if (!doc) return null;
      const pages = Array.from(memPages.values()).filter((p) => p.documentId === docId);
      return { ...doc, pages };
    }
    const sql = getSql();
    const docs = await sql`SELECT * FROM elearning_source_documents WHERE id = ${docId} LIMIT 1`;
    if (docs.length === 0) return null;
    const d = docs[0];
    const pages = await sql`SELECT * FROM elearning_source_pages WHERE document_id = ${docId} ORDER BY page_number ASC`;
    return {
      id: d.id,
      ownerId: d.owner_id,
      ownerRole: d.owner_role,
      assessmentId: d.assessment_id,
      originalFilename: d.original_filename,
      sanitizedName: d.sanitized_name,
      storagePath: d.storage_path,
      mimeType: d.mime_type,
      fileSizeBytes: Number(d.file_size_bytes || 0),
      sourceKind: d.source_kind,
      pageCount: Number(d.page_count || 1),
      status: d.status,
      createdAt: d.created_at,
      pages: pages.map((p: any) => ({
        id: p.id,
        pageNumber: Number(p.page_number),
        rotationDeg: Number(p.rotation_deg || 0),
        ocrEngine: p.ocr_engine,
        rawOcrText: p.raw_ocr_text,
        approvedText: p.approved_text,
        confidenceScore: p.confidence_score !== null ? Number(p.confidence_score) : null,
        uncertainMarkers: p.uncertain_markers,
        isHandwritten: Boolean(p.is_handwritten),
        isApproved: Boolean(p.is_approved)
      }))
    };
  },

  listDocumentsByOwner: async (ownerId: string) => {
    if (!isDbConfigured()) {
      return Array.from(memDocs.values()).filter((d) => d.ownerId === ownerId);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM elearning_source_documents WHERE owner_id = ${ownerId} ORDER BY created_at DESC LIMIT 30
    `;
    return rows.map((d: any) => ({
      id: d.id,
      ownerId: d.owner_id,
      originalFilename: d.original_filename,
      mimeType: d.mime_type,
      fileSizeBytes: Number(d.file_size_bytes || 0),
      sourceKind: d.source_kind,
      pageCount: Number(d.page_count || 1),
      status: d.status,
      createdAt: d.created_at
    }));
  },

  // ── Import Templates, Jobs & Errors ──
  listImportTemplates: async (ownerId: string) => {
    if (!isDbConfigured()) {
      return Array.from(memTemplates.values()).filter((t) => t.ownerId === ownerId);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM elearning_import_templates WHERE owner_id = ${ownerId} ORDER BY updated_at DESC
    `;
    return rows.map((r: any) => ({
      id: r.id,
      ownerId: r.owner_id,
      templateName: r.template_name,
      assessmentType: r.assessment_type,
      mapping: r.mapping_json ? JSON.parse(r.mapping_json) : {},
      updatedAt: r.updated_at
    }));
  },

  saveImportTemplate: async (tpl: { id?: string; ownerId: string; templateName: string; assessmentType: string; mapping: Record<string, string> }) => {
    const now = new Date().toISOString();
    const id = tpl.id || `imptpl_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    if (!isDbConfigured()) {
      const rec = { id, ...tpl, createdAt: now, updatedAt: now };
      memTemplates.set(id, rec);
      return rec;
    }
    const sql = getSql();
    const existing = await sql`
      SELECT id FROM elearning_import_templates WHERE owner_id = ${tpl.ownerId} AND template_name = ${tpl.templateName} LIMIT 1
    `;
    if (existing.length > 0) {
      await sql`
        UPDATE elearning_import_templates
        SET assessment_type = ${tpl.assessmentType}, mapping_json = ${JSON.stringify(tpl.mapping)}, updated_at = ${now}
        WHERE id = ${existing[0].id}
      `;
      return { id: existing[0].id, ...tpl, updatedAt: now };
    }
    await sql`
      INSERT INTO elearning_import_templates (id, owner_id, template_name, assessment_type, mapping_json, created_at, updated_at)
      VALUES (${id}, ${tpl.ownerId}, ${tpl.templateName}, ${tpl.assessmentType}, ${JSON.stringify(tpl.mapping)}, ${now}, ${now})
    `;
    return { id, ...tpl, createdAt: now, updatedAt: now };
  },

  deleteImportTemplate: async (id: string, ownerId: string) => {
    if (!isDbConfigured()) {
      const ex = memTemplates.get(id);
      if (ex && ex.ownerId === ownerId) memTemplates.delete(id);
      return true;
    }
    const sql = getSql();
    await sql`DELETE FROM elearning_import_templates WHERE id = ${id} AND owner_id = ${ownerId}`;
    return true;
  },

  recordImportJob: async (job: {
    ownerId: string;
    assessmentId?: string;
    filename: string;
    worksheetName?: string;
    totalRows: number;
    validRows: number;
    invalidRows: number;
    importedRows: number;
    mapping: Record<string, string>;
    errors: Array<{ rowNumber: number; errorReason: string; rawRow?: any }>;
  }) => {
    const now = new Date().toISOString();
    const jobId = `impjob_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    if (!isDbConfigured()) {
      memImportJobs.set(jobId, { id: jobId, ...job, createdAt: now });
      memImportErrors.set(jobId, job.errors || []);
      return { id: jobId, ...job, createdAt: now };
    }
    const sql = getSql();
    await sql`
      INSERT INTO elearning_import_jobs (
        id, owner_id, assessment_id, filename, worksheet_name, total_rows,
        valid_rows, invalid_rows, imported_rows, mapping_json, status, created_at
      ) VALUES (
        ${jobId}, ${job.ownerId}, ${job.assessmentId || null}, ${job.filename}, ${job.worksheetName || null},
        ${job.totalRows}, ${job.validRows}, ${job.invalidRows}, ${job.importedRows},
        ${JSON.stringify(job.mapping || {})}, ${job.importedRows > 0 ? 'imported' : 'validated'}, ${now}
      )
    `;
    for (const err of (job.errors || []).slice(0, 100)) {
      const errId = `imperr_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
      await sql`
        INSERT INTO elearning_import_errors (id, import_job_id, row_number, error_reason, raw_row_json, created_at)
        VALUES (${errId}, ${jobId}, ${err.rowNumber}, ${err.errorReason}, ${err.rawRow ? JSON.stringify(err.rawRow) : null}, ${now})
      `;
    }
    return { id: jobId, ...job, createdAt: now };
  },

  // ── AI & OCR Operation Usage Logs (with Idempotency & Timezone Daily Count) ──
  getLogByIdempotencyKey: async (key: string) => {
    if (!key) return null;
    if (!isDbConfigured()) {
      return memAiLogs.find((l) => l.idempotencyKey === key) || null;
    }
    const sql = getSql();
    const rows = await sql`SELECT * FROM elearning_ai_generation_logs WHERE idempotency_key = ${key} LIMIT 1`;
    return rows.length > 0 ? rows[0] : null;
  },

  countTodayOperations: async (userId: string, operationTypes: string[], timezone: string): Promise<number> => {
    const dateKey = getDateKeyInTimezone(timezone);
    if (!isDbConfigured()) {
      return memAiLogs
        .filter(
          (l) =>
            l.userId === userId &&
            l.status === 'success' &&
            operationTypes.includes(l.operationType) &&
            String(l.createdAt).startsWith(dateKey)
        )
        .reduce((acc, l) => acc + Number(l.operationUnits || 1), 0);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT operation_type, operation_units, status, created_at
      FROM elearning_ai_generation_logs
      WHERE user_id = ${userId} AND status = 'success'
      ORDER BY created_at DESC
      LIMIT 250
    `;
    return rows
      .filter((r: any) => {
        if (!operationTypes.includes(r.operation_type)) return false;
        try {
          const rowDate = new Intl.DateTimeFormat('en-CA', {
            timeZone: timezone || 'UTC',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
          }).format(new Date(r.created_at));
          return rowDate === dateKey;
        } catch {
          return String(r.created_at || '').startsWith(dateKey);
        }
      })
      .reduce((acc: number, r: any) => acc + Number(r.operation_units || 1), 0);
  },

  recordGenerationLog: async (entry: {
    idempotencyKey?: string;
    userId: string;
    userRole: string;
    assessmentId?: string;
    operationType: string;
    providerName: string;
    modelName?: string;
    status: 'success' | 'failed' | 'unavailable';
    operationUnits?: number;
    tokensUsed?: number;
    durationMs?: number;
    errorMessage?: string;
  }) => {
    const now = new Date().toISOString();
    const id = `ailog_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const units = entry.status === 'success' ? (entry.operationUnits ?? 1) : 0;
    if (!isDbConfigured()) {
      memAiLogs.unshift({ id, ...entry, operationUnits: units, createdAt: now });
      return { id, ...entry, operationUnits: units, createdAt: now };
    }
    const sql = getSql();
    try {
      await sql`
        INSERT INTO elearning_ai_generation_logs (
          id, idempotency_key, user_id, user_role, assessment_id, operation_type,
          provider_name, model_name, status, operation_units, tokens_used, duration_ms,
          error_message, created_at
        ) VALUES (
          ${id}, ${entry.idempotencyKey || null}, ${entry.userId}, ${entry.userRole},
          ${entry.assessmentId || null}, ${entry.operationType}, ${entry.providerName},
          ${entry.modelName || null}, ${entry.status}, ${units}, ${entry.tokensUsed || 0},
          ${entry.durationMs || 0}, ${entry.errorMessage || null}, ${now}
        )
      `;
    } catch {}
    return { id, ...entry, operationUnits: units, createdAt: now };
  },

  listRecentGenerationLogs: async (limit = 50) => {
    if (!isDbConfigured()) {
      return memAiLogs.slice(0, limit);
    }
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM elearning_ai_generation_logs ORDER BY created_at DESC LIMIT ${limit}
    `;
    return rows.map((r: any) => ({
      id: r.id,
      userId: r.user_id,
      userRole: r.user_role,
      assessmentId: r.assessment_id,
      operationType: r.operation_type,
      providerName: r.provider_name,
      modelName: r.model_name,
      status: r.status,
      operationUnits: Number(r.operation_units || 0),
      tokensUsed: Number(r.tokens_used || 0),
      durationMs: Number(r.duration_ms || 0),
      errorMessage: r.error_message,
      createdAt: r.created_at
    }));
  },

  // ── Validation Results & Assessment Approval ──
  saveValidationResult: async (entry: {
    assessmentId: string;
    questionId?: string;
    overallStatus: string;
    checks: any[];
    validatedBy: string;
    validationMode: string;
  }) => {
    const now = new Date().toISOString();
    const id = `val_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    if (!isDbConfigured()) {
      const list = memValidations.get(entry.assessmentId) || [];
      list.unshift({ id, ...entry, createdAt: now });
      memValidations.set(entry.assessmentId, list);
      return { id, ...entry, createdAt: now };
    }
    const sql = getSql();
    await sql`
      INSERT INTO elearning_validation_results (
        id, assessment_id, question_id, overall_status, checks_json, validated_by, validation_mode, created_at
      ) VALUES (
        ${id}, ${entry.assessmentId}, ${entry.questionId || null}, ${entry.overallStatus},
        ${JSON.stringify(entry.checks || [])}, ${entry.validatedBy}, ${entry.validationMode}, ${now}
      )
    `;
    return { id, ...entry, createdAt: now };
  },

  approveAssessment: async (assessmentId: string, actorId: string, approvalStatus: 'approved' | 'published' | 'reviewed') => {
    const now = new Date().toISOString();
    if (!isDbConfigured()) return { assessmentId, approvalStatus, approvedAt: now };
    const sql = getSql();
    await sql`
      UPDATE elearning_assessments
      SET approval_status = ${approvalStatus},
          status = ${approvalStatus === 'published' ? 'published' : 'approved'},
          approved_by = ${actorId},
          approved_at = ${now},
          updated_at = ${now}
      WHERE id = ${assessmentId} AND owner_id = ${actorId}
    `;
    return { assessmentId, approvalStatus, approvedAt: now };
  }
};
