# EduBridge Product Documentation

> **Document Version:** 1.0.0  
> **Last Verified Against Codebase:** 2026-12-07  
> **Applicable Roles:** Public, Student, Parent, Teacher, Admin  
> **Primary Source of Truth:** Actual EduBridge frontend (`src/`), backend (`server/`), and dual-engine database schema (`database/`).

---

## 1. Product Overview & Objectives

**EduBridge** (branded with **Help&Educate** on the public landing page) is an integrated, self-hosted educational learning, assessment, eLearning classroom, and AI-assisted study ecosystem supporting learners across five age cohorts (ages 5–60+).

Core objectives:
- Deliver interactive, age-adapted learning journeys across Language Trees, Vocabulary Vault, STEM Academics, and multi-exam preparation (IELTS, PTE, TOEFL, SAT, GRE, etc.).
- Provide a complete **eLearning Hub** for Parents and Teachers to manage classrooms/groups, build assessments (including Smart Assessment Builder with local zero-AI text-to-question generation, CSV/Excel import, and OCR), assign time-bound tasks with server-authoritative timers and window-switch monitoring, and evaluate submissions with rewards.
- Enforce strict role-based access control (Student, Parent, Teacher, Admin), OTP-verified student-guardian linking, and centralized AI usage quotas with learning-task-based **AI Quota Recovery**.
- Provide **Bridgie**, an application-aware virtual assistant powered by free, Admin-configurable AI models with automatic quota failover and RAG grounding over this verified documentation suite.

---

## 2. Target Users & Supported Roles

| Role | Primary Portals & Access | Key Capabilities |
| :--- | :--- | :--- |
| **Student** | Learning App (`Student` portal) & `eLearning` | Activity Board, Universal Arena, AI Question Solver, Language Trees, Vocab Quiz, Exam Prep (IELTS/PTE), Badges & Honors, AI Mentor Bridge (4 Models), STEM Academics, Leaderboard & XP, Study Planner, Career & Portfolio (ATS CV Builder), eLearning task runner, AI Quota Recovery. |
| **Parent** | Learning App (default login landing), `Parent Portal`, `eLearning` | OTP-verified child linking, Student Portal Lock/Unlock control, child progress monitoring, eLearning task assignment, deadline extension (strictly `>=` due date), submission evaluation, appreciation rewards, Smart Assessment Builder. |
| **Teacher** | Learning App (default login landing), `Teacher Studio`, `eLearning` | Classroom group creation & join codes, student directory linking, Smart Assessment Builder (manual, local zero-AI text generator, CSV/Excel import, OCR), assessment draft editing & sharing, task scheduling & deadline extension, grading & reward publication. |
| **Admin** | Learning App (default login landing), `Admin Cluster`, `eLearning` | Full user lifecycle management (including Inactive user exclusion), Feature Flags, Cohort Governance, Scheduled Jobs (00:00), Vocab Vault, AI Models & AI Quota Recovery Management, Telemetry, Audit Logs, Feedback Review, and **Virtual Assistant Management**. |

> **Login Landing Rule:** All users land on the **Learning App** portal upon login, *except* when a linked Student has their Student Portal locked by a Parent or Teacher—in which case they land directly in their permitted Student/eLearning view.

---

## 3. Complete Module Descriptions

### 3.1 Activity Board & History (`dashboard`)
- **Purpose:** Centralized home dashboard displaying up to 5 latest assigned eLearning tasks, live XP/streak summary, "Pick Up Where You Left Off" shortcut, and categorized learning analytics.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **Activity Board & History**.

### 3.2 Universal Arena (`universal_arena`)
- **Purpose:** Age-cohort-adaptive learning arena spanning 5 cohorts (Early Explorers 5–8, Young Scholars 9–12, Teen Achievers 13–17, University & Career 18–35, Lifelong Learners 36–60+). Kids Mode (`5–8`) offers a simplified layout with a **Switch to Full Mode** toggle.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **Universal Arena (5–100+)**.

### 3.3 AI Question Solver (`solver`)
- **Purpose:** Multimodal STEM & academic problem solver accepting Keyboard Editor (with Algebra, Calculus, Trig, Matrices, Science math keypad), Digital Pen Canvas, Voice Input, and Camera/Paper Image OCR. Produces step-by-step solutions, spoken narration (4 voice personas: Man, Woman, Boy, Girl across 12 languages), and PDF/Word (`.doc`) export.
- **Business Rules:** Enforces centralized daily AI Solver & Vision OCR quotas via `AIQuotaBanner`.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **AI Question Solver**.

### 3.4 AI Mentor Bridge / AI STEM Tutor (`ai_tutor`)
- **Purpose:** Conversational Socratic AI tutor supporting multiple specialized modes (Grammar/Flashcards, Socratic Tutoring, STEM Reasoning, Career Coaching).
- **Business Rules:** Enforces centralized daily AI Tutor quota via `AIQuotaBanner` and supports **Earn AI Credits** quota recovery.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **AI Mentor Bridge**.

