# EduBridge Student Portal — Mobile-First Feature-to-Screen Mapping & QA Report

**Phase:** Phase 1 — Student Portal Mobile & Tablet Responsive Experience (Google Stitch Aligned)  
**Scope Guarantee:** Parent, Teacher, and Admin portals remain 100% unchanged. Zero database schema changes, zero API contract changes, zero hardcoded demo data.

---

## 1. Google Stitch Design System Alignment
Extracted and applied from all 5 attached Google Stitch HTML exports:
- **Color Palette:** Primary Teal `#00535E` (`--stitch-primary`), Container `#0F6D7A` / `#9FECFB`, Surface `#F7FAFA`, Elevated Cards `#FFFFFF`, Low Surface `#F1F4F5`, Variant `#DAE4E7`, Outline `#BEC8CB`, Success `#0D7A5F` / `#D2F4E8`, Warning `#B45309` / `#FEF3C7`, Error `#BA1A1A`.
- **Typography:** `Outfit` (headlines), `Hanken Grotesk` (body & labels), `Reddit Mono` (`tabular-nums` streaks, XP, scores, IDs).
- **Safe-Area & Touch Ergonomics:** `viewport-fit=cover`, `env(safe-area-inset-bottom)` fixed bottom navigation padding, minimum `44×44px` touch targets (`48×48px` for younger learners and bottom nav), and `prefers-reduced-motion` compliance.

---

## 2. Complete Student Portal Feature-to-Screen Mapping
| Existing EduBridge Feature | Mobile / Tablet Entry Point | Component Reused | Data / API Reused |
|---|---|---|---|
| **Student Home Dashboard** | Bottom Nav → **Home** | `StitchStudentHomeDashboard.tsx` | Live `profile`, `dailyTasks`, `units`, `activities`, `academicTopics` |
| **Continue Learning** | Home → **Continue Learning** focal card | `onStartLesson` / `setActiveTab` | Real incomplete lesson / active exam track |
| **Activity Board & Attempt History** | Home → **View report** / More → **Progress Reports** / **Attempt History** | `ActivityBoardView.tsx` | Existing `activities` & `UserActivityRecord[]` |
| **Learning Hub (Search + STEM/Literacy/Career)** | Bottom Nav → **Learn** | `StitchLearningHub.tsx` + `AcademicView.tsx` / `KidScienceMathFun.tsx` | Live `academicTopics`, `units`, `vocabularyWords` |
| **Examination Selection & Standardized Exams** | Bottom Nav → **Practice** | `StitchExaminationSelection.tsx` + `ExamPrepView.tsx` + `StandardizedExamStudio.tsx` | Existing `/api/standardized-exams/*` & `mockTests` (IELTS AC/GT, PTE, TOEFL, Cambridge, OET) |
| **Play & Learn Studio (100+ Games)** | Bottom Nav → **Games** (or Quick Access) | `PlayLearnHub.tsx` | Gated by existing `/api/play-learn/access` |
| **Adventure World & AI Pet Academy** | Home Quick Access + More Drawer | `AdventurePetHub.tsx` | Gated by existing `/api/adventure-pet/permissions` |
| **Student Profile, Goals & Display Settings** | Bottom Nav → **Profile** | `StitchStudentProfile.tsx` | Live `currentUser`, `profile`, `AGE_COHORT_CONFIGS`, `onUpdateTargetBand`, `onLogout` |
| **AI STEM Tutor (4-Model Socratic)** | Learn Banner + Home Quick Access + More Drawer | `AITutorView.tsx` | Existing AI provider & central quota service |
| **AI Question Solver** | Learn Card + More Drawer | `QuestionSolverView.tsx` | Existing solver service & quota rules |
| **Student Tasks & Study Planner** | Notifications Bell + More Drawer | `StudyPlannerView.tsx` / `KidDailySchedule.tsx` | Existing `dailyTasks` & `revisions` |
| **eLearning Classes** | Home Quick Access + More Drawer | `ELearningHub.tsx` | Existing `/api/elearning/*` endpoints |
| **Academic Language Tree, Vocab Quiz, Universal Arena, Badges, Leaderboard, Career Portfolio** | Learn Hub + More Drawer + Tablet Side Rail | All existing Student components preserved unchanged | Existing state & storage services |

---

## 3. Responsive Breakpoint Architecture
| Viewport Category | Width Range | Navigation Layout | Grid Layout |
|---|---|---|---|
| Small / Standard / Modern / Large Mobile | `320px – 639px` | Sticky Stitch Header + Fixed 5-item Bottom Nav + Bottom-Sheet More Drawer | Single-column cards, 2×2 Progress & Practice Mode grids, 4-col Exam Module pills |
| Small & Standard Tablet | `640px – 1023px` | Sticky Stitch Header + Fixed 5-item Bottom Nav + Centered Modal More Drawer | 2-column Subject, Exam & Quick Access grids; 4-column Progress & Practice Mode grids |
| Large Tablet & Desktop | `1024px – 1440px+` | Sticky Stitch Header + Left Side Navigation Rail (`240px–256px`) | Fluid 2-col / 4-col grids with zero horizontal overflow |

---

## 4. Deployment & Rollback Notes
- **Hostinger Compatibility:** Zero new npm packages or server processes added. Pure React + Tailwind CSS compiled into existing Vite bundle.
- **Rollback:** Revert commit in `main` (`git revert <commit>`) and push to trigger Hostinger redeploy; no database rollback required because zero schema changes were made.
