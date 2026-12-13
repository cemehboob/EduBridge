/**
 * Automated Acceptance Test Suite for EduBridge Educational Simulation & Zero-Cost Video Generation.
 * Run with: MLC_IN_MEMORY_TEST=1 npx tsx server/lessonSimulationTest.ts
 */

import assert from 'node:assert/strict';
import {
  composeAndSaveLesson,
  generatePracticeQuestionsForLesson,
  getUserLanguagePreferences,
  updateUserLanguagePreferences,
  SEED_MLC_LANGUAGES
} from './multilingualLessonService';
import {
  generateSimulationFromSavedLesson,
  listSimulationsForLesson,
  recordSimulationVideoOutput,
  getSimulationSettings,
  updateSimulationSettings,
  getSimulationMonitoringSummary
} from './lessonSimulationService';

async function runTests() {
  let passed = 0;
  const userId = 'student_sim_test_1';

  // TEST 1: Mathematics — Pythagoras' Theorem
  {
    const { lesson } = await composeAndSaveLesson({
      userId,
      userRole: 'student',
      ageCohort: 'junior',
      learningMode: 'ai_generated',
      subject: 'Mathematics',
      topic: "Pythagoras' Theorem",
      sourceLanguage: 'en',
      learningLanguage: 'en',
      difficulty: 'Intermediate'
    });
    assert.equal(
      lesson.activeVersion?.content.practiceQuestions.length,
      0,
      'Initial lesson generation must stop at Lesson Summary with 0 practice questions until requested'
    );
    const pqResult = await generatePracticeQuestionsForLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      languageCode: 'en'
    });
    assert.ok(pqResult.practiceQuestions.length >= 3, 'On-demand practice questions must generate unique questions');
    const sim = await generateSimulationFromSavedLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      language: 'en'
    });
    assert.equal(sim.sourceLessonId, lesson.id);
    assert.equal(sim.visualType, 'math_pythagoras');
    assert.ok(sim.scenes.length >= 3, 'Expected at least 3 Pythagoras scenes');
    assert.ok(sim.checkpoints.length >= 3, 'Expected at least 3 checkpoint questions');
    const allVars = sim.scenes.flatMap((s) => s.interactiveVariables);
    assert.ok(allVars.some((v) => v.key === 'sideA'), 'Expected sideA interactive slider');
    assert.ok(allVars.some((v) => v.key === 'sideB'), 'Expected sideB interactive slider');
    console.log('✅ Test 1 PASS: Mathematics (Pythagoras Theorem) interactive simulation generated & persisted.');
    passed += 1;
  }

  // TEST 2: Science — Water Cycle
  {
    const { lesson } = await composeAndSaveLesson({
      userId,
      userRole: 'student',
      ageCohort: 'junior',
      learningMode: 'ai_generated',
      subject: 'Science',
      topic: 'Water Cycle',
      sourceLanguage: 'en',
      learningLanguage: 'en',
      difficulty: 'Beginner'
    });
    assert.equal(
      lesson.activeVersion?.content.practiceQuestions.length,
      0,
      'Initial lesson generation must stop at Lesson Summary with 0 practice questions until requested'
    );
    const pqResult = await generatePracticeQuestionsForLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      languageCode: 'en'
    });
    assert.ok(pqResult.practiceQuestions.length >= 3, 'On-demand practice questions must generate unique questions');
    const sim = await generateSimulationFromSavedLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      language: 'en'
    });
    assert.equal(sim.visualType, 'science_water_cycle');
    assert.ok(sim.scenes.length >= 3);
    const allVars = sim.scenes.flatMap((s) => s.interactiveVariables);
    assert.ok(allVars.some((v) => v.key === 'sunHeat'), 'Expected sunHeat interactive slider');
    console.log('✅ Test 2 PASS: Science (Water Cycle) interactive simulation generated & persisted.');
    passed += 1;
  }

  // TEST 3: Biology — Human Heart
  {
    const { lesson } = await composeAndSaveLesson({
      userId,
      userRole: 'student',
      ageCohort: 'teen',
      learningMode: 'ai_generated',
      subject: 'Biology',
      topic: 'Human Heart and Blood Circulation',
      sourceLanguage: 'en',
      learningLanguage: 'en',
      difficulty: 'Intermediate'
    });
    assert.equal(
      lesson.activeVersion?.content.practiceQuestions.length,
      0,
      'Initial lesson generation must stop at Lesson Summary with 0 practice questions until requested'
    );
    const pqResult = await generatePracticeQuestionsForLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      languageCode: 'en'
    });
    assert.ok(pqResult.practiceQuestions.length >= 3, 'On-demand practice questions must generate unique questions');
    const sim = await generateSimulationFromSavedLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      language: 'en'
    });
    assert.equal(sim.visualType, 'biology_heart');
    assert.ok(sim.scenes.length >= 3);
    const allVars = sim.scenes.flatMap((s) => s.interactiveVariables);
    assert.ok(allVars.some((v) => v.key === 'bpm'), 'Expected bpm heart rate slider');
    console.log('✅ Test 3 PASS: Biology (Human Heart) interactive simulation generated & persisted.');
    passed += 1;
  }

  // TEST 4: English — Sentence Construction
  let englishLessonId = '';
  {
    const { lesson } = await composeAndSaveLesson({
      userId,
      userRole: 'student',
      ageCohort: 'junior',
      learningMode: 'ai_generated',
      subject: 'English',
      topic: 'Sentence Construction (Subject, Verb, Object)',
      sourceLanguage: 'en',
      learningLanguage: 'en',
      difficulty: 'Beginner'
    });
    englishLessonId = lesson.id;
    assert.equal(
      lesson.activeVersion?.content.practiceQuestions.length,
      0,
      'Initial lesson generation must stop at Lesson Summary with 0 practice questions until requested'
    );
    const pqResult = await generatePracticeQuestionsForLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      languageCode: 'en'
    });
    assert.ok(pqResult.practiceQuestions.length >= 3, 'On-demand practice questions must generate unique questions');
    const sim = await generateSimulationFromSavedLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      language: 'en'
    });
    assert.equal(sim.visualType, 'language_sentence');
    assert.ok(sim.scenes.length >= 3);
    console.log('✅ Test 4 PASS: English (Sentence Construction) interactive simulation generated & persisted.');
    passed += 1;
  }

  // TEST 5: Multilingual — English Saved Lesson -> Urdu & Arabic RTL Simulations (3-Record Separation)
  let urduSimId = '';
  {
    const urSim = await generateSimulationFromSavedLesson({
      lessonId: englishLessonId,
      userId,
      userRole: 'student',
      language: 'ur'
    });
    const arSim = await generateSimulationFromSavedLesson({
      lessonId: englishLessonId,
      userId,
      userRole: 'student',
      language: 'ar'
    });
    urduSimId = urSim.id;
    assert.equal(urSim.language, 'ur');
    assert.equal(arSim.language, 'ar');
    const allForLesson = await listSimulationsForLesson(englishLessonId, userId, 'student');
    assert.equal(allForLesson.length, 3, 'Expected 3 separate simulations (en, ur, ar) for the same saved lesson');
    console.log('✅ Test 5 PASS: Multilingual (English -> Urdu & Arabic RTL) simulations preserved separately from source lesson.');
    passed += 1;
  }

  // TEST 6: Browser Video Output Metadata Recording + Admin Settings & Monitoring
  {
    const defaults = await getSimulationSettings();
    assert.equal(defaults.r2StorageEnabled, false, 'R2 storage must be disabled by default');
    assert.equal(defaults.r2StorageCeilingGb, 8, 'R2 ceiling must default to 8 GB');
    assert.equal(defaults.maxDurationMinutes, 3, 'Max video duration must default to 3 minutes');
    assert.equal(defaults.maxDurationSec, 180, 'Max video duration sec must default to 180s');

    const out = await recordSimulationVideoOutput({
      simulationId: urduSimId,
      userId,
      outputType: 'mp4_video',
      fileFormat: 'video/mp4;codecs=avc1.42E01E',
      fileSizeBytes: 512000,
      durationSec: 12,
      resolution: '960x540',
      renderDurationMs: 4200
    });
    assert.equal(out.storageProvider, 'browser_local');
    assert.equal(out.outputType, 'mp4_video');

    const updated = await updateSimulationSettings(
      { maxSceneCount: 7, maxDurationMinutes: 2, enabledDimensions: ['2d', '2.5d'], defaultDimension: '2d' },
      'admin'
    );
    assert.equal(updated.maxSceneCount, 7);
    assert.equal(updated.maxDurationMinutes, 2);
    assert.equal(updated.maxDurationSec, 120);
    assert.deepEqual(updated.enabledDimensions, ['2d', '2.5d']);
    assert.equal(updated.defaultDimension, '2d');

    // Verify Admin hiding 3D blocks 3D generation
    let blocked3d = false;
    try {
      await generateSimulationFromSavedLesson({
        lessonId: englishLessonId,
        userId,
        userRole: 'student',
        language: 'en',
        dimensionMode: '3d'
      });
    } catch {
      blocked3d = true;
    }
    assert.equal(blocked3d, true, 'Hidden 3D mode must be blocked by Admin configuration');

    // Re-enable 3D and verify 3D simulation succeeds
    await updateSimulationSettings({ enabledDimensions: ['2d', '2.5d', '3d'], defaultDimension: '2.5d' }, 'admin');
    const sim3d = await generateSimulationFromSavedLesson({
      lessonId: englishLessonId,
      userId,
      userRole: 'student',
      language: 'en',
      dimensionMode: '3d'
    });
    assert.equal(sim3d.dimensionMode, '3d');

    const summary = await getSimulationMonitoringSummary();
    assert.ok(summary.totalSimulations >= 6, `Expected >= 6 simulations, got ${summary.totalSimulations}`);
    assert.ok(summary.videoExports >= 1, 'Expected >= 1 recorded video export');
    console.log('✅ Test 6 PASS: Browser video output metadata, R2 zero-cost defaults, Admin settings & monitoring verified.');
    passed += 1;
  }

  // TEST 7: Physics — Newton's Laws of Motion (Authentic Detailed Lesson + Dedicated 4-Scene Physics Simulation)
  {
    const { lesson } = await composeAndSaveLesson({
      userId,
      userRole: 'student',
      ageCohort: 'junior',
      learningMode: 'ai_generated',
      subject: 'Physics',
      topic: 'Newton Laws of Motion',
      sourceLanguage: 'en',
      learningLanguage: 'en',
      difficulty: 'Beginner'
    });
    const stepsText = (lesson.activeVersion?.content.stepByStepExplanation || []).join(' ');
    assert.ok(stepsText.includes('First Law') && stepsText.includes('F = m'), 'Expected real Newton Laws step-by-step details');
    assert.ok(!stepsText.includes('Identify the core components and definitions'), 'Must NOT contain generic template placeholders');

    const pq = await generatePracticeQuestionsForLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      languageCode: 'en'
    });
    assert.ok(pq.practiceQuestions.some((q) => q.question.toLowerCase().includes('force') || q.question.toLowerCase().includes('rocket')));

    const sim = await generateSimulationFromSavedLesson({
      lessonId: lesson.id,
      userId,
      userRole: 'student',
      language: 'en',
      dimensionMode: '2.5d'
    });
    assert.equal(sim.visualType, 'physics_newton_laws');
    assert.equal(sim.scenes.length, 5, 'Expected Detailed Explanation Scene 1 + 4 Newton Laws interactive scenes');
    assert.equal(sim.scenes[0].animationStage, 'detailed_explanation', 'Scene 1 must always be Detailed Explanation');
    assert.ok(sim.scenes[0].narration.includes('First Law') && sim.scenes[0].narration.includes('Second Law'));
    const vars = sim.scenes.flatMap((s) => s.interactiveVariables);
    assert.ok(vars.some((v) => v.key === 'appliedForce'), 'Expected appliedForce slider');
    assert.ok(vars.some((v) => v.key === 'objectMass'), 'Expected objectMass slider');
    console.log('✅ Test 7 PASS: Physics (Newton Laws of Motion) authentic detailed lesson + 4-scene interactive simulation verified.');
    passed += 1;
  }

  // TEST 8: User Language Preferences (English Fixed + Multi-Select 17 Translatable Languages)
  {
    assert.ok(SEED_MLC_LANGUAGES.length >= 17, `Expected >= 17 translatable languages, got ${SEED_MLC_LANGUAGES.length}`);
    const saved = await updateUserLanguagePreferences(userId, {
      preferredLanguages: ['ur', 'fr', 'tr', 'ja'], // Intentionally omitting 'en' to verify English is always fixed
      defaultLearningLanguage: 'ur',
      voicePersona: 'warm_storyteller'
    });
    assert.equal(saved.preferredLanguages[0], 'en', 'English must ALWAYS remain fixed first');
    assert.deepEqual(saved.preferredLanguages, ['en', 'ur', 'fr', 'tr', 'ja']);
    assert.equal(saved.defaultLearningLanguage, 'ur');
    const reloaded = await getUserLanguagePreferences(userId);
    assert.deepEqual(reloaded.preferredLanguages, ['en', 'ur', 'fr', 'tr', 'ja']);
    console.log('✅ Test 8 PASS: User Language Preferences (English fixed + multi-select across 17 languages) verified.');
    passed += 1;
  }

  console.log(`\n🎉 ALL ${passed}/8 EDUCATIONAL SIMULATION & LANGUAGE ACCEPTANCE TESTS PASSED!`);
}

runTests().catch((err) => {
  console.error('❌ Simulation acceptance test failed:', err);
  process.exit(1);
});
