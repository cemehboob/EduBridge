/**
 * EduBridge – AI Ustad: Authoritative Pakistan Federal Curriculum Seed (Classes 1–5 ONLY)
 *
 * Curriculum: National Curriculum of Pakistan (NCP / SNC) — Federal Directorate of Education (Islamabad)
 * Board: Federal Board / Federal Textbook Board (National Book Foundation, Islamabad)
 * Scope: Classes 1–5 ONLY (Mathematics, English, Urdu + General Science placeholder for Classes 4–5).
 * No provincial curricula (Punjab, Sindh, KPK, Balochistan) are mixed or enabled.
 *
 * Zero copyrighted textbook PDFs redistributed: all chunks are concise, original educational
 * summaries & worked examples aligned strictly to official Federal learning objectives,
 * with explicit source references & approval status.
 */

import type {
  AiUstadChapter,
  AiUstadClass,
  AiUstadContentChunk,
  AiUstadLearningObjective,
  AiUstadQuestionType,
  AiUstadSubject,
  AiUstadTextbook,
  AiUstadTopic,
  AiUstadTopicExplanation
} from '../src/types/aiUstad';

export const FEDERAL_CURRICULUM_ID = 'cur_fed_pk';

export interface SeedQuestionItem {
  id: string;
  classId: string;
  subjectId: string;
  chapterId: string;
  topicId: string;
  objectiveId: string;
  questionType: AiUstadQuestionType;
  questionText: string;
  options?: Array<{ code: string; text: string; isCorrect: boolean }>;
  answerKey: string;
  acceptedAliases?: string[];
  explanation: string;
  languageCode: 'en' | 'ur';
  difficultyLevel: 'foundational' | 'standard' | 'stretch';
}

export const ROMAN_URDU_KEYWORD_MAP: Record<string, string[]> = {
  // Math terms
  ginti: ['counting', 'numbers', 'number', 'گنتی'],
  adad: ['number', 'numbers', 'عدد'],
  jama: ['addition', 'add', 'plus', 'sum', 'جمع'],
  tafreeq: ['subtraction', 'subtract', 'minus', 'difference', 'تفریق'],
  zarb: ['multiplication', 'multiply', 'times', 'table', 'ضرب'],
  taqseem: ['division', 'divide', 'share', 'تقسیم'],
  kasar: ['fraction', 'fractions', 'numerator', 'denominator', 'کسر'],
  hisay: ['fraction', 'parts', 'equal', 'حصے'],
  maqaam: ['place value', 'tens', 'ones', 'hundreds', 'مقامی قیمت'],
  qimat: ['place value', 'value', 'قیمت'],
  pahara: ['multiplication', 'table', 'times', 'پہاڑا'],
  // English / Urdu Grammar terms
  huroof: ['letters', 'alphabet', 'alphabets', 'حروف', 'تہجی'],
  alfaz: ['words', 'vocabulary', 'الفاظ'],
  jumla: ['sentence', 'sentences', 'جملہ'],
  ism: ['noun', 'nouns', 'naming word', 'اسم'],
  fail: ['verb', 'verbs', 'action word', 'فعل'],
  sifat: ['adjective', 'adjectives', 'صفت'],
  kahani: ['story', 'comprehension', 'reading', 'کہانی'],
  // Learning action intents in Roman Urdu
  samjhao: ['explain', 'explanation', 'سمجھائیں'],
  dobara: ['again', 'repeat', 'دوبارہ'],
  asaan: ['simple', 'easy', 'easier', 'آسان'],
  misaal: ['example', 'examples', 'مثال'],
  ishara: ['hint', 'clue', 'اشارہ'],
  qadam: ['steps', 'step by step', 'مرحلہ'],
  dohrai: ['revision', 'summary', 'دہرائی'],
  sawal: ['question', 'practice', 'سوال'],
  mashq: ['practice', 'exercise', 'مشق'],
  matlab: ['meaning', 'definition', 'مطلب']
};

export const FEDERAL_CLASSES: AiUstadClass[] = [
  { id: 'cls_fed_1', curriculumId: FEDERAL_CURRICULUM_ID, classNumber: 1, className: 'Class 1', displayOrder: 1, status: 'active' },
  { id: 'cls_fed_2', curriculumId: FEDERAL_CURRICULUM_ID, classNumber: 2, className: 'Class 2', displayOrder: 2, status: 'active' },
  { id: 'cls_fed_3', curriculumId: FEDERAL_CURRICULUM_ID, classNumber: 3, className: 'Class 3', displayOrder: 3, status: 'active' },
  { id: 'cls_fed_4', curriculumId: FEDERAL_CURRICULUM_ID, classNumber: 4, className: 'Class 4', displayOrder: 4, status: 'active' },
  { id: 'cls_fed_5', curriculumId: FEDERAL_CURRICULUM_ID, classNumber: 5, className: 'Class 5', displayOrder: 5, status: 'active' }
];

export const FEDERAL_SUBJECTS: AiUstadSubject[] = [
  { id: 'sub_math', subjectCode: 'MATH', subjectName: 'Mathematics', supportedLanguages: ['en', 'ur'], displayOrder: 1, status: 'active' },
  { id: 'sub_eng', subjectCode: 'ENG', subjectName: 'English', supportedLanguages: ['en', 'ur'], displayOrder: 2, status: 'active' },
  { id: 'sub_urdu', subjectCode: 'URDU', subjectName: 'Urdu (اردو)', supportedLanguages: ['ur', 'en'], displayOrder: 3, status: 'active' },
  { id: 'sub_sci', subjectCode: 'GSCI', subjectName: 'General Science (Classes 4–5)', supportedLanguages: ['en', 'ur'], displayOrder: 4, status: 'active' }
];

