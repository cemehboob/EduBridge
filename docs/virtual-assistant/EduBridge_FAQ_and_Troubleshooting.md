# EduBridge FAQ and Troubleshooting Guide

> **Document Version:** 1.0.0  
> **Last Verified Against Codebase:** 2026-12-07  
> **Applicable Roles:** Public, Student, Parent, Teacher, Admin  

---

## 1. Login, Password & Account Issues

### Q: I cannot sign in with my username or email.
- **Cause:** Incorrect password, unverified email, or an Inactive account status.
- **Solution:**
  1. Click **Sign In** and verify there are no trailing spaces in your email/username.
  2. Click **Forgot Password?** to request an OTP reset code.
  3. If your account is marked **Inactive**, contact your Administrator to reactivate it (inactive accounts and their tasks are hidden across EduBridge).

### Q: Why did I land on the Learning App instead of Parent Portal or Teacher Studio?
- **Behavior:** By design, all authenticated users land on the **Learning App** portal upon login. Use the top navigation bar to switch to **Parent Portal**, **Teacher Studio**, **Admin Cluster**, or **eLearning**. Only Students whose Student Portal is locked by a Parent/Teacher are redirected to their restricted view.

---

## 2. Assessment Timer, Window-Switch & Submission Issues

### Q: My assessment timer kept running when I switched tabs or minimized my browser.
- **Behavior:** This is intentional. EduBridge uses a **server-authoritative timer** (`startedAt` + `durationSeconds` + `graceSeconds`) so the timer never pauses when switching tabs, minimizing, or refreshing.
- **Tip:** Stay inside the active assessment tab until you click **Submit**.

### Q: My test auto-submitted after I switched windows.
- **Cause:** The task had **Window-Switch Monitoring** enabled and the maximum allowed switch count was reached.
- **Solution:** Answers are automatically saved before auto-submission. Contact your Teacher or Parent if a technical interruption occurred.

### Q: I cannot extend a task deadline as a Teacher or Parent.
- **Cause:** The selected extended deadline is earlier than the task's original due date.
- **Solution:** Choose a date and time **equal to or later than** the task's due date and provide an extension reason.

---

## 3. AI Quota Exhaustion & AI Feature Errors

### Q: I see "AI Quota Exhausted" or "0 Credits Remaining".
- **Solution:**
  1. Click **Earn AI Credits** on the **AI Usage Quota** banner at the top of any AI-enabled view.
  2. Complete the Admin-assigned published learning task and meet the minimum passing score.
  3. If you see a **Recovery Period Restriction** message with a `Next eligible recovery date (UTC)`, wait until that date or ask your Administrator to use **Authorize Repeat** in **Admin Cluster → AI Models → AI Quota Recovery Management**.

### Q: Bridgie or an AI feature says a free model quota was reached.
- **Behavior:** Bridgie automatically switches to the next available free AI model configured by the Admin. If all external free models are temporarily rate-limited, Bridgie automatically uses its local verified RAG Knowledge Base engine so you still receive accurate guidance.

---

## 4. Question Import, OCR & ATS CV Upload Issues

### Q: My CSV/Excel question import failed validation.
- **Solution:** Download or check the column mapping in **Smart Assessment Builder → Import**, ensure every row has a non-empty question stem and valid correct answer, and re-run **Validate**.

### Q: Uploaded CV in Career & Portfolio did not parse all sections.
- **Solution:** Upload standard text-selectable PDF, DOCX, DOC, RTF, TXT, or JSON files (avoid flattened low-resolution image scans). Click **Upload / Import Profile** and verify extracted Skills, Experience, and Education in the editor before clicking **Save My Portfolio & CV**.

---

## 5. When to Contact the Administrator
Contact your EduBridge Administrator (or submit feedback through Bridgie / the **Feedback** button) when:
- Your account is Inactive or locked and requires reactivation.
- You need an AI quota increase or a repeat recovery exception (**Authorize Repeat**).
- A free AI model API key or local Ollama endpoint needs to be updated in **Admin Cluster → Virtual Assistant → Free AI Models**.
- A feature flag is disabled for your cohort.
