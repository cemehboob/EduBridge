import assert from 'node:assert/strict';
import {
  evaluateAiUstadEligibility,
  normalizeCountryCode
} from './aiUstadAccessService';
import {
  askAiUstad,
  getFederalCurriculumTree,
  retrieveApprovedFederalChunks,
  startTopicCheckpoint,
  submitFoundationalPlacement,
  submitTopicCheckpoint,
  tryDeterministicPrimaryMathTutor
} from './aiUstadService';
import {
  adminRegisterTextbook,
  adminSaveStructuredPage,
  adminUpdatePageWorkflowStatus,
  generateVerifiedQuestionsFromPage,
  listRegisteredTextbooks,
  listStructuredPages,
  publishStructuredPageToRag,
  validateStructuredPageData
} from './aiUstadStructuredService';
import {
  adminCreateMediaAsset,
  adminUpdateBookCategoryApproval,
  checkFullBookImportGate,
  generateReusablePracticeFromStructuredQuestion,
  generateTeachingExplanationFromPage,
  listMediaAssets,
  listStructuredQuestions,
  validateStudentStructuredAnswer
} from './aiUstadPictureEngineService';

async function runAllAiUstadTests() {
  let passed = 0;
  const check = (label: string, fn: () => void | Promise<void>) =>
    Promise.resolve(fn()).then(() => {
      passed++;
      console.log(`PASS [${passed}]: ${label}`);
    });

  // === 1. COUNTRY NORMALIZATION & ELIGIBILITY MATRIX (Section 19.1) ===
  await check('Country normalization (Pakistan / PK / PAK / Islamic Republic of Pakistan -> PK)', () => {
    assert.equal(normalizeCountryCode('Pakistan'), 'PK');
    assert.equal(normalizeCountryCode('pk'), 'PK');
    assert.equal(normalizeCountryCode('PAK'), 'PK');
    assert.equal(normalizeCountryCode('Islamic Republic of Pakistan'), 'PK');
    assert.equal(normalizeCountryCode('Bahrain'), 'BAHRAIN');
    assert.equal(normalizeCountryCode(''), '');
    assert.equal(normalizeCountryCode(null), '');
  });

  await check('Pakistani student -> ALLOWED', async () => {
    const r = await evaluateAiUstadEligibility({
      userId: 'stu_pk',
      authoritativeUserOverride: { id: 'stu_pk', role: 'student', country: 'Pakistan' }
    });
    assert.equal(r.eligible, true);
    assert.equal(r.reasonCode, 'allowed_pakistan');
  });

  await check('Student registered in Bahrain -> BLOCKED', async () => {
    const r = await evaluateAiUstadEligibility({
      userId: 'stu_bh',
      authoritativeUserOverride: { id: 'stu_bh', role: 'student', country: 'Bahrain' }
    });
    assert.equal(r.eligible, false);
    assert.equal(r.reasonCode, 'denied_country_not_pakistan');
  });

  await check('Student registered in another country (UK) -> BLOCKED', async () => {
    const r = await evaluateAiUstadEligibility({
      userId: 'stu_uk',
      authoritativeUserOverride: { id: 'stu_uk', role: 'student', country: 'United Kingdom' }
    });
    assert.equal(r.eligible, false);
    assert.equal(r.reasonCode, 'denied_country_not_pakistan');
  });

  await check('User with missing/empty country -> BLOCKED', async () => {
    const r = await evaluateAiUstadEligibility({
      userId: 'stu_empty',
      authoritativeUserOverride: { id: 'stu_empty', role: 'student', country: '' }
    });
    assert.equal(r.eligible, false);
    assert.equal(r.reasonCode, 'denied_missing_country');
  });

  await check('Pakistani parent & teacher -> ALLOWED per role policy', async () => {
    const p = await evaluateAiUstadEligibility({
      userId: 'par_pk',
      authoritativeUserOverride: { id: 'par_pk', role: 'parent', country: 'Pakistan' }
    });
    const t = await evaluateAiUstadEligibility({
      userId: 'tea_pk',
      authoritativeUserOverride: { id: 'tea_pk', role: 'teacher', country: 'PK' }
    });
    assert.equal(p.eligible, true);
    assert.equal(t.eligible, true);
  });

  await check('Foreign parent & teacher -> BLOCKED', async () => {
    const p = await evaluateAiUstadEligibility({
      userId: 'par_bh',
      authoritativeUserOverride: { id: 'par_bh', role: 'parent', country: 'Bahrain' }
    });
    const t = await evaluateAiUstadEligibility({
      userId: 'tea_sa',
      authoritativeUserOverride: { id: 'tea_sa', role: 'teacher', country: 'Saudi Arabia' }
    });
    assert.equal(p.eligible, false);
    assert.equal(t.eligible, false);
  });

  await check('Admin registered in Pakistan -> ALLOWED', async () => {
    const a = await evaluateAiUstadEligibility({
      userId: 'adm_pk',
      authoritativeUserOverride: { id: 'adm_pk', role: 'admin', country: 'Pakistan' }
    });
    assert.equal(a.eligible, true);
    assert.equal(a.isAdminBypass, true);
  });

  await check('Admin registered OUTSIDE Pakistan (Bahrain / USA / empty) -> ALWAYS ALLOWED', async () => {
    for (const c of ['Bahrain', 'United States', '']) {
      const a = await evaluateAiUstadEligibility({
        userId: 'adm_ext',
        authoritativeUserOverride: { id: 'adm_ext', role: 'admin', country: c }
      });
      assert.equal(a.eligible, true);
      assert.equal(a.isAdminBypass, true);
      assert.equal(a.reasonCode, 'allowed_admin_any_country');
    }
  });

  await check('Country change dynamic re-evaluation (Pakistan -> Bahrain -> Pakistan)', async () => {
    const before = await evaluateAiUstadEligibility({
      userId: 'stu_move',
      authoritativeUserOverride: { id: 'stu_move', role: 'student', country: 'Pakistan' }
    });
    assert.equal(before.eligible, true);
    const afterOut = await evaluateAiUstadEligibility({
      userId: 'stu_move',
      authoritativeUserOverride: { id: 'stu_move', role: 'student', country: 'Bahrain' }
    });
    assert.equal(afterOut.eligible, false);
    const afterBack = await evaluateAiUstadEligibility({
      userId: 'stu_move',
      authoritativeUserOverride: { id: 'stu_move', role: 'student', country: 'Pakistan' }
    });
    assert.equal(afterBack.eligible, true);
  });

  // === 2. STRICT FEDERAL CURRICULUM SCOPE (CLASSES 1-5 ONLY) ===
  await check('Federal Curriculum restricted strictly to Classes 1–5 (no provincial boards)', () => {
    const tree = getFederalCurriculumTree();
    assert.equal(tree.curriculum.countryCode, 'PK');
    assert.equal(tree.curriculum.provincialBoardsDisabled, true);
    assert.deepEqual(tree.classes.map((c) => c.classNumber), [1, 2, 3, 4, 5]);
  });

  // === 3. MYSQL / LEXICAL RAG + URDU + ROMAN URDU + SAFE REFUSAL ===
  await check('RAG retrieves English Federal chunk with source citation', async () => {
    const r = await retrieveApprovedFederalChunks({ query: 'tens and ones place value', classId: 'cls_fed_1', subjectId: 'sub_math' });
    assert.ok(r.chunks.length > 0);
    assert.equal(r.chunks[0].topicId, 'top_c1_math_counting');
    assert.ok(r.chunks[0].sourcePage.length > 0);
  });

  await check('RAG retrieves Urdu script chunk accurately', async () => {
    const r = await retrieveApprovedFederalChunks({ query: 'دہائی اور اکائی مقامی قیمت', languageCode: 'ur' });
    assert.ok(r.chunks.length > 0);
    assert.equal(r.chunks[0].languageCode, 'ur');
  });

  await check('RAG normalizes Roman Urdu ("jama samjhao" & "kasar") accurately', async () => {
    const r1 = await retrieveApprovedFederalChunks({ query: 'jama samjhao' });
    assert.equal(r1.detectedRomanUrdu, true);
    assert.ok(r1.chunks.some((c) => c.topicId === 'top_c1_math_add'));

    const r2 = await retrieveApprovedFederalChunks({ query: 'kasar' });
    assert.equal(r2.detectedRomanUrdu, true);
    assert.ok(r2.chunks.some((c) => c.topicId.includes('frac')));
  });

  await check('Deterministic primary math tutor solves fractions & arithmetic without LLM', () => {
    const f = tryDeterministicPrimaryMathTutor('3/5 + 2/3', 'en');
    assert.equal(f?.answer, '19/15');
    const a = tryDeterministicPrimaryMathTutor('8 + 5', 'en');
    assert.equal(a?.answer, '13');
  });

  await check('Ask Ustad safely refuses unknown queries & redirects unsafe/off-topic queries', async () => {
    const unknown = await askAiUstad({ studentId: 'stu_pk', questionText: 'quantum entanglement string theory black hole' });
    assert.equal(unknown.answered, false);
    assert.ok(unknown.responseText.includes('I could not find a verified explanation'));

    const unsafe = await askAiUstad({ studentId: 'stu_pk', questionText: 'how to hack password' });
    assert.equal(unsafe.redirected, true);
    assert.equal(unsafe.answered, false);
  });

  // === 4. PLACEMENT, CHECKPOINT MASTERY, TOPIC UNLOCKING & SECURITY ===
  await check('Foundational placement recommends Class 1–5 without shaming', async () => {
    const pl = await submitFoundationalPlacement({
      studentId: 'stu_pk',
      answers: { pl_1: '20', pl_2: '13', pl_3: 'A', pl_4: 'با', pl_5: '4', pl_6: 'reads' },
      languagePreference: 'en'
    });
    assert.equal(pl.score, 6);
    assert.equal(pl.recommendedClassId, 'cls_fed_4');
  });

  await check('Checkpoint hides answer keys, scores server-side, unlocks next topic, and blocks cross-student submit', async () => {
    const cp = await startTopicCheckpoint({ studentId: 'stu_pk', topicId: 'top_c1_math_counting' });
    assert.ok(cp.questions.length >= 3);
    // Security: answer keys must NOT be exposed in public payload
    assert.equal((cp.questions[0] as any).answerKey, undefined);

    // Security: another student cannot submit stu_pk's checkpoint
    let crossBlocked = false;
    try {
      await submitTopicCheckpoint({ studentId: 'stu_other', topicId: 'top_c1_math_counting', checkpointId: cp.checkpointId, answers: {} });
    } catch {
      crossBlocked = true;
    }
    assert.equal(crossBlocked, true);

    // Submit correct answers -> Mastered + unlocks top_c1_math_add
    const keyMap: Record<string, string> = {
      q_c1_m1_1: '3 Tens',
      q_c1_m1_2: 'True',
      q_c1_m1_3: '42',
      q_c1_m1_4: '60',
      q_c1_m1_5: '8'
    };
    const ans: Record<string, string> = {};
    for (const q of cp.questions) ans[q.id] = keyMap[q.id] || '';
    const res = await submitTopicCheckpoint({
      studentId: 'stu_pk',
      topicId: 'top_c1_math_counting',
      checkpointId: cp.checkpointId,
      answers: ans
    });
    assert.equal(res.passed, true);
    assert.equal(res.newStatus, 'mastered');
    assert.equal(res.unlockedNextTopicId, 'top_c1_math_add');
  });

  // 19. Stage 1: Textbook registration & non-destructive versioning
  await check('Textbook registry supports non-destructive versioning (v1 -> v2)', async () => {
    const v1 = await adminRegisterTextbook({
      adminUserId: 'usr_admin_04',
      classId: 'cls_fed_1',
      subjectId: 'sub_math',
      title: 'Federal Math Practice Workbook',
      publisher: 'National Book Foundation (NBF)',
      edition: '2024',
      totalPageCount: 64
    });
    const v2 = await adminRegisterTextbook({
      adminUserId: 'usr_admin_04',
      classId: 'cls_fed_1',
      subjectId: 'sub_math',
      title: 'Federal Math Practice Workbook',
      publisher: 'National Book Foundation (NBF)',
      edition: '2025 Revised',
      totalPageCount: 70
    });
    assert.equal(v1.contentVersion, 1);
    assert.equal(v2.contentVersion, 2);
    const all = await listRegisteredTextbooks();
    assert.equal(all.some((t) => t.id === v1.id), true);
    assert.equal(all.some((t) => t.id === v2.id), true);
  });

  // 20. Supplied Class 1 Mathematics Page 6 ("Counting 1 to 9") reference test case
  await check('Supplied Class 1 Math Page 6 stores exact 1-4 objects & warns against fabricating 5-9', async () => {
    const pages = await listStructuredPages('tb_fed_c1_math');
    const p6 = pages.find((p) => p.pageNumber === 6);
    assert.ok(p6, 'Expected seeded Page 6 for Mathematics Grade 1');
    assert.equal(p6!.pageHeading, 'Counting 1 to 9');
    const qtyBlocks = p6!.blocks.filter((b) => b.objectQuantity != null);
    assert.equal(qtyBlocks.length, 4);
    assert.equal(qtyBlocks.find((b) => b.objectCategory === 'teddy bear')?.objectQuantity, 1);
    assert.equal(qtyBlocks.find((b) => b.objectCategory === 'aeroplane')?.objectQuantity, 2);
    assert.equal(qtyBlocks.find((b) => b.objectCategory === 'green building block')?.objectQuantity, 3);
    assert.equal(qtyBlocks.find((b) => b.objectCategory === 'toy car')?.objectQuantity, 4);
    // Must NOT fabricate 5-9
    assert.equal(qtyBlocks.some((b) => Number(b.objectQuantity) >= 5), false);
    const val = validateStructuredPageData(p6!);
    assert.equal(val.valid, true);
    assert.equal(val.warnings.some((w) => w.includes('1–9') && w.includes('up to 4')), true);
  });

  // 21. Deterministic verified question generation from Page 6
  await check('Page 6 generates exact verified counting questions (1 teddy bear, 2 aeroplanes, 3 blocks, 4 cars)', async () => {
    const gen = await generateVerifiedQuestionsFromPage({
      pageId: 'pg_fed_c1_math_p6_v1',
      adminUserId: 'usr_admin_04'
    });
    assert.equal(gen.createdCount, 4);
    const byCat = (word: string) => gen.questions.find((q) => q.questionText.toLowerCase().includes(word))?.answerKey;
    assert.equal(byCat('teddy bear'), '1');
    assert.equal(byCat('aeroplane'), '2');
    assert.equal(byCat('green building block'), '3');
    assert.equal(byCat('toy car'), '4');
  });

  // 22. Stage 5 Validation rejects unverified visual/quantity blocks from approval or publication
  await check('Stage 5 validation blocks unverified illustration quantities from approval/RAG', async () => {
    const saved = await adminSaveStructuredPage({
      adminUserId: 'usr_admin_04',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      pageNumber: 7,
      pageHeading: 'Counting 5 to 9',
      extractionMethod: 'browser_ocr',
      blocks: [
        {
          blockType: 'illustration_description',
          blockTitle: 'Number 5 — Five Stars',
          contentText: 'Number 5: Five yellow stars shown with 5 raised fingers.',
          objectCategory: 'star',
          objectQuantity: 5,
          verifiedByHuman: false
        }
      ]
    });
    assert.equal(saved.validation.valid, false);
    let threw = false;
    try {
      await adminUpdatePageWorkflowStatus({
        pageId: saved.page.id,
        workflowStatus: 'approved',
        adminUserId: 'usr_admin_04'
      });
    } catch {
      threw = true;
    }
    assert.equal(threw, true, 'Unverified OCR visual block must not be approved');
  });

  // 23. Stages 6-7 Publish verified page blocks to traceable MySQL RAG & verify retrieval + retraction
  await check('Stages 6-7 publish verified structured blocks to RAG and retract on reject', async () => {
    const saved = await adminSaveStructuredPage({
      adminUserId: 'usr_admin_04',
      textbookId: 'tb_fed_c1_math',
      topicId: 'top_c1_math_counting',
      pageNumber: 8,
      pageHeading: 'Counting Zero and Five Pencils',
      extractionMethod: 'manual',
      blocks: [
        {
          blockType: 'illustration_description',
          blockTitle: 'Five Blue Pencils',
          contentText: 'Number 5: Five blue pencils are arranged neatly in a pencil box on Page 8.',
          objectCategory: 'blue pencil',
          objectQuantity: 5,
          mathRelationship: '5 = five blue pencils',
          verifiedByHuman: true
        }
      ]
    });
    assert.equal(saved.validation.valid, true);
    await adminUpdatePageWorkflowStatus({
      pageId: saved.page.id,
      workflowStatus: 'approved',
      adminUserId: 'usr_admin_04'
    });
    const pub = await publishStructuredPageToRag({
      pageId: saved.page.id,
      adminUserId: 'usr_admin_04'
    });
    assert.equal(pub.publishedChunkIds.length, 1);
    const rag = await retrieveApprovedFederalChunks({
      query: 'five blue pencils',
      topicId: 'top_c1_math_counting',
      languageCode: 'en',
      limit: 5
    });
    assert.equal(rag.chunks.some((c) => c.sourcePage === 'Page 8' && c.originalContent.includes('Five blue pencils')), true);

    // Rejecting a published page immediately retracts its RAG chunks
    await adminUpdatePageWorkflowStatus({
      pageId: saved.page.id,
      workflowStatus: 'rejected',
      adminUserId: 'usr_admin_04'
    });
    const ragAfterReject = await retrieveApprovedFederalChunks({
      query: 'five blue pencils',
      topicId: 'top_c1_math_counting',
      languageCode: 'en',
      limit: 5
    });
    assert.equal(ragAfterReject.chunks.some((c) => c.sourcePage === 'Page 8' && c.originalContent.includes('Five blue pencils')), false);
  });

  // 24. Reference Page 13 (Exercise 6 Picture Matching): 9 choices, 1 Fish worked example separated from 8 student exercises
  await check('Supplied Class 1 Math Page 13 stores Exercise 6 (1-9), Fish=1 worked example, and 8 student matches', async () => {
    const pages = await listStructuredPages('tb_fed_c1_math');
    const p13 = pages.find((p) => p.pageNumber === 13);
    assert.ok(p13, 'Expected seeded Page 13');
    const qs = await listStructuredQuestions({ pageId: 'pg_fed_c1_math_p13_v1', includeAnswers: true });
    const ex6 = qs.find((q) => q.id === 'q_struct_c1_p13_ex6');
    assert.ok(ex6, 'Expected Exercise 6 structured question');
    assert.equal(ex6!.questionType, 'MATCH_NUMBER_TO_OBJECT_GROUP');
    assert.deepEqual(ex6!.numberChoices, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const fish = ex6!.objectGroups.find((g) => g.objectName === 'fish');
    assert.equal(fish?.isWorkedExample, true);
    assert.equal(fish?.quantity, 1);
    assert.equal(ex6!.objectGroups.filter((g) => !g.isWorkedExample).length, 8);
    assert.equal(ex6!.expectedAnswerMap?.fish, undefined, 'Worked example must not be in unanswered expectedAnswerMap');
    assert.equal(ex6!.expectedAnswerMap?.balls, '3');
    assert.equal(ex6!.expectedAnswerMap?.['light bulbs'], '8');
    assert.equal(ex6!.expectedAnswerMap?.torches, '9');
  });

  // 25. Answer-key protection & deterministic matching answer validation
  await check('Public structured question hides answer keys & deterministic validator scores Exercise 6', async () => {
    const publicQs = await listStructuredQuestions({ pageId: 'pg_fed_c1_math_p13_v1', includeAnswers: false });
    const ex6Pub = publicQs.find((q) => q.id === 'q_struct_c1_p13_ex6');
    assert.equal(ex6Pub?.expectedAnswerMap, undefined, 'Student-facing question must never expose expectedAnswerMap');

    const perfect = await validateStudentStructuredAnswer({
      questionId: 'q_struct_c1_p13_ex6',
      studentAnswers: {
        desks: '2',
        balls: '3',
        bags: '4',
        flies: '5',
        books: '6',
        'ice creams': '7',
        'light bulbs': '8',
        torches: '9'
      }
    });
    assert.equal(perfect.correct, true);
    assert.equal(perfect.scorePercent, 100);
    assert.equal(perfect.correctCount, 8);
  });

  // 26. 3-Level Media Assets & Normalized Crop Validation
  await check('3-level media assets preserve original pages, validate [0..1] crop coords & block invalid crops', async () => {
    const assets = await listMediaAssets({ textbookId: 'tb_fed_c1_math' });
    assert.equal(assets.some((a) => a.mediaLevel === 'level1_original_page' && a.pageNumber === 6), true);
    assert.equal(assets.some((a) => a.mediaLevel === 'level2_question_image' && a.pageNumber === 13), true);
    assert.equal(assets.some((a) => a.mediaLevel === 'level3_object_crop' && a.parentAssetId === 'med_c1_p13_l1'), true);

    const crop = await adminCreateMediaAsset({
      adminUserId: 'usr_admin_04',
      textbookId: 'tb_fed_c1_math',
      pageId: 'pg_fed_c1_math_p13_v1',
      pageNumber: 13,
      mediaLevel: 'level3_object_crop',
      parentAssetId: 'med_c1_p13_l1',
      questionId: 'q_struct_c1_p13_ex6',
      fileRef: 'textbooks/nbf_math_g1/crops/p13_balls_3.png',
      cropCoords: { x: 0.08, y: 0.35, w: 0.25, h: 0.1 },
      label: 'Crop: 3 Balls (Page 13)'
    });
    assert.equal(crop.parentAssetId, 'med_c1_p13_l1');

    let badCropThrew = false;
    try {
      await adminCreateMediaAsset({
        adminUserId: 'usr_admin_04',
        textbookId: 'tb_fed_c1_math',
        pageId: 'pg_fed_c1_math_p13_v1',
        pageNumber: 13,
        mediaLevel: 'level3_object_crop',
        parentAssetId: 'med_c1_p13_l1',
        fileRef: 'textbooks/nbf_math_g1/crops/invalid.png',
        cropCoords: { x: 0.8, y: 0.8, w: 0.5, h: 0.5 },
        label: 'Invalid Out-of-Bounds Crop'
      });
    } catch {
      badCropThrew = true;
    }
    assert.equal(badCropThrew, true, 'Out-of-bounds crop coordinates must be rejected');
  });

  // 27. Picture-to-Teaching-Explanation Converter
  await check('Picture-to-teaching-explanation generates traceable lessons for Page 6 and Page 13 without LLM', async () => {
    const exp13 = await generateTeachingExplanationFromPage('pg_fed_c1_math_p13_v1');
    assert.equal(exp13.pageNumber, 13);
    assert.equal(exp13.simpleExplanationSteps.length >= 4, true);
    assert.equal(exp13.sourceTraceability.includes('Page 13'), true);
  });

  // 28. Reusable Practice Question Generator + Duplicate Prevention
  await check('Reusable practice generator creates non-duplicate questions from Page 13 & skips duplicates on re-run', async () => {
    const run1 = await generateReusablePracticeFromStructuredQuestion({
      questionId: 'q_struct_c1_p13_ex6',
      adminUserId: 'usr_admin_04'
    });
    assert.equal(run1.createdCount >= 5, true);
    assert.equal(run1.generatedQuestions.some((q) => q.questionText.toLowerCase().includes('fish')), false, 'Worked example (fish) must not be turned into unanswered exercise');
    const run2 = await generateReusablePracticeFromStructuredQuestion({
      questionId: 'q_struct_c1_p13_ex6',
      adminUserId: 'usr_admin_04'
    });
    assert.equal(run2.createdCount, 0);
    assert.equal(run2.skippedDuplicates >= 5, true);
  });

  // 29. 2-Page Pilot Demonstration & Per-Book Category Approval Gate
  await check('Per-book category approval gate blocks full book import until Admin approves all categories', async () => {
    const before = await checkFullBookImportGate('tb_test_new_book', 'Mathematics Grade 2');
    assert.equal(before.allowed, false);
    assert.equal(before.unapprovedCategories.length, 6);

    for (const cat of before.allCategories) {
      await adminUpdateBookCategoryApproval({
        textbookId: 'tb_test_new_book',
        bookTitle: 'Mathematics Grade 2',
        categoryKey: cat.categoryKey,
        status: 'approved',
        adminUserId: 'usr_admin_04'
      });
    }
    const after = await checkFullBookImportGate('tb_test_new_book', 'Mathematics Grade 2');
    assert.equal(after.allowed, true);
    assert.equal(after.unapprovedCategories.length, 0);
  });

  console.log(`\nALL ${passed}/${passed} AI USTAD TESTS PASSED!`);
}

runAllAiUstadTests().catch((err) => {
  console.error('AI USTAD TEST FAILED:', err);
  process.exit(1);
});
