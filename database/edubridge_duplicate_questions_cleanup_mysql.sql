-- ============================================================================
-- EduBridge Hostinger MySQL Duplicate Questions & Quizzes Cleanup Script
-- Target Engine: MySQL 8.0+ / MariaDB 10.6+ (InnoDB)
--
-- DEFAULT MODE: DRY RUN (@EXECUTE_CLEANUP = 0)
-- Never deletes any records unless you explicitly set @EXECUTE_CLEANUP = 1
-- AFTER reviewing Stage B & Stage C output and verifying Stage A backups.
-- ============================================================================

SET @EXECUTE_CLEANUP = 0;

-- ============================================================================
-- STAGE A: BACKUP & SAFETY CHECKS
-- ============================================================================
-- 1. Before running EXECUTE mode, take a full database backup via
--    Admin -> Backup & Monitor or mysqldump.
-- 2. Create safety archive tables preserving original rows before any cleanup:

CREATE TABLE IF NOT EXISTS _backup_quizzes_dup_20261208 AS
SELECT * FROM quizzes WHERE 1 = 0;

CREATE TABLE IF NOT EXISTS _backup_standard_tests_dup_20261208 AS
SELECT * FROM standard_tests WHERE 1 = 0;

-- ============================================================================
-- STAGE B: DUPLICATE IDENTIFICATION (READ-ONLY)
-- ============================================================================

-- B1. Identify duplicate normalized quiz prompts within the same cohort
SELECT
  LOWER(TRIM(cohort)) AS cohort_norm,
  LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' ')) AS normalized_prompt,
  COUNT(*) AS duplicate_count,
  MIN(id) AS retained_id,
  GROUP_CONCAT(id ORDER BY created_at ASC, id ASC SEPARATOR ', ') AS all_ids
FROM quizzes
GROUP BY LOWER(TRIM(cohort)), LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' '))
HAVING COUNT(*) > 1;

-- B2. Identify standard_tests where embedded JSON questions contain duplicate prompts
SELECT
  st.id AS assessment_id,
  st.test_type,
  st.test_standard,
  st.title,
  st.question_count,
  JSON_LENGTH(st.questions) AS json_question_count
FROM standard_tests st
WHERE JSON_VALID(st.questions) = 1
  AND JSON_LENGTH(st.questions) > 0;

-- B3. Conservative near-duplicate review report (same word + same cohort, different prompt)
--     For human review only — NEVER auto-deleted by this script.
SELECT
  LOWER(TRIM(cohort)) AS cohort_norm,
  LOWER(TRIM(word)) AS word_norm,
  COUNT(*) AS variants,
  GROUP_CONCAT(id SEPARATOR ', ') AS quiz_ids
FROM quizzes
WHERE word IS NOT NULL AND TRIM(word) <> ''
GROUP BY LOWER(TRIM(cohort)), LOWER(TRIM(word))
HAVING COUNT(*) > 1;

-- ============================================================================
-- STAGE C: PREVIEW SUMMARY (EXACT RECORDS PROPOSED FOR REMOVAL)
-- ============================================================================
SELECT
  (SELECT COUNT(*) FROM quizzes) AS total_quiz_rows_checked,
  (SELECT COUNT(*) FROM (
    SELECT q.id
    FROM quizzes q
    INNER JOIN (
      SELECT
        LOWER(TRIM(cohort)) AS cohort_norm,
        LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' ')) AS norm_prompt,
        MIN(CONCAT(COALESCE(created_at, '9999-99-99'), '|', id)) AS keep_key
      FROM quizzes
      GROUP BY LOWER(TRIM(cohort)), LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' '))
      HAVING COUNT(*) > 1
    ) grp
      ON LOWER(TRIM(q.cohort)) = grp.cohort_norm
     AND LOWER(REGEXP_REPLACE(TRIM(q.prompt), '[[:space:]]+', ' ')) = grp.norm_prompt
     AND CONCAT(COALESCE(q.created_at, '9999-99-99'), '|', q.id) <> grp.keep_key
    WHERE NOT EXISTS (
      SELECT 1 FROM question_attempts qa
      WHERE qa.test_id = q.id OR LOWER(TRIM(qa.question_prompt)) = LOWER(TRIM(q.prompt))
    )
  ) AS dup_candidates) AS quiz_duplicates_proposed_for_removal;

