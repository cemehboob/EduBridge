# Database Design, ERD & Data Dictionary — EduBridge

**Document ID:** `EB-P1-03` | **Last Updated:** 2026-12-09

---

## 1. Database Engines & Connection Management
- **Primary Cloud Engine:** PostgreSQL (Prisma Postgres / Neon via `DATABASE_URL`).
- **Production Hosting Engine:** MySQL 8 / MariaDB (`mysql2` via `MYSQL_HOST`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`).
- **Abstraction:** `server/db.ts` routes queries via `getSql()` and detects dialect via `isMysql()`. All DDL statements use `CREATE TABLE IF NOT EXISTS` for idempotent startup initialization inside `ensureDbInitialized()`.

## 2. Logical Entity-Relationship Diagram (ERD)
```mermaid
erDiagram
    users ||--o{ sessions : "authenticates"
    users ||--o{ activities : "completes"
    users ||--o{ parent_student_links : "parent_id / student_id"
    users ||--o| df_student_profiles : "developmental profile"
    df_cohort_configs ||--o{ df_student_profiles : "governs"

    users ||--o{ ey_progress : "plays"
    users ||--o{ ey_rewards : "collects"
    users ||--o| ey_child_settings : "configures"
    ey_games ||--o{ ey_game_age_configs : "age rules (3-4, 4-5)"
    ey_games ||--o{ ey_config_audit_logs : "audited changes"

    users ||--o{ family_challenges : "parent creates"
    family_challenges ||--o{ family_challenge_participants : "includes"
    family_challenges ||--o{ family_challenge_contributions : "logs progress"
```

## 3. Data Dictionary (Key Tables)

### 3.1 Core Identity & Learning Tables (`server/db.ts`)
| Table | Primary Key | Key Columns & Purpose |
|---|---|---|
| `users` | `id` | `name`, `username`, `email` (UNIQUE), `password`, `date_of_birth`, `role` (`student`/`parent`/`teacher`/`admin`), `status`, `preferences` (JSON), `profile_stats` (JSON: XP, streak, level). |
| `sessions` | `token` | `user_id`, `role`, `created_at`, `expires_at` — persistent server-side session store. |
| `parent_student_links` | `id` | `parent_id`, `student_id`, `relationship`, `created_at` — authoritative family/teacher-student linking. |
| `activities` | `id` | `user_id`, `type`, `category`, `title`, `score`, `status`, `timestamp` — unified activity ledger. |
| `question_attempts` | `id` | `user_id`, `activity_id`, `question_text`, `selected_answer`, `is_correct`, `created_at`. |
| `app_configurations` | `config_key` | `config_value` (JSON), `updated_at` — central admin key-value settings. |

### 3.2 Early Years Tables (`server/earlyYearsService.ts`)
| Table | Primary Key | Key Columns & Constraints |
|---|---|---|
| `ey_config` | `id` | `min_age` (default 3), `max_age` (5), `level_a_max_age` (4), `max_daily_xp_cap` (60), `allow_transition_5_6`. |
| `ey_games` | `id` | `game_code` (UNIQUE: `MATCH_LEARN`, `NUMBER_FUN`, `COLOUR_SHAPES`, `ANIMAL_EXPLORER`, `FEELINGS_EMOTIONS`, etc.), `global_enabled`, `publication_status`, `display_order`, `start_date`, `end_date`. |
| `ey_game_age_configs` | `id` | FK `game_id` -> `ey_games(id)`, `age_group_id` (`level_a`/`level_b`), `enabled`, `difficulty_level`, `audio_enabled`, `rewards_enabled`, `UNIQUE(game_id, age_group_id)`. |
| `ey_activities` | `id` | `category`, `title`, `learning_objective`, `level`, `rounds_json`, `is_published`, `is_active`. |
| `ey_child_settings` | `user_id` | `enabled`, `preferred_level`, `audio_enabled`, `music_enabled`, `volume`, `reduced_motion`, `break_reminder_minutes`. |
| `ey_progress` | `id` | `user_id`, `activity_id`, `attempts`, `correct_selections`, `incorrect_selections`, `stars_earned`, `xp_awarded`, `client_event_id` (UNIQUE idempotency key). |
| `ey_rewards` | `id` | `user_id`, `reward_type`, `reward_key`, `reward_name`, `reward_emoji`, `UNIQUE(user_id, reward_key)`. |
| `ey_config_audit_logs` | `id` | `administrator_id`, `game_id`, `game_code`, `age_group_id`, `action`, `previous_value`, `new_value`, `created_at`. |

### 3.3 Developmental Framework, Daily Learning & Family Tables
- `df_cohort_configs`, `df_student_profiles`, `df_config_audit_logs` (`server/developmentalFrameworkService.ts`)
- `dl_exam_topics`, `dl_schedules`, `dl_assessment_gen_logs`, `dl_quota_category_configs`, `dl_quota_usage_logs` (`server/dailyLearningService.ts`)
- `family_challenges`, `family_challenge_participants`, `family_challenge_contributions`, `family_achievements` (`server/familyLearningService.ts`)
- `ai_quota_recovery_configs`, `ai_quota_recovery_assignments`, `ai_quota_recovery_attempts`, `ai_quota_transactions` (`server/quotaRecoveryService.ts`)
