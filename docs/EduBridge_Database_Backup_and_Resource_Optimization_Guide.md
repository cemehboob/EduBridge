# EduBridge Admin Database Backup, Restore & Resource Optimization Guide

## 1. Database Backup & Restore (`Admin → Backup & Monitor`)
Implemented in `server/backupRestoreService.ts` and `src/components/admin/AdminDatabaseBackupPanel.tsx`.

### Supported Backup Options & Formats
- **Backup Types**: Complete Database (`full`), Selected Tables (`selected_tables`), Structure Only (`structure_only`), Data Only (`data_only`).
- **Export Formats**: SQL Dump (`.sql`), JSON Manifest Bundle (`.json`), CSV Table Export (`.csv`).
- **Chunked Processing**: Tables are read in paginated 500-row batches (`LIMIT 500 OFFSET ...`) to prevent server memory spikes.
- **Integrity & Security**: Every backup generates a **SHA-256 checksum** and is served exclusively through authenticated Admin endpoints (`GET /api/admin/backup/download/:id`) with `Cache-Control: no-store`.

### Restore Safety Controls
- **Dry-Run Validation** (`dryRun: true`): Validates file size (≤ 25 MB), JSON manifest / SQL structure, optional SHA-256 checksum, and blocks dangerous SQL statements (`DROP DATABASE`, `CREATE USER`, `GRANT ALL`, `INTO OUTFILE`, `LOAD_FILE`, `pg_read_file`, etc.).
- **Concurrency Lock & Safety Backup**: Live restores acquire a mutex lock to prevent simultaneous restores and automatically create a **pre-restore safety backup** before executing row-level inserts/updates.

---

## 2. Application-Wide Memory Leak Audit & Optimizations
1. **Cold-Start Double Initialization Fixed** (`server/app.ts`): Added shared `dbInitPromise` in `ensureDbInitialized()`, eliminating duplicate `initializeDatabase()` + `seedInitialData()` execution on cold starts.
2. **RAG & Config Caching** (`server/virtualAssistantService.ts`): Added 30s TTL cache for `va_config` and 60s TTL cache for parsed `va_knowledge_chunks` embeddings (with automatic invalidation on updates/reindex), eliminating repeated full-table reads and `JSON.parse()` calls per chat turn.
3. **Bounded In-Memory Fallback Stores**: Capped `activeSessions` (`300`), `memBackupPayloads` (`5`), `memUsageLogs` (`250`), `memStudentHistory` / `memGenLogs` / `memQuotaLogs` (`500`).
4. **Object URL & Timer Cleanup** (`src/services/apiService.ts`): `backup.download()` always revokes blob URLs in a `finally` block (`URL.revokeObjectURL`).

---

## 3. Measured Before-and-After Performance Evidence
Measured with `node --expose-gc --import tsx` across 60 sequential API requests against Prisma PostgreSQL (`db.prisma.io:5432`):

| Metric | Before Optimization | After Optimization | Improvement |
| :--- | :--- | :--- | :--- |
| Peak Heap Used | 67.14 MB | 45.20 MB | **-32.7%** |
| Peak Process RSS | 217.41 MB | 151.30 MB | **-30.4%** |
| Post-Ops Process RSS | 207.02 MB | 118.97 MB | **-42.5%** |
| Post-GC Process RSS | 206.84 MB | 125.52 MB | **-39.3%** |
| Avg API Response Time | 758.87 ms | 379.47 ms | **-50.0% (2.0× faster)** |
| P95 API Response Time | 3,784.94 ms | 1,400.53 ms | **-63.0% (2.7× faster)** |
