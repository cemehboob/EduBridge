# EduBridge GAP-05: Multi-Child Family Learning Dashboard & Shared Challenges Guide

## 1. Overview
**GAP-05** enhances the existing EduBridge Parent Portal (`src/components/parent/ParentPortal.tsx`) with a unified **Multi-Child Family Learning Dashboard** (`src/components/parent/FamilyLearningDashboard.tsx`) backed by `server/familyLearningService.ts`.

## 2. Capabilities
- **All Children Overview**: Displays individual summary cards for every child linked to the authenticated parent (`DbStorage.getLinkedStudentsForGuardian()`), showing age cohort, grade, individual XP, active streak, activities, and average score.
- **Instant Child Profile Switching**: Switch between children or view the aggregated family summary without logging out.
- **Age-Aware Side-by-Side Comparison**: Compare learning activity, active days, assessments, and mastery across `This Week`, `This Month`, or `Last 3 Months` without competitive ranking.
- **Cooperative Family Challenges & Separate Family XP**: Parents create shared quests (`family_challenges`, `family_challenge_participants`, `family_challenge_contributions`, `family_achievements`). Family XP is tracked separately from individual student XP, with idempotency keys preventing duplicate awards.
- **Server-Side Authorization & IDOR Protection**: All `/api/family/*` endpoints verify authenticated parent ownership of linked children and family challenges.

## 3. Database Migration & Rollback
- MySQL: `database/edubridge_gap05_family_dashboard_mysql.sql`
- PostgreSQL: `database/edubridge_gap05_family_dashboard_postgres.sql`
- Rollback: `database/edubridge_gap05_family_dashboard_rollback.sql`
