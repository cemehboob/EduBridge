import { DbStorage } from './db';
import {
  generateFivePracticeTestsBatch,
  generatePracticeTestsBatch,
  generateOneHundredWordsBatch
} from '../src/services/scheduleJobService';
import { cohortQuizQuestions } from '../src/data/cohortQuizzesData';
import {
  AGE_COHORT_CONFIGS,
  generateAgeAdaptiveMockTests,
  generateAgeAdaptivePracticeTests
} from '../src/data/ageAdaptiveBank';
import { computeQuestionFingerprint } from '../src/utils/questionDeduplicator';
import { runDailyStandardizedExamGeneration } from './standardizedExamsService';

const runningJobLocks = new Set<string>();

/**
 * EduBridge Centralized Database Job Execution Engine
 * Executes scheduled jobs directly against the Prisma Postgres cloud database,
 * generating authentic mock tests, practice tests, and cohort quizzes,
 * and persisting every newly generated entity into standard_tests, quizzes,
 * and updating scheduled_jobs table with exact run metrics and timestamps.
 */

export async function executeJobOnDatabase(jobId: string, customTimestamp?: string): Promise<{
  success: boolean;
  jobId: string;
  jobName: string;
  itemsGenerated: number;
  mockTestsCount: number;
  practiceTestsCount: number;
  quizzesCount: number;
  duplicatesRejected?: number;
  timestamp: string;
  details: string;
}> {
  const timestamp = customTimestamp || new Date().toISOString().replace('T', ' ').slice(0, 19);

  if (runningJobLocks.has(jobId)) {
    return {
      success: false,
      jobId,
      jobName: 'Scheduled Job',
      itemsGenerated: 0,
      mockTestsCount: 0,
      practiceTestsCount: 0,
      quizzesCount: 0,
      duplicatesRejected: 0,
      timestamp,
      details: `Skipped overlapping execution for ${jobId}: job is already running.`
    };
  }
  runningJobLocks.add(jobId);

  try {
  // Read existing itemsGeneratedCount so we accumulate totals instead of overwriting
  let existingItemsCount = 0;
  try {
    const allJobs = await DbStorage.getScheduledJobs();
    const currentJob = allJobs.find((j) => j.id === jobId);
    if (currentJob && typeof currentJob.itemsGeneratedCount === 'number') {
      existingItemsCount = currentJob.itemsGeneratedCount;
    }
  } catch {}

  // Set job status to running in the database
  await DbStorage.updateScheduledJob(jobId, { status: 'running' });

  let itemsGenerated = 0;
  let mockTestsCount = 0;
  let practiceTestsCount = 0;
  let quizzesCount = 0;
  let duplicatesRejected = 0;
  let jobName = 'Scheduled Job';
  let details = '';

  if (jobId === 'job_exam_midnight_00') {
    jobName = 'Nightly Multi-Exam Mock & Practice Test Generator';
    const existing = await DbStorage.getStandardTests();
    const batchIndex = Math.floor(existing.length / 5) + 1;
    const todayStr = timestamp.slice(0, 10);
    const cohorts: ('early' | 'junior' | 'academy' | 'pro' | 'senior')[] = ['early', 'junior', 'academy', 'pro', 'senior'];
    const examStandards = ['IELTS', 'PTE', 'TOEFL', 'OET', 'DET', 'Cambridge English'];

    // 1. Generate 6 multi-exam mock tests across PTE, TOEFL, OET, DET, Cambridge, IELTS (>= 10 questions each), tagged across age cohorts
    const runNonce = Date.now();
    const newMockTests = generateFivePracticeTestsBatch(batchIndex, timestamp);
    for (let idx = 0; idx < newMockTests.length; idx++) {
      const cohort = cohorts[idx % cohorts.length];
      const cfg = AGE_COHORT_CONFIGS[cohort];
      await DbStorage.saveStandardTest({
        ...newMockTests[idx],
        id: `${newMockTests[idx].id}_${runNonce}`,
        testType: 'mock',
        testStandard: newMockTests[idx].exam || examStandards[idx % examStandards.length],
        dateAdded: todayStr,
        timestamp,
        ageCohort: (newMockTests[idx] as any).ageCohort || cohort,
        minAge: (newMockTests[idx] as any).minAge ?? cfg.minAge,
        maxAge: (newMockTests[idx] as any).maxAge ?? cfg.maxAge
      });
      mockTestsCount++;
    }

    // 2. Generate daily age-banded Mock Tests & Practice Tests across all 5 age cohorts (ages 5-60) and all 6 exam types
    const ageMockPool = generateAgeAdaptiveMockTests();
    const agePracticePool = generateAgeAdaptivePracticeTests();
    const daySeed = Math.floor(Date.now() / 86400000);

    for (let cIdx = 0; cIdx < cohorts.length; cIdx++) {
      const cohort = cohorts[cIdx];
      const cfg = AGE_COHORT_CONFIGS[cohort];
      const targetExam = examStandards[(daySeed + cIdx) % examStandards.length];
      const cohortMocks = ageMockPool.filter((m) => m.ageCohort === cohort && m.exam === targetExam);
      const pickedMock = cohortMocks[(batchIndex + cIdx) % Math.max(1, cohortMocks.length)];
      if (pickedMock) {
        await DbStorage.saveStandardTest({
          ...pickedMock,
          id: `daily_mock_${cohort}_${targetExam.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}_${cIdx}`,
          testType: 'mock',
          testStandard: pickedMock.exam || targetExam,
          title: `${pickedMock.title} (Daily ${todayStr})`,
          dateAdded: todayStr,
          timestamp
        });
        mockTestsCount++;
      }

      const cohortPractices = agePracticePool.filter((p) => p.ageCohort === cohort);
      const pickedPractice = cohortPractices[(daySeed + batchIndex + cIdx) % Math.max(1, cohortPractices.length)];
      if (pickedPractice) {
        await DbStorage.saveStandardTest({
          ...pickedPractice,
          id: `daily_pt_${cohort}_${targetExam.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}_${cIdx}`,
          testType: 'practice',
          testStandard: targetExam,
          category: targetExam === 'IELTS' ? pickedPractice.category : `${targetExam} Practice (${cfg.label})`,
          title: `${targetExam} ${pickedPractice.module} Practice (${cfg.label}) · Daily ${todayStr}`,
          dateAdded: todayStr,
          timestamp
        });
        practiceTestsCount++;
      }
    }

    // 3. Generate authentic multi-exam & all-forms-of-life practice tests (>= 10 questions each), tagged across age cohorts
    const newPracticeTests = generatePracticeTestsBatch(batchIndex, timestamp);
    for (let idx = 0; idx < newPracticeTests.length; idx++) {
      const cohort = cohorts[idx % cohorts.length];
      const cfg = AGE_COHORT_CONFIGS[cohort];
      await DbStorage.saveStandardTest({
        ...newPracticeTests[idx],
        id: `${newPracticeTests[idx].id}_${runNonce}`,
        testType: 'practice',
        testStandard: (newPracticeTests[idx] as any).testStandard || examStandards[idx % examStandards.length],
        dateAdded: todayStr,
        timestamp,
        ageCohort: (newPracticeTests[idx] as any).ageCohort || cohort,
        minAge: (newPracticeTests[idx] as any).minAge ?? cfg.minAge,
        maxAge: (newPracticeTests[idx] as any).maxAge ?? cfg.maxAge
      });
      practiceTestsCount++;
    }

    // 3b. Run Advanced Standardized Examination Daily Generation (≥ 5 Complete 4-Module Sets per enabled exam)
    let sepCompleteCount = 0;
    try {
      const sepResult = await runDailyStandardizedExamGeneration({ generationDate: todayStr });
      sepCompleteCount = sepResult.totalCompleteSetsGenerated;
      practiceTestsCount += sepResult.totalPracticeGenerated;
      quizzesCount += sepResult.totalQuizzesGenerated;
      mockTestsCount += sepCompleteCount;
    } catch (sepErr: any) {
      console.warn('[EduBridge Scheduler] Standardized Exam 5-set daily generation warning:', sepErr?.message || sepErr);
    }

    itemsGenerated = mockTestsCount + practiceTestsCount + quizzesCount;
    details = `Generated ${mockTestsCount} standardized mock/complete sets (${sepCompleteCount} complete 4-module exam sets across all enabled standardized exams), ${practiceTestsCount} practice sets, and ${quizzesCount} daily quizzes.`;

    let scheduledTime = '00:00';
    try {
      const schedCfg = await DbStorage.getConfiguration('daily_job_schedule');
      if (schedCfg?.scheduledTime) scheduledTime = String(schedCfg.scheduledTime);
    } catch {}

    // 4. Update scheduled_jobs table in database (accumulate total items generated)
    await DbStorage.updateScheduledJob(jobId, {
      lastRunTimestamp: `Last run: ${timestamp}`,
      nextRunTimestamp: `Tomorrow ${scheduledTime} UTC`,
      status: 'idle',
      itemsGeneratedCount: existingItemsCount + itemsGenerated
    });

  } else if (jobId === 'job_vocab_expansion_00' || jobId === 'job_vocab_midnight_01') {
    jobName = 'Daily Vocabulary Vault Expansion & Lexicon Quizzes';
    const batchIndex = Math.floor(Date.now() / 86400000);
    const newWords = generateOneHundredWordsBatch(batchIndex, timestamp);

    // Convert scholarly vocabulary words into interactive cohort quiz questions (skip existing normalized duplicates)
    const existingQuizzes = await DbStorage.getQuizzes({ limit: 200 });
    const seenQuizFingerprints = new Set<string>(existingQuizzes.map(q => computeQuestionFingerprint(q)));

    for (const w of newWords) {
      if (quizzesCount >= 15) break;
      const cohort = w.cefrLevel === 'C2' ? 'senior' : w.cefrLevel === 'C1' ? 'pro' : w.cefrLevel === 'B2' ? 'academy' : 'junior';
      const educationLevel = w.cefrLevel === 'C2' ? 'Graduate & Professional' : w.cefrLevel === 'C1' ? 'College & University' : 'High School';
      
      // Pull realistic distractors from other vocabulary words in the batch
      const otherWords = newWords.filter((ow) => ow.word !== w.word && ow.definition !== w.definition);
      const distractorPool = otherWords.map((ow) => ow.definition);
      const chosenDistractors = distractorPool.slice(0, 3);
      if (chosenDistractors.length < 3) {
        chosenDistractors.push(
          `A provisional methodology distinct from ${w.word.toLowerCase()}`,
          `An unverified computational simulation parameter`,
          `A non-standard linguistic deviation`
        );
      }
      
      const rawOptions = [w.definition, ...chosenDistractors.slice(0, 3)];
      // Fisher-Yates option shuffle
      const shuffled = [...rawOptions];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      if (shuffled[0] === w.definition && Math.random() > 0.35 && shuffled.length > 1) {
        const targetIdx = 1 + Math.floor(Math.random() * (shuffled.length - 1));
        [shuffled[0], shuffled[targetIdx]] = [shuffled[targetIdx], shuffled[0]];
      }

      const quizItem = {
        id: `quiz_vocab_${w.id}_${Date.now()}`,
        cohort,
        educationLevel,
        category: w.category,
        word: w.word,
        phonetic: w.phonetic,
        prompt: `Select the precise definition of the academic term "${w.word}" (${w.phonetic}):`,
        options: shuffled,
        correctAnswer: w.definition,
        explanation: `"${w.word}" (${w.partOfSpeech}): ${w.definition} Example: "${w.exampleSentence}"`,
        audioPrompt: `Pronounce and explain the definition of ${w.word}`,
        praise: `Outstanding lexical accuracy! You have mastered the academic meaning of "${w.word}".`,
        metadata: { cefrLevel: w.cefrLevel, generatedAt: timestamp }
      };
      const fp = computeQuestionFingerprint(quizItem);
      if (seenQuizFingerprints.has(fp)) {
        duplicatesRejected++;
        continue;
      }
      seenQuizFingerprints.add(fp);
      await DbStorage.saveQuiz(quizItem);
      quizzesCount++;
    }

    itemsGenerated = newWords.length;
    details = `Curated ${newWords.length} CEFR-graded words and stored ${quizzesCount} unique interactive quizzes (${duplicatesRejected} duplicate candidates skipped).`;

    // Update scheduled_jobs table in database (accumulate total items generated)
    await DbStorage.updateScheduledJob(jobId, {
      lastRunTimestamp: `Last run: ${timestamp}`,
      nextRunTimestamp: 'Tomorrow 00:00 UTC',
      status: 'idle',
      itemsGeneratedCount: existingItemsCount + itemsGenerated
    });

  } else if (jobId === 'job_quiz_generation_00' || jobId === 'job_quiz_midnight_02') {
    jobName = 'Daily Cohort Quiz & Diagnostic Assessment Generator';
    const cohorts: ('early' | 'junior' | 'academy' | 'pro' | 'senior')[] = ['early', 'junior', 'academy', 'pro', 'senior'];
    
    const existingCohortQuizzes = await DbStorage.getQuizzes({ limit: 200 });
    const seenCohortQuizFps = new Set<string>(existingCohortQuizzes.map(q => computeQuestionFingerprint(q)));

    // Select authentic, curriculum-grounded unseen questions across each developmental cohort
    for (const c of cohorts) {
      const cohortPool = cohortQuizQuestions.filter((q) => q.cohort === c);
      let addedForCohort = 0;
      for (const baseQ of cohortPool) {
        if (addedForCohort >= 2) break;
        const fp = computeQuestionFingerprint(baseQ);
        if (seenCohortQuizFps.has(fp)) {
          duplicatesRejected++;
          continue;
        }
        seenCohortQuizFps.add(fp);
        // Randomly shuffle options so the correct answer is not always in the top position
        const shuffled = [...baseQ.options];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        const q = {
          ...baseQ,
          id: `quiz_cohort_${c}_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          options: shuffled,
          metadata: { generatedAt: timestamp }
        };
        await DbStorage.saveQuiz(q);
        quizzesCount++;
        addedForCohort++;
      }
    }

    itemsGenerated = quizzesCount;
    details = `Generated and stored ${quizzesCount} unique cohort curriculum quizzes (${duplicatesRejected} duplicate candidates skipped).`;

    // Update scheduled_jobs table in database (accumulate total items generated)
    await DbStorage.updateScheduledJob(jobId, {
      lastRunTimestamp: `Last run: ${timestamp}`,
      nextRunTimestamp: 'Tomorrow 00:00 UTC',
      status: 'idle',
      itemsGeneratedCount: existingItemsCount + itemsGenerated
    });
  } else {
    // Generic fallback for any other registered job ID
    await DbStorage.updateScheduledJob(jobId, {
      lastRunTimestamp: `Last run: ${timestamp}`,
      status: 'idle'
    });
    details = `Executed scheduled job ${jobId} successfully.`;
  }

  // Persist structured Application / Job Execution Log to database so Admin can monitor every job action
  try {
    const existingLogs = (await DbStorage.getConfiguration('application_job_logs')) || [];
    const logList = Array.isArray(existingLogs) ? existingLogs : [];
    const newEntry = {
      id: `jlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp,
      jobId,
      jobName,
      status: 'SUCCESS',
      itemsGenerated,
      mockTestsCount,
      practiceTestsCount,
      quizzesCount,
      duplicatesRejected,
      details
    };
    await DbStorage.setConfiguration(
      'application_job_logs',
      [newEntry, ...logList].slice(0, 100),
      'scheduler',
      'Application-level log of automated and manual scheduled job executions',
      'scheduler'
    );
    await DbStorage.saveActivity({
      id: `act_job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: 'usr_root_admin',
      userName: 'System Scheduler',
      userRole: 'admin',
      cohort: 'academy',
      type: 'system_job' as any,
      category: 'scheduler',
      title: `${jobName} (+${itemsGenerated} items)`,
      details,
      xpEarned: 0,
      timestamp,
      status: 'completed'
    });
  } catch (logErr: any) {
    console.warn('[Scheduler Application Log Note]:', logErr?.message);
  }

  return {
    success: true,
    jobId,
    jobName,
    itemsGenerated,
    mockTestsCount,
    practiceTestsCount,
    quizzesCount,
    duplicatesRejected,
    timestamp,
    details
  };
  } finally {
    runningJobLocks.delete(jobId);
  }
}

export async function executeAllDatabaseScheduledJobs(): Promise<{
  timestamp: string;
  results: any[];
  totalMockTests: number;
  totalPracticeTests: number;
  totalQuizzes: number;
}> {
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const jobs = await DbStorage.getScheduledJobs();
  const results: any[] = [];
  let totalMockTests = 0;
  let totalPracticeTests = 0;
  let totalQuizzes = 0;

  for (const job of jobs) {
    if (job.enabled !== false) {
      try {
        const res = await executeJobOnDatabase(job.id, timestamp);
        results.push(res);
        totalMockTests += res.mockTestsCount;
        totalPracticeTests += res.practiceTestsCount;
        totalQuizzes += res.quizzesCount;
      } catch (err: any) {
        console.warn(`[Scheduler Error executing ${job.id}]:`, err.message);
      }
    }
  }

  return {
    timestamp,
    results,
    totalMockTests,
    totalPracticeTests,
    totalQuizzes
  };
}
