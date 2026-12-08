# EduBridge Admin Operations, Database Governance & Enterprise Documentation Architecture

## 1. Admin Early Years Game Management (`ey_games`, `ey_game_age_configs`, `ey_config_audit_logs`)
Administrators manage all 10 Early Years games under **Admin Portal -> Age Groups & Educational Content Governance -> Early Years Management**:
- **Global & Age-Specific Toggles:** Enable or disable any game globally, or independently for **Ages 3–4 (`level_a`)** and **Ages 4–5 (`level_b`)**, without redeploying frontend code.
- **Centralized Backend Enforcement:** `checkGameAvailability()` and `getAvailableGamesForStudent()` reject disabled/unpublished/age-ineligible games with HTTP `403` on both `/api/early-years/games/:gameCode` and `/api/early-years/activity/complete`.
- **Audit Trail:** Every change logs Administrator ID, Game Code, Age Group, Action, Previous Value, New Value, and timestamp in `ey_config_audit_logs`.
- **Standalone SQL Migrations:** Available in `database/migrations/early_years_mysql.sql` (phpMyAdmin/MySQL), `database/migrations/early_years_postgres.sql` (PostgreSQL), and `database/migrations/early_years_rollback.sql`.

## 2. Admin Database Backup & Restore
Location: **Admin Portal -> System Administration -> Database Backup & Restore**:
- Supports Complete, Selected Table, Structure-Only, and Data-Only backups in **SQL**, **JSON**, or **CSV** formats with **SHA-256 checksums**, dry-run validation, and SQL injection guards.

## 3. Enterprise Documentation Suite (`documentation/`)
A 25-document + index Word (`.docx`) documentation suite is maintained in `documentation/`:
- **Priority 1 — Essential:** SRS, System Architecture, Database ERD & Data Dictionary, API Docs, RBAC & Security, Dev Setup, Test Plan (133 tests), Deployment Guide, Backup & Restore Guide, Admin & End-User Manuals.
- **Priority 2 — Production Quality:** Threat Model, Privacy & Data Retention, Performance & Load Testing, Incident Response, Disaster Recovery, Monitoring & Runbook, Release History, Dependency & License Register.
- **Priority 3 — Advanced Maturity:** Business Continuity, Technical Debt Register, Detailed CI/CD, Automated Security Testing, Accessibility Compliance, ADRs, Capacity & Scalability.
