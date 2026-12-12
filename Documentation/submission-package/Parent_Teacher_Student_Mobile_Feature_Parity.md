# EduBridge — Unified Mobile Application Feature Inventory & Parity Mapping
**Portals Covered:** Student Portal, Parent Portal, Teacher Portal  
**Design System Reference:** Google Stitch Material-3 EduBridge System (`#00535E` Primary Teal, `#F7FAFA` Surface, `#181C1D` Ink, `Outfit` / `Hanken Grotesk` / `Reddit Mono`, 44–48px Touch Targets)  
**Backend / Database / API Impact:** **None (0 changes)** — 100% frontend responsive presentation layer reusing existing React state, services, and APIs.

---

## 1. Strict Preservation Principles Verified
- **No new backend APIs, database tables, or business logic** introduced.
- **No existing functionality removed** across Student, Parent, or Teacher portals.
- **Admin Portal untouched** in this rollout.
- **Role-based access permissions preserved** identically to desktop web (`effectiveRole`, OTP-verified student links, portal lock controls, central AI quota enforcement).

---

## 2. Portal Feature-to-Mobile Mapping

### 2.1 Collection A — Student Mobile Portal (Phase 1 — Implemented & Preserved)
| Existing Web Menu / Tab | Existing Screen / Component | Underlying Object & API | Mobile Presentation | Navigation Location | Preservation Status |
|---|---|---|---|---|---|
| Dashboard | `ActivityBoardView` / `StitchStudentHomeDashboard` | `UserProfile`, `ActivityRecord[]`, `DailyTask[]` | Mobile-first Continue Learning card, Progress Summary, Daily Activities, Quick Access | Bottom Nav: **Home** | Confirmed unchanged |
| STEM Academics / Language / Vocab / Arena | `AcademicView`, `LanguageTree`, `VocabularyQuiz`, `CohortArenaView` / `StitchLearningHub` | `AcademicTopic[]`, `VocabWord[]`, `CohortQuizQuestion[]` | Searchable subject cards, filter chips, AI STEM Tutor launcher | Bottom Nav: **Learn** | Confirmed unchanged |
| Exam Prep / Standardized Exams / AI Solver | `ExamPrepView`, `StandardizedExamStudio`, `AISolverView` / `StitchExaminationSelection` | IELTS, PTE, TOEFL, Cambridge, OET sets, mock tests | Active exam goal card, exam selector, 4-module practice launcher | Bottom Nav: **Practice** | Confirmed unchanged |
| Play & Learn Studio / Adventure & Pet World | `PlayLearnStudio`, `AdventurePetHub` | `play_learn_games`, `adv_worlds`, `adv_pets` | Full-screen responsive game studio & adventure/pet switcher | Bottom Nav: **Games** & **More** | Confirmed unchanged |
| Profile / Settings / Badges / Planner | `StitchStudentProfile`, `GamificationView`, `StudyPlannerView`, `CareerPortfolioView` | `UserAccount`, `Badge[]`, `DailyTask[]` | Mobile profile card, stats, settings, Help & Feedback, Sign Out | Bottom Nav: **Profile** & **More** | Confirmed unchanged |
| Classrooms (eLearning) | `ELearningHub` | Classes, Tasks, Submissions | Responsive classroom & task runner | **More** Drawer / Top Bar | Confirmed unchanged |

### 2.2 Collection B — Parent Mobile Portal (Phase 2 — Implemented via Stitch Design)
| Existing Web Section / Action | Existing Component | Underlying Object & API | Existing Fields & Actions | Mobile Presentation | Navigation Location | Preservation Status |
|---|---|---|---|---|---|---|
| Family Overview & Multi-Child Dashboard | `FamilyLearningDashboard` | `/api/family/*`, `LinkedStudentRecord[]` | Linked children summary, shared challenges, Family XP | Stitch Family Overview 3-metric strip + interactive Child Selector cards + full `FamilyLearningDashboard` | Bottom Nav: **Dashboard** | Confirmed unchanged |
| Linked Child Selector & Progress | `ParentPortal.tsx` | `/api/links/students`, `ChildProgress` | Child switcher, weekly XP, study hours vs target, Language/Exam/STEM breakdown, strengths & needs | Stitch Selected Child Progress card with progress bars + Cognitive Mastery cards | Bottom Nav: **Dashboard** | Confirmed unchanged |
| AI Parental Guidance, Screen Cap & Praise | `ParentPortal.tsx` | `ChildProgress.parentAdvice`, `dailyTimeLimit`, `encouragementNote` | Weekly Pedagogical Summary, Daily Screen Time slider (1–6h), Send Heartfelt Praise form | Responsive single-column cards on mobile, 2-column grid on `lg+` | Bottom Nav: **Dashboard** | Confirmed unchanged |
| OTP Student Linking & Portal Lock | `StudentLinkManager`, `ParentPortal.tsx` | `/api/links/*`, `apiService.links.setStudentPortalLock` | Send 6-digit email OTP, verify link, Refresh from Database, Lock/Unlock Student Portal | Touch-friendly action bar + collapsible OTP Link Manager card | Bottom Nav: **Children** & **More** | Confirmed unchanged |
| Early Years Controls & Activity Customizer | `ParentEarlyYearsPanel`, `ParentActivityCustomizer` | `/api/early-years/*`, `/api/parent-customizer/*` | Age level settings, parent-customized toddler objects/activities, AI draft review & publish | Dedicated mobile-friendly panels under selected child | Bottom Nav: **Children** & **More** | Confirmed unchanged |
| Verified Conduction Proof & Attempt Review | `ParentPortal.tsx`, `TestAttemptHistoryReview`, `StudentTestReviewPanel` | `StorageService.getTestConductionLogs()`, `/api/attempts/*`, `questionAttempts`, `writtenResponses` | Verification hashes, full attempt history, submitted vs correct answers, AI explanations | Responsive card lists with expandable details | Bottom Nav: **Results** | Confirmed unchanged |
| Child Tasks & eLearning Classes | `CentralizedTaskWidget`, `ELearningHub` | `/api/elearning/*` | Pending/completed tasks, deadlines, parent-created classes, assessments & AI questions | Mobile task cards + direct launch into existing `ELearningHub` | Bottom Nav: **Tasks** & **More** | Confirmed unchanged |
| Parent Profile, Play & Learn, Guide & Sign Out | `ParentPortalShell` | `UserAccount`, `onOpenUserGuide`, `onOpenFeedback`, `onLogout`, `onOpenPlayAndLearn` | Account identity, linked children count, Play & Learn toddler access, User Guide, Feedback, Sign Out | Stitch Profile screen + More bottom sheet | Bottom Nav: **Profile** & **More** | Confirmed unchanged |

