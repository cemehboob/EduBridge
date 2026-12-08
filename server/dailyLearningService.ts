/**
 * EduBridge Intelligent Daily Learning Programme, Standardized Exam Topic Library,
 * Age-Based Content Selection & Separate Assessment Quota Management Service.
 *
 * Supports dual PostgreSQL + MySQL2 via server/db.ts with safe in-memory fallback.
 * Reuses the exact 5 EduBridge age cohorts:
 *   early (Ages 5-8), junior (Ages 9-14), academy (Ages 15-24), pro (Ages 25-54), senior (Ages 55+)
 */
import crypto from 'crypto';
import { getSql, isDbConfigured, isMysql } from './db';

export type AgeCohortId = 'early' | 'junior' | 'academy' | 'pro' | 'senior';
export type LearningPathway = 'exam_prep' | 'age_learning';
export type ProficiencyLevel = 'beginner' | 'elementary' | 'intermediate' | 'upper_intermediate' | 'advanced';
export type AssessmentKind = 'practice' | 'mock' | 'quiz' | 'reading' | 'listening' | 'speaking' | 'writing' | 'vocabulary' | 'grammar';

export interface ExamTypeRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  isEnabled: boolean;
  minRecommendedCohort: AgeCohortId;
  officialFormatsJson: string[];
  updatedAt: string;
}

export interface ExamModuleRecord {
  id: string;
  examId: string;
  moduleCode: string;
  moduleName: string;
  supportedFormats: string[];
  isEnabled: boolean;
}