export const FEDERAL_TEXTBOOKS: AiUstadTextbook[] = [
  {
    id: 'tb_fed_c1_math', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_math',
    title: 'Mathematics Grade 1 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-MATH-G1-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c1_eng', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_eng',
    title: 'English Grade 1 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-ENG-G1-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c1_urdu', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_urdu',
    title: 'اردو جماعت اوّل (وفاقی نصاب — نیشنل بک فاؤنڈیشن)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-URDU-G1-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c2_math', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_2', subjectId: 'sub_math',
    title: 'Mathematics Grade 2 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-MATH-G2-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c3_math', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_3', subjectId: 'sub_math',
    title: 'Mathematics Grade 3 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-MATH-G3-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c3_eng', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_3', subjectId: 'sub_eng',
    title: 'English Grade 3 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-ENG-G3-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c4_math', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_4', subjectId: 'sub_math',
    title: 'Mathematics Grade 4 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-MATH-G4-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c5_math', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_5', subjectId: 'sub_math',
    title: 'Mathematics Grade 5 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'authorized_educational_summary', licenceReference: 'Federal NCP Public Curriculum Outcomes',
    sourceDocumentReference: 'NBF-MATH-G5-NCP2022', approvalStatus: 'approved'
  },
  {
    id: 'tb_fed_c4_sci', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_4', subjectId: 'sub_sci',
    title: 'General Science Grade 4 (Federal Curriculum — NBF)', publisher: 'National Book Foundation, Islamabad',
    edition: 'NCP 2022–2024', publicationYear: 2023, sourceUrl: 'https://www.nbf.org.pk',
    usagePermission: 'pending_admin_content_verification', licenceReference: 'Awaiting Admin verified chapters',
    sourceDocumentReference: 'NBF-GSCI-G4-NCP2022', approvalStatus: 'pending_review', missingContentFlag: true
  }
];

export const FEDERAL_CHAPTERS: AiUstadChapter[] = [
  { id: 'ch_c1_math_1', textbookId: 'tb_fed_c1_math', classId: 'cls_fed_1', subjectId: 'sub_math', chapterNumber: 1, chapterTitle: 'Whole Numbers & Counting (0–100)', description: 'Recognize, count, read, and write numbers from 0 to 100 and understand tens and ones.', displayOrder: 1, status: 'active' },
  { id: 'ch_c1_math_2', textbookId: 'tb_fed_c1_math', classId: 'cls_fed_1', subjectId: 'sub_math', chapterNumber: 2, chapterTitle: 'Addition & Subtraction (Up to 20)', description: 'Add and subtract single-digit and two-digit numbers using objects and number lines.', displayOrder: 2, status: 'active' },
  { id: 'ch_c1_eng_1', textbookId: 'tb_fed_c1_eng', classId: 'cls_fed_1', subjectId: 'sub_eng', chapterNumber: 1, chapterTitle: 'Alphabet, Phonics & Simple Words', description: 'Recognize English letters A–Z, vowel sounds, and everyday naming words.', displayOrder: 1, status: 'active' },
  { id: 'ch_c1_urdu_1', textbookId: 'tb_fed_c1_urdu', classId: 'cls_fed_1', subjectId: 'sub_urdu', chapterNumber: 1, chapterTitle: 'حروفِ تہجی اور سادہ الفاظ (Urdu Alphabet & Simple Words)', description: 'حروفِ تہجی کی پہچان، مصوتے اور دو و تین حرفی الفاظ بنانا۔', displayOrder: 1, status: 'active' },
  { id: 'ch_c2_math_1', textbookId: 'tb_fed_c2_math', classId: 'cls_fed_2', subjectId: 'sub_math', chapterNumber: 1, chapterTitle: 'Place Value & 2-Digit Addition/Subtraction', description: 'Understand Hundreds, Tens, Ones and solve 2-digit addition and subtraction.', displayOrder: 1, status: 'active' },
  { id: 'ch_c3_math_1', textbookId: 'tb_fed_c3_math', classId: 'cls_fed_3', subjectId: 'sub_math', chapterNumber: 1, chapterTitle: 'Multiplication Tables & Division Basics', description: 'Multiply using repeated addition and divide into equal groups.', displayOrder: 1, status: 'active' },
  { id: 'ch_c3_eng_1', textbookId: 'tb_fed_c3_eng', classId: 'cls_fed_3', subjectId: 'sub_eng', chapterNumber: 1, chapterTitle: 'Nouns, Verbs & Simple Sentences', description: 'Identify naming words (nouns), action words (verbs), and build clear sentences.', displayOrder: 1, status: 'active' },
  { id: 'ch_c4_math_1', textbookId: 'tb_fed_c4_math', classId: 'cls_fed_4', subjectId: 'sub_math', chapterNumber: 1, chapterTitle: 'Fractions — Equal Parts & Addition', description: 'Understand numerator, denominator, equivalent fractions, and adding like fractions.', displayOrder: 1, status: 'active' },
  { id: 'ch_c5_math_1', textbookId: 'tb_fed_c5_math', classId: 'cls_fed_5', subjectId: 'sub_math', chapterNumber: 1, chapterTitle: 'Unlike Fractions, Decimals & Word Problems', description: 'Add and subtract unlike fractions using LCM and solve daily-life measurement word problems.', displayOrder: 1, status: 'active' }
];

