import assert from 'node:assert/strict';
import {
  composeAndSaveLesson,
  getLessonById,
  getOrCreateLanguageVersion,
  askLessonTutor,
  getLessonInteractions,
  saveStudentProgress,
  updateLessonStatusAndPublish,
  listLessonsForUser,
  getChildMultilingualProgress,
  getStorageMonitoringReport,
  updateMlcLanguage,
  addUserSubjectTopic,
  getLanguageLinkedCatalog
} from './multilingualLessonService';

async function runTests() {
  process.env.MLC_IN_MEMORY_TEST = '1';

  // 1. Mode A: Generate Science lesson in English + idempotency check
  const res1 = await composeAndSaveLesson({
    userId: 'stu_1',
    userRole: 'student',
    ageCohort: 'junior',
    subject: 'Science',
    topic: 'Photosynthesis',
    learningMode: 'ai_generated',
    learningLanguage: 'en',
    difficulty: 'Beginner',
    idempotencyKey: 'idem_photo_1'
  });
  assert.equal(res1.saved, true);
  assert.equal(res1.reusedExisting, false);
  assert.equal(res1.version.languageCode, 'en');
  assert.ok(res1.version.content.practiceQuestions.length >= 2);

  // Duplicate retry with same idempotencyKey must reuse existing without duplicating
  const dupRes = await composeAndSaveLesson({
    userId: 'stu_1',
    userRole: 'student',
    subject: 'Science',
    topic: 'Photosynthesis',
    learningMode: 'ai_generated',
    learningLanguage: 'en',
    difficulty: 'Beginner',
    idempotencyKey: 'idem_photo_1'
  });
  assert.equal(dupRes.reusedExisting, true);
  assert.equal(dupRes.lesson.id, res1.lesson.id);
  console.log('✓ Test 1 PASS: Mode A lesson generation + idempotent duplicate protection');

  // 2. Independent Urdu & Arabic language versions without overwriting English
  const urVer = await getOrCreateLanguageVersion({
    lessonId: res1.lesson.id,
    languageCode: 'ur',
    userId: 'stu_1',
    userRole: 'student'
  });
  assert.equal(urVer.fromDatabase, false);
  assert.equal(urVer.version.languageCode, 'ur');

  const arVer = await getOrCreateLanguageVersion({
    lessonId: res1.lesson.id,
    languageCode: 'ar',
    userId: 'stu_1',
    userRole: 'student'
  });
  assert.equal(arVer.fromDatabase, false);
  assert.equal(arVer.version.languageCode, 'ar');

  // Reopening Urdu must return fromDatabase: true (no AI regeneration)
  const urCached = await getOrCreateLanguageVersion({
    lessonId: res1.lesson.id,
    languageCode: 'ur',
    userId: 'stu_1',
    userRole: 'student'
  });
  assert.equal(urCached.fromDatabase, true);

  // English version remains completely intact
  const enReloaded = await getLessonById(res1.lesson.id, 'stu_1', 'student', 'en');
  assert.equal(enReloaded?.activeVersion?.languageCode, 'en');
  assert.equal(enReloaded?.availableLanguages.length, 3);
  console.log('✓ Test 2 PASS: Independent EN/UR/AR language versions + zero regeneration on reopen');

  // 3. Private student isolation check
  const unauthorizedRead = await getLessonById(res1.lesson.id, 'stu_other', 'student');
  assert.equal(unauthorizedRead, null);
  console.log('✓ Test 3 PASS: Private student lesson isolation enforced');

  // 4. Mode B: Learn from existing material + retained binary document
  const modeB = await composeAndSaveLesson({
    userId: 'tch_1',
    userRole: 'teacher',
    subject: 'Mathematics',
    topic: 'Fractions',
    learningMode: 'existing_material',
    sourceLanguage: 'en',
    learningLanguage: 'ur',
    difficulty: 'Beginner',
    sourceTitle: 'Grade 4 Fractions Handout',
    sourceText: 'A fraction represents a part of a whole: numerator over denominator.',
    attachment: {
      fileName: 'fractions_notes.txt',
      mimeType: 'text/plain',
      base64Data: Buffer.from('Fractions original handout binary').toString('base64')
    }
  });
  assert.equal(modeB.saved, true);
  assert.equal(modeB.lesson.status, 'draft');
  assert.equal(modeB.lesson.visibility, 'teacher_draft');
  assert.equal(modeB.lesson.originalMaterial?.attachmentFileName, 'fractions_notes.txt');

  // Teacher approves & publishes to Shared Library -> now visible to students
  const pub = await updateLessonStatusAndPublish({
    lessonId: modeB.lesson.id,
    actorId: 'tch_1',
    actorRole: 'teacher',
    nextStatus: 'published',
    publishToShared: true
  });
  assert.equal(pub.visibility, 'approved_shared');
  const sharedForStudent = await listLessonsForUser({ userId: 'stu_other', userRole: 'student', scope: 'shared' });
  assert.ok(sharedForStudent.some((l) => l.id === modeB.lesson.id));
  console.log('✓ Test 4 PASS: Mode B original source + binary storage + Teacher Draft -> Publish workflow');

  // 5. Multilingual AI Tutor (Urdu -> English response language switching) + persistence
  const q1 = await askLessonTutor({
    lessonId: res1.lesson.id,
    studentId: 'stu_1',
    userRole: 'student',
    question: 'پودے اپنی خوراک کیسے بناتے ہیں؟',
    questionLanguage: 'ur',
    responseLanguage: 'ur'
  });
  assert.equal(q1.responseLanguage, 'ur');

  const q2 = await askLessonTutor({
    lessonId: res1.lesson.id,
    studentId: 'stu_1',
    userRole: 'student',
    question: 'Can you explain this with another example?',
    questionLanguage: 'en',
    responseLanguage: 'en'
  });
  assert.equal(q2.responseLanguage, 'en');
  const savedHistory = await getLessonInteractions(res1.lesson.id, 'stu_1');
  assert.equal(savedHistory.length, 2);
  console.log('✓ Test 5 PASS: Multilingual AI Tutor response-language switching & persistence');

  // 6. Student Progress + Parent Progress Visibility + Admin Storage Report
  await saveStudentProgress({
    studentId: 'stu_1',
    lessonId: res1.lesson.id,
    languageCode: 'ur',
    lessonVersion: 1,
    savedAnswers: { q_ur_1: 'ans' },
    correctAnswers: 3,
    incorrectAnswers: 1,
    completed: true
  });
  const childProg = await getChildMultilingualProgress('stu_1');
  assert.equal(childProg.length, 1);
  assert.equal(childProg[0].completionStatus, 'completed');

  await updateMlcLanguage('de', { enabled: true, testedApproved: true }, 'admin_1');
  const storage = await getStorageMonitoringReport();
  assert.equal(storage.totalLessons, 2);
  assert.equal(storage.totalLanguageVersions, 4);
  assert.equal(storage.totalAttachments, 1);
  assert.equal(storage.privateStudentLessons, 1);
  assert.equal(storage.approvedSharedLessons, 1);
  console.log('✓ Test 6 PASS: Progress persistence, Parent visibility & Admin Storage Monitoring');
  const urCatalogBefore = await addUserSubjectTopic({
    languageCode: 'ur',
    subject: 'Islamiyat',
    topic: 'اخلاقیات اور دیانتداری',
    userId: 'stu_1'
  });
  assert.ok(urCatalogBefore.catalog.subjects.includes('Islamiyat'));
  assert.ok(urCatalogBefore.catalog.topicsBySubject['Islamiyat']?.includes('اخلاقیات اور دیانتداری'));
  const enCatalog = await getLanguageLinkedCatalog('en');
  assert.ok(!enCatalog.topicsBySubject['Islamiyat']?.includes('اخلاقیات اور دیانتداری'));
  console.log('✓ Test 7 PASS: Language-linked user-added Subjects & Topics persist per language');

  // 8. Non-repeating Urdu questions + locked practice submission enforcement
  const urPrompts = new Set(urVer.version.content.practiceQuestions.map((q) => q.question));
  const urOptSigs = new Set(urVer.version.content.practiceQuestions.map((q) => [...q.options].sort().join('|')));
  assert.equal(urPrompts.size, urVer.version.content.practiceQuestions.length);
  assert.equal(urOptSigs.size, urVer.version.content.practiceQuestions.length);

  await assert.rejects(
    () =>
      saveStudentProgress({
        studentId: 'stu_1',
        lessonId: res1.lesson.id,
        languageCode: 'ur',
        lessonVersion: 1,
        savedAnswers: { q_ur_1: 'changed_answer' },
        correctAnswers: 4,
        incorrectAnswers: 0,
        completed: true
      }),
    /already submitted and locked/i
  );
  console.log('✓ Test 8 PASS: Zero repeated questions/options + permanent lock after practice save');

  console.log('\nALL 8/8 MULTILINGUAL LESSON COMPOSER TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
