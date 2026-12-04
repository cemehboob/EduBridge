-- ============================================================================
-- EduBridge Integrated Student Assessment, Evaluation, Appreciation & Rewards
-- Hostinger-Compatible Idempotent MySQL / MariaDB Migration Script
-- ============================================================================
-- USAGE:
-- 1. Back up your Hostinger MySQL/MariaDB database before running this script.
-- 2. Run AFTER database/add_elearning_classroom_mysql.sql.
-- 3. Safe to re-run: uses CREATE TABLE IF NOT EXISTS and INSERT IGNORE.
-- ============================================================================

-- 1. Reward Catalog (5 Categories, Age Visibility, Points, Illustrations)
CREATE TABLE IF NOT EXISTS elearning_reward_catalog (
  id              VARCHAR(128) PRIMARY KEY,
  category_key    VARCHAR(64) NOT NULL,
  category_label  VARCHAR(128) NOT NULL,
  name            VARCHAR(128) NOT NULL,
  description     TEXT NULL,
  icon_key        VARCHAR(64) NOT NULL,
  age_groups_json TEXT NOT NULL,
  bonus_points    INT NOT NULL DEFAULT 10,
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  sort_order      INT NOT NULL DEFAULT 0,
  created_at      VARCHAR(64) NOT NULL,
  updated_at      VARCHAR(64) NOT NULL,
  INDEX idx_el_rc_cat (category_key, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Comprehensive Student Evaluations (Linked to Submission or Standalone)
CREATE TABLE IF NOT EXISTS elearning_evaluations (
  id                     VARCHAR(128) PRIMARY KEY,
  submission_id          VARCHAR(128) NULL,
  task_id                VARCHAR(128) NULL,
  assessment_id          VARCHAR(128) NULL,
  assessment_title       VARCHAR(255) NOT NULL,
  subject_name           VARCHAR(128) NOT NULL,
  student_id             VARCHAR(128) NOT NULL,
  evaluator_id           VARCHAR(128) NOT NULL,
  evaluator_role         VARCHAR(32) NOT NULL,
  evaluator_name         VARCHAR(191) NOT NULL,
  obtained_marks         DOUBLE NULL,
  total_marks            DOUBLE NULL,
  percentage             DOUBLE NULL,
  grade                  VARCHAR(32) NULL,
  is_descriptive_only    TINYINT(1) NOT NULL DEFAULT 0,
  completion_status      VARCHAR(64) NOT NULL DEFAULT 'completed',
  criteria_ratings_json  LONGTEXT NULL,
  overall_comments       TEXT NULL,
  strengths              TEXT NULL,
  improvement_areas      TEXT NULL,
  recommended_activities TEXT NULL,
  future_suggestions     TEXT NULL,
  motivational_message   TEXT NULL,
  previous_percentage    DOUBLE NULL,
  status                 VARCHAR(32) NOT NULL DEFAULT 'draft',
  notify_parents         TINYINT(1) NOT NULL DEFAULT 0,
  notified_parent_ids    TEXT NULL,
  published_by           VARCHAR(128) NULL,
  published_at           VARCHAR(64) NULL,
  created_at             VARCHAR(64) NOT NULL,
  updated_at             VARCHAR(64) NOT NULL,
  INDEX idx_el_eval_stu (student_id, status, published_at),
  INDEX idx_el_eval_sub (submission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Student Appreciation & Rewards Issued (Evaluation-linked + Surprise)
CREATE TABLE IF NOT EXISTS elearning_student_rewards (
  id                    VARCHAR(128) PRIMARY KEY,
  student_id            VARCHAR(128) NOT NULL,
  issuer_id             VARCHAR(128) NOT NULL,
  issuer_role           VARCHAR(32) NOT NULL,
  issuer_name           VARCHAR(191) NOT NULL,
  evaluation_id         VARCHAR(128) NULL,
  submission_id         VARCHAR(128) NULL,
  reward_item_id        VARCHAR(128) NOT NULL,
  reward_name           VARCHAR(128) NOT NULL,
  category_key          VARCHAR(64) NOT NULL,
  icon_key              VARCHAR(64) NOT NULL,
  subject_name          VARCHAR(128) NULL,
  reason                VARCHAR(191) NULL,
  message               TEXT NULL,
  bonus_points          INT NOT NULL DEFAULT 0,
  is_surprise           TINYINT(1) NOT NULL DEFAULT 0,
  is_progress_award     TINYINT(1) NOT NULL DEFAULT 0,
  achievement_card_json LONGTEXT NULL,
  is_visible_to_student TINYINT(1) NOT NULL DEFAULT 1,
  seen_by_student       TINYINT(1) NOT NULL DEFAULT 0,
  created_at            VARCHAR(64) NOT NULL,
  INDEX idx_el_sr_stu (student_id, is_visible_to_student, created_at),
  INDEX idx_el_sr_eval (evaluation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Independent Email Notification Queue & Delivery Tracking
CREATE TABLE IF NOT EXISTS elearning_notification_queue (
  id                VARCHAR(128) PRIMARY KEY,
  recipient_user_id VARCHAR(128) NOT NULL,
  recipient_email   VARCHAR(191) NOT NULL,
  student_id        VARCHAR(128) NOT NULL,
  evaluation_id     VARCHAR(128) NULL,
  reward_id         VARCHAR(128) NULL,
  notification_type VARCHAR(64) NOT NULL,
  subject           VARCHAR(255) NOT NULL,
  body_html         LONGTEXT NOT NULL,
  status            VARCHAR(32) NOT NULL DEFAULT 'pending',
  retry_count       INT NOT NULL DEFAULT 0,
  error_message     TEXT NULL,
  dedupe_key        VARCHAR(191) NOT NULL,
  sent_at           VARCHAR(64) NULL,
  created_at        VARCHAR(64) NOT NULL,
  updated_at        VARCHAR(64) NOT NULL,
  UNIQUE KEY uq_el_nq_dedupe (dedupe_key),
  INDEX idx_el_nq_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Pre-seed Configurable Reward Items (All 5 Categories)
INSERT IGNORE INTO elearning_reward_catalog (id, category_key, category_label, name, description, icon_key, age_groups_json, bonus_points, is_active, sort_order, created_at, updated_at) VALUES
('rw_star_1', 'stars', 'Stars & Achievement Symbols', 'Single Star', 'Great start and positive effort!', 'star', '["early_childhood","primary","middle","high_school","adult"]', 5, 1, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_star_2', 'stars', 'Stars & Achievement Symbols', 'Two Stars', 'Consistent progress and good focus!', 'stars_2', '["early_childhood","primary","middle","high_school","adult"]', 10, 1, 2, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_star_3', 'stars', 'Stars & Achievement Symbols', 'Three Stars', 'Outstanding dedication across tasks!', 'stars_3', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 3, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_star_gold', 'stars', 'Stars & Achievement Symbols', 'Golden Star', 'Shining bright with accuracy and care!', 'golden_star', '["early_childhood","primary","middle","high_school","adult"]', 20, 1, 4, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_star_shine', 'stars', 'Stars & Achievement Symbols', 'Shining Star', 'Illuminating your learning journey!', 'shining_star', '["early_childhood","primary","middle","high_school","adult"]', 20, 1, 5, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_star_super', 'stars', 'Stars & Achievement Symbols', 'Superstar', 'Exceptional effort and achievement!', 'superstar', '["early_childhood","primary","middle","high_school","adult"]', 30, 1, 6, UTC_TIMESTAMP(), UTC_TIMESTAMP()),

('rw_medal_gold', 'medals', 'Medals & Trophies', 'Gold Medal', 'Top-tier mastery and excellence!', 'gold_medal', '["early_childhood","primary","middle","high_school","adult"]', 30, 1, 10, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_medal_silver', 'medals', 'Medals & Trophies', 'Silver Medal', 'Strong achievement and perseverance!', 'silver_medal', '["early_childhood","primary","middle","high_school","adult"]', 20, 1, 11, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_medal_bronze', 'medals', 'Medals & Trophies', 'Bronze Medal', 'Solid accomplishment and steady growth!', 'bronze_medal', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 12, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_medal_excel', 'medals', 'Medals & Trophies', 'Excellence Medal', 'Recognized for quality and precision!', 'excellence_medal', '["primary","middle","high_school","adult"]', 25, 1, 13, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_medal_effort', 'medals', 'Medals & Trophies', 'Best Effort Medal', 'Honouring hard work and determination!', 'effort_medal', '["early_childhood","primary","middle","high_school","adult"]', 25, 1, 14, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_trophy_champ', 'medals', 'Medals & Trophies', 'Learning Champion Trophy', 'Champion of curiosity and growth!', 'champion_trophy', '["early_childhood","primary","middle","high_school","adult"]', 40, 1, 15, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_trophy_out', 'medals', 'Medals & Trophies', 'Outstanding Achievement Trophy', 'Remarkable milestone achievement!', 'outstanding_trophy', '["primary","middle","high_school","adult"]', 50, 1, 16, UTC_TIMESTAMP(), UTC_TIMESTAMP()),

('rw_flw_single', 'flowers', 'Flowers & Appreciation', 'Single Flower', 'A warm thank-you for your effort!', 'flower', '["early_childhood","primary","middle"]', 5, 1, 20, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_flw_bouquet', 'flowers', 'Flowers & Appreciation', 'Beautiful Bouquet', 'Celebrating your wonderful progress!', 'bouquet', '["early_childhood","primary","middle","high_school"]', 15, 1, 21, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_flw_rose', 'flowers', 'Flowers & Appreciation', 'Rose', 'Appreciating your kindness and care!', 'rose', '["early_childhood","primary","middle","high_school"]', 10, 1, 22, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_flw_sun', 'flowers', 'Flowers & Appreciation', 'Sunflower', 'Bright positivity every single day!', 'sunflower', '["early_childhood","primary","middle"]', 10, 1, 23, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_flw_rainbow', 'flowers', 'Flowers & Appreciation', 'Rainbow Flower', 'Creative and colourful thinking!', 'rainbow_flower', '["early_childhood","primary"]', 15, 1, 24, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_flw_special', 'flowers', 'Flowers & Appreciation', 'Special Appreciation Bouquet', 'Heartfelt appreciation for your dedication!', 'special_bouquet', '["early_childhood","primary","middle","high_school","adult"]', 20, 1, 25, UTC_TIMESTAMP(), UTC_TIMESTAMP()),

('rw_gift_teddy', 'gifts', 'Friendly & Cute Virtual Gifts', 'Teddy Bear', 'A cheerful study buddy!', 'teddy', '["early_childhood","primary"]', 10, 1, 30, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_panda', 'gifts', 'Friendly & Cute Virtual Gifts', 'Cute Panda', 'Calm and focused learning!', 'panda', '["early_childhood","primary"]', 10, 1, 31, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_smile', 'gifts', 'Friendly & Cute Virtual Gifts', 'Smiling Emoji', 'Keep smiling and learning!', 'smile', '["early_childhood","primary","middle"]', 5, 1, 32, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_heart', 'gifts', 'Friendly & Cute Virtual Gifts', 'Heart', 'Warm encouragement and support!', 'heart', '["early_childhood","primary","middle"]', 10, 1, 33, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_butterfly', 'gifts', 'Friendly & Cute Virtual Gifts', 'Butterfly', 'Transforming effort into growth!', 'butterfly', '["early_childhood","primary"]', 10, 1, 34, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_rainbow', 'gifts', 'Friendly & Cute Virtual Gifts', 'Rainbow', 'Bright progress after every challenge!', 'rainbow', '["early_childhood","primary"]', 10, 1, 35, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_cake', 'gifts', 'Friendly & Cute Virtual Gifts', 'Birthday Cake', 'A sweet celebration of your milestone!', 'cake', '["early_childhood","primary","middle"]', 15, 1, 36, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_wand', 'gifts', 'Friendly & Cute Virtual Gifts', 'Magic Wand', 'Turning curiosity into discovery!', 'wand', '["early_childhood","primary"]', 10, 1, 37, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_crown', 'gifts', 'Friendly & Cute Virtual Gifts', 'Crown', 'Royalty of hard work and focus!', 'crown', '["early_childhood","primary","middle"]', 20, 1, 38, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_rocket', 'gifts', 'Friendly & Cute Virtual Gifts', 'Rocket', 'Launching to the next level!', 'rocket', '["early_childhood","primary","middle","high_school"]', 15, 1, 39, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_gift_box', 'gifts', 'Friendly & Cute Virtual Gifts', 'Gift Box', 'A special surprise appreciation gift!', 'gift_box', '["early_childhood","primary","middle","high_school"]', 15, 1, 40, UTC_TIMESTAMP(), UTC_TIMESTAMP()),

('rw_bdg_reading', 'badges', 'Educational & Motivational Badges', 'Reading Champion', 'Dedicated reading & comprehension!', 'book', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 50, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_math', 'badges', 'Educational & Motivational Badges', 'Mathematics Star', 'Strong mathematical reasoning!', 'math', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 51, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_science', 'badges', 'Educational & Motivational Badges', 'Science Explorer', 'Curious scientific inquiry!', 'science', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 52, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_creative', 'badges', 'Educational & Motivational Badges', 'Creative Thinker', 'Original and imaginative ideas!', 'creative', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 53, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_solver', 'badges', 'Educational & Motivational Badges', 'Problem Solver', 'Analytical thinking under challenge!', 'solver', '["early_childhood","primary","middle","high_school","adult"]', 20, 1, 54, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_handwriting', 'badges', 'Educational & Motivational Badges', 'Excellent Handwriting', 'Neat, legible, careful presentation!', 'pen', '["early_childhood","primary","middle"]', 15, 1, 55, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_writer', 'badges', 'Educational & Motivational Badges', 'Best Story Writer', 'Expressive storytelling & structure!', 'story', '["early_childhood","primary","middle","high_school"]', 20, 1, 56, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_consistency', 'badges', 'Educational & Motivational Badges', 'Consistency Champion', 'Steady daily learning habits!', 'consistency', '["early_childhood","primary","middle","high_school","adult"]', 20, 1, 57, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_homework', 'badges', 'Educational & Motivational Badges', 'Homework Hero', 'On-time and thorough task completion!', 'homework', '["early_childhood","primary","middle","high_school"]', 15, 1, 58, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_improved', 'badges', 'Educational & Motivational Badges', 'Most Improved Student', 'Remarkable growth from previous attempts!', 'improved', '["early_childhood","primary","middle","high_school","adult"]', 25, 1, 59, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_attendance', 'badges', 'Educational & Motivational Badges', 'Excellent Attendance', 'Reliable presence and engagement!', 'attendance', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 60, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_attitude', 'badges', 'Educational & Motivational Badges', 'Positive Attitude', 'Respectful, cheerful, and encouraging!', 'attitude', '["early_childhood","primary","middle","high_school","adult"]', 15, 1, 61, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_nevergiveup', 'badges', 'Educational & Motivational Badges', 'Never Give Up', 'Resilience and determination!', 'resilience', '["early_childhood","primary","middle","high_school","adult"]', 25, 1, 62, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
('rw_bdg_superlearner', 'badges', 'Educational & Motivational Badges', 'Super Learner', 'All-around curiosity and excellence!', 'super_learner', '["early_childhood","primary","middle","high_school","adult"]', 30, 1, 63, UTC_TIMESTAMP(), UTC_TIMESTAMP());

-- 6. Initial Admin-Configurable Evaluation Criteria, Grading & Email Templates
INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'evaluation_criteria_config',
  '{"criteria":["Understanding of concepts","Problem-solving ability","Creativity and innovation","Critical thinking","Communication skills","Reading and writing skills","Practical application","Participation and engagement","Independent learning","Consistency and discipline","Completion of assigned tasks","Improvement compared with previous performance"],"ratingScale":["Excellent","Very Good","Good","Satisfactory","Needs Improvement","Not Applicable"],"gradingBands":[{"minPct":90,"grade":"A+","label":"Outstanding"},{"minPct":80,"grade":"A","label":"Excellent"},{"minPct":70,"grade":"B","label":"Very Good"},{"minPct":60,"grade":"C","label":"Good"},{"minPct":50,"grade":"D","label":"Satisfactory"},{"minPct":0,"grade":"E","label":"Needs Improvement"}],"motivationalMessages":["I am proud of your hard work!","You are improving every day!","Your dedication makes us proud!","Never stop learning and believing in yourself!","Excellent effort! Keep moving forward!"]}',
  'evaluation',
  'Configurable evaluation criteria, rating scales, grading bands & motivational messages',
  UTC_TIMESTAMP(),
  'system'
);

INSERT IGNORE INTO app_configurations (`key`, value, category, description, updated_at, updated_by)
VALUES (
  'evaluation_email_templates',
  '{"evaluation_student":{"subject":"Evaluation Published: {{ASSESSMENT_TITLE}} ({{SUBJECT_NAME}})","body":"<p>Dear <strong>{{STUDENT_NAME}}</strong>,</p><p>Your evaluation for <strong>{{ASSESSMENT_TITLE}}</strong> ({{SUBJECT_NAME}}) was published on {{PUBLICATION_DATE}} by {{TEACHER_NAME}}.</p><p><strong>Score:</strong> {{OBTAINED_MARKS}} / {{TOTAL_MARKS}} ({{PERCENTAGE}}% · Grade {{GRADE}})</p><p><strong>Feedback:</strong> {{FEEDBACK_SUMMARY}}</p><p><strong>Appreciation &amp; Rewards:</strong> {{REWARD_ITEMS}}</p><p><em>{{APPRECIATION_MESSAGE}}</em></p><p><a href=\\"{{APPLICATION_URL}}\\">Open Full Evaluation &amp; Appreciation Gallery</a></p>"},"evaluation_parent":{"subject":"Parent Update: {{STUDENT_NAME}} Evaluation Published ({{ASSESSMENT_TITLE}})","body":"<p>Dear <strong>{{PARENT_NAME}}</strong>,</p><p>{{TEACHER_NAME}} published an evaluation for <strong>{{STUDENT_NAME}}</strong> on {{PUBLICATION_DATE}} for <strong>{{ASSESSMENT_TITLE}}</strong> ({{SUBJECT_NAME}}).</p><p><strong>Score:</strong> {{OBTAINED_MARKS}} / {{TOTAL_MARKS}} ({{PERCENTAGE}}% · Grade {{GRADE}})</p><p><strong>Summary:</strong> {{FEEDBACK_SUMMARY}}</p><p><strong>Rewards Awarded:</strong> {{REWARD_ITEMS}}</p><p><a href=\\"{{APPLICATION_URL}}\\">View in Parent Portal</a></p>"},"achievement_appreciation":{"subject":"Congratulations {{STUDENT_NAME}}! New Achievement & Appreciation","body":"<p>Dear <strong>{{STUDENT_NAME}}</strong>,</p><p>{{TEACHER_NAME}} awarded you: <strong>{{REWARD_ITEMS}}</strong></p><p><em>{{APPRECIATION_MESSAGE}}</em></p><p><a href=\\"{{APPLICATION_URL}}\\">View My Achievements &amp; Appreciation</a></p>"},"surprise_gift":{"subject":"Surprise Appreciation Gift for {{STUDENT_NAME}}!","body":"<p>Dear <strong>{{STUDENT_NAME}}</strong>,</p><p>{{TEACHER_NAME}} sent you a surprise appreciation gift: <strong>{{REWARD_ITEMS}}</strong></p><p><em>{{APPRECIATION_MESSAGE}}</em></p><p><a href=\\"{{APPLICATION_URL}}\\">Open My Appreciation Gallery</a></p>"}}',
  'email_templates',
  'Configurable email templates for evaluation publication and student appreciation',
  UTC_TIMESTAMP(),
  'system'
);