export const FEDERAL_TOPICS: AiUstadTopic[] = [
  {
    id: 'top_c1_math_counting', chapterId: 'ch_c1_math_1', classId: 'cls_fed_1', subjectId: 'sub_math', parentTopicId: null,
    topicTitle: 'Counting & Place Value (Ones and Tens)', topicTitleUr: 'گنتی اور مقامی قیمت (اکائی اور دہائی)',
    topicDescription: 'Learn to count objects accurately and break 2-digit numbers into Tens and Ones.', displayOrder: 1, estimatedDuration: 15, status: 'active'
  },
  {
    id: 'top_c1_math_add', chapterId: 'ch_c1_math_2', classId: 'cls_fed_1', subjectId: 'sub_math', parentTopicId: null,
    topicTitle: 'Addition & Subtraction Within 20', topicTitleUr: '20 تک جمع اور تفریق',
    topicDescription: 'Combine two groups (addition) and take away objects (subtraction) step by step.', displayOrder: 2, estimatedDuration: 15, status: 'active'
  },
  {
    id: 'top_c1_eng_phonics', chapterId: 'ch_c1_eng_1', classId: 'cls_fed_1', subjectId: 'sub_eng', parentTopicId: null,
    topicTitle: 'Vowels, Consonants & Everyday Words', topicTitleUr: 'انگریزی حروفِ علت اور روزمرہ الفاظ',
    topicDescription: 'Identify the 5 vowels (A, E, I, O, U) and read simple 3-letter words.', displayOrder: 1, estimatedDuration: 15, status: 'active'
  },
  {
    id: 'top_c1_urdu_huroof', chapterId: 'ch_c1_urdu_1', classId: 'cls_fed_1', subjectId: 'sub_urdu', parentTopicId: null,
    topicTitle: 'حروفِ تہجی اور مصوتے (ا، و، ی، ے)', topicTitleUr: 'حروفِ تہجی اور مصوتے (ا، و، ی، ے)',
    topicDescription: 'اردو کے بنیادی حروف اور چار مصوتوں کی مدد سے سادہ الفاظ پڑھنا اور لکھنا۔', displayOrder: 1, estimatedDuration: 15, status: 'active'
  },
  {
    id: 'top_c2_math_placevalue', chapterId: 'ch_c2_math_1', classId: 'cls_fed_2', subjectId: 'sub_math', parentTopicId: null,
    topicTitle: 'Hundreds, Tens & Ones (3-Digit Place Value)', topicTitleUr: 'سینکڑہ، دہائی اور اکائی',
    topicDescription: 'Read 3-digit numbers and solve 2-digit addition with carrying.', displayOrder: 1, estimatedDuration: 15, status: 'active'
  },
  {
    id: 'top_c3_math_muldiv', chapterId: 'ch_c3_math_1', classId: 'cls_fed_3', subjectId: 'sub_math', parentTopicId: null,
    topicTitle: 'Multiplication as Repeated Addition & Equal Sharing (Division)', topicTitleUr: 'ضرب اور تقسیم کے بنیادی اصول',
    topicDescription: 'Use multiplication tables (2–10) and divide objects into equal groups.', displayOrder: 1, estimatedDuration: 20, status: 'active'
  },
  {
    id: 'top_c3_eng_grammar', chapterId: 'ch_c3_eng_1', classId: 'cls_fed_3', subjectId: 'sub_eng', parentTopicId: null,
    topicTitle: 'Nouns (Naming Words) & Verbs (Action Words)', topicTitleUr: 'اسم اور فعل کی پہچان',
    topicDescription: 'Identify nouns and verbs in simple sentences and form grammatically correct statements.', displayOrder: 1, estimatedDuration: 15, status: 'active'
  },
  {
    id: 'top_c4_math_fractions', chapterId: 'ch_c4_math_1', classId: 'cls_fed_4', subjectId: 'sub_math', parentTopicId: null,
    topicTitle: 'Understanding Fractions & Adding Like Fractions', topicTitleUr: 'کسور اور ہم مخرج کسور کی جمع',
    topicDescription: 'Identify numerator and denominator and add fractions with the same denominator.', displayOrder: 1, estimatedDuration: 20, status: 'active'
  },
  {
    id: 'top_c5_math_unlike_frac', chapterId: 'ch_c5_math_1', classId: 'cls_fed_5', subjectId: 'sub_math', parentTopicId: null,
    topicTitle: 'Adding & Subtracting Unlike Fractions Using LCM', topicTitleUr: 'مختلف مخرج والی کسور کی جمع اور تفریق',
    topicDescription: 'Find the Least Common Multiple (LCM) of denominators to add and subtract unlike fractions accurately.', displayOrder: 1, estimatedDuration: 20, status: 'active'
  }
];

export const FEDERAL_OBJECTIVES: AiUstadLearningObjective[] = [
  { id: 'obj_c1_m1', topicId: 'top_c1_math_counting', objectiveCode: 'FED-M1-01', objectiveDescription: 'Identify place value of digits in 2-digit numbers (Tens and Ones).', expectedOutcome: 'Student splits numbers 10–99 into tens and ones.', difficultyLevel: 'foundational', status: 'active' },
  { id: 'obj_c1_m2', topicId: 'top_c1_math_add', objectiveCode: 'FED-M1-02', objectiveDescription: 'Add and subtract whole numbers up to 20 accurately.', expectedOutcome: 'Student solves single-step addition and subtraction.', difficultyLevel: 'foundational', status: 'active' },
  { id: 'obj_c1_e1', topicId: 'top_c1_eng_phonics', objectiveCode: 'FED-E1-01', objectiveDescription: 'Distinguish vowels (A, E, I, O, U) from consonants and read CVC words.', expectedOutcome: 'Student identifies vowels and simple naming words.', difficultyLevel: 'foundational', status: 'active' },
  { id: 'obj_c1_u1', topicId: 'top_c1_urdu_huroof', objectiveCode: 'FED-U1-01', objectiveDescription: 'اردو مصوتوں (ا، و، ی، ے) کی پہچان اور سادہ الفاظ بنانا۔', expectedOutcome: 'طالب علم سادہ الفاظ پڑھ اور پہچان سکے۔', difficultyLevel: 'foundational', status: 'active' },
  { id: 'obj_c2_m1', topicId: 'top_c2_math_placevalue', objectiveCode: 'FED-M2-01', objectiveDescription: 'Identify Hundreds, Tens, and Ones in 3-digit numbers.', expectedOutcome: 'Student writes expanded form of 3-digit numbers.', difficultyLevel: 'foundational', status: 'active' },
  { id: 'obj_c3_m1', topicId: 'top_c3_math_muldiv', objectiveCode: 'FED-M3-01', objectiveDescription: 'Solve basic multiplication and equal-group division problems.', expectedOutcome: 'Student applies tables 2–10 and divides evenly.', difficultyLevel: 'standard', status: 'active' },
  { id: 'obj_c3_e1', topicId: 'top_c3_eng_grammar', objectiveCode: 'FED-E3-01', objectiveDescription: 'Distinguish nouns and verbs in everyday sentences.', expectedOutcome: 'Student selects nouns and verbs accurately.', difficultyLevel: 'standard', status: 'active' },
  { id: 'obj_c4_m1', topicId: 'top_c4_math_fractions', objectiveCode: 'FED-M4-01', objectiveDescription: 'Identify numerator/denominator and add like fractions.', expectedOutcome: 'Student adds fractions sharing a denominator.', difficultyLevel: 'standard', status: 'active' },
  { id: 'obj_c5_m1', topicId: 'top_c5_math_unlike_frac', objectiveCode: 'FED-M5-01', objectiveDescription: 'Add and subtract unlike fractions using LCM.', expectedOutcome: 'Student converts to common denominators and simplifies.', difficultyLevel: 'stretch', status: 'active' }
];

