# Backup and Restoration Guide — EduBridge

**Document ID:** `EB-P1-09` | **Last Updated:** 2026-12-09

---

## 1. Admin Portal Backup & Restore Facility
Location: **Admin Portal -> System Administration -> Database Backup & Restore** (`src/components/admin/AdminDatabaseBackupPanel.tsx`, backed by `server/backupRestoreService.ts`).

### Supported Backup Modes
1. **Complete Database Backup:** Schema DDL + all table rows.
2. **Selected Table Backup:** Administrator selects one or more specific tables.
3. **Structure-Only Backup:** Table definitions, indexes, and constraints.
4. **Data-Only Backup:** Records only in **SQL**, **JSON**, or **CSV** formats.

### Integrity & Security Controls
- **SHA-256 Checksum:** Every exported archive includes a SHA-256 digest for tamper detection.
- **Chunked Streaming Export:** Prevents memory spikes on large tables.
- **Dry-Run Validation:** Administrators can validate a restore file before committing changes.
- **SQL Injection Guard:** Table names and statements are validated against an allowlist; only `admin` role tokens can access `/api/admin/backup/*`.

## 2. Restoration & Rollback Procedure
1. Navigate to **Admin -> Database Backup & Restore**.
2. Upload the `.sql` or `.json` backup file and verify its SHA-256 checksum.
3. Run **Dry-Run Validate** to confirm zero schema/constraint errors.
4. Execute **Restore** during a low-traffic window, then verify `/api/health` and core user/activity counts.
