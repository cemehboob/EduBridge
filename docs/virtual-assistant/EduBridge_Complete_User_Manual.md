# EduBridge Complete User Manual

> **Document Version:** 1.0.0  
> **Last Verified Against Codebase:** 2026-12-07  
> **Applicable Roles:** Student, Parent, Teacher, Admin  

---

## Part 1: Student Guide

### 1.1 Signing In & Dashboard
1. Open EduBridge and click **Sign In** in the top navigation bar.
2. Enter your username or email address and password, then click **Verify Credentials & Sign In**.
3. You land on the **Learning App** (`Activity Board & History`), showing your latest 5 assigned eLearning tasks, XP, streak, and recent activity. (If a Parent or Teacher has locked your Student Portal, you will land directly in your permitted view.)

### 1.2 Starting a Practice Test or Mock Test
1. In the Learning App top menu, click **Exam Prep (IELTS/PTE)** (or **Junior Practice Tests** in Kids Mode).
2. Choose a subject practice test or timed mock test and click **Start Test**.
3. Submit your answers to view immediate scores, explanations, and saved attempt history.

### 1.3 Using the AI Question Solver & AI STEM Tutor (AI Mentor Bridge)
1. Click **AI Question Solver** for step-by-step STEM/academic solutions via Keyboard Editor, Digital Pen Canvas, Voice Input, or Camera/Image OCR.
2. Click **AI Mentor Bridge** to start an interactive Socratic tutoring session.
3. Check the **AI Usage Quota** banner at the top of the screen to see your remaining daily credits.

### 1.4 Checking AI Token/Credit Balance & Earning Additional AI Credits
1. Open any AI-enabled module (e.g., **AI Question Solver** or **AI Mentor Bridge**).
2. The **AI Usage Quota** banner displays your remaining credits (`Allocated`, `Used`, and `Earned`).
3. Click **Earn AI Credits** to open the **AI Quota Recovery** modal.
4. Review the Admin-assigned published learning task, passing percentage, attempt limit, and recovery policy, then click **Start Assessment**.
5. Pass the assessment at or above the required passing score to unlock bonus AI credits automatically.

### 1.5 Joining an eLearning Class & Completing Assigned Tasks
1. Click **eLearning** in the top header.
2. Enter your Teacher's or Parent's **Join Code** to join a classroom group (some groups require approval).
3. Under **My Assigned Tasks**, click **Start Task**.
4. **Important Timer Rule:** Once started, the server-authoritative countdown timer runs continuously—even if you switch tabs, minimize the browser, or refresh the page. Excessive window switches may trigger warnings or automatic submission based on task security rules.

### 1.6 Viewing Achievements, Rewards & Career Portfolio
- Click **Badges & Honors** to track unlocked badges and streak milestones.
- Click **Career & Portfolio** to upload an existing CV (PDF, DOCX, DOC, RTF, TXT, JSON), parse it into Skills/Experience/Education, and export in regional ATS formats (UK, Europass, US, Canada, Gulf, Modern Tech).

---

## Part 2: Parent Guide

### 2.1 Accessing the Parent Portal
1. After signing in, you land on the **Learning App**.
2. Click **Parent Portal** in the top header to switch to parent oversight tools.

### 2.2 Linking a Child & Managing Student Portal Lock
1. In **Parent Portal**, use **Link Student** and complete the OTP verification sent to the student's account.
2. Once linked, you can toggle **Lock / Unlock Student Portal** to restrict or allow full Learning App access for your linked child.

### 2.3 Monitoring Progress, Results & eLearning Tasks
1. In **Parent Portal**, view linked children's XP, streaks, assessment results, and learning activity timelines.
2. Click **eLearning** to create assessments, assign tasks to your linked child, review submissions, award appreciation gifts, or extend task deadlines.
3. **Deadline Rule:** Extended deadlines must be equal to or later than the task's original due date.

---

## Part 3: Teacher Guide

### 3.1 Accessing Teacher Studio & eLearning
1. After signing in, click **Teacher Studio** in the top header for classroom curriculum management, or click **eLearning** for groups, assessments, and grading.

### 3.2 Creating an Assessment (Smart Assessment Builder)
1. Open **eLearning** → **Smart Assessment Builder** (or **Assessments**).
2. Enter assessment metadata (Title, Subject, Difficulty, Passing %, Additional Grace Time %).
3. Add questions using any of four methods:
   - **Manual Entry** (MCQ, True/False, Fill-in-the-Blank, Short Answer).
   - **Generate Questions from Text** (zero-AI local extraction from pasted paragraphs or textbook passages).
   - **Free AI Paragraph / Question Generation** (uses free Admin-configured models within daily limits).
   - **Import from Excel / CSV** or **Upload Document + OCR**.
4. Click **Save Draft** (drafts show creation date and status and can be edited later) or **Validate, Approve & Save Assessment**.

### 3.3 Creating an eLearning Class, Assigning Tasks & Evaluating Submissions
1. In **eLearning → Groups**, click **Create Group** to generate a shareable class Join Code.
2. Under **My Assessments**, click **Assign as Task**, choose the target group or students, set the due date and window-switch monitoring rules, and publish.
3. Under **Manage Tasks, Deadlines & Submissions**, click **Review Submissions** to grade question-by-question, preview feedback, publish results, or send surprise appreciation rewards.

---

## Part 4: Admin Guide

### 4.1 Accessing Admin Cluster
1. Sign in with an Administrator account and click **Admin Cluster** in the top header.

### 4.2 Core Admin Tabs
- **Users & RBAC:** Create, edit, verify email, initiate password reset, or deactivate users. Inactive users are automatically hidden across the entire platform.
- **Feature Flags & Cohorts:** Toggle platform capabilities and govern age-cohort modules.
- **Jobs (00:00) & Vocab Vault:** Monitor nightly mock test, practice test, and vocabulary generation schedulers.
- **AI Models & Quota Recovery:** Manage self-hosted/free AI providers, daily AI limits, and **AI Quota Recovery Management** (policy periods, max awards per task/period, Monitoring, Authorize Repeat, Quota Ledger, and Audit Logs).
- **Telemetry & Audit Logs:** Inspect system health, memory telemetry, and security audit trails.
- **Virtual Assistant:** Configure **Bridgie** (name, welcome message, owl mascot avatar, visibility, rating style), manage the **Free Multi-Model Failover Chain**, scan/re-index the **RAG Knowledge Base**, review **Unanswered Questions**, analyze **Feedback & Application Effectiveness**, and inspect **Audit History**.
