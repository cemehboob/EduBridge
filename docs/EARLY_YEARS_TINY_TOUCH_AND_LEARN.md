# EduBridge Early Years – Tiny Touch & Learn

## 1. Initial Architecture Audit & Age-Group Decision
- **Preserved Existing Cohorts:** EduBridge's 5 established cohorts (`early`: Little Explorers Ages 5–8, `junior`: 9–14, `academy`: 15–24, `pro`: 25–54, `senior`: 55+) remain 100% intact across `src/data/ageCohortsData.ts`, `src/utils/userProfile.ts`, and `server/developmentalFrameworkService.ts`.
- **Separate Early Years Mode (`early_years`):** Added a separately configurable Early Years developmental learning mode for preschool children ages **3–5** (Level A: Early Explorers 3–4, Level B: Little Discoverers 4–5), with optional transition support for ages 5–6.
- **Under-3 Safeguard:** Children below age 3 (`age < 3`) are blocked server-side in `evaluateEarlyYearsEligibility()` from independent interactive play and directed to parent-guided offline activities.

## 2. Reusable Game Engine & 10 Mini-Game Categories
Implemented in `src/components/earlyYears/EarlyYearsGameEngine.tsx` and seeded in `src/data/earlyYearsActivitiesData.ts`:
1. **Match & Learn** (`match_learn`) — Picture-to-picture & pair matching
2. **Number Fun** (`number_fun`) — Counting objects, number recognition, picture addition, missing numbers
3. **Colours & Shapes** (`colours_shapes`) — Colour & geometric shape recognition
4. **Animal Explorer** (`animal_explorer`) — Animal identification, habitats, and friendly sound cues
5. **Feelings & Emotions** (`feelings_emotions`) — Non-judgmental emotional vocabulary & facial expression recognition
6. **Memory Games** (`memory_games`) — Untimed flip-and-match pairs
7. **Sounds & Words** (`sounds_words`) — Listening & beginning sound recognition
8. **Patterns & Logic** (`patterns_logic`) — Visual sequence completion & odd-one-out
9. **Story Time** (`story_time`) — Illustrated 3-page narrated stories + gentle comprehension
10. **Nature Explorer** (`nature_explorer`) — Sun, moon, stars, weather, plants & flowers

## 3. Audio-First, Offline & Safety Architecture
- **Audio-First (`src/services/earlyYearsAudio.ts`):** Free browser Web Speech API + Web Audio API chimes and optional soft background melody. Stops previous audio before speaking a new prompt. Always provides visual text/emoji fallbacks.
- **Offline Caching (`src/services/earlyYearsOfflineCache.ts`):** Caches dashboard/activities in `localStorage` and queues offline completions with idempotent `clientEventId` keys for `/api/early-years/sync`.
- **Child Safety & Privacy:** Zero ads, zero public chat, zero external links, zero leaderboards, zero loss-based streaks, Parent Gate (`4 + 3`), configurable break reminders, and server-side daily XP cap (`maxDailyXpCap`) to prevent click-farming.

## 4. Database Schema & API Endpoints (`server/earlyYearsService.ts`, `server/app.ts`)
- **Tables (PostgreSQL & MySQL):** `ey_config`, `ey_games` (central game registry), `ey_game_age_configs` (age-specific enable/disable for `level_a` 3–4 and `level_b` 4–5), `ey_config_audit_logs`, `ey_activities`, `ey_child_settings`, `ey_progress`, `ey_rewards`.
- **Centralized Availability Enforcement:** `checkGameAvailability()` & `getAvailableGamesForStudent()` validate authenticated student identity, age eligibility, `global_enabled`, `publication_status`, optional `start_date`/`end_date`, and `ey_game_age_configs.enabled`. Disabled games are hidden from the Student Dashboard and rejected with HTTP `403` on direct URLs (`?eyGame=`) and API calls.
- **Endpoints:**
  - `GET /api/early-years/eligibility`
  - `GET /api/early-years/dashboard`
  - `GET /api/early-years/games` & `GET /api/early-years/games/:gameCode`
  - `POST /api/early-years/activity/complete`
  - `POST /api/early-years/sync`
  - `GET /api/early-years/parent/overview`
  - `POST /api/early-years/parent/settings`
  - `GET /api/early-years/admin/games` & `POST /api/early-years/admin/games/:id`
  - `GET /api/early-years/admin/config` & `POST /api/early-years/admin/config`
  - `POST /api/early-years/admin/activities` & `DELETE /api/early-years/admin/activities/:id`

## 5. Deployment & Rollback
- Standard `npm run lint && npm run build && npm test`.
- Tables are auto-created idempotently via `ensureEarlyYearsTables()` on startup.
- Rollback: Disable Early Years globally via `ey_config` or Parent Portal toggle without affecting any existing EduBridge cohort tables.