### 2.3 Collection C — Teacher Mobile Portal (Phase 3 — Implemented via Stitch Design)
| Existing Web Section / Action | Existing Component | Underlying Object & API | Existing Fields & Actions | Mobile Presentation | Navigation Location | Preservation Status |
|---|---|---|---|---|---|---|
| Academic Overview & Quick Actions | `TeacherPortal.tsx` | `linkedStudents`, `assignments`, `questionBank` | Student count, active assignments, question bank count, quick launch for New Question, Classes, AI/CSV/OCR, Review | Stitch 4-card Academic Overview grid + 4 Quick Academic Action buttons + `CentralizedTaskWidget` | Bottom Nav: **Dashboard** | Confirmed unchanged |
| My Linked Students & OTP Linking | `TeacherPortal.tsx`, `StudentLinkManager`, `ParentEarlyYearsPanel` | `/api/links/students`, `apiService.links.setStudentPortalLock` | OTP-verified student linking, student filter dropdown, Refresh from Database, Lock/Unlock Student Portal, recent activity list | Responsive student cards + touch-friendly controls + direct link to `ELearningHub` Classes | Bottom Nav: **Classes** | Confirmed unchanged |
| Active Class Assignments & Question Bank | `TeacherPortal.tsx` | `CourseAssignment[]`, `QuestionBankItem[]`, `onAddQuestion` | Assignment cards (submissions progress, cohort average), Question Bank search & subject filter, Create New Question Item modal (prompt, subject, difficulty, type) | Stacked mobile cards, single-column filter bar, mobile-safe modal dialog | Bottom Nav: **Exams** | Confirmed unchanged |
| eLearning Classes, AI Gen, CSV/Excel & OCR | `ELearningHub`, `SmartAssessmentBuilder`, `SpreadsheetImportPanel`, `DocumentOcrCameraPanel` | `/api/elearning/*`, `/api/ai/*` | Create classes & class codes, AI question generation, CSV/Excel spreadsheet import, OCR/camera extraction, task assignment & publishing | Direct 1-tap navigation from Quick Actions, Classes tab, and More Drawer into existing `ELearningHub` | **Quick Actions**, **Classes**, **More** | Confirmed unchanged |
| Pending Evaluations & Attempt Review | `CentralizedTaskWidget`, `TestAttemptHistoryReview`, `StudentTestReviewPanel` | `/api/attempts/*`, `/api/elearning/submissions/*`, `questionAttempts`, `writtenResponses` | Review student test attempts, individual answers, written responses, task evaluation queue | Mobile-friendly review queue filtered by all or selected student | Bottom Nav: **Evaluate** | Confirmed unchanged |
| Cohort Analytics, Profile, Guide & Sign Out | `TeacherPortal.tsx`, `TeacherPortalShell` | `UserAccount`, cohort telemetry metrics, `onOpenUserGuide`, `onOpenFeedback`, `onLogout` | Class Average Band, STEM Proofs Solved, Oral Practice Hours, Active Daily Habit, Teacher Profile, Sign Out | Responsive 2x2 / 4-col analytics grid + Stitch Profile screen | Bottom Nav: **Profile** & **More** | Confirmed unchanged |

---

## 3. Final Feature-Parity Verification Checklist
- [x] Every existing web menu item across Student, Parent, and Teacher portals identified and mapped.
- [x] Every existing component, form field, validation rule, and action preserved without alteration.
- [x] Existing desktop layout (`lg+`) enhanced with a responsive side navigation rail while retaining full width and all desktop controls.
- [x] Mobile (`320px–767px`) and Tablet (`768px–1023px`) use sticky Material-3 headers, 5-tab fixed bottom navigation bars, and accessible `More` bottom-sheet drawers.
- [x] Zero database migrations, zero new API routes, zero permission or business-logic modifications.
- [x] Admin Portal left completely unchanged.