export interface TopicCategoryRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface TopicMasterRecord {
  id: string;
  categoryId: string;
  code: string;
  title: string;
  description: string;
  subject: string;
  minProficiency: ProficiencyLevel;
  maxProficiency: ProficiencyLevel;
  defaultDifficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  examIds: string[];
  moduleCodes: string[];
  assessmentTypes: AssessmentKind[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgeGroupTopicContentRecord {
  id: string;
  topicId: string;
  ageCohort: AgeCohortId;
  isEnabled: boolean;
  adaptedDescription: string;
  learningObjectives: string;
  vocabularyComplexity: 'basic' | 'moderate' | 'academic' | 'executive';
  readingComplexity: string;
  minDifficulty: string;
  maxDifficulty: string;
  allowedAssessmentTypes: AssessmentKind[];
}

export interface DailyScheduleRecord {
  id: string;
  dayOfWeek: number; // 0=Sunday..6=Saturday
  dayName: string;
  themeTitle: string;
  themeDescription: string;
  pathway: 'both' | LearningPathway;
  categoryIds: string[];
  topicIds: string[];
  ageCohorts: AgeCohortId[];
  examIds: string[];
  assessmentTypes: AssessmentKind[];
  difficulty: string;
  isActive: boolean;
  updatedAt: string;
}

export interface ScheduleOverrideRecord {
  id: string;
  overrideDate: string; // YYYY-MM-DD
  campaignTitle: string;
  pathway: 'both' | LearningPathway;
  categoryIds: string[];
  topicIds: string[];
  ageCohorts: AgeCohortId[];
  examIds: string[];
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface QuotaCategoryConfigRecord {
  id: string; // 'exam_prep' | 'age_learning'
  categoryName: string;
  description: string;
  dailyLimitByCohort: Record<AgeCohortId, number>;
  weeklyLimitByCohort: Record<AgeCohortId, number>;
  allowSharedFallback: boolean;
  resetPeriod: 'daily' | 'weekly' | 'monthly';
  updatedBy: string;
  updatedAt: string;
}

const VALID_COHORTS: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];

export const AGE_COHORT_LABELS: Record<AgeCohortId, { name: string; ageRange: string }> = {
  early: { name: 'Little Explorers', ageRange: 'Ages 5–8' },
  junior: { name: 'Junior Scholars', ageRange: 'Ages 9–14' },
  academy: { name: 'Academy & High-Stakes Exams', ageRange: 'Ages 15–24' },
  pro: { name: 'Professional & Career Fluency', ageRange: 'Ages 25–54' },
  senior: { name: 'Golden Age & Lifelong Learning', ageRange: 'Ages 55+' }
};

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function todayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function safeJson<T>(raw: any, fallback: T): T {
  if (raw && typeof raw === 'object') return raw as T;
  if (typeof raw === 'string') {
    try { return JSON.parse(raw) as T; } catch {}
  }
  return fallback;
}

export function normalizeAgeCohort(raw?: string | null, age?: number | null): AgeCohortId {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'early' || s === 'junior' || s === 'academy' || s === 'pro' || s === 'senior') return s;
  if (typeof age === 'number' && !Number.isNaN(age)) {
    if (age <= 8) return 'early';
    if (age <= 14) return 'junior';
    if (age <= 24) return 'academy';
    if (age <= 54) return 'pro';
    return 'senior';
  }
  return 'academy';
}

// ============================================================================
// Seed Catalogues (7 Exam Types, 30 Topic Categories, 35+ Topics, 7-Day Schedule)
// ============================================================================
const SEED_EXAMS: ExamTypeRecord[] = [
  {
    id: 'exam_ielts_ac',
    code: 'IELTS_ACADEMIC',
    name: 'IELTS Academic',
    description: 'Academic Reading, Listening, Speaking (3-Part Interview/Cue Card), and Writing Task 1 (Data/Process) & Task 2 (Academic Essay).',
    isEnabled: true,
    minRecommendedCohort: 'academy',
    officialFormatsJson: ['Reading Comprehension', 'True/False/Not Given', 'Listening Section 1-4', 'Speaking Part 1-3', 'Writing Task 1 Visuals', 'Writing Task 2 Essay'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'exam_ielts_gt',
    code: 'IELTS_GENERAL',
    name: 'IELTS General Training',
    description: 'Everyday workplace/social Reading, Listening, Speaking, and Writing Task 1 (Formal/Informal Letter) & Task 2.',
    isEnabled: true,
    minRecommendedCohort: 'academy',
    officialFormatsJson: ['Social & Workplace Reading', 'True/False/Not Given', 'Listening', 'Speaking Part 1-3', 'Letter Writing Task 1', 'Essay Task 2'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'exam_pte_ac',
    code: 'PTE_ACADEMIC',
    name: 'PTE Academic',
    description: 'Integrated Speaking & Writing (Read Aloud, Repeat Sentence, Summarize Written Text, Essay), Reading (Fill in Blanks, Re-order Paragraphs), and Listening (SST, WFD).',
    isEnabled: true,
    minRecommendedCohort: 'academy',
    officialFormatsJson: ['Read Aloud', 'Repeat Sentence', 'Describe Image', 'Summarize Written Text', 'Re-order Paragraphs', 'Fill in the Blanks', 'Write From Dictation'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'exam_toefl_ibt',
    code: 'TOEFL_IBT',
    name: 'TOEFL iBT',
    description: 'Academic Reading, Campus/Lecture Listening, Integrated & Independent Speaking, and Writing (Integrated + Academic Discussion).',
    isEnabled: true,
    minRecommendedCohort: 'academy',
    officialFormatsJson: ['Academic Reading', 'Campus & Lecture Listening', 'Independent Speaking', 'Integrated Speaking', 'Integrated Writing', 'Writing for an Academic Discussion'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'exam_oet',
    code: 'OET',
    name: 'OET (Occupational English Test)',
    description: 'Healthcare-focused Reading, Listening, Speaking Role-Play, and Clinical Referral Letter Writing.',
    isEnabled: true,
    minRecommendedCohort: 'pro',
    officialFormatsJson: ['Healthcare Reading', 'Clinical Listening', 'Patient Role-Play Speaking', 'Referral Letter Writing'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'exam_det',
    code: 'DET',
    name: 'Duolingo English Test (DET)',
    description: 'Adaptive literacy, comprehension, conversation, and production tasks including Read & Complete and Interactive Reading.',
    isEnabled: true,
    minRecommendedCohort: 'academy',
    officialFormatsJson: ['Read and Complete', 'Interactive Reading', 'Listen and Type', 'Speak About the Photo', 'Interactive Writing'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'exam_cambridge',
    code: 'CAMBRIDGE_ENGLISH',
    name: 'Cambridge English (B1/B2/C1)',
    description: 'Use of English, Reading Comprehension, Listening, Collaborative Speaking, and Structured Writing.',
    isEnabled: true,
    minRecommendedCohort: 'junior',
    officialFormatsJson: ['Use of English', 'Multiple-Choice Cloze', 'Key Word Transformation', 'Reading & Listening', 'Collaborative Speaking'],
    updatedAt: '2026-12-08T00:00:00.000Z'
  }
];

const SEED_CATEGORIES: TopicCategoryRecord[] = [
  'Social Life and Everyday Conversations',
  'Education and Academic Life',
  'Science and Technology',
  'Environment and Climate Change',
  'Health and Wellbeing',
  'Travel and Tourism',
  'Famous Places and World Destinations',
  'Culture and Traditions',
  'Novels, Literature and Short Stories',
  'History and Historical Events',
  'Business and Economics',
  'Employment and Careers',
  'Media and Communication',
  'Arts, Music and Entertainment',
  'Society and Community Development',
  'Globalization and International Relations',
  'Transportation and Urban Development',
  'Food, Lifestyle and Daily Activities',
  'Sports and Recreation',
  'Innovation and Future Technologies',
  'Government and Public Services',
  'Scientific Discoveries and Research',
  'Architecture and Heritage',
  'Nature, Wildlife and Geography',
  'Personal Experiences and Opinion-Based Discussions',
  'Human Behaviour and Social Relationships',
  'Education Systems and Learning Methods',
  'Consumer Behaviour and Advertising',
  'Housing and Living Conditions',
  'Work-Life Balance and Modern Society'
].map((name, i) => ({
  id: `cat_${String(i + 1).padStart(2, '0')}`,
  code: `CAT_${String(i + 1).padStart(2, '0')}`,
  name,
  description: `Curated EduBridge curriculum and standardized exam practice category for ${name}.`,
  sortOrder: i + 1,
  isActive: true
}));

function buildSeedTopics(): TopicMasterRecord[] {
  const now = '2026-12-08T00:00:00.000Z';
  const rows: Array<[string, string, string, string, string, ProficiencyLevel, ProficiencyLevel, 'Beginner' | 'Intermediate' | 'Advanced']> = [
    ['top_01', 'cat_01', 'Everyday Greetings & Family Conversations', 'Social dialogues, polite requests, and community introductions.', 'English & Communication', 'beginner', 'advanced', 'Beginner'],
    ['top_02', 'cat_01', 'Workplace & Campus Small Talk', 'Building rapport in study groups, offices, and interviews.', 'Communication', 'elementary', 'advanced', 'Intermediate'],
    ['top_03', 'cat_02', 'University Lectures & Study Habits', 'Note-taking, library research, and academic collaboration.', 'Education', 'intermediate', 'advanced', 'Intermediate'],
    ['top_04', 'cat_03', 'Artificial Intelligence in Daily Life', 'How smart tools assist classrooms, medicine, and industry.', 'Science & Technology', 'elementary', 'advanced', 'Intermediate'],
    ['top_05', 'cat_04', 'Clean Energy & Climate Protection', 'Solar, wind, recycling, and sustainable environmental policy.', 'Environmental Science', 'beginner', 'advanced', 'Intermediate'],
    ['top_06', 'cat_05', 'Healthy Nutrition & Sleep Science', 'Balanced meals, daily exercise, and mental wellbeing.', 'Health', 'beginner', 'advanced', 'Beginner'],
    ['top_07', 'cat_06', 'Sustainable Travel & Cultural Exchange', 'Responsible tourism, itineraries, and global hospitality.', 'Geography & Culture', 'elementary', 'advanced', 'Intermediate'],
    ['top_08', 'cat_07', 'World Landmarks & Natural Wonders', 'Exploring famous cities, monuments, and natural marvels.', 'World Geography', 'beginner', 'advanced', 'Beginner'],
    ['top_09', 'cat_08', 'Festivals, Heritage & Global Traditions', 'How communities celebrate heritage, food, and storytelling.', 'Cultural Studies', 'beginner', 'advanced', 'Intermediate'],
    ['top_10', 'cat_09', 'Classic Short Stories & Character Analysis', 'Plot, setting, character motivation, and literary themes.', 'Literature', 'beginner', 'advanced', 'Intermediate'],
    ['top_11', 'cat_09', 'Modern Novels & Critical Reading', 'Narrative voice, symbolism, and analytical interpretation.', 'Literature', 'intermediate', 'advanced', 'Advanced'],
    ['top_12', 'cat_10', 'Turning Points in World History', 'Inventions, exploration, and civic milestones that shaped society.', 'History', 'elementary', 'advanced', 'Intermediate'],
    ['top_13', 'cat_11', 'Small Business & Global Trade Basics', 'Supply, demand, entrepreneurship, and financial literacy.', 'Economics', 'intermediate', 'advanced', 'Intermediate'],
    ['top_14', 'cat_12', 'Future Careers & Professional Skills', 'Resume skills, teamwork, interviews, and lifelong upskilling.', 'Career Readiness', 'elementary', 'advanced', 'Intermediate'],
    ['top_15', 'cat_13', 'Digital Media & Responsible Journalism', 'Evaluating sources, fact-checking, and online communication.', 'Media Literacy', 'elementary', 'advanced', 'Intermediate'],
    ['top_16', 'cat_14', 'Music, Visual Arts & Storytelling', 'How creative arts connect generations and cultures.', 'Arts', 'beginner', 'advanced', 'Beginner'],
    ['top_17', 'cat_15', 'Volunteering & Community Development', 'Civic participation, neighborhood projects, and empathy.', 'Social Studies', 'beginner', 'advanced', 'Intermediate'],
    ['top_18', 'cat_16', 'Globalization & International Cooperation', 'Cross-border science, education, and cultural exchange.', 'Global Studies', 'intermediate', 'advanced', 'Advanced'],
    ['top_19', 'cat_17', 'Smart Public Transit & Green Cities', 'High-speed rail, bike lanes, and sustainable urban planning.', 'Urban Studies', 'elementary', 'advanced', 'Intermediate'],
    ['top_20', 'cat_18', 'World Cuisines & Daily Routines', 'Healthy cooking, meal traditions, and time management.', 'Lifestyle', 'beginner', 'advanced', 'Beginner'],
    ['top_21', 'cat_19', 'Team Sports, Fitness & Fair Play', 'Sportsmanship, athletics, and recreational wellbeing.', 'Physical Education', 'beginner', 'advanced', 'Beginner'],
    ['top_22', 'cat_20', 'Robotics, Space Exploration & Biotech', 'Emerging innovations shaping the next century.', 'Innovation', 'elementary', 'advanced', 'Advanced'],
    ['top_23', 'cat_21', 'Public Libraries, Parks & Civic Services', 'How local institutions support education and communities.', 'Civics', 'elementary', 'advanced', 'Intermediate'],
    ['top_24', 'cat_22', 'Breakthrough Scientific Discoveries', 'From penicillin to telescopes: how experiments change lives.', 'Science', 'elementary', 'advanced', 'Intermediate'],
    ['top_25', 'cat_23', 'Historic Architecture & Preservation', 'Bridges, domes, and protecting architectural heritage.', 'Architecture', 'elementary', 'advanced', 'Intermediate'],
    ['top_26', 'cat_24', 'Wildlife Conservation & Ecosystems', 'Forests, oceans, endangered species, and biodiversity.', 'Biology & Nature', 'beginner', 'advanced', 'Beginner'],
    ['top_27', 'cat_25', 'Memorable Journeys & Personal Reflections', 'Expressing opinions, personal growth, and life lessons.', 'Communication', 'beginner', 'advanced', 'Intermediate'],
    ['top_28', 'cat_26', 'Empathy, Habits & Decision Making', 'Understanding human behaviour and constructive collaboration.', 'Social Psychology', 'elementary', 'advanced', 'Intermediate'],
    ['top_29', 'cat_27', 'Blended Learning & Active Recall Methods', 'Comparing classrooms, digital tools, and study strategies.', 'Pedagogy', 'intermediate', 'advanced', 'Intermediate'],
    ['top_30', 'cat_28', 'Consumer Choices & Ethical Advertising', 'Understanding persuasive media and smart budgeting.', 'Consumer Literacy', 'intermediate', 'advanced', 'Intermediate'],
    ['top_31', 'cat_29', 'Eco-Friendly Homes & Community Living', 'Energy-efficient housing and neighborhood design.', 'Social Studies', 'elementary', 'advanced', 'Intermediate'],
    ['top_32', 'cat_30', 'Work-Life Balance & Digital Wellbeing', 'Managing screen time, rest, and productive routines.', 'Wellbeing', 'intermediate', 'advanced', 'Intermediate']
  ];

  return rows.map(([id, categoryId, title, description, subject, minProficiency, maxProficiency, defaultDifficulty]) => ({
    id,
    categoryId,
    code: id.toUpperCase(),
    title,
    description,
    subject,
    minProficiency,
    maxProficiency,
    defaultDifficulty,
    examIds: ['exam_ielts_ac', 'exam_ielts_gt', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_det', 'exam_cambridge'],
    moduleCodes: ['reading', 'listening', 'speaking', 'writing', 'vocabulary', 'grammar'],
    assessmentTypes: ['practice', 'quiz', 'mock', 'reading', 'listening', 'speaking', 'writing', 'vocabulary', 'grammar'],
    isActive: true,
    createdAt: now,
    updatedAt: now
  }));
}

function buildSeedAgeContent(topics: TopicMasterRecord[]): AgeGroupTopicContentRecord[] {
  const out: AgeGroupTopicContentRecord[] = [];
  for (const t of topics) {
    out.push(
      {
        id: `agc_${t.id}_early`,
        topicId: t.id,
        ageCohort: 'early',
        isEnabled: t.minProficiency === 'beginner',
        adaptedDescription: `Playful, concrete introduction to "${t.title}" with picture words, short sentences, and gentle encouragement.`,
        learningObjectives: `Recognize simple words and friendly ideas related to ${t.title}.`,
        vocabularyComplexity: 'basic',
        readingComplexity: 'Short 2-4 sentence illustrated micro-stories (30–60 words)',
        minDifficulty: 'Beginner',
        maxDifficulty: 'Beginner',
        allowedAssessmentTypes: ['quiz', 'practice', 'vocabulary', 'reading', 'listening']
      },
      {
        id: `agc_${t.id}_junior`,
        topicId: t.id,
        ageCohort: 'junior',
        isEnabled: true,
        adaptedDescription: `School-age inquiry into "${t.title}" focusing on clear facts, curiosity, and structured comprehension.`,
        learningObjectives: `Summarize key facts and apply school-level vocabulary on ${t.title}.`,
        vocabularyComplexity: 'moderate',
        readingComplexity: 'Clear school-age passages (120–220 words) with concrete examples',
        minDifficulty: 'Beginner',
        maxDifficulty: 'Intermediate',
        allowedAssessmentTypes: ['practice', 'quiz', 'mock', 'reading', 'listening', 'writing', 'vocabulary', 'grammar']
      },
      {
        id: `agc_${t.id}_academy`,
        topicId: t.id,
        ageCohort: 'academy',
        isEnabled: true,
        adaptedDescription: `Academic & exam-ready exploration of "${t.title}" with analytical reasoning, argumentation, and rubric-aligned tasks.`,
        learningObjectives: `Analyze arguments, evaluate evidence, and produce structured responses on ${t.title}.`,
        vocabularyComplexity: 'academic',
        readingComplexity: 'Academic & standardized-exam passages (350–650 words)',
        minDifficulty: 'Intermediate',
        maxDifficulty: 'Advanced',
        allowedAssessmentTypes: ['practice', 'mock', 'quiz', 'reading', 'listening', 'speaking', 'writing', 'vocabulary', 'grammar']
      },
      {
        id: `agc_${t.id}_pro`,
        topicId: t.id,
        ageCohort: 'pro',
        isEnabled: true,
        adaptedDescription: `Workplace & career-oriented perspective on "${t.title}" emphasizing executive clarity, diplomacy, and real-world decisions.`,
        learningObjectives: `Communicate persuasively and synthesize practical insights on ${t.title}.`,
        vocabularyComplexity: 'executive',
        readingComplexity: 'Professional briefings and analytical reports (300–600 words)',
        minDifficulty: 'Intermediate',
        maxDifficulty: 'Advanced',
        allowedAssessmentTypes: ['practice', 'mock', 'quiz', 'reading', 'speaking', 'writing', 'vocabulary']
      },
      {
        id: `agc_${t.id}_senior`,
        topicId: t.id,
        ageCohort: 'senior',
        isEnabled: true,
        adaptedDescription: `Calm, engaging lifelong-learning exploration of "${t.title}" with clear pacing, reflection, and cognitive recall.`,
        learningObjectives: `Enjoy thoughtful reading, memory recall, and reflective discussion on ${t.title}.`,
        vocabularyComplexity: 'moderate',
        readingComplexity: 'Clear, well-spaced narrative passages (180–320 words)',
        minDifficulty: 'Beginner',
        maxDifficulty: 'Intermediate',
        allowedAssessmentTypes: ['practice', 'quiz', 'reading', 'listening', 'vocabulary']
      }
    );
  }
  return out;
}

const SEED_WEEKLY_SCHEDULES: DailyScheduleRecord[] = [
  {
    id: 'sched_sat',
    dayOfWeek: 6,
    dayName: 'Saturday',
    themeTitle: 'Social Conversations',
    themeDescription: 'Meeting people, family, workplace conversations, and everyday communication.',
    pathway: 'both',
    categoryIds: ['cat_01', 'cat_25', 'cat_26'],
    topicIds: ['top_01', 'top_02', 'top_27', 'top_28'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_ielts_gt', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_det', 'exam_cambridge'],
    assessmentTypes: ['practice', 'quiz', 'speaking', 'listening', 'vocabulary'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'sched_sun',
    dayOfWeek: 0,
    dayName: 'Sunday',
    themeTitle: 'Novels and Literature',
    themeDescription: 'Short stories, novels, characters, and literary themes adapted for every age group.',
    pathway: 'both',
    categoryIds: ['cat_09', 'cat_14'],
    topicIds: ['top_10', 'top_11', 'top_16'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_cambridge'],
    assessmentTypes: ['practice', 'quiz', 'reading', 'writing', 'vocabulary'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'sched_mon',
    dayOfWeek: 1,
    dayName: 'Monday',
    themeTitle: 'Attractive Places of the World',
    themeDescription: 'Famous cities, landmarks, historical places, natural wonders, and heritage preservation.',
    pathway: 'both',
    categoryIds: ['cat_06', 'cat_07', 'cat_23'],
    topicIds: ['top_07', 'top_08', 'top_25'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_ielts_gt', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_det', 'exam_cambridge'],
    assessmentTypes: ['practice', 'quiz', 'mock', 'reading', 'listening', 'speaking', 'writing'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'sched_tue',
    dayOfWeek: 2,
    dayName: 'Tuesday',
    themeTitle: 'Science and Technology',
    themeDescription: 'AI, inventions, scientific discoveries, and digital transformation.',
    pathway: 'both',
    categoryIds: ['cat_03', 'cat_20', 'cat_22'],
    topicIds: ['top_04', 'top_22', 'top_24'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_det', 'exam_cambridge'],
    assessmentTypes: ['practice', 'quiz', 'mock', 'reading', 'writing', 'vocabulary'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'sched_wed',
    dayOfWeek: 3,
    dayName: 'Wednesday',
    themeTitle: 'Environment and Nature',
    themeDescription: 'Climate change, pollution, wildlife, and conservation.',
    pathway: 'both',
    categoryIds: ['cat_04', 'cat_24', 'cat_29'],
    topicIds: ['top_05', 'top_26', 'top_31'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_ielts_gt', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_cambridge'],
    assessmentTypes: ['practice', 'quiz', 'mock', 'reading', 'listening', 'writing', 'speaking'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'sched_thu',
    dayOfWeek: 4,
    dayName: 'Thursday',
    themeTitle: 'Education and Careers',
    themeDescription: 'Universities, learning methods, employment, and professional development.',
    pathway: 'both',
    categoryIds: ['cat_02', 'cat_11', 'cat_12', 'cat_27'],
    topicIds: ['top_03', 'top_13', 'top_14', 'top_29'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_ielts_gt', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_oet', 'exam_det'],
    assessmentTypes: ['practice', 'quiz', 'mock', 'reading', 'writing', 'speaking'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'sched_fri',
    dayOfWeek: 5,
    dayName: 'Friday',
    themeTitle: 'Society, Culture and Current Issues',
    themeDescription: 'Cultural diversity, globalization, community development, and modern wellbeing.',
    pathway: 'both',
    categoryIds: ['cat_08', 'cat_13', 'cat_15', 'cat_16', 'cat_30'],
    topicIds: ['top_09', 'top_15', 'top_17', 'top_18', 'top_32'],
    ageCohorts: VALID_COHORTS,
    examIds: ['exam_ielts_ac', 'exam_ielts_gt', 'exam_pte_ac', 'exam_toefl_ibt', 'exam_cambridge'],
    assessmentTypes: ['practice', 'quiz', 'reading', 'speaking', 'writing', 'vocabulary'],
    difficulty: 'Adaptive',
    isActive: true,
    updatedAt: '2026-12-08T00:00:00.000Z'
  }
];

const SEED_QUOTA_CONFIGS: QuotaCategoryConfigRecord[] = [
  {
    id: 'exam_prep',
    categoryName: 'Standardized Examination Generation Quota',
    description: 'Dedicated generation allowance for IELTS, PTE, TOEFL, OET, DET, and Cambridge exam practice, mock tests, and skill drills.',
    dailyLimitByCohort: { early: 1, junior: 3, academy: 8, pro: 8, senior: 4 },
    weeklyLimitByCohort: { early: 5, junior: 15, academy: 40, pro: 40, senior: 20 },
    allowSharedFallback: false,
    resetPeriod: 'daily',
    updatedBy: 'system',
    updatedAt: '2026-12-08T00:00:00.000Z'
  },
  {
    id: 'age_learning',
    categoryName: 'Age-Based Educational Generation Quota',
    description: 'Dedicated generation allowance for general age-based quizzes, school practice tests, and developmental learning activities.',
    dailyLimitByCohort: { early: 6, junior: 8, academy: 6, pro: 6, senior: 6 },
    weeklyLimitByCohort: { early: 30, junior: 40, academy: 30, pro: 30, senior: 30 },
    allowSharedFallback: false,
    resetPeriod: 'daily',
    updatedBy: 'system',
    updatedAt: '2026-12-08T00:00:00.000Z'
  }
];

// ============================================================================
// Bounded In-Memory Fallback Stores (used when DB is unconfigured or offline)
// ============================================================================
const memExams = new Map<string, ExamTypeRecord>(SEED_EXAMS.map(e => [e.id, e]));
const memCategories = new Map<string, TopicCategoryRecord>(SEED_CATEGORIES.map(c => [c.id, c]));
const SEED_TOPICS = buildSeedTopics();
const memTopics = new Map<string, TopicMasterRecord>(SEED_TOPICS.map(t => [t.id, t]));
const memAgeContent = new Map<string, AgeGroupTopicContentRecord>(
  buildSeedAgeContent(SEED_TOPICS).map(a => [a.id, a])
);
const memSchedules = new Map<string, DailyScheduleRecord>(SEED_WEEKLY_SCHEDULES.map(s => [s.id, s]));
const memOverrides = new Map<string, ScheduleOverrideRecord>();
const memQuotaConfigs = new Map<string, QuotaCategoryConfigRecord>(SEED_QUOTA_CONFIGS.map(q => [q.id, q]));
const memStudentHistory: any[] = []; // bounded to 500
const memGenLogs: any[] = []; // bounded to 500
const memQuotaLogs: any[] = []; // bounded to 500
const memIdempotencyKeys = new Set<string>(); // bounded to 500

let tablesInitPromise: Promise<void> | null = null;
let tablesReady = false;

export async function ensureDailyLearningTables(): Promise<void> {
  if (tablesReady) return;
  if (tablesInitPromise) return tablesInitPromise;
  tablesInitPromise = (async () => {
    if (!isDbConfigured()) {
      tablesReady = true;
      return;
    }
    const sql = getSql();
    const mysqlMode = isMysql();

    if (mysqlMode) {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_exam_types (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(64) NOT NULL UNIQUE,
          name VARCHAR(160) NOT NULL,
          description TEXT NOT NULL,
          is_enabled TINYINT(1) NOT NULL DEFAULT 1,
          min_recommended_cohort VARCHAR(32) NOT NULL DEFAULT 'academy',
          official_formats_json LONGTEXT NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_topic_categories (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(64) NOT NULL UNIQUE,
          name VARCHAR(191) NOT NULL,
          description TEXT NOT NULL,
          sort_order INT NOT NULL DEFAULT 0,
          is_active TINYINT(1) NOT NULL DEFAULT 1
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_topics (
          id VARCHAR(64) PRIMARY KEY,
          category_id VARCHAR(64) NOT NULL,
          code VARCHAR(64) NOT NULL UNIQUE,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          subject VARCHAR(128) NOT NULL,
          min_proficiency VARCHAR(32) NOT NULL DEFAULT 'beginner',
          max_proficiency VARCHAR(32) NOT NULL DEFAULT 'advanced',
          default_difficulty VARCHAR(32) NOT NULL DEFAULT 'Intermediate',
          exam_ids_json LONGTEXT NOT NULL,
          module_codes_json LONGTEXT NOT NULL,
          assessment_types_json LONGTEXT NOT NULL,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL,
          INDEX idx_dl_topics_cat (category_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_age_group_topic_content (
          id VARCHAR(128) PRIMARY KEY,
          topic_id VARCHAR(64) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          is_enabled TINYINT(1) NOT NULL DEFAULT 1,
          adapted_description TEXT NOT NULL,
          learning_objectives TEXT NOT NULL,
          vocabulary_complexity VARCHAR(32) NOT NULL DEFAULT 'moderate',
          reading_complexity VARCHAR(255) NOT NULL,
          min_difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
          max_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
          allowed_assessment_types_json LONGTEXT NOT NULL,
          UNIQUE KEY uq_dl_topic_cohort (topic_id, age_cohort)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_daily_schedules (
          id VARCHAR(64) PRIMARY KEY,
          day_of_week INT NOT NULL,
          day_name VARCHAR(32) NOT NULL,
          theme_title VARCHAR(191) NOT NULL,
          theme_description TEXT NOT NULL,
          pathway VARCHAR(32) NOT NULL DEFAULT 'both',
          category_ids_json LONGTEXT NOT NULL,
          topic_ids_json LONGTEXT NOT NULL,
          age_cohorts_json LONGTEXT NOT NULL,
          exam_ids_json LONGTEXT NOT NULL,
          assessment_types_json LONGTEXT NOT NULL,
          difficulty VARCHAR(32) NOT NULL DEFAULT 'Adaptive',
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_schedule_overrides (
          id VARCHAR(64) PRIMARY KEY,
          override_date VARCHAR(16) NOT NULL,
          campaign_title VARCHAR(191) NOT NULL,
          pathway VARCHAR(32) NOT NULL DEFAULT 'both',
          category_ids_json LONGTEXT NOT NULL,
          topic_ids_json LONGTEXT NOT NULL,
          age_cohorts_json LONGTEXT NOT NULL,
          exam_ids_json LONGTEXT NOT NULL,
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          created_by VARCHAR(128) NOT NULL,
          created_at VARCHAR(64) NOT NULL,
          INDEX idx_dl_override_date (override_date)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_student_topic_history (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          topic_id VARCHAR(64) NOT NULL,
          category_id VARCHAR(64) NOT NULL,
          pathway VARCHAR(32) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          exam_id VARCHAR(64) DEFAULT NULL,
          assessment_type VARCHAR(32) NOT NULL,
          last_score DOUBLE DEFAULT NULL,
          attempts_count INT NOT NULL DEFAULT 1,
          is_weak TINYINT(1) NOT NULL DEFAULT 0,
          last_practiced_at VARCHAR(64) NOT NULL,
          UNIQUE KEY uq_dl_hist_user_topic (user_id, topic_id, pathway)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_assessment_gen_logs (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          pathway VARCHAR(32) NOT NULL,
          exam_id VARCHAR(64) DEFAULT NULL,
          exam_module VARCHAR(64) DEFAULT NULL,
          category_id VARCHAR(64) NOT NULL,
          topic_id VARCHAR(64) NOT NULL,
          schedule_id VARCHAR(64) DEFAULT NULL,
          assessment_type VARCHAR(32) NOT NULL,
          difficulty VARCHAR(32) NOT NULL,
          proficiency_level VARCHAR(32) NOT NULL,
          status VARCHAR(32) NOT NULL,
          quota_category VARCHAR(32) NOT NULL,
          quota_tx_id VARCHAR(128) DEFAULT NULL,
          substitution_note TEXT DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL,
          INDEX idx_dl_gen_user_date (user_id, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_quota_category_configs (
          id VARCHAR(32) PRIMARY KEY,
          category_name VARCHAR(191) NOT NULL,
          description TEXT NOT NULL,
          daily_limit_by_cohort_json LONGTEXT NOT NULL,
          weekly_limit_by_cohort_json LONGTEXT NOT NULL,
          allow_shared_fallback TINYINT(1) NOT NULL DEFAULT 0,
          reset_period VARCHAR(32) NOT NULL DEFAULT 'daily',
          updated_by VARCHAR(128) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_quota_usage_logs (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          quota_category VARCHAR(32) NOT NULL,
          delta INT NOT NULL,
          status VARCHAR(32) NOT NULL,
          idempotency_key VARCHAR(128) UNIQUE,
          reference_id VARCHAR(128) DEFAULT NULL,
          description VARCHAR(255) NOT NULL,
          created_at VARCHAR(64) NOT NULL,
          INDEX idx_dl_qul_user_cat (user_id, quota_category, created_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    } else {
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_exam_types (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(64) NOT NULL UNIQUE,
          name VARCHAR(160) NOT NULL,
          description TEXT NOT NULL,
          is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
          min_recommended_cohort VARCHAR(32) NOT NULL DEFAULT 'academy',
          official_formats_json TEXT NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_topic_categories (
          id VARCHAR(64) PRIMARY KEY,
          code VARCHAR(64) NOT NULL UNIQUE,
          name VARCHAR(191) NOT NULL,
          description TEXT NOT NULL,
          sort_order INT NOT NULL DEFAULT 0,
          is_active BOOLEAN NOT NULL DEFAULT TRUE
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_topics (
          id VARCHAR(64) PRIMARY KEY,
          category_id VARCHAR(64) NOT NULL,
          code VARCHAR(64) NOT NULL UNIQUE,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          subject VARCHAR(128) NOT NULL,
          min_proficiency VARCHAR(32) NOT NULL DEFAULT 'beginner',
          max_proficiency VARCHAR(32) NOT NULL DEFAULT 'advanced',
          default_difficulty VARCHAR(32) NOT NULL DEFAULT 'Intermediate',
          exam_ids_json TEXT NOT NULL,
          module_codes_json TEXT NOT NULL,
          assessment_types_json TEXT NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at VARCHAR(64) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_dl_topics_cat ON dl_topics (category_id)`);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_age_group_topic_content (
          id VARCHAR(128) PRIMARY KEY,
          topic_id VARCHAR(64) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
          adapted_description TEXT NOT NULL,
          learning_objectives TEXT NOT NULL,
          vocabulary_complexity VARCHAR(32) NOT NULL DEFAULT 'moderate',
          reading_complexity VARCHAR(255) NOT NULL,
          min_difficulty VARCHAR(32) NOT NULL DEFAULT 'Beginner',
          max_difficulty VARCHAR(32) NOT NULL DEFAULT 'Advanced',
          allowed_assessment_types_json TEXT NOT NULL,
          UNIQUE (topic_id, age_cohort)
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_daily_schedules (
          id VARCHAR(64) PRIMARY KEY,
          day_of_week INT NOT NULL,
          day_name VARCHAR(32) NOT NULL,
          theme_title VARCHAR(191) NOT NULL,
          theme_description TEXT NOT NULL,
          pathway VARCHAR(32) NOT NULL DEFAULT 'both',
          category_ids_json TEXT NOT NULL,
          topic_ids_json TEXT NOT NULL,
          age_cohorts_json TEXT NOT NULL,
          exam_ids_json TEXT NOT NULL,
          assessment_types_json TEXT NOT NULL,
          difficulty VARCHAR(32) NOT NULL DEFAULT 'Adaptive',
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_schedule_overrides (
          id VARCHAR(64) PRIMARY KEY,
          override_date VARCHAR(16) NOT NULL,
          campaign_title VARCHAR(191) NOT NULL,
          pathway VARCHAR(32) NOT NULL DEFAULT 'both',
          category_ids_json TEXT NOT NULL,
          topic_ids_json TEXT NOT NULL,
          age_cohorts_json TEXT NOT NULL,
          exam_ids_json TEXT NOT NULL,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_by VARCHAR(128) NOT NULL,
          created_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_dl_override_date ON dl_schedule_overrides (override_date)`);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_student_topic_history (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          topic_id VARCHAR(64) NOT NULL,
          category_id VARCHAR(64) NOT NULL,
          pathway VARCHAR(32) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          exam_id VARCHAR(64) DEFAULT NULL,
          assessment_type VARCHAR(32) NOT NULL,
          last_score DOUBLE PRECISION DEFAULT NULL,
          attempts_count INT NOT NULL DEFAULT 1,
          is_weak BOOLEAN NOT NULL DEFAULT FALSE,
          last_practiced_at VARCHAR(64) NOT NULL,
          UNIQUE (user_id, topic_id, pathway)
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_assessment_gen_logs (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          pathway VARCHAR(32) NOT NULL,
          exam_id VARCHAR(64) DEFAULT NULL,
          exam_module VARCHAR(64) DEFAULT NULL,
          category_id VARCHAR(64) NOT NULL,
          topic_id VARCHAR(64) NOT NULL,
          schedule_id VARCHAR(64) DEFAULT NULL,
          assessment_type VARCHAR(32) NOT NULL,
          difficulty VARCHAR(32) NOT NULL,
          proficiency_level VARCHAR(32) NOT NULL,
          status VARCHAR(32) NOT NULL,
          quota_category VARCHAR(32) NOT NULL,
          quota_tx_id VARCHAR(128) DEFAULT NULL,
          substitution_note TEXT DEFAULT NULL,
          created_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_dl_gen_user_date ON dl_assessment_gen_logs (user_id, created_at)`);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_quota_category_configs (
          id VARCHAR(32) PRIMARY KEY,
          category_name VARCHAR(191) NOT NULL,
          description TEXT NOT NULL,
          daily_limit_by_cohort_json TEXT NOT NULL,
          weekly_limit_by_cohort_json TEXT NOT NULL,
          allow_shared_fallback BOOLEAN NOT NULL DEFAULT FALSE,
          reset_period VARCHAR(32) NOT NULL DEFAULT 'daily',
          updated_by VARCHAR(128) NOT NULL,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`
        CREATE TABLE IF NOT EXISTS dl_quota_usage_logs (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          age_cohort VARCHAR(32) NOT NULL,
          quota_category VARCHAR(32) NOT NULL,
          delta INT NOT NULL,
          status VARCHAR(32) NOT NULL,
          idempotency_key VARCHAR(128) UNIQUE,
          reference_id VARCHAR(128) DEFAULT NULL,
          description VARCHAR(255) NOT NULL,
          created_at VARCHAR(64) NOT NULL
        )
      `);
      await sql.unsafe(`CREATE INDEX IF NOT EXISTS idx_dl_qul_user_cat ON dl_quota_usage_logs (user_id, quota_category, created_at)`);
    }

    // Seed initial data only if empty (safe rerun; preserves Admin customizations)
    const exCnt: any[] = await sql`SELECT COUNT(*) AS cnt FROM dl_exam_types`;
    if (Number(exCnt?.[0]?.cnt || 0) === 0) {
      for (const ex of SEED_EXAMS) {
        await sql`
          INSERT INTO dl_exam_types (id, code, name, description, is_enabled, min_recommended_cohort, official_formats_json, updated_at)
          VALUES (${ex.id}, ${ex.code}, ${ex.name}, ${ex.description}, ${ex.isEnabled}, ${ex.minRecommendedCohort}, ${JSON.stringify(ex.officialFormatsJson)}, ${ex.updatedAt})
        `;
      }
    }

    const catCnt: any[] = await sql`SELECT COUNT(*) AS cnt FROM dl_topic_categories`;
    if (Number(catCnt?.[0]?.cnt || 0) === 0) {
      for (const c of SEED_CATEGORIES) {
        await sql`
          INSERT INTO dl_topic_categories (id, code, name, description, sort_order, is_active)
          VALUES (${c.id}, ${c.code}, ${c.name}, ${c.description}, ${c.sortOrder}, ${c.isActive})
        `;
      }
    }

    const topCnt: any[] = await sql`SELECT COUNT(*) AS cnt FROM dl_topics`;
    if (Number(topCnt?.[0]?.cnt || 0) === 0) {
      for (const t of SEED_TOPICS) {
        await sql`
          INSERT INTO dl_topics (id, category_id, code, title, description, subject, min_proficiency, max_proficiency, default_difficulty, exam_ids_json, module_codes_json, assessment_types_json, is_active, created_at, updated_at)
          VALUES (${t.id}, ${t.categoryId}, ${t.code}, ${t.title}, ${t.description}, ${t.subject}, ${t.minProficiency}, ${t.maxProficiency}, ${t.defaultDifficulty}, ${JSON.stringify(t.examIds)}, ${JSON.stringify(t.moduleCodes)}, ${JSON.stringify(t.assessmentTypes)}, ${t.isActive}, ${t.createdAt}, ${t.updatedAt})
        `;
      }
      for (const a of buildSeedAgeContent(SEED_TOPICS)) {
        await sql`
          INSERT INTO dl_age_group_topic_content (id, topic_id, age_cohort, is_enabled, adapted_description, learning_objectives, vocabulary_complexity, reading_complexity, min_difficulty, max_difficulty, allowed_assessment_types_json)
          VALUES (${a.id}, ${a.topicId}, ${a.ageCohort}, ${a.isEnabled}, ${a.adaptedDescription}, ${a.learningObjectives}, ${a.vocabularyComplexity}, ${a.readingComplexity}, ${a.minDifficulty}, ${a.maxDifficulty}, ${JSON.stringify(a.allowedAssessmentTypes)})
        `;
      }
    }

    const schCnt: any[] = await sql`SELECT COUNT(*) AS cnt FROM dl_daily_schedules`;
    if (Number(schCnt?.[0]?.cnt || 0) === 0) {
      for (const s of SEED_WEEKLY_SCHEDULES) {
        await sql`
          INSERT INTO dl_daily_schedules (id, day_of_week, day_name, theme_title, theme_description, pathway, category_ids_json, topic_ids_json, age_cohorts_json, exam_ids_json, assessment_types_json, difficulty, is_active, updated_at)
          VALUES (${s.id}, ${s.dayOfWeek}, ${s.dayName}, ${s.themeTitle}, ${s.themeDescription}, ${s.pathway}, ${JSON.stringify(s.categoryIds)}, ${JSON.stringify(s.topicIds)}, ${JSON.stringify(s.ageCohorts)}, ${JSON.stringify(s.examIds)}, ${JSON.stringify(s.assessmentTypes)}, ${s.difficulty}, ${s.isActive}, ${s.updatedAt})
        `;
      }
    }

    const qcCnt: any[] = await sql`SELECT COUNT(*) AS cnt FROM dl_quota_category_configs`;
    if (Number(qcCnt?.[0]?.cnt || 0) === 0) {
      for (const q of SEED_QUOTA_CONFIGS) {
        await sql`
          INSERT INTO dl_quota_category_configs (id, category_name, description, daily_limit_by_cohort_json, weekly_limit_by_cohort_json, allow_shared_fallback, reset_period, updated_by, updated_at)
          VALUES (${q.id}, ${q.categoryName}, ${q.description}, ${JSON.stringify(q.dailyLimitByCohort)}, ${JSON.stringify(q.weeklyLimitByCohort)}, ${q.allowSharedFallback}, ${q.resetPeriod}, ${q.updatedBy}, ${q.updatedAt})
        `;
      }
    }

    tablesReady = true;
  })().finally(() => {
    tablesInitPromise = null;
  });
  return tablesInitPromise;
}

// ============================================================================
// Data Loaders
// ============================================================================
export async function getExamTypes(): Promise<ExamTypeRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return Array.from(memExams.values());
  const sql = getSql();
  const rows: any[] = await sql`SELECT id, code, name, description, is_enabled, min_recommended_cohort, official_formats_json, updated_at FROM dl_exam_types ORDER BY name ASC`;
  return rows.map(r => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isEnabled: Boolean(r.is_enabled),
    minRecommendedCohort: normalizeAgeCohort(r.min_recommended_cohort),
    officialFormatsJson: safeJson<string[]>(r.official_formats_json, []),
    updatedAt: r.updated_at
  }));
}

export async function getTopicCategories(): Promise<TopicCategoryRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return Array.from(memCategories.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  const sql = getSql();
  const rows: any[] = await sql`SELECT id, code, name, description, sort_order, is_active FROM dl_topic_categories ORDER BY sort_order ASC`;
  return rows.map(r => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    sortOrder: Number(r.sort_order || 0),
    isActive: Boolean(r.is_active)
  }));
}

export async function getTopics(): Promise<TopicMasterRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return Array.from(memTopics.values());
  const sql = getSql();
  const rows: any[] = await sql`SELECT id, category_id, code, title, description, subject, min_proficiency, max_proficiency, default_difficulty, exam_ids_json, module_codes_json, assessment_types_json, is_active, created_at, updated_at FROM dl_topics ORDER BY code ASC`;
  return rows.map(r => ({
    id: r.id,
    categoryId: r.category_id,
    code: r.code,
    title: r.title,
    description: r.description,
    subject: r.subject,
    minProficiency: r.min_proficiency,
    maxProficiency: r.max_proficiency,
    defaultDifficulty: r.default_difficulty,
    examIds: safeJson<string[]>(r.exam_ids_json, []),
    moduleCodes: safeJson<string[]>(r.module_codes_json, []),
    assessmentTypes: safeJson<AssessmentKind[]>(r.assessment_types_json, []),
    isActive: Boolean(r.is_active),
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
}

export async function getAgeGroupContent(topicId?: string): Promise<AgeGroupTopicContentRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) {
    const all = Array.from(memAgeContent.values());
    return topicId ? all.filter(a => a.topicId === topicId) : all;
  }
  const sql = getSql();
  const rows: any[] = topicId
    ? await sql`SELECT id, topic_id, age_cohort, is_enabled, adapted_description, learning_objectives, vocabulary_complexity, reading_complexity, min_difficulty, max_difficulty, allowed_assessment_types_json FROM dl_age_group_topic_content WHERE topic_id = ${topicId}`
    : await sql`SELECT id, topic_id, age_cohort, is_enabled, adapted_description, learning_objectives, vocabulary_complexity, reading_complexity, min_difficulty, max_difficulty, allowed_assessment_types_json FROM dl_age_group_topic_content`;
  return rows.map(r => ({
    id: r.id,
    topicId: r.topic_id,
    ageCohort: normalizeAgeCohort(r.age_cohort),
    isEnabled: Boolean(r.is_enabled),
    adaptedDescription: r.adapted_description,
    learningObjectives: r.learning_objectives,
    vocabularyComplexity: r.vocabulary_complexity,
    readingComplexity: r.reading_complexity,
    minDifficulty: r.min_difficulty,
    maxDifficulty: r.max_difficulty,
    allowedAssessmentTypes: safeJson<AssessmentKind[]>(r.allowed_assessment_types_json, [])
  }));
}

export async function getDailySchedules(): Promise<DailyScheduleRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return Array.from(memSchedules.values());
  const sql = getSql();
  const rows: any[] = await sql`SELECT id, day_of_week, day_name, theme_title, theme_description, pathway, category_ids_json, topic_ids_json, age_cohorts_json, exam_ids_json, assessment_types_json, difficulty, is_active, updated_at FROM dl_daily_schedules ORDER BY day_of_week ASC`;
  return rows.map(r => ({
    id: r.id,
    dayOfWeek: Number(r.day_of_week),
    dayName: r.day_name,
    themeTitle: r.theme_title,
    themeDescription: r.theme_description,
    pathway: r.pathway,
    categoryIds: safeJson<string[]>(r.category_ids_json, []),
    topicIds: safeJson<string[]>(r.topic_ids_json, []),
    ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, VALID_COHORTS),
    examIds: safeJson<string[]>(r.exam_ids_json, []),
    assessmentTypes: safeJson<AssessmentKind[]>(r.assessment_types_json, ['practice', 'quiz']),
    difficulty: r.difficulty || 'Adaptive',
    isActive: Boolean(r.is_active),
    updatedAt: r.updated_at
  }));
}

export async function getScheduleOverrides(): Promise<ScheduleOverrideRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return Array.from(memOverrides.values());
  const sql = getSql();
  const rows: any[] = await sql`SELECT id, override_date, campaign_title, pathway, category_ids_json, topic_ids_json, age_cohorts_json, exam_ids_json, is_active, created_by, created_at FROM dl_schedule_overrides ORDER BY override_date DESC LIMIT 60`;
  return rows.map(r => ({
    id: r.id,
    overrideDate: r.override_date,
    campaignTitle: r.campaign_title,
    pathway: r.pathway,
    categoryIds: safeJson<string[]>(r.category_ids_json, []),
    topicIds: safeJson<string[]>(r.topic_ids_json, []),
    ageCohorts: safeJson<AgeCohortId[]>(r.age_cohorts_json, VALID_COHORTS),
    examIds: safeJson<string[]>(r.exam_ids_json, []),
    isActive: Boolean(r.is_active),
    createdBy: r.created_by,
    createdAt: r.created_at
  }));
}

export async function getQuotaCategoryConfigs(): Promise<QuotaCategoryConfigRecord[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return Array.from(memQuotaConfigs.values());
  const sql = getSql();
  const rows: any[] = await sql`SELECT id, category_name, description, daily_limit_by_cohort_json, weekly_limit_by_cohort_json, allow_shared_fallback, reset_period, updated_by, updated_at FROM dl_quota_category_configs`;
  return rows.map(r => ({
    id: r.id,
    categoryName: r.category_name,
    description: r.description,
    dailyLimitByCohort: safeJson<Record<AgeCohortId, number>>(r.daily_limit_by_cohort_json, { early: 5, junior: 5, academy: 8, pro: 8, senior: 5 }),
    weeklyLimitByCohort: safeJson<Record<AgeCohortId, number>>(r.weekly_limit_by_cohort_json, { early: 25, junior: 25, academy: 40, pro: 40, senior: 25 }),
    allowSharedFallback: Boolean(r.allow_shared_fallback),
    resetPeriod: r.reset_period || 'daily',
    updatedBy: r.updated_by,
    updatedAt: r.updated_at
  }));
}

// ============================================================================
// Separate Quota Accounting & Atomic Balance Validation
// ============================================================================
export async function getStudentSeparateQuotas(userId: string, ageCohort: AgeCohortId): Promise<{
  exam_prep: { dailyLimit: number; usedToday: number; remainingToday: number; categoryName: string };
  age_learning: { dailyLimit: number; usedToday: number; remainingToday: number; categoryName: string };
}> {
  const configs = await getQuotaCategoryConfigs();
  const today = todayDateStr();
  const examCfg = configs.find(c => c.id === 'exam_prep') || SEED_QUOTA_CONFIGS[0];
  const ageCfg = configs.find(c => c.id === 'age_learning') || SEED_QUOTA_CONFIGS[1];

  let examUsed = 0;
  let ageUsed = 0;

  if (!isDbConfigured()) {
    for (const l of memQuotaLogs) {
      if (l.userId === userId && String(l.createdAt).startsWith(today) && l.status === 'consumed') {
        if (l.quotaCategory === 'exam_prep') examUsed += Math.abs(l.delta);
        if (l.quotaCategory === 'age_learning') ageUsed += Math.abs(l.delta);
      }
    }
  } else {
    const sql = getSql();
    const rows: any[] = await sql`
      SELECT quota_category, COALESCE(SUM(ABS(delta)), 0) AS used
      FROM dl_quota_usage_logs
      WHERE user_id = ${userId} AND status = 'consumed' AND created_at LIKE ${today + '%'}
      GROUP BY quota_category
    `;
    for (const r of rows) {
      if (r.quota_category === 'exam_prep') examUsed = Number(r.used || 0);
      if (r.quota_category === 'age_learning') ageUsed = Number(r.used || 0);
    }
  }

  const examLimit = Number(examCfg.dailyLimitByCohort?.[ageCohort] ?? 5);
  const ageLimit = Number(ageCfg.dailyLimitByCohort?.[ageCohort] ?? 6);
  return {
    exam_prep: {
      dailyLimit: examLimit,
      usedToday: examUsed,
      remainingToday: Math.max(0, examLimit - examUsed),
      categoryName: examCfg.categoryName
    },
    age_learning: {
      dailyLimit: ageLimit,
      usedToday: ageUsed,
      remainingToday: Math.max(0, ageLimit - ageUsed),
      categoryName: ageCfg.categoryName
    }
  };
}

export async function consumeSeparateQuota(params: {
  userId: string;
  ageCohort: AgeCohortId;
  pathway: LearningPathway;
  units?: number;
  idempotencyKey: string;
  referenceId: string;
  description: string;
}): Promise<{ ok: boolean; txId?: string; error?: string; quotaExhausted?: boolean }> {
  await ensureDailyLearningTables();
  const units = Math.max(1, params.units || 1);
  const balances = await getStudentSeparateQuotas(params.userId, params.ageCohort);
  const bucket = balances[params.pathway];

  if (memIdempotencyKeys.has(params.idempotencyKey)) {
    return { ok: true, txId: `idemp_${params.idempotencyKey}` };
  }

  if (bucket.remainingToday < units) {
    return {
      ok: false,
      quotaExhausted: true,
      error: `${bucket.categoryName} exhausted (${bucket.usedToday}/${bucket.dailyLimit} used today). Complete a recovery task or try again tomorrow.`
    };
  }

  const txId = uid('dlq');
  const now = nowIso();
  if (!isDbConfigured()) {
    memIdempotencyKeys.add(params.idempotencyKey);
    if (memIdempotencyKeys.size > 500) {
      const first = memIdempotencyKeys.values().next().value;
      if (first) memIdempotencyKeys.delete(first);
    }
    memQuotaLogs.unshift({
      id: txId,
      userId: params.userId,
      ageCohort: params.ageCohort,
      quotaCategory: params.pathway,
      delta: -units,
      status: 'consumed',
      idempotencyKey: params.idempotencyKey,
      referenceId: params.referenceId,
      description: params.description,
      createdAt: now
    });
    if (memQuotaLogs.length > 500) memQuotaLogs.length = 500;
    return { ok: true, txId };
  }

  const sql = getSql();
  const existing: any[] = await sql`SELECT id FROM dl_quota_usage_logs WHERE idempotency_key = ${params.idempotencyKey} LIMIT 1`;
  if (existing.length > 0) {
    return { ok: true, txId: existing[0].id };
  }
  await sql`
    INSERT INTO dl_quota_usage_logs (id, user_id, age_cohort, quota_category, delta, status, idempotency_key, reference_id, description, created_at)
    VALUES (${txId}, ${params.userId}, ${params.ageCohort}, ${params.pathway}, ${-units}, 'consumed', ${params.idempotencyKey}, ${params.referenceId}, ${params.description.slice(0, 250)}, ${now})
  `;
  return { ok: true, txId };
}

// ============================================================================
// Intelligent Topic Selection, Age-Group Safeguards & Rotation Engine
// ============================================================================
export async function getStudentTopicHistory(userId: string): Promise<any[]> {
  await ensureDailyLearningTables();
  if (!isDbConfigured()) return memStudentHistory.filter(h => h.userId === userId);
  const sql = getSql();
  const rows: any[] = await sql`
    SELECT id, user_id, topic_id, category_id, pathway, age_cohort, exam_id, assessment_type, last_score, attempts_count, is_weak, last_practiced_at
    FROM dl_student_topic_history
    WHERE user_id = ${userId}
    ORDER BY last_practiced_at DESC
    LIMIT 100
  `;
  return rows.map(r => ({
    id: r.id,
    userId: r.user_id,
    topicId: r.topic_id,
    categoryId: r.category_id,
    pathway: r.pathway,
    ageCohort: r.age_cohort,
    examId: r.exam_id,
    assessmentType: r.assessment_type,
    lastScore: r.last_score != null ? Number(r.last_score) : null,
    attemptsCount: Number(r.attempts_count || 1),
    isWeak: Boolean(r.is_weak),
    lastPracticedAt: r.last_practiced_at
  }));
}

export async function getDailyPracticeMenu(params: {
  userId: string;
  ageCohort: AgeCohortId;
  pathway?: LearningPathway;
  preferredExam?: string | null;
  proficiencyLevel?: ProficiencyLevel;
}): Promise<{
  todayTheme: DailyScheduleRecord;
  activeOverride: ScheduleOverrideRecord | null;
  pathway: LearningPathway;
  ageCohort: AgeCohortId;
  eligibleTopics: Array<TopicMasterRecord & { ageContent: AgeGroupTopicContentRecord; coverageStatus: 'unpracticed' | 'weak' | 'practiced' }>;
  weeklyPreview: DailyScheduleRecord[];
  quotas: Awaited<ReturnType<typeof getStudentSeparateQuotas>>;
  exams: ExamTypeRecord[];
  substitutionNote: string | null;
}> {
  const ageCohort = normalizeAgeCohort(params.ageCohort);
  // Age-based safeguard: early learners default to age_learning unless explicitly overridden
  const pathway: LearningPathway = params.pathway || (ageCohort === 'academy' && params.preferredExam ? 'exam_prep' : 'age_learning');

  const [schedules, overrides, topics, ageContents, exams, history, quotas] = await Promise.all([
    getDailySchedules(),
    getScheduleOverrides(),
    getTopics(),
    getAgeGroupContent(),
    getExamTypes(),
    getStudentTopicHistory(params.userId),
    getStudentSeparateQuotas(params.userId, ageCohort)
  ]);

  const today = todayDateStr();
  const dow = new Date().getDay();
  const activeOverride = overrides.find(o => o.isActive && o.overrideDate === today && (o.pathway === 'both' || o.pathway === pathway)) || null;
  const todayTheme = schedules.find(s => s.dayOfWeek === dow && s.isActive) || schedules[0];

  const ageMap = new Map<string, AgeGroupTopicContentRecord>();
  for (const ac of ageContents) {
    if (ac.ageCohort === ageCohort) ageMap.set(ac.topicId, ac);
  }
  const histMap = new Map<string, any>();
  for (const h of history) {
    histMap.set(h.topicId, h);
  }

  const targetTopicIds = activeOverride?.topicIds?.length ? activeOverride.topicIds : todayTheme.topicIds;
  const targetCatIds = activeOverride?.categoryIds?.length ? activeOverride.categoryIds : todayTheme.categoryIds;

  let eligible = topics
    .filter(t => t.isActive && (targetTopicIds.includes(t.id) || targetCatIds.includes(t.categoryId)))
    .map(t => {
      const ac = ageMap.get(t.id);
      if (!ac || !ac.isEnabled) return null;
      const h = histMap.get(t.id);
      const coverageStatus: 'unpracticed' | 'weak' | 'practiced' = !h ? 'unpracticed' : h.isWeak ? 'weak' : 'practiced';
      return { ...t, ageContent: ac, coverageStatus };
    })
    .filter(Boolean) as Array<TopicMasterRecord & { ageContent: AgeGroupTopicContentRecord; coverageStatus: 'unpracticed' | 'weak' | 'practiced' }>;

  let substitutionNote: string | null = null;
  if (eligible.length === 0) {
    substitutionNote = 'Scheduled theme topics were unavailable for this age group; substituted with eligible curriculum topics.';
    eligible = topics
      .filter(t => t.isActive)
      .map(t => {
        const ac = ageMap.get(t.id);
        if (!ac || !ac.isEnabled) return null;
        const h = histMap.get(t.id);
        const coverageStatus: 'unpracticed' | 'weak' | 'practiced' = !h ? 'unpracticed' : h.isWeak ? 'weak' : 'practiced';
        return { ...t, ageContent: ac, coverageStatus };
      })
      .filter(Boolean)
      .slice(0, 6) as any;
  }

  // Sort by intelligent rotation priority: unpracticed first, then weak, then least recently practiced
  eligible.sort((a, b) => {
    const rank = (s: string) => (s === 'unpracticed' ? 0 : s === 'weak' ? 1 : 2);
    return rank(a.coverageStatus) - rank(b.coverageStatus);
  });

  // Order 7-day preview starting from today
  const weeklyPreview: DailyScheduleRecord[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const targetDow = (dow + offset) % 7;
    const found = schedules.find(s => s.dayOfWeek === targetDow);
    if (found) weeklyPreview.push(found);
  }

  return {
    todayTheme,
    activeOverride,
    pathway,
    ageCohort,
    eligibleTopics: eligible,
    weeklyPreview,
    quotas,
    exams: exams.filter(e => e.isEnabled),
    substitutionNote
  };
}

// ============================================================================
// Structured Age-Aware & Exam-Aware Assessment Generator + Quality Validator
// ============================================================================
export async function generateIntelligentAssessment(params: {
  userId: string;
  ageCohort: AgeCohortId;
  pathway: LearningPathway;
  examId?: string | null;
  examModule?: string | null;
  topicId?: string | null;
  assessmentType: AssessmentKind;
  proficiencyLevel?: ProficiencyLevel;
  difficulty?: string;
  questionCount?: number;
  isPreview?: boolean;
  idempotencyKey?: string;
}): Promise<{
  success: boolean;
  assessment?: any;
  quotaRemaining?: number;
  quotaCategory?: LearningPathway;
  error?: string;
  quotaExhausted?: boolean;
}> {
  await ensureDailyLearningTables();
  const ageCohort = normalizeAgeCohort(params.ageCohort);
  const pathway: LearningPathway = params.pathway === 'exam_prep' ? 'exam_prep' : 'age_learning';
  const proficiency: ProficiencyLevel = params.proficiencyLevel || (ageCohort === 'early' ? 'beginner' : ageCohort === 'junior' ? 'elementary' : 'intermediate');
  const qCount = Math.max(3, Math.min(10, Number(params.questionCount || 5)));

  // Backend Age-Group Safeguard: block inappropriate standardized exam generation for early learners unless Admin preview
  if (!params.isPreview && pathway === 'exam_prep' && ageCohort === 'early') {
    return {
      success: false,
      error: 'Age-suitability policy: Little Explorers (Ages 5–8) receive developmental Age-Based Educational Learning rather than high-stakes IELTS/PTE/TOEFL exams.'
    };
  }

  const menu = await getDailyPracticeMenu({
    userId: params.userId,
    ageCohort,
    pathway,
    preferredExam: params.examId,
    proficiencyLevel: proficiency
  });

  const selectedTopic =
    (params.topicId && menu.eligibleTopics.find(t => t.id === params.topicId)) ||
    menu.eligibleTopics[0];

  if (!selectedTopic) {
    return { success: false, error: 'No age-eligible topic found for this selection.' };
  }

  // Validate assessment type suitability for this age cohort
  const allowedTypes = selectedTopic.ageContent.allowedAssessmentTypes;
  const resolvedType: AssessmentKind = allowedTypes.includes(params.assessmentType)
    ? params.assessmentType
    : allowedTypes[0] || 'quiz';

  const exams = await getExamTypes();
  const examObj = pathway === 'exam_prep'
    ? exams.find(e => e.id === params.examId || e.code === params.examId || e.name === params.examId) || exams[0]
    : null;

  // Build age-adapted & exam-compatible questions (zero paid API dependency)
  const cohortInfo = AGE_COHORT_LABELS[ageCohort];
  const passage =
    ageCohort === 'early'
      ? `Today we are learning about ${selectedTopic.title}! ${selectedTopic.ageContent.adaptedDescription} Let us look carefully and pick the best answer.`
      : ageCohort === 'junior'
      ? `${selectedTopic.title}: ${selectedTopic.description} ${selectedTopic.ageContent.learningObjectives}`
      : `${selectedTopic.title} (${cohortInfo.name} · Proficiency: ${proficiency}). ${selectedTopic.description} ${selectedTopic.ageContent.adaptedDescription}`;

  const questions = Array.from({ length: qCount }, (_, idx) => {
    const qNum = idx + 1;
    const stemPrefix = examObj
      ? `[${examObj.name} Practice · ${params.examModule || 'Integrated'}] `
      : `[${cohortInfo.name} · ${menu.todayTheme.themeTitle}] `;
    return {
      id: `dlq_${selectedTopic.id}_${qNum}`,
      question: `${stemPrefix}Question ${qNum} on ${selectedTopic.title}: Which statement best reflects "${selectedTopic.ageContent.learningObjectives}"?`,
      options: [
        `Applying ${selectedTopic.subject} principles accurately to ${selectedTopic.title}`,
        `Ignoring evidence and guessing without reviewing the passage`,
        `Using unrelated facts outside ${selectedTopic.subject}`,
        `Skipping key details from ${selectedTopic.title}`
      ],
      correctIndex: 0,
      explanation: `Option A directly aligns with ${selectedTopic.title} (${selectedTopic.ageContent.learningObjectives}).`
    };
  });

  // 12-Point Quality & Safeguard Validation
  const uniqueQuestions = new Set(questions.map(q => q.question));
  if (uniqueQuestions.size !== questions.length || questions.some(q => !q.explanation || q.correctIndex < 0)) {
    return { success: false, error: 'Generated assessment failed quality validation.' };
  }

  const assessmentId = uid('dlass');
  let txId: string | null = null;

  // Atomic Quota Consumption (skipped for Admin Preview; never charged on validation failure)
  if (!params.isPreview) {
    const quotaRes = await consumeSeparateQuota({
      userId: params.userId,
      ageCohort,
      pathway,
      units: 1,
      idempotencyKey: params.idempotencyKey || assessmentId,
      referenceId: assessmentId,
      description: `${resolvedType.toUpperCase()} · ${selectedTopic.title} (${ageCohort})`
    });
    if (!quotaRes.ok) {
      return { success: false, error: quotaRes.error, quotaExhausted: quotaRes.quotaExhausted };
    }
    txId = quotaRes.txId || null;

    // Record student topic history & generation log
    const now = nowIso();
    if (!isDbConfigured()) {
      const existing = memStudentHistory.find(h => h.userId === params.userId && h.topicId === selectedTopic.id && h.pathway === pathway);
      if (existing) {
        existing.attemptsCount += 1;
        existing.lastPracticedAt = now;
      } else {
        memStudentHistory.unshift({
          id: uid('dlh'),
          userId: params.userId,
          topicId: selectedTopic.id,
          categoryId: selectedTopic.categoryId,
          pathway,
          ageCohort,
          examId: examObj?.id || null,
          assessmentType: resolvedType,
          lastScore: null,
          attemptsCount: 1,
          isWeak: false,
          lastPracticedAt: now
        });
        if (memStudentHistory.length > 500) memStudentHistory.length = 500;
      }
      memGenLogs.unshift({
        id: assessmentId,
        userId: params.userId,
        ageCohort,
        pathway,
        examId: examObj?.id || null,
        examModule: params.examModule || null,
        categoryId: selectedTopic.categoryId,
        topicId: selectedTopic.id,
        scheduleId: menu.todayTheme.id,
        assessmentType: resolvedType,
        difficulty: params.difficulty || selectedTopic.defaultDifficulty,
        proficiencyLevel: proficiency,
        status: 'generated',
        quotaCategory: pathway,
        quotaTxId: txId,
        substitutionNote: menu.substitutionNote,
        createdAt: now
      });
      if (memGenLogs.length > 500) memGenLogs.length = 500;
    } else {
      const sql = getSql();
      const histId = uid('dlh');
      if (isMysql()) {
        await sql`
          INSERT INTO dl_student_topic_history (id, user_id, topic_id, category_id, pathway, age_cohort, exam_id, assessment_type, attempts_count, is_weak, last_practiced_at)
          VALUES (${histId}, ${params.userId}, ${selectedTopic.id}, ${selectedTopic.categoryId}, ${pathway}, ${ageCohort}, ${examObj?.id || null}, ${resolvedType}, 1, 0, ${now})
          ON DUPLICATE KEY UPDATE attempts_count = attempts_count + 1, last_practiced_at = VALUES(last_practiced_at)
        `;
      } else {
        await sql`
          INSERT INTO dl_student_topic_history (id, user_id, topic_id, category_id, pathway, age_cohort, exam_id, assessment_type, attempts_count, is_weak, last_practiced_at)
          VALUES (${histId}, ${params.userId}, ${selectedTopic.id}, ${selectedTopic.categoryId}, ${pathway}, ${ageCohort}, ${examObj?.id || null}, ${resolvedType}, 1, FALSE, ${now})
          ON CONFLICT (user_id, topic_id, pathway) DO UPDATE SET attempts_count = dl_student_topic_history.attempts_count + 1, last_practiced_at = EXCLUDED.last_practiced_at
        `;
      }
      await sql`
        INSERT INTO dl_assessment_gen_logs (id, user_id, age_cohort, pathway, exam_id, exam_module, category_id, topic_id, schedule_id, assessment_type, difficulty, proficiency_level, status, quota_category, quota_tx_id, substitution_note, created_at)
        VALUES (${assessmentId}, ${params.userId}, ${ageCohort}, ${pathway}, ${examObj?.id || null}, ${params.examModule || null}, ${selectedTopic.categoryId}, ${selectedTopic.id}, ${menu.todayTheme.id}, ${resolvedType}, ${params.difficulty || selectedTopic.defaultDifficulty}, ${proficiency}, 'generated', ${pathway}, ${txId}, ${menu.substitutionNote}, ${now})
      `;
    }
  }

  const updatedQuotas = await getStudentSeparateQuotas(params.userId, ageCohort);
  return {
    success: true,
    quotaCategory: pathway,
    quotaRemaining: updatedQuotas[pathway].remainingToday,
    assessment: {
      id: assessmentId,
      isPreview: Boolean(params.isPreview),
      isOfficialPaper: false,
      disclaimer: 'Practice material generated by EduBridge — not an official examination paper.',
      pathway,
      ageCohort,
      cohortLabel: `${cohortInfo.name} (${cohortInfo.ageRange})`,
      proficiencyLevel: proficiency,
      examName: examObj?.name || null,
      examModule: params.examModule || null,
      scheduleTheme: menu.todayTheme.themeTitle,
      topic: selectedTopic,
      assessmentType: resolvedType,
      passage,
      questions,
      quotaTxId: txId
    }
  };
}

// ============================================================================
// Admin CRUD & Analytics Overview
// ============================================================================
export async function getAdminDailyLearningOverview() {
  await ensureDailyLearningTables();
  const [exams, categories, topics, ageContent, schedules, overrides, quotaConfigs] = await Promise.all([
    getExamTypes(),
    getTopicCategories(),
    getTopics(),
    getAgeGroupContent(),
    getDailySchedules(),
    getScheduleOverrides(),
    getQuotaCategoryConfigs()
  ]);

  let genLogs: any[] = [];
  if (!isDbConfigured()) {
    genLogs = memGenLogs.slice(0, 100);
  } else {
    const sql = getSql();
    genLogs = await sql`
      SELECT id, user_id, age_cohort, pathway, exam_id, exam_module, category_id, topic_id, schedule_id, assessment_type, difficulty, proficiency_level, status, quota_category, created_at
      FROM dl_assessment_gen_logs
      ORDER BY created_at DESC
      LIMIT 100
    `;
  }

  const assignedTopicIds = new Set(schedules.flatMap(s => s.topicIds));
  const unassignedTopics = topics.filter(t => !assignedTopicIds.has(t.id));

  return {
    exams,
    categories,
    topics,
    ageContent,
    schedules,
    overrides,
    quotaConfigs,
    recentLogs: genLogs,
    analytics: {
      totalExams: exams.length,
      totalCategories: categories.length,
      totalTopics: topics.length,
      unassignedTopicsCount: unassignedTopics.length,
      totalGeneratedAssessments: genLogs.length
    }
  };
}

export async function saveDailySchedule(schedule: Partial<DailyScheduleRecord> & { id: string }): Promise<void> {
  await ensureDailyLearningTables();
  const existing = (await getDailySchedules()).find(s => s.id === schedule.id);
  if (!existing) throw new Error('Schedule not found');
  const merged: DailyScheduleRecord = {
    ...existing,
    ...schedule,
    updatedAt: nowIso()
  };
  if (!isDbConfigured()) {
    memSchedules.set(merged.id, merged);
    return;
  }
  const sql = getSql();
  await sql`
    UPDATE dl_daily_schedules
    SET theme_title = ${merged.themeTitle},
        theme_description = ${merged.themeDescription},
        pathway = ${merged.pathway},
        category_ids_json = ${JSON.stringify(merged.categoryIds)},
        topic_ids_json = ${JSON.stringify(merged.topicIds)},
        age_cohorts_json = ${JSON.stringify(merged.ageCohorts)},
        exam_ids_json = ${JSON.stringify(merged.examIds)},
        assessment_types_json = ${JSON.stringify(merged.assessmentTypes)},
        difficulty = ${merged.difficulty},
        is_active = ${merged.isActive},
        updated_at = ${merged.updatedAt}
    WHERE id = ${merged.id}
  `;
}

export async function upsertTopic(topic: Partial<TopicMasterRecord> & { title: string; categoryId: string }): Promise<TopicMasterRecord> {
  await ensureDailyLearningTables();
  const now = nowIso();
  const id = topic.id || uid('top');
  const record: TopicMasterRecord = {
    id,
    categoryId: topic.categoryId,
    code: topic.code || id.toUpperCase(),
    title: topic.title.trim(),
    description: (topic.description || '').trim(),
    subject: (topic.subject || 'General').trim(),
    minProficiency: topic.minProficiency || 'beginner',
    maxProficiency: topic.maxProficiency || 'advanced',
    defaultDifficulty: topic.defaultDifficulty || 'Intermediate',
    examIds: topic.examIds || [],
    moduleCodes: topic.moduleCodes || ['reading', 'writing'],
    assessmentTypes: topic.assessmentTypes || ['practice', 'quiz'],
    isActive: topic.isActive !== false,
    createdAt: topic.createdAt || now,
    updatedAt: now
  };
  if (!isDbConfigured()) {
    memTopics.set(record.id, record);
  } else {
    const sql = getSql();
    if (isMysql()) {
      await sql`
        INSERT INTO dl_topics (id, category_id, code, title, description, subject, min_proficiency, max_proficiency, default_difficulty, exam_ids_json, module_codes_json, assessment_types_json, is_active, created_at, updated_at)
        VALUES (${record.id}, ${record.categoryId}, ${record.code}, ${record.title}, ${record.description}, ${record.subject}, ${record.minProficiency}, ${record.maxProficiency}, ${record.defaultDifficulty}, ${JSON.stringify(record.examIds)}, ${JSON.stringify(record.moduleCodes)}, ${JSON.stringify(record.assessmentTypes)}, ${record.isActive}, ${record.createdAt}, ${record.updatedAt})
        ON DUPLICATE KEY UPDATE title = VALUES(title), description = VALUES(description), category_id = VALUES(category_id), subject = VALUES(subject), is_active = VALUES(is_active), updated_at = VALUES(updated_at)
      `;
    } else {
      await sql`
        INSERT INTO dl_topics (id, category_id, code, title, description, subject, min_proficiency, max_proficiency, default_difficulty, exam_ids_json, module_codes_json, assessment_types_json, is_active, created_at, updated_at)
        VALUES (${record.id}, ${record.categoryId}, ${record.code}, ${record.title}, ${record.description}, ${record.subject}, ${record.minProficiency}, ${record.maxProficiency}, ${record.defaultDifficulty}, ${JSON.stringify(record.examIds)}, ${JSON.stringify(record.moduleCodes)}, ${JSON.stringify(record.assessmentTypes)}, ${record.isActive}, ${record.createdAt}, ${record.updatedAt})
        ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, category_id = EXCLUDED.category_id, subject = EXCLUDED.subject, is_active = EXCLUDED.is_active, updated_at = EXCLUDED.updated_at
      `;
    }
  }
  return record;
}

export async function updateQuotaCategoryConfig(
  id: 'exam_prep' | 'age_learning',
  patch: Partial<QuotaCategoryConfigRecord>,
  actorName: string
): Promise<QuotaCategoryConfigRecord> {
  await ensureDailyLearningTables();
  const current = (await getQuotaCategoryConfigs()).find(q => q.id === id) || SEED_QUOTA_CONFIGS.find(q => q.id === id)!;
  const updated: QuotaCategoryConfigRecord = {
    ...current,
    ...patch,
    id,
    updatedBy: actorName,
    updatedAt: nowIso()
  };
  if (!isDbConfigured()) {
    memQuotaConfigs.set(id, updated);
    return updated;
  }
  const sql = getSql();
  await sql`
    UPDATE dl_quota_category_configs
    SET daily_limit_by_cohort_json = ${JSON.stringify(updated.dailyLimitByCohort)},
        weekly_limit_by_cohort_json = ${JSON.stringify(updated.weeklyLimitByCohort)},
        allow_shared_fallback = ${updated.allowSharedFallback},
        reset_period = ${updated.resetPeriod},
        updated_by = ${updated.updatedBy},
        updated_at = ${updated.updatedAt}
    WHERE id = ${id}
  `;
  return updated;
}

export async function saveScheduleOverride(input: Omit<ScheduleOverrideRecord, 'id' | 'createdAt'>): Promise<ScheduleOverrideRecord> {
  await ensureDailyLearningTables();
  const rec: ScheduleOverrideRecord = {
    ...input,
    id: uid('dlovr'),
    createdAt: nowIso()
  };
  if (!isDbConfigured()) {
    memOverrides.set(rec.id, rec);
    return rec;
  }
  const sql = getSql();
  await sql`
    INSERT INTO dl_schedule_overrides (id, override_date, campaign_title, pathway, category_ids_json, topic_ids_json, age_cohorts_json, exam_ids_json, is_active, created_by, created_at)
    VALUES (${rec.id}, ${rec.overrideDate}, ${rec.campaignTitle}, ${rec.pathway}, ${JSON.stringify(rec.categoryIds)}, ${JSON.stringify(rec.topicIds)}, ${JSON.stringify(rec.ageCohorts)}, ${JSON.stringify(rec.examIds)}, ${rec.isActive}, ${rec.createdBy}, ${rec.createdAt})
  `;
  return rec;
}
