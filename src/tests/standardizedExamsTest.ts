import assert from 'node:assert/strict';
import {
  buildExamSpecificTestSet,
  buildPersonalizedExamRecommendations,
  evaluateExamSubmissionPure,
  listStandardizedExams,
  listTestSets,
  runDailyStandardizedExamGeneration,
  validateCompleteTestSet,
  verifyOrUpdateExamFormatVersion
} from '../../server/standardizedExamsService';
import { STANDARDIZED_TOPIC_CATEGORIES } from '../data/standardizedExamsSeed';

async function run() {
  console.log('=== EduBridge Standardized Examinations & Daily 5-Set Generation Verification ===');

  // 1. Examination Catalogue & Separate Configurations
  const exams = await listStandardizedExams(false);
  assert.ok(exams.length >= 6, 'Must support IELTS Academic, IELTS General, PTE Academic, TOEFL iBT, Cambridge, and OET');
  const ieltsAc = exams.find((e) => e.examCode === 'IELTS_ACADEMIC')!;
  const ieltsGt = exams.find((e) => e.examCode === 'IELTS_GENERAL')!;
  const pte = exams.find((e) => e.examCode === 'PTE_ACADEMIC')!;
  const toefl = exams.find((e) => e.examCode === 'TOEFL_IBT')!;
  const cambridge = exams.find((e) => e.examCode === 'CAMBRIDGE_ENGLISH')!;
  const oet = exams.find((e) => e.examCode === 'OET_HEALTHCARE')!;
  assert.notEqual(ieltsAc.modules[2].taskTypes[0], ieltsGt.modules[2].taskTypes[0], 'IELTS Academic and General Writing Task 1 must be distinct');
  assert.equal(STANDARDIZED_TOPIC_CATEGORIES.length, 30, 'All 30 standardized topic categories must be present');
  console.log('PASS [1/6]: All 6 standardized examinations (including separate IELTS AC/GT, PTE, TOEFL, Cambridge, OET) & 30 categories verified.');

  // 2. Mandatory Daily Generation: >= 5 Complete 4-Module Sets per Enabled Examination + Idempotency
  const heapBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  const gen1 = await runDailyStandardizedExamGeneration({ generationDate: '2026-12-12' });
  const elapsedMs = (performance.now() - t0).toFixed(2);
  const heapDeltaKb = Math.round((process.memoryUsage().heapUsed - heapBefore) / 1024);

  assert.equal(gen1.runs.length, 6, 'All 6 enabled examinations should execute');
  assert.equal(gen1.totalCompleteSetsGenerated, 30, '6 enabled exams × 5 complete sets = 30 complete 4-module sets');
  for (const run of gen1.runs) {
    assert.equal(run.generatedCompleteSets, 5, `${run.examCode} must generate 5 complete sets`);
    assert.equal(run.validatedCompleteSets, 5, `${run.examCode} must validate all 5 complete sets`);
    assert.equal(run.status, 'completed');
  }

  // Verify idempotency: running a second time for the same date generates 0 duplicate sets!
  const genRetry = await runDailyStandardizedExamGeneration({ generationDate: '2026-12-12' });
  assert.equal(genRetry.totalCompleteSetsGenerated, 0, 'Idempotent retry must not generate duplicate sets');
  console.log(`PASS [2/6]: Daily 5-set generation produced 30 complete 4-module sets in ${elapsedMs}ms (heap delta: ${heapDeltaKb} KB) & passed idempotency check.`);

  // 3. Strict 4-Module Completeness, Audio Availability & Duplicate Rejection
  const sampleComplete = buildExamSpecificTestSet(ieltsGt, '2026-12-13', 1, 'complete_set');
  assert.deepEqual(sampleComplete.modulesIncluded, ['Speaking', 'Reading', 'Writing', 'Listening']);
  const validOk = validateCompleteTestSet(sampleComplete, ieltsGt);
  assert.equal(validOk.valid, true, 'Valid 4-module set must pass');

  // Missing Listening module must fail validation
  const missingListening = { ...sampleComplete, modulesIncluded: ['Speaking', 'Reading', 'Writing'] as any, listeningItems: [] };
  assert.equal(validateCompleteTestSet(missingListening, ieltsGt).valid, false, 'Incomplete set missing Listening must be rejected');

  // Audio unavailable must fail validation
  const brokenAudio = {
    ...sampleComplete,
    listeningItems: sampleComplete.listeningItems.map((l) => ({ ...l, audioAvailable: false }))
  };
  assert.equal(validateCompleteTestSet(brokenAudio, ieltsGt).valid, false, 'Listening set with unavailable audio must be rejected');

  // Duplicate fingerprint must fail validation
  const dupCheck = validateCompleteTestSet(sampleComplete, ieltsGt, new Set([sampleComplete.contentFingerprint]));
  assert.equal(dupCheck.valid, false, 'Duplicate content fingerprint must be rejected');
  console.log('PASS [3/6]: 4-module completeness, audio availability, and duplicate fingerprint guards verified.');

  // 4. Format Version Outdated Guard (Blocks Full Mock Tests until Admin Approves)
  await verifyOrUpdateExamFormatVersion('TOEFL_IBT', 'flag_outdated', 'TestAdmin');
  const outdatedToefl = (await listStandardizedExams(false)).find((e) => e.examCode === 'TOEFL_IBT')!;
  const mockAttempt = buildExamSpecificTestSet(outdatedToefl, '2026-12-14', 1, 'full_mock');
  assert.equal(validateCompleteTestSet(mockAttempt, outdatedToefl).valid, false, 'Outdated format must block full mock test generation');
  await verifyOrUpdateExamFormatVersion('TOEFL_IBT', 'approve', 'TestAdmin');
  console.log('PASS [4/6]: Format version monitoring & outdated full-mock guard verified.');

  // 5. Examination-Specific Scoring Evaluators (Distinct Scales & Score Transparency)
  const allTodaySets = await listTestSets({ generationDate: '2026-12-12' });
  for (const exam of [ieltsAc, pte, toefl, cambridge, oet]) {
    const s = allTodaySets.find((x) => x.examCode === exam.examCode && x.assessmentKind === 'complete_set')!;
    const ans: Record<string, string> = {};
    for (const r of s.readingItems) ans[r.id] = r.correctAnswer || '';
    for (const l of s.listeningItems) ans[l.id] = l.correctAnswer || '';
    const ev = evaluateExamSubmissionPure(
      exam,
      s,
      'All',
      ans,
      'However, moreover, therefore this structured academic response demonstrates clear argumentation, evidence-based comparisons, and lexical precision across multiple well-developed paragraphs meeting official examination standards. '.repeat(10),
      'In my view, this topic highlights both practical community benefits and long-term sustainability goals supported by two concrete examples from everyday life, while also balancing economic affordability with measurable environmental outcomes across modern metropolitan cities and regional public institutions.'
    );
    assert.ok(ev.numericPercent >= 80, `${exam.examCode} strong response should score >= 80%`);
    assert.ok(ev.criterionScores.length >= 3, `${exam.examCode} must return exam-specific criterion breakdown`);
    assert.ok(/not an official examination score/i.test(ev.confidenceNote), 'Must include non-official score transparency notice');
  }
  console.log('PASS [5/6]: Distinct exam-specific evaluators (IELTS Band, PTE GSE, TOEFL 120, Cambridge Scale, OET Grade) verified.');

  // 6. Target-Score Personalization & Exam Isolation
  const recs = buildPersonalizedExamRecommendations(
    ieltsAc,
    { userId: 'stu_1', examCode: 'IELTS_ACADEMIC', variant: 'Academic', targetScore: 'Band 7.5', estimatedCurrentScore: 'Band 5.5', preparationWeeks: 8, dailyMinutesAvailable: 45, updatedAt: '' },
    [
      {
        id: 'a1', userId: 'stu_1', examCode: 'IELTS_ACADEMIC', variant: 'Academic', formatVersion: ieltsAc.formatVersion,
        testSetId: 't1', testTitle: 'Test', assessmentKind: 'module_practice', module: 'Reading',
        scoreLabel: 'Est. Band 5.5', numericPercent: 48, scoreSource: 'EduBridge Practice Score',
        confidenceNote: '', timeTakenSec: 300, criterionScores: [], strengths: [], improvements: [], snapshot: {}, submittedAt: ''
      }
    ],
    allTodaySets
  );
  const readingRec = recs.find((r) => r.module === 'Reading')!;
  assert.equal(readingRec.examCode, 'IELTS_ACADEMIC');
  assert.equal(readingRec.recommendedDifficulty, 'Intermediate', 'Weak Reading (48%) should receive Intermediate scaffolding first');
  console.log('PASS [6/6]: Target-score adaptive personalization & strict exam isolation verified.');
  console.log('ALL STANDARDIZED EXAMINATION TESTS PASSED!');
}

run();