export const FEDERAL_CONTENT_CHUNKS: AiUstadContentChunk[] = [
  {
    id: 'chk_c1_m1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_math',
    textbookId: 'tb_fed_c1_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    languageCode: 'en', contentType: 'explanation', chunkTitle: 'Tens and Ones (Place Value)',
    originalContent: 'Every two-digit number has two places: Tens (left digit) and Ones (right digit). For example, in 24 there are 2 Tens (20) and 4 Ones (4), so 20 + 4 = 24. Bundling 10 sticks together makes 1 Ten.',
    normalizedContent: 'two digit number places tens ones place value 24 2 tens 4 ones counting ginti maqaam qimat',
    sourcePage: 'Page 14', sourceSection: 'Unit 1.2 Place Value', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['place value', 'tens', 'ones', 'counting', 'ginti', 'maqaam']
  },
  {
    id: 'chk_c1_m1_ur', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_math',
    textbookId: 'tb_fed_c1_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    languageCode: 'ur', contentType: 'explanation', chunkTitle: 'دہائی اور اکائی (مقامی قیمت)',
    originalContent: 'ہر دو ہندسی عدد میں دو مقام ہوتے ہیں: دائیں طرف اکائی اور بائیں طرف دہائی۔ مثال کے طور پر 24 میں 2 دہائیاں (20) اور 4 اکائیاں (4) ہیں، یعنی 20 + 4 = 24۔ دس چیزوں کا ایک گٹھا ایک دہائی کہلاتا ہے۔',
    normalizedContent: 'دہائی اکائی مقامی قیمت گنتی عدد tens ones place value ginti maqaam',
    sourcePage: 'صفحہ 14', sourceSection: 'باب 1.2 مقامی قیمت', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['دہائی', 'اکائی', 'مقامی قیمت', 'گنتی', 'ginti', 'maqaam']
  },
  {
    id: 'chk_c1_m2_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_math',
    textbookId: 'tb_fed_c1_math', chapterId: 'ch_c1_math_2', topicId: 'top_c1_math_add', objectiveId: 'obj_c1_m2',
    languageCode: 'en', contentType: 'worked_example', chunkTitle: 'Addition (+) and Subtraction (-) Within 20',
    originalContent: 'Addition (+) means putting groups together to find the total. Example: 8 mangoes + 5 mangoes = 13 mangoes. Subtraction (-) means taking away to find what is left. Example: 14 pencils - 6 pencils = 8 pencils.',
    normalizedContent: 'addition plus sum total subtraction minus take away 8 + 5 = 13 14 - 6 = 8 jama tafreeq',
    sourcePage: 'Page 29', sourceSection: 'Unit 2.1 Addition & Subtraction', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['addition', 'subtraction', 'plus', 'minus', 'jama', 'tafreeq']
  },
  {
    id: 'chk_c1_m2_ur', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_math',
    textbookId: 'tb_fed_c1_math', chapterId: 'ch_c1_math_2', topicId: 'top_c1_math_add', objectiveId: 'obj_c1_m2',
    languageCode: 'ur', contentType: 'worked_example', chunkTitle: 'جمع (+) اور تفریق (-) کے آسان طریقے',
    originalContent: 'جمع (+) کا مطلب چیزوں کو ملا کر کل تعداد معلوم کرنا ہے۔ مثال: 8 آم + 5 آم = 13 آم۔ تفریق (-) کا مطلب کچھ چیزیں نکال کر باقی بچ جانے والی تعداد معلوم کرنا ہے۔ مثال: 14 پنسلیں - 6 پنسلیں = 8 پنسلیں۔',
    normalizedContent: 'جمع تفریق کل تعداد باقی addition subtraction jama tafreeq',
    sourcePage: 'صفحہ 29', sourceSection: 'باب 2.1 جمع اور تفریق', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['جمع', 'تفریق', 'jama', 'tafreeq', 'addition', 'subtraction']
  },
  {
    id: 'chk_c1_e1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_eng',
    textbookId: 'tb_fed_c1_eng', chapterId: 'ch_c1_eng_1', topicId: 'top_c1_eng_phonics', objectiveId: 'obj_c1_e1',
    languageCode: 'en', contentType: 'explanation', chunkTitle: 'Five English Vowels (A, E, I, O, U)',
    originalContent: 'The English alphabet has 26 letters. Five special letters are called Vowels: A, E, I, O, U. Almost every English word has a vowel sound (like c-a-t, p-e-n, s-u-n). The remaining 21 letters are called Consonants.',
    normalizedContent: 'english alphabet 26 letters five vowels a e i o u consonants cat pen sun huroof alfaz',
    sourcePage: 'Page 8', sourceSection: 'Unit 1.1 Letters & Sounds', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['vowels', 'consonants', 'alphabet', 'letters', 'huroof']
  },
  {
    id: 'chk_c1_u1_ur', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_1', subjectId: 'sub_urdu',
    textbookId: 'tb_fed_c1_urdu', chapterId: 'ch_c1_urdu_1', topicId: 'top_c1_urdu_huroof', objectiveId: 'obj_c1_u1',
    languageCode: 'ur', contentType: 'explanation', chunkTitle: 'اردو کے چار مصوتے (ا، و، ی، ے)',
    originalContent: 'اردو میں چار بنیادی مصوتے ہیں: الف (ا)، واؤ (و)، چھوٹی ی (ی) اور بڑی ے (ے)۔ جب کسی حرف کے ساتھ مصوتہ ملتا ہے تو آواز بنتی ہے، جیسے ب + ا = با (بابا)، د + و = دو، چ + ا + ب + ی = چابی۔',
    normalizedContent: 'اردو حروف تہجی مصوتے الف واؤ ی ے الفاظ huroof alfaz urdu vowels',
    sourcePage: 'صفحہ 11', sourceSection: 'سبق 1 حروف اور مصوتے', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['حروف', 'مصوتے', 'الفاظ', 'huroof', 'alfaz']
  },
  {
    id: 'chk_c2_m1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_2', subjectId: 'sub_math',
    textbookId: 'tb_fed_c2_math', chapterId: 'ch_c2_math_1', topicId: 'top_c2_math_placevalue', objectiveId: 'obj_c2_m1',
    languageCode: 'en', contentType: 'explanation', chunkTitle: 'Hundreds, Tens, and Ones (Expanded Form)',
    originalContent: 'A three-digit number has Hundreds (H), Tens (T), and Ones (O). For example, 357 = 3 Hundreds + 5 Tens + 7 Ones = 300 + 50 + 7. When adding two-digit numbers, always start from the Ones column; if Ones add up to 10 or more, carry 1 Ten to the Tens column.',
    normalizedContent: 'hundreds tens ones 3 digit place value expanded form carrying addition maqaam qimat jama',
    sourcePage: 'Page 18', sourceSection: 'Unit 1.3 Place Value up to 999', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['hundreds', 'tens', 'ones', 'expanded form', 'carrying', 'maqaam']
  },
  {
    id: 'chk_c3_m1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_3', subjectId: 'sub_math',
    textbookId: 'tb_fed_c3_math', chapterId: 'ch_c3_math_1', topicId: 'top_c3_math_muldiv', objectiveId: 'obj_c3_m1',
    languageCode: 'en', contentType: 'explanation', chunkTitle: 'Multiplication (Repeated Addition) & Division (Equal Sharing)',
    originalContent: 'Multiplication (×) is fast repeated addition. Example: 4 × 3 means adding 3 four times (3 + 3 + 3 + 3 = 12). Division (÷) means sharing equally into groups. Example: 12 apples shared equally among 3 children gives 12 ÷ 3 = 4 apples each.',
    normalizedContent: 'multiplication repeated addition times table division equal sharing groups 4 x 3 = 12 12 / 3 = 4 zarb taqseem pahara',
    sourcePage: 'Page 42', sourceSection: 'Unit 3.1 Multiplication & Division', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['multiplication', 'division', 'repeated addition', 'equal sharing', 'zarb', 'taqseem', 'pahara']
  },
  {
    id: 'chk_c3_m1_ur', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_3', subjectId: 'sub_math',
    textbookId: 'tb_fed_c3_math', chapterId: 'ch_c3_math_1', topicId: 'top_c3_math_muldiv', objectiveId: 'obj_c3_m1',
    languageCode: 'ur', contentType: 'explanation', chunkTitle: 'ضرب (بار بار جمع) اور تقسیم (برابر بانٹنا)',
    originalContent: 'ضرب (×) ایک ہی عدد کو بار بار جمع کرنے کا تیز طریقہ ہے۔ مثال: 4 × 3 کا مطلب 3 کو چار بار جمع کرنا ہے (3 + 3 + 3 + 3 = 12)۔ تقسیم (÷) کا مطلب چیزوں کو برابر حصوں میں بانٹنا ہے۔ مثال: 12 سیب 3 بچوں میں برابر بانٹیں تو ہر بچے کو 12 ÷ 3 = 4 سیب ملیں گے۔',
    normalizedContent: 'ضرب تقسیم برابر بانٹنا پہاڑا multiplication division zarb taqseem pahara',
    sourcePage: 'صفحہ 42', sourceSection: 'باب 3.1 ضرب اور تقسیم', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['ضرب', 'تقسیم', 'پہاڑا', 'zarb', 'taqseem']
  },
  {
    id: 'chk_c3_e1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_3', subjectId: 'sub_eng',
    textbookId: 'tb_fed_c3_eng', chapterId: 'ch_c3_eng_1', topicId: 'top_c3_eng_grammar', objectiveId: 'obj_c3_e1',
    languageCode: 'en', contentType: 'explanation', chunkTitle: 'Nouns and Verbs in Simple Sentences',
    originalContent: 'A Noun is a naming word for a person, place, animal, or thing (examples: Ali, Islamabad, cat, book). A Verb is an action word that tells what someone or something does (examples: reads, runs, writes, eats). In "Ali reads a book", Ali and book are nouns, and reads is the verb.',
    normalizedContent: 'noun naming word person place animal thing verb action word sentence ali reads book ism fail jumla',
    sourcePage: 'Page 21', sourceSection: 'Unit 2.2 Grammar — Nouns & Verbs', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['noun', 'verb', 'sentence', 'grammar', 'ism', 'fail', 'jumla']
  },
  {
    id: 'chk_c4_m1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_4', subjectId: 'sub_math',
    textbookId: 'tb_fed_c4_math', chapterId: 'ch_c4_math_1', topicId: 'top_c4_math_fractions', objectiveId: 'obj_c4_m1',
    languageCode: 'en', contentType: 'explanation', chunkTitle: 'Numerator, Denominator & Adding Like Fractions',
    originalContent: 'A fraction represents equal parts of a whole. The top number is the Numerator (parts taken) and the bottom number is the Denominator (total equal parts). Like fractions have the same denominator. To add like fractions, add the numerators and keep the denominator the same: 2/7 + 3/7 = (2 + 3)/7 = 5/7.',
    normalizedContent: 'fraction equal parts numerator denominator like fractions add 2/7 + 3/7 = 5/7 kasar hisay jama',
    sourcePage: 'Page 56', sourceSection: 'Unit 4.1 Fractions', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['fraction', 'numerator', 'denominator', 'like fractions', 'kasar', 'hisay']
  },
  {
    id: 'chk_c5_m1_en', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_5', subjectId: 'sub_math',
    textbookId: 'tb_fed_c5_math', chapterId: 'ch_c5_math_1', topicId: 'top_c5_math_unlike_frac', objectiveId: 'obj_c5_m1',
    languageCode: 'en', contentType: 'worked_example', chunkTitle: 'Adding Unlike Fractions Using LCM',
    originalContent: 'Unlike fractions have different denominators (for example, 3/5 + 2/3). Step 1: Find the LCM of 5 and 3, which is 15. Step 2: Convert both fractions to denominator 15: 3/5 = 9/15 and 2/3 = 10/15. Step 3: Add numerators: 9/15 + 10/15 = 19/15 (or 1 whole and 4/15). Never add denominators directly!',
    normalizedContent: 'unlike fractions different denominators lcm common denominator 3/5 + 2/3 = 19/15 kasar jama',
    sourcePage: 'Page 48', sourceSection: 'Unit 3.2 Addition of Unlike Fractions', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['unlike fractions', 'lcm', 'common denominator', 'fraction', 'kasar']
  },
  {
    id: 'chk_c5_m1_ur', curriculumId: FEDERAL_CURRICULUM_ID, classId: 'cls_fed_5', subjectId: 'sub_math',
    textbookId: 'tb_fed_c5_math', chapterId: 'ch_c5_math_1', topicId: 'top_c5_math_unlike_frac', objectiveId: 'obj_c5_m1',
    languageCode: 'ur', contentType: 'worked_example', chunkTitle: 'مختلف مخرج والی کسور کی جمع (ذو اضعافِ اقل کے ذریعے)',
    originalContent: 'مختلف مخرج والی کسور (جیسے 3/5 + 2/3) کو جمع کرنے کے لیے پہلے دونوں مخرجوں (5 اور 3) کا ذو اضعافِ اقل (LCM = 15) معلوم کریں۔ پھر دونوں کسور کو ہم مخرج بنائیں: 3/5 = 9/15 اور 2/3 = 10/15۔ اب شمار کنندہ جمع کریں: 9/15 + 10/15 = 19/15۔ یاد رکھیں: مخرج کو کبھی آپس میں جمع نہ کریں!',
    normalizedContent: 'کسور مخرج شمار کنندہ ذو اضعاف اقل جمع unlike fractions lcm kasar',
    sourcePage: 'صفحہ 48', sourceSection: 'باب 3.2 مختلف مخرج والی کسور', contentVersion: 1, approvalStatus: 'approved',
    keywords: ['کسور', 'مخرج', 'شمار کنندہ', 'kasar']
  }
];

