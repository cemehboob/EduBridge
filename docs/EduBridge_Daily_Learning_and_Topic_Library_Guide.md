# EduBridge Intelligent Daily Learning Programme & Standardized Exam Topic Library Guide

## 1. Overview
EduBridge's **Intelligent Daily Learning Programme** replaces random topic selection with a structured, database-driven, age-aware and examination-oriented curriculum engine (`server/dailyLearningService.ts`).

## 2. Two Separate Learning Pathways
- **Path A — Standardized Examination Preparation (`exam_prep`)**: Supports **IELTS Academic**, **IELTS General Training**, **PTE Academic**, **TOEFL iBT**, **OET**, **Duolingo English Test (DET)**, and **Cambridge English (B1/B2/C1)** with exam-specific task formats.
- **Path B — Age-Based Educational Learning (`age_learning`)**: Tailored to EduBridge's **5 developmental age cohorts**:
  1. `early` — **Little Explorers** (Ages 5–8)
  2. `junior` — **Junior Scholars** (Ages 9–14)
  3. `academy` — **Academy & High-Stakes Exams** (Ages 15–24)
  4. `pro` — **Professional & Career Fluency** (Ages 25–54)
  5. `senior` — **Golden Age & Lifelong Learning** (Ages 55+)

**Backend Safeguard**: Age group and proficiency level are evaluated independently. Early learners (`Ages 5–8`) are protected on the backend from high-stakes IELTS/PTE/TOEFL exam generation.

## 3. Topic Taxonomy & Weekly Schedule
- **30 Topic Categories** (`dl_topic_categories`) and **32+ Curriculum Topics** (`dl_topics`) with per-cohort adaptations (`dl_age_group_topic_content`).
- **Initial Saturday–Friday Weekly Schedule** (`dl_daily_schedules`):
  - **Saturday**: Social Conversations
  - **Sunday**: Novels and Literature
  - **Monday**: Attractive Places of the World
  - **Tuesday**: Science and Technology
  - **Wednesday**: Environment and Nature
  - **Thursday**: Education and Careers
  - **Friday**: Society, Culture and Current Issues
- **Topic Rotation**: Prioritizes `unpracticed` → `weak` → `practiced` topics using `dl_student_topic_history`.

## 4. Separate Assessment Quota Accounting
- `exam_prep` and `age_learning` maintain independent daily/weekly limits per age cohort (`dl_quota_category_configs` & `dl_quota_usage_logs`).
- Deductions are atomic with idempotency keys; failed validations and **Admin Preview** runs (`isPreview: true`) never consume student quota.

## 5. SQL Migration & Rollback Scripts
- MySQL Schema: `database/edubridge_standard_exam_topics_schema.sql`
- PostgreSQL Schema: `database/edubridge_standard_exam_topics_schema_postgres.sql`
- Initial Seed Data: `database/edubridge_standard_exam_topics_initial_data.sql`
- Rollback: `database/edubridge_standard_exam_topics_rollback.sql`

## 6. User & Admin Interfaces
- **Student Dashboard**: `src/components/student/DailyLearningMenuWidget.tsx` (Today's Theme, Pathway Switcher, Separate Quota Balances, 7-Day Preview, Interactive Practice Runner).
- **Admin Portal → Daily Topics**: `src/components/admin/AdminDailyLearningPanel.tsx` (Schedule, 30 Categories, Topic Catalogue, Exams, Separate Quotas, Zero-Quota Preview).
