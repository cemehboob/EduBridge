-- ============================================================================
-- EduBridge Play & Learn Studio – Safe Rollback Script
-- Removes only the new Universal Discovery tables without touching existing
-- pl_games, pl_content_bank, pl_game_sessions, or student XP/history.
-- ============================================================================

DROP TABLE IF EXISTS pl_teacher_challenges;
DROP TABLE IF EXISTS pl_user_recommendations;
DROP TABLE IF EXISTS pl_user_favourites;
