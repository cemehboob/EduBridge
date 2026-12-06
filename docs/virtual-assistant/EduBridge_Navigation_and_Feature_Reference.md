# EduBridge Navigation and Feature Reference

> **Document Version:** 1.0.0  
> **Last Verified Against Codebase:** 2026-12-07  
> **Applicable Roles:** Public, Student, Parent, Teacher, Admin  

---

## 1. Top Header Navigation

| Menu Item | Route Key | Accessible Roles | Description |
| :--- | :--- | :--- | :--- |
| **Student** (Learning App) | `portal:student` | Student, Parent, Teacher, Admin | Main Learning App workspace |
| **Parent Portal** | `portal:parent` | Parent, Admin | Child linking, Student Portal Lock, progress oversight |
| **Teacher Studio** | `portal:teacher` | Teacher, Admin | Curriculum & classroom oversight |
| **Admin Cluster** | `portal:admin` | Admin only | Full system administration & Virtual Assistant portal |
| **eLearning** | `portal:elearning` | Student, Parent, Teacher, Admin | Virtual classrooms, Smart Assessment Builder, tasks, grading |
| **Resource Vault** | `modal:resources` | Student, Parent, Teacher, Admin | Study materials & downloadable learning resources |
| **User Guide** | `modal:guide` | Public, Student, Parent, Teacher, Admin | Built-in visual user guide with live screenshots |
| **Feedback** | `modal:feedback` | Public, Student, Parent, Teacher, Admin | Official Home Page / App feedback ticket submission modal |

---

## 2. Learning App Sub-Navigation (`studentTab`)

| Tab Name | Route Key | Accessible Roles | Purpose |
| :--- | :--- | :--- | :--- |
| **Activity Board & History** | `tab:dashboard` | Student, Parent, Teacher, Admin | Assigned tasks, XP, streak, analytics |
| **Universal Arena (5–100+)** | `tab:universal_arena` | Student, Parent, Teacher, Admin | Age-cohort learning arena |
| **AI Question Solver** | `tab:solver` | Student, Parent, Teacher, Admin | Multimodal STEM & academic solver + OCR |
| **Language Trees** | `tab:lessons` | Student, Parent, Teacher, Admin | Progressive language & IELTS trees |
| **Vocab Quiz** | `tab:vocab` | Student, Parent, Teacher, Admin | 100-word interactive vocabulary drill |
| **Exam Prep (IELTS/PTE)** | `tab:exams` | Student, Parent, Teacher, Admin | Timed mock tests & practice tests |
| **Badges & Honors** | `tab:badges` | Student, Parent, Teacher, Admin | Achievements, streaks & milestone badges |
| **AI Mentor Bridge** | `tab:ai_tutor` | Student, Parent, Teacher, Admin | Conversational AI STEM & learning tutor |
| **STEM Academics** | `tab:academics` | Student, Parent, Teacher, Admin | Structured STEM subject mastery |
| **Leaderboard & XP** | `tab:leaderboard` | Student, Parent, Teacher, Admin | Global/cohort XP rankings |
| **Study Planner** | `tab:planner` | Student, Parent, Teacher, Admin | Daily study schedule & revision planner |
| **Career & Portfolio** | `tab:career` | Student, Parent, Teacher, Admin | Regional ATS CV Builder, parser & export |

---

## 3. Admin Cluster Sub-Navigation (`AdminPortal`)

| Admin Tab | Route Key | Accessible Roles | Purpose |
| :--- | :--- | :--- | :--- |
| **Operations / Users** | `admin:users` | Admin only | User directory, roles, activation, resets |
| **Feature Flags** | `admin:flags` | Admin only | Platform feature toggles |
| **Cohorts** | `admin:cohorts` | Admin only | Age cohort governance |
| **Jobs (00:00)** | `admin:jobs` | Admin only | Nightly automated content schedulers |
| **Vocab Vault** | `admin:vocab` | Admin only | Vocabulary database management |
| **AI Models** | `admin:models` | Admin only | Local/cloud AI engines & AI Quota Recovery Management |
| **Telemetry** | `admin:telemetry` | Admin only | Compute health & server memory metrics |
| **Audit Logs** | `admin:audit` | Admin only | Immutable security & operations log |
| **Virtual Assistant** | `admin:virtual_assistant` | Admin only | Bridgie config, mascot, free model failover, RAG KB, unanswered questions, feedback & effectiveness analytics |