### 3.5 Language Trees & Vocab Quiz (`lessons`, `vocab`)
- **Purpose:** Structured progressive curriculum trees (including IELTS Daily Learning Tree) and interactive 100-word Vocabulary Quiz with spaced repetition and nightly vocabulary expansion.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **Language Trees** or **Vocab Quiz**.

### 3.6 Exam Prep — IELTS / PTE / Multi-Exam (`exams`)
- **Purpose:** Timed mock tests and subject practice tests with detailed attempt review and optional AI explanations (subject to Admin AI Review Limits).
- **Business Rules:** Non-admin roles see subject-specific tests; Mix & Match creation is Admin-only.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **Exam Prep (IELTS/PTE)**.

### 3.7 STEM Academics, Study Planner, Badges & Leaderboard (`academics`, `planner`, `badges`, `leaderboard`)
- **Purpose:** Subject-deep academic modules, daily study scheduling, gamified streak/badge unlocking, and XP rankings.
- **Roles:** Student, Parent, Teacher, Admin.

### 3.8 Career & Portfolio / Regional CV Builder (`career`)
- **Purpose:** Multi-regional ATS CV builder (UK Standard, Europass, US Resume, Canada CV, Gulf/GCC, Modern Tech) with file upload & full CV parsing (PDF, DOCX, DOC, RTF, TXT, JSON) extracting Name, Headline, Contact, LinkedIn/GitHub, Summary, Skills, Experience, Education, Certifications, and Languages, plus Word (`.doc`) and PDF export.
- **Roles:** Student, Parent, Teacher, Admin.
- **Navigation:** Learning App → **Career & Portfolio**.

### 3.9 eLearning Hub & Smart Assessment Builder (`elearning`)
- **Purpose:** End-to-end virtual classroom and assessment management.
  - **Groups & Classrooms:** Create groups, share join codes, approve/reject join requests.
  - **Smart Assessment Builder:** Create drafts or publish assessments with creation date & status tracking, edit saved drafts, generate questions locally from pasted text without AI tokens (**Generate Questions from Text**), import CSV/Excel questions, run OCR on uploaded documents, and configure Additional Grace Time (%).
  - **Task Runner & Integrity:** Server-authoritative countdown timer (persists across tab switches, window minimize, and page refreshes), configurable grace time auto-submit, and window-switch monitoring with automatic save/submit on threshold breach.
  - **Deadline Extensions:** Teachers/Parents can extend deadlines; validation strictly blocks setting an extended date earlier than the task's due date.
  - **Evaluation & Rewards:** Question-by-question grading, 5 appreciation reward categories, preview-before-publish, and email notifications.
- **Roles:** Student (take tasks, view results/rewards), Parent & Teacher (create/assign/extend/evaluate), Admin (full oversight).
- **Navigation:** Top Bar → **eLearning**.

### 3.10 AI Usage Quota & Quota Recovery
- **Purpose:** Tracks daily AI usage (`vision`, `solver`, `tutor`) and lets users recover exhausted AI credits by passing an Admin-assigned published learning task.
- **Policy Controls:** Anti-loop recovery periods (`daily`, `weekly`, `monthly`, `custom_days`, `one_time`), max awards per task/period, server-calculated `nextEligibleAt` (UTC), explicit Admin repeat authorization, and separated `quota_source` (`original`, `earned`, `administrative`, `consumption`, `reversal`) transaction ledger.
- **Navigation:** Visible via `AIQuotaBanner` in all AI-enabled views; configured in **Admin Cluster → AI Models → AI Quota Recovery Management**.

### 3.11 Virtual Assistant (Bridgie) & Feedback Management
- **Purpose:** Floating owl mascot assistant providing RAG-grounded, role-aware help, contextual **Explain This Page**, verified direct navigation links, free multi-model automatic quota failover, separate **Application Effectiveness (0–10 / 5-Star)** and **Chatbot Helpfulness** ratings, and unified logging into the existing EduBridge feedback system.
- **Navigation:** Floating bottom-right mascot launcher; configured in **Admin Cluster → Virtual Assistant**.

---

## 4. Key Business Rules & System Boundaries

1. **Inactive Users Excluded Everywhere:** Inactive accounts and their tasks, groups, guardian links, and submissions are excluded across backend APIs and frontend views.
2. **Strict Password Authentication:** Single-click auth bypasses are disabled; all roles authenticate with verified credentials (or OTP flows where enabled).
3. **Free-Only AI Policy:** Smart Assessment Builder and Bridgie Virtual Assistant enforce free/open-source/local models only (`allowPaidFallback: false`), automatically switching across Admin-configured free models when a model's quota or rate limit is exhausted.
4. **Known Limitations:**
   - Local Ollama models require a running Ollama daemon reachable from the EduBridge server (`http://localhost:11434` by default).
   - Bridgie is an information, guidance, and navigation assistant; it does not execute destructive or privileged record mutations directly from chat messages.
