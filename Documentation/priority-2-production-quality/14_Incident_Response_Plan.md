# Incident Response Plan — EduBridge

**Document ID:** `EB-P2-14` | **Last Updated:** 2026-12-09

---

## 1. Severity Classification
| Severity | Definition | Target Response |
|---|---|---|
| **SEV-1 (Critical)** | Complete platform outage, DB unreachable, auth bypass, or child-safety breach | Immediate (< 15 min) |
| **SEV-2 (High)** | Major module failure (e.g., Early Years API 500, AI Solver down, backup failure) | < 1 hour |
| **SEV-3 (Medium)** | Non-blocking UI bug, single-provider AI fallback triggered | < 4 hours |

## 2. Triage & Containment Playbook
1. **Verify Health:** Call `GET /api/health` to confirm DB connectivity and runtime status.
2. **Immediate Feature Containment (No Redeploy Needed):**
   - Disable an affected Early Years game globally or per age group via **Admin -> Early Years Management -> Game Management**.
   - Disable an affected feature flag via **Admin -> Feature Flags**.
3. **Log & Audit Review:** Inspect server logs and `ey_config_audit_logs` / `df_config_audit_logs`.
4. **Recovery & Post-Mortem:** Roll back commit via Git or restore DB via **Admin -> Database Backup & Restore** (dry-run first), then document root cause.
