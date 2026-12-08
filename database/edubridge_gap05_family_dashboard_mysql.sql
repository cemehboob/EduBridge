-- ============================================================================
-- EduBridge GAP-05: Multi-Child Family Learning Dashboard & Shared Challenges
-- Engine: MySQL 8.0+ / MariaDB 10.6+ (InnoDB, utf8mb4)
-- Reuses existing users and student_guardian_links tables.
-- ============================================================================

CREATE TABLE IF NOT EXISTS family_challenges (
  id VARCHAR(64) PRIMARY KEY,
  parent_id VARCHAR(128) NOT NULL,
  title VARCHAR(191) NOT NULL,
  description TEXT NOT NULL,
  learning_objective VARCHAR(255) DEFAULT '',
  category VARCHAR(64) NOT NULL,
  challenge_type VARCHAR(32) NOT NULL DEFAULT 'activity_count',
  target_value INT NOT NULL DEFAULT 10,
  current_value INT NOT NULL DEFAULT 0,
  unit VARCHAR(32) NOT NULL DEFAULT 'activities',
  start_date VARCHAR(32) NOT NULL,
  end_date VARCHAR(32) NOT NULL,
  reward_badge VARCHAR(128) NOT NULL DEFAULT 'Learning Together',
  reward_xp INT NOT NULL DEFAULT 100,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  created_at VARCHAR(64) NOT NULL,
  updated_at VARCHAR(64) NOT NULL,
  INDEX idx_fc_parent (parent_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS family_challenge_participants (
  id VARCHAR(128) PRIMARY KEY,
  challenge_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(128) NOT NULL,
  student_name VARCHAR(191) NOT NULL,
  student_cohort VARCHAR(32) NOT NULL DEFAULT 'academy',
  contributed_value INT NOT NULL DEFAULT 0,
  xp_earned INT NOT NULL DEFAULT 0,
  joined_at VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_fcp_ch_stu (challenge_id, student_id),
  CONSTRAINT fk_fcp_challenge FOREIGN KEY (challenge_id) REFERENCES family_challenges(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS family_challenge_contributions (
  id VARCHAR(128) PRIMARY KEY,
  challenge_id VARCHAR(64) NOT NULL,
  student_id VARCHAR(128) NOT NULL,
  activity_ref VARCHAR(128) DEFAULT NULL,
  contribution_value INT NOT NULL DEFAULT 1,
  family_xp_awarded INT NOT NULL DEFAULT 25,
  idempotency_key VARCHAR(128) UNIQUE,
  note VARCHAR(255) DEFAULT '',
  created_at VARCHAR(64) NOT NULL,
  INDEX idx_fcc_ch (challenge_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS family_achievements (
  id VARCHAR(128) PRIMARY KEY,
  parent_id VARCHAR(128) NOT NULL,
  achievement_code VARCHAR(64) NOT NULL,
  title VARCHAR(191) NOT NULL,
  description VARCHAR(255) NOT NULL,
  badge_icon VARCHAR(32) NOT NULL DEFAULT '🏆',
  challenge_id VARCHAR(64) DEFAULT NULL,
  unlocked_at VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_fa_parent_code (parent_id, achievement_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