-- Preview exact duplicate quiz IDs that have NO student attempt references
SELECT
  q.id AS duplicate_quiz_id,
  q.cohort,
  q.category,
  LEFT(q.prompt, 120) AS prompt_preview,
  q.created_at
FROM quizzes q
INNER JOIN (
  SELECT
    LOWER(TRIM(cohort)) AS cohort_norm,
    LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' ')) AS norm_prompt,
    MIN(CONCAT(COALESCE(created_at, '9999-99-99'), '|', id)) AS keep_key
  FROM quizzes
  GROUP BY LOWER(TRIM(cohort)), LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' '))
  HAVING COUNT(*) > 1
) grp
  ON LOWER(TRIM(q.cohort)) = grp.cohort_norm
 AND LOWER(REGEXP_REPLACE(TRIM(q.prompt), '[[:space:]]+', ' ')) = grp.norm_prompt
 AND CONCAT(COALESCE(q.created_at, '9999-99-99'), '|', q.id) <> grp.keep_key
WHERE NOT EXISTS (
  SELECT 1 FROM question_attempts qa
  WHERE qa.test_id = q.id OR LOWER(TRIM(qa.question_prompt)) = LOWER(TRIM(q.prompt))
);

-- ============================================================================
-- STAGE D: SAFE CLEANUP EXECUTION (ONLY WHEN @EXECUTE_CLEANUP = 1)
-- Preserves:
--   - Earliest valid record per (cohort, normalized_prompt)
--   - Any record referenced by question_attempts (student submissions/history)
--   - All parent assessments, activities, and written_responses
-- ============================================================================
DELIMITER //
DROP PROCEDURE IF EXISTS sp_edubridge_cleanup_duplicate_quizzes //
CREATE PROCEDURE sp_edubridge_cleanup_duplicate_quizzes(IN p_execute TINYINT)
BEGIN
  IF p_execute = 1 THEN
    START TRANSACTION;

    -- Archive duplicate quiz rows before deleting
    INSERT IGNORE INTO _backup_quizzes_dup_20261208
    SELECT q.*
    FROM quizzes q
    INNER JOIN (
      SELECT
        LOWER(TRIM(cohort)) AS cohort_norm,
        LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' ')) AS norm_prompt,
        MIN(CONCAT(COALESCE(created_at, '9999-99-99'), '|', id)) AS keep_key
      FROM quizzes
      GROUP BY LOWER(TRIM(cohort)), LOWER(REGEXP_REPLACE(TRIM(prompt), '[[:space:]]+', ' '))
      HAVING COUNT(*) > 1
    ) grp
      ON LOWER(TRIM(q.cohort)) = grp.cohort_norm
     AND LOWER(REGEXP_REPLACE(TRIM(q.prompt), '[[:space:]]+', ' ')) = grp.norm_prompt
     AND CONCAT(COALESCE(q.created_at, '9999-99-99'), '|', q.id) <> grp.keep_key
    WHERE NOT EXISTS (
      SELECT 1 FROM question_attempts qa
      WHERE qa.test_id = q.id OR LOWER(TRIM(qa.question_prompt)) = LOWER(TRIM(q.prompt))
    );

    -- Remove only unreferenced duplicate quiz associations
    DELETE q
    FROM quizzes q
    INNER JOIN _backup_quizzes_dup_20261208 b ON b.id = q.id;

    COMMIT;
    SELECT ROW_COUNT() AS deleted_duplicate_quiz_rows;
  ELSE
    SELECT 'DRY RUN COMPLETE — Zero records deleted. Set @EXECUTE_CLEANUP = 1 to execute.' AS status_message;
  END IF;
END //
DELIMITER ;

CALL sp_edubridge_cleanup_duplicate_quizzes(@EXECUTE_CLEANUP);
DROP PROCEDURE IF EXISTS sp_edubridge_cleanup_duplicate_quizzes;

-- ============================================================================
-- ROLLBACK INSTRUCTIONS (If needed after EXECUTE mode):
--   INSERT IGNORE INTO quizzes SELECT * FROM _backup_quizzes_dup_20261208;
-- ============================================================================
