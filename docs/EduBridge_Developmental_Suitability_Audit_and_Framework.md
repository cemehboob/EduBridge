# EduBridge Age-Based Adaptive Learning & Developmental Suitability Framework

## 1. Existing 5-Age-Group Audit & Preserved Definitions
EduBridge's five existing developmental cohorts are preserved with zero unauthorized renames or boundary changes:

| Cohort ID | Name | Age Boundary | Badge |
| :--- | :--- | :--- | :--- |
| `early` | **Little Explorers** | Ages 5–8 | Early Childhood |
| `junior` | **Junior Scholars** | Ages 9–14 | Elementary & Middle School (9–11 & 12–14 sub-bands) |
| `academy` | **Academy & High-Stakes Exams** | Ages 15–24 | High School & College |
| `pro` | **Professional & Career Fluency** | Ages 25–54 | Workplace & Executive |
| `senior` | **Golden Age & Lifelong Learning** | Ages 55+ | Seniors & Active Minds |

## 2. Audit Findings & Gap Resolution
- **Server-Side Eligibility Gap Resolved**: `/api/tests` and `/api/tests/:id` previously returned assessments without checking student developmental eligibility. Both endpoints now enforce `evaluateContentEligibility()` (`server/developmentalFrameworkService.ts`), blocking direct API/URL access to adult/high-stakes exams (`IELTS`, `PTE`, `TOEFL`, `OET`, `Advanced`) for `early` learners with HTTP 403 and safe alternatives.
- **Independent Dimensions**: Age group, actual age, grade/class, learning ability, language proficiency, and accessibility preferences are modeled independently. `detectProfileDiscrepancy()` flags conflicting age/grade data and applies the safest developmental boundary.
- **Evidence-Based Difficulty Progression**: `evaluateAdaptiveDifficultyProgression()` requires sustained mastery (default: 3 consecutive scores `>= 80%`) before advancing difficulty.
- **Little Explorers Accessibility & Read to Me**: Added `src/components/common/ReadToMeBar.tsx` (Play/Pause/Replay/Speed controls using free Web Speech API `SpeechService`) with `48×48px+` touch targets in `UniversalLearningArena.tsx`.
- **Junior Scholars 9–11 vs 12–14 Differentiation**: Added sub-band progression switcher and AI guidance differentiation in `UniversalLearningArena.tsx` and `buildAgeAdaptiveAiInstructions()`.
- **Admin Governance & Audit Trail**: Added `AdminDevelopmentalFrameworkPanel.tsx` under **Admin → Cohorts & Rules** with configuration audit logging in `df_config_audit_logs`.