export const FEDERAL_TOPIC_EXPLANATIONS: AiUstadTopicExplanation[] = [
  // Helper entries for top_c1_math_counting
  { id: 'exp_c1m1_intro', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'introduction', explanationContent: 'Welcome! Today we will learn how to count objects and group them into Tens and Ones.', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_simple', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'simple_explanation', explanationContent: 'When you have 10 pencils, tie them in 1 bundle — that is 1 Ten! Extra single pencils are Ones. So 1 bundle and 4 pencils = 14.', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_detail', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'detailed_explanation', explanationContent: 'In any 2-digit number, the digit on the right shows Ones (1s) and the digit on the left shows Tens (10s). For 36, 3 is in the Tens place (value 30) and 6 is in the Ones place (value 6).', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_ex', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'example', explanationContent: 'Example: 42 = 4 Tens (40) + 2 Ones (2). 50 = 5 Tens (50) + 0 Ones (0).', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_hint', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'hint', explanationContent: 'Hint: Look at the LEFT digit for Tens and the RIGHT digit for Ones.', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_mistake', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'common_mistake', explanationContent: 'Common Mistake: Mixing up 24 (2 Tens, 4 Ones) with 42 (4 Tens, 2 Ones). Always check which digit is on the left!', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_rev', topicId: 'top_c1_math_counting', languageCode: 'en', explanationType: 'revision_summary', explanationContent: 'Quick Revision: 10 Ones = 1 Ten. Left digit = Tens, Right digit = Ones. Example: 27 = 20 + 7.', sourceChunkIds: ['chk_c1_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c1m1_ur_simple', topicId: 'top_c1_math_counting', languageCode: 'ur', explanationType: 'simple_explanation', explanationContent: 'جب 10 پنسلیں جمع ہو جائیں تو ایک گٹھا بن جاتا ہے — اسے 1 دہائی کہتے ہیں۔ باقی الگ پنسلیں اکائی ہوتی ہیں۔ جیسے 24 میں 2 دہائیاں اور 4 اکائیاں ہیں۔', sourceChunkIds: ['chk_c1_m1_ur'], approvalStatus: 'approved' },

  // top_c5_math_unlike_frac
  { id: 'exp_c5m1_intro', topicId: 'top_c5_math_unlike_frac', languageCode: 'en', explanationType: 'introduction', explanationContent: 'In Class 5 Federal Mathematics, we learn to add and subtract fractions that have different denominators using the Least Common Multiple (LCM).', sourceChunkIds: ['chk_c5_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c5m1_simple', topicId: 'top_c5_math_unlike_frac', languageCode: 'en', explanationType: 'simple_explanation', explanationContent: 'You can only add pieces of the same size! First make the bottom numbers (denominators) equal using their LCM, then add the top numbers (numerators).', sourceChunkIds: ['chk_c5_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c5m1_ex', topicId: 'top_c5_math_unlike_frac', languageCode: 'en', explanationType: 'example', explanationContent: 'Worked Example: 3/5 + 2/3 → LCM(5, 3) = 15 → (3×3)/15 + (2×5)/15 = 9/15 + 10/15 = 19/15.', sourceChunkIds: ['chk_c5_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c5m1_mistake', topicId: 'top_c5_math_unlike_frac', languageCode: 'en', explanationType: 'common_mistake', explanationContent: 'Common Mistake: Adding 3/5 + 2/3 as (3+2)/(5+3) = 5/8. Never add denominators directly!', sourceChunkIds: ['chk_c5_m1_en'], approvalStatus: 'approved' },
  { id: 'exp_c5m1_rev', topicId: 'top_c5_math_unlike_frac', languageCode: 'en', explanationType: 'revision_summary', explanationContent: '3-Step Rule: (1) Find LCM of denominators, (2) Convert to equivalent fractions, (3) Add or subtract numerators only.', sourceChunkIds: ['chk_c5_m1_en'], approvalStatus: 'approved' }
];

export const FEDERAL_SEED_QUESTIONS: SeedQuestionItem[] = [
  // Class 1 Math — Counting & Place Value
  {
    id: 'q_c1_m1_1', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    questionType: 'mcq', questionText: 'In the number 35, how many Tens are there?',
    options: [
      { code: 'A', text: '3 Tens', isCorrect: true },
      { code: 'B', text: '5 Tens', isCorrect: false },
      { code: 'C', text: '8 Tens', isCorrect: false },
      { code: 'D', text: '35 Tens', isCorrect: false }
    ],
    answerKey: '3 Tens', explanation: 'In 35, the left digit 3 is in the Tens place (30) and 5 is in the Ones place.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m1_2', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    questionType: 'true_false', questionText: 'True or False: 10 Ones make 1 Ten.',
    options: [
      { code: 'T', text: 'True', isCorrect: true },
      { code: 'F', text: 'False', isCorrect: false }
    ],
    answerKey: 'True', explanation: 'Yes! Bundling 10 Ones together always makes 1 Ten.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m1_3', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    questionType: 'fill_blank', questionText: 'Fill in the blank: 4 Tens and 2 Ones make the number ____.',
    answerKey: '42', acceptedAliases: ['42', 'forty two', 'forty-two'],
    explanation: '4 Tens = 40 and 2 Ones = 2; 40 + 2 = 42.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m1_4', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    questionType: 'mcq', questionText: 'Which number has 6 Tens and 0 Ones?',
    options: [
      { code: 'A', text: '6', isCorrect: false },
      { code: 'B', text: '60', isCorrect: true },
      { code: 'C', text: '16', isCorrect: false },
      { code: 'D', text: '66', isCorrect: false }
    ],
    answerKey: '60', explanation: '6 Tens = 60 and 0 Ones = 0, giving 60.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m1_5', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_1', topicId: 'top_c1_math_counting', objectiveId: 'obj_c1_m1',
    questionType: 'short_answer', questionText: 'Write the Ones digit of the number 78.',
    answerKey: '8', acceptedAliases: ['8', 'eight'],
    explanation: 'In 78, the right-hand digit is 8, which is in the Ones place.', languageCode: 'en', difficultyLevel: 'foundational'
  },

  // Class 1 Math — Addition & Subtraction
  {
    id: 'q_c1_m2_1', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_2', topicId: 'top_c1_math_add', objectiveId: 'obj_c1_m2',
    questionType: 'mcq', questionText: 'What is 8 + 5?',
    options: [
      { code: 'A', text: '12', isCorrect: false },
      { code: 'B', text: '13', isCorrect: true },
      { code: 'C', text: '14', isCorrect: false },
      { code: 'D', text: '3', isCorrect: false }
    ],
    answerKey: '13', explanation: 'Counting 5 forward from 8 gives 13.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m2_2', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_2', topicId: 'top_c1_math_add', objectiveId: 'obj_c1_m2',
    questionType: 'fill_blank', questionText: 'Ali had 14 pencils and gave away 6. How many pencils are left? ____',
    answerKey: '8', acceptedAliases: ['8', '8 pencils', 'eight'],
    explanation: '14 - 6 = 8 pencils left.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m2_3', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_2', topicId: 'top_c1_math_add', objectiveId: 'obj_c1_m2',
    questionType: 'true_false', questionText: 'True or False: 9 + 6 = 15.',
    options: [
      { code: 'T', text: 'True', isCorrect: true },
      { code: 'F', text: 'False', isCorrect: false }
    ],
    answerKey: 'True', explanation: '9 + 6 = 15 is mathematically true.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_m2_4', classId: 'cls_fed_1', subjectId: 'sub_math', chapterId: 'ch_c1_math_2', topicId: 'top_c1_math_add', objectiveId: 'obj_c1_m2',
    questionType: 'mcq', questionText: 'What is 17 - 9?',
    options: [
      { code: 'A', text: '7', isCorrect: false },
      { code: 'B', text: '8', isCorrect: true },
      { code: 'C', text: '9', isCorrect: false },
      { code: 'D', text: '10', isCorrect: false }
    ],
    answerKey: '8', explanation: '8 + 9 = 17, so 17 - 9 = 8.', languageCode: 'en', difficultyLevel: 'foundational'
  },

  // Class 1 English — Phonics & Vowels
  {
    id: 'q_c1_e1_1', classId: 'cls_fed_1', subjectId: 'sub_eng', chapterId: 'ch_c1_eng_1', topicId: 'top_c1_eng_phonics', objectiveId: 'obj_c1_e1',
    questionType: 'mcq', questionText: 'Which of the following is an English Vowel?',
    options: [
      { code: 'A', text: 'B', isCorrect: false },
      { code: 'B', text: 'E', isCorrect: true },
      { code: 'C', text: 'T', isCorrect: false },
      { code: 'D', text: 'M', isCorrect: false }
    ],
    answerKey: 'E', explanation: 'The five English vowels are A, E, I, O, and U.', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_e1_2', classId: 'cls_fed_1', subjectId: 'sub_eng', chapterId: 'ch_c1_eng_1', topicId: 'top_c1_eng_phonics', objectiveId: 'obj_c1_e1',
    questionType: 'fill_blank', questionText: 'How many letters are in the English alphabet? ____',
    answerKey: '26', acceptedAliases: ['26', 'twenty six', 'twenty-six'],
    explanation: 'There are 26 letters in the English alphabet (5 vowels + 21 consonants).', languageCode: 'en', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_e1_3', classId: 'cls_fed_1', subjectId: 'sub_eng', chapterId: 'ch_c1_eng_1', topicId: 'top_c1_eng_phonics', objectiveId: 'obj_c1_e1',
    questionType: 'mcq', questionText: 'Which vowel is in the word "SUN"?',
    options: [
      { code: 'A', text: 'A', isCorrect: false },
      { code: 'B', text: 'I', isCorrect: false },
      { code: 'C', text: 'U', isCorrect: true },
      { code: 'D', text: 'O', isCorrect: false }
    ],
    answerKey: 'U', explanation: 'In S-U-N, the middle letter U is the vowel.', languageCode: 'en', difficultyLevel: 'foundational'
  },

  // Class 1 Urdu — Huroof & Musawitay
  {
    id: 'q_c1_u1_1', classId: 'cls_fed_1', subjectId: 'sub_urdu', chapterId: 'ch_c1_urdu_1', topicId: 'top_c1_urdu_huroof', objectiveId: 'obj_c1_u1',
    questionType: 'mcq', questionText: 'اردو میں بنیادی مصوتے کتنے ہیں؟',
    options: [
      { code: 'A', text: '2', isCorrect: false },
      { code: 'B', text: '4 (ا، و، ی، ے)', isCorrect: true },
      { code: 'C', text: '6', isCorrect: false },
      { code: 'D', text: '8', isCorrect: false }
    ],
    answerKey: '4 (ا، و، ی، ے)', explanation: 'اردو کے چار بنیادی مصوتے الف (ا)، واؤ (و)، چھوٹی ی (ی) اور بڑی ے (ے) ہیں۔', languageCode: 'ur', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_u1_2', classId: 'cls_fed_1', subjectId: 'sub_urdu', chapterId: 'ch_c1_urdu_1', topicId: 'top_c1_urdu_huroof', objectiveId: 'obj_c1_u1',
    questionType: 'mcq', questionText: 'ب + ا مل کر کون سی آواز بناتے ہیں؟',
    options: [
      { code: 'A', text: 'با', isCorrect: true },
      { code: 'B', text: 'بو', isCorrect: false },
      { code: 'C', text: 'بی', isCorrect: false },
      { code: 'D', text: 'بے', isCorrect: false }
    ],
    answerKey: 'با', explanation: 'ب اور ا مل کر "با" بناتے ہیں، جیسے "بابا"۔', languageCode: 'ur', difficultyLevel: 'foundational'
  },
  {
    id: 'q_c1_u1_3', classId: 'cls_fed_1', subjectId: 'sub_urdu', chapterId: 'ch_c1_urdu_1', topicId: 'top_c1_urdu_huroof', objectiveId: 'obj_c1_u1',
    questionType: 'true_false', questionText: 'درست یا غلط: لفظ "چابی" میں مصوتہ "ا" اور "ی" شامل ہیں۔',
    options: [
      { code: 'T', text: 'درست (True)', isCorrect: true },
      { code: 'F', text: 'غلط (False)', isCorrect: false }
    ],
    answerKey: 'درست (True)', explanation: 'چ + ا + ب + ی = چابی، جس میں ا اور ی دونوں مصوتے ہیں۔', languageCode: 'ur', difficultyLevel: 'foundational'
  },

  // Class 3 Math — Multiplication & Division
  {
    id: 'q_c3_m1_1', classId: 'cls_fed_3', subjectId: 'sub_math', chapterId: 'ch_c3_math_1', topicId: 'top_c3_math_muldiv', objectiveId: 'obj_c3_m1',
    questionType: 'mcq', questionText: 'What is 6 × 4?',
    options: [
      { code: 'A', text: '20', isCorrect: false },
      { code: 'B', text: '24', isCorrect: true },
      { code: 'C', text: '10', isCorrect: false },
      { code: 'D', text: '28', isCorrect: false }
    ],
    answerKey: '24', explanation: '6 × 4 = 4 + 4 + 4 + 4 + 4 + 4 = 24.', languageCode: 'en', difficultyLevel: 'standard'
  },
  {
    id: 'q_c3_m1_2', classId: 'cls_fed_3', subjectId: 'sub_math', chapterId: 'ch_c3_math_1', topicId: 'top_c3_math_muldiv', objectiveId: 'obj_c3_m1',
    questionType: 'fill_blank', questionText: '20 mangoes are shared equally among 5 children. Each child gets ____ mangoes.',
    answerKey: '4', acceptedAliases: ['4', '4 mangoes', 'four'],
    explanation: '20 ÷ 5 = 4 mangoes for each child.', languageCode: 'en', difficultyLevel: 'standard'
  },
  {
    id: 'q_c3_m1_3', classId: 'cls_fed_3', subjectId: 'sub_math', chapterId: 'ch_c3_math_1', topicId: 'top_c3_math_muldiv', objectiveId: 'obj_c3_m1',
    questionType: 'true_false', questionText: 'True or False: Multiplication is repeated addition.',
    options: [
      { code: 'T', text: 'True', isCorrect: true },
      { code: 'F', text: 'False', isCorrect: false }
    ],
    answerKey: 'True', explanation: 'Yes! For example, 3 × 5 = 5 + 5 + 5 = 15.', languageCode: 'en', difficultyLevel: 'standard'
  },

  // Class 4 Math — Fractions
  {
    id: 'q_c4_m1_1', classId: 'cls_fed_4', subjectId: 'sub_math', chapterId: 'ch_c4_math_1', topicId: 'top_c4_math_fractions', objectiveId: 'obj_c4_m1',
    questionType: 'mcq', questionText: 'In the fraction 3/7, which number is the denominator?',
    options: [
      { code: 'A', text: '3', isCorrect: false },
      { code: 'B', text: '7', isCorrect: true },
      { code: 'C', text: '10', isCorrect: false },
      { code: 'D', text: '4', isCorrect: false }
    ],
    answerKey: '7', explanation: 'The bottom number (7) is the denominator; it shows total equal parts.', languageCode: 'en', difficultyLevel: 'standard'
  },
  {
    id: 'q_c4_m1_2', classId: 'cls_fed_4', subjectId: 'sub_math', chapterId: 'ch_c4_math_1', topicId: 'top_c4_math_fractions', objectiveId: 'obj_c4_m1',
    questionType: 'fill_blank', questionText: 'Calculate: 2/7 + 3/7 = ____',
    answerKey: '5/7', acceptedAliases: ['5/7'],
    explanation: 'Keep the same denominator (7) and add the numerators: 2 + 3 = 5 → 5/7.', languageCode: 'en', difficultyLevel: 'standard'
  },
  {
    id: 'q_c4_m1_3', classId: 'cls_fed_4', subjectId: 'sub_math', chapterId: 'ch_c4_math_1', topicId: 'top_c4_math_fractions', objectiveId: 'obj_c4_m1',
    questionType: 'true_false', questionText: 'True or False: When adding like fractions, we add both numerators and denominators.',
    options: [
      { code: 'T', text: 'True', isCorrect: false },
      { code: 'F', text: 'False', isCorrect: true }
    ],
    answerKey: 'False', explanation: 'False! We only add the numerators and keep the common denominator unchanged.', languageCode: 'en', difficultyLevel: 'standard'
  },

  // Class 5 Math — Unlike Fractions
  {
    id: 'q_c5_m1_1', classId: 'cls_fed_5', subjectId: 'sub_math', chapterId: 'ch_c5_math_1', topicId: 'top_c5_math_unlike_frac', objectiveId: 'obj_c5_m1',
    questionType: 'mcq', questionText: 'What is the Least Common Multiple (LCM) of 5 and 3?',
    options: [
      { code: 'A', text: '8', isCorrect: false },
      { code: 'B', text: '15', isCorrect: true },
      { code: 'C', text: '10', isCorrect: false },
      { code: 'D', text: '30', isCorrect: false }
    ],
    answerKey: '15', explanation: 'Multiples of 5: 5, 10, 15... Multiples of 3: 3, 6, 9, 12, 15... The smallest common multiple is 15.', languageCode: 'en', difficultyLevel: 'stretch'
  },
  {
    id: 'q_c5_m1_2', classId: 'cls_fed_5', subjectId: 'sub_math', chapterId: 'ch_c5_math_1', topicId: 'top_c5_math_unlike_frac', objectiveId: 'obj_c5_m1',
    questionType: 'fill_blank', questionText: 'Calculate: 3/5 + 2/3 = ____ (write as an improper fraction like 19/15)',
    answerKey: '19/15', acceptedAliases: ['19/15', '1 4/15'],
    explanation: '3/5 = 9/15 and 2/3 = 10/15. Adding numerators: 9/15 + 10/15 = 19/15.', languageCode: 'en', difficultyLevel: 'stretch'
  },
  {
    id: 'q_c5_m1_3', classId: 'cls_fed_5', subjectId: 'sub_math', chapterId: 'ch_c5_math_1', topicId: 'top_c5_math_unlike_frac', objectiveId: 'obj_c5_m1',
    questionType: 'mcq', questionText: 'What is 1/2 + 1/4?',
    options: [
      { code: 'A', text: '2/6', isCorrect: false },
      { code: 'B', text: '3/4', isCorrect: true },
      { code: 'C', text: '1/6', isCorrect: false },
      { code: 'D', text: '2/4', isCorrect: false }
    ],
    answerKey: '3/4', explanation: 'LCM(2, 4) = 4. 1/2 = 2/4, so 2/4 + 1/4 = 3/4.', languageCode: 'en', difficultyLevel: 'stretch'
  }
];
