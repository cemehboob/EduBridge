# EduBridge RAG Knowledge Base Index

> **Index Version:** 1.0.0  
> **Last Updated:** 2026-12-07  
> **Source Directory:** `docs/virtual-assistant/`  

| Document ID | Filename | Module Coverage | Allowed Roles | Version | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `doc_product` | `EduBridge_Product_Documentation.md` | Platform Overview, All Modules, Business Rules | `public`, `student`, `parent`, `teacher`, `admin` | 1.0.0 | Verified & Indexed |
| `doc_architecture` | `EduBridge_System_Architecture.md` | Frontend, Backend, Dual DB, Free AI Failover, RAG | `admin` | 1.0.0 | Verified & Indexed |
| `doc_user_manual` | `EduBridge_Complete_User_Manual.md` | Student, Parent, Teacher & Admin Step-by-Step Guides | `public`, `student`, `parent`, `teacher`, `admin` | 1.0.0 | Verified & Indexed |
| `doc_faq` | `EduBridge_FAQ_and_Troubleshooting.md` | Login, Timer, Window-Switch, AI Quotas, Import, CV | `public`, `student`, `parent`, `teacher`, `admin` | 1.0.0 | Verified & Indexed |
| `doc_navigation` | `EduBridge_Navigation_and_Feature_Reference.md` | Menus, Tabs, Routes, Role Access Matrix | `public`, `student`, `parent`, `teacher`, `admin` | 1.0.0 | Verified & Indexed |
| `doc_api_db` | `EduBridge_API_and_Database_Reference.md` | REST Endpoints, Dual-Engine DB Schema | `admin` | 1.0.0 | Verified & Indexed |

---

## Maintenance & Re-Indexing Procedure

1. Update any Markdown file in `docs/virtual-assistant/` (or upload supplementary Markdown/text guides in **Admin Cluster → Virtual Assistant → Knowledge Base**).
2. Open **Admin Cluster → Virtual Assistant → Knowledge Base & RAG** and click **Re-Scan & Re-Index Knowledge Base**.
3. The ingestion engine computes SHA-256 content hashes for each document:
   - Unchanged documents are skipped (zero wasted compute).
   - Modified documents increment their `version`, re-chunk into semantic sections, regenerate local embeddings, and update `last_indexed_at`.
4. Review **Unanswered Questions** periodically to identify documentation gaps, resolve them, and re-index.
