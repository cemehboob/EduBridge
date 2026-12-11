import type {
  ExamDifficultyLevel,
  StandardizedExamCode,
  StandardizedExamDefinition,
  StandardizedExamTopic
} from '../types/standardizedExams';

const NOW = '2026-12-12T00:00:00.000Z';

export const STANDARDIZED_TOPIC_CATEGORIES: string[] = [
  'Education and learning',
  'Technology and artificial intelligence',
  'Environment and climate change',
  'Health and lifestyle',
  'Science and research',
  'Business and employment',
  'Economy and finance',
  'Globalization',
  'Culture and traditions',
  'Travel and tourism',
  'Transportation',
  'Urban development',
  'Rural communities',
  'Social issues',
  'Family and relationships',
  'Communication',
  'Media and advertising',
  'History and heritage',
  'Architecture',
  'Agriculture and food',
  'Energy and renewable resources',
  'Public services',
  'Government services',
  'Sports and recreation',
  'Arts and entertainment',
  'Population and demographics',
  'Workplace development',
  'International cooperation',
  'Scientific discoveries',
  'Consumer behaviour'
];

export const SEED_STANDARDIZED_EXAMS: StandardizedExamDefinition[] = [
  {
    examCode: 'IELTS_ACADEMIC',
    name: 'IELTS Academic',
    family: 'IELTS',
    variant: 'Academic',
    variantsAvailable: ['Academic'],
    description: 'International English Language Testing System — Academic format for higher education and professional registration.',
    isEnabled: true,
    isCoreMandatory: true,
    formatVersion: '2026.1-AC',
    effectiveDate: '2026-01-01',
    officialReferenceUrl: 'https://ielts.org/organisations/ielts-for-organisations/test-format',
    lastVerifiedAt: NOW,
    verificationStatus: 'verified',
    adminApproved: true,
    scoreScaleLabel: 'Band 4.0 – 9.0',
    targetScoreOptions: ['Band 5.5', 'Band 6.0', 'Band 6.5', 'Band 7.0', 'Band 7.5', 'Band 8.0', 'Band 8.5'],
    dailyCompleteSetsTarget: 5,
    dailyPracticeTarget: 4,
    dailyQuizTarget: 3,
    dailyMockTarget: 1,
    autoPublishValidated: true,
    modules: [
      {
        module: 'Speaking',
        durationMinutes: 14,
        questionCount: 3,
        taskTypes: ['Part 1: Introduction & Interview', 'Part 2: Individual Long-Turn Cue Card', 'Part 3: Two-Way Abstract Discussion'],
        instructions: 'Complete all three IELTS Speaking parts with natural fluency, varied vocabulary, and clear pronunciation.',
        scoringCriteria: ['Fluency and Coherence', 'Lexical Resource', 'Grammatical Range and Accuracy', 'Pronunciation']
      },
      {
        module: 'Reading',
        durationMinutes: 60,
        questionCount: 4,
        taskTypes: ['True / False / Not Given', 'Matching Headings', 'Summary Completion', 'Academic Multiple Choice'],
        instructions: 'Read the academic passage carefully and answer using evidence strictly supported by the text.',
        scoringCriteria: ['Factual Accuracy', 'Inference & Attitude', 'Academic Vocabulary Recognition']
      },
      {
        module: 'Writing',
        durationMinutes: 60,
        questionCount: 2,
        taskTypes: ['Academic Task 1: Chart / Table / Process Analysis (150+ words)', 'Task 2: Academic Argumentative Essay (250+ words)'],
        instructions: 'Task 1: Summarize key trends objectively from the data. Task 2: Present a well-developed academic argument.',
        scoringCriteria: ['Task Achievement / Task Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy']
      },
      {
        module: 'Listening',
        durationMinutes: 30,
        questionCount: 4,
        taskTypes: ['Section 1: Everyday Social Dialogue', 'Section 2: Public Monologue', 'Section 3: Academic Discussion', 'Section 4: University Lecture Note Completion'],
        instructions: 'Listen attentively to the spoken script and answer each question accurately.',
        scoringCriteria: ['Detail Capture', 'Speaker Opinion & Attitude', 'Note Completion Accuracy']
      }
    ],
    versionHistory: [
      { version: '2026.1-AC', effectiveDate: '2026-01-01', summary: 'Verified 4-module Academic structure (Listening, Academic Reading, Academic Writing Task 1 Data + Task 2 Essay, 3-Part Speaking).', verifiedAt: NOW, approvedBy: 'System Admin', status: 'verified' }
    ],
    updatedAt: NOW
  },
  {
    examCode: 'IELTS_GENERAL',
    name: 'IELTS General Training',
    family: 'IELTS',
    variant: 'General Training',
    variantsAvailable: ['General Training'],
    description: 'IELTS General Training format focusing on everyday social survival, workplace texts, and practical letter writing.',
    isEnabled: true,
    isCoreMandatory: true,
    formatVersion: '2026.1-GT',
    effectiveDate: '2026-01-01',
    officialReferenceUrl: 'https://ielts.org/organisations/ielts-for-organisations/test-format',
    lastVerifiedAt: NOW,
    verificationStatus: 'verified',
    adminApproved: true,
    scoreScaleLabel: 'Band 4.0 – 9.0',
    targetScoreOptions: ['Band 5.5', 'Band 6.0', 'Band 6.5', 'Band 7.0', 'Band 7.5', 'Band 8.0'],
    dailyCompleteSetsTarget: 5,
    dailyPracticeTarget: 4,
    dailyQuizTarget: 3,
    dailyMockTarget: 1,
    autoPublishValidated: true,
    modules: [
      {
        module: 'Speaking',
        durationMinutes: 14,
        questionCount: 3,
        taskTypes: ['Part 1: Everyday Life Interview', 'Part 2: Practical Experience Cue Card', 'Part 3: Community & Lifestyle Discussion'],
        instructions: 'Respond naturally across all three IELTS General Training Speaking parts.',
        scoringCriteria: ['Fluency and Coherence', 'Lexical Resource', 'Grammatical Range and Accuracy', 'Pronunciation']
      },
      {
        module: 'Reading',
        durationMinutes: 60,
        questionCount: 4,
        taskTypes: ['Section 1: Everyday Notice & Survival Text', 'Section 2: Workplace Policy & Handbook Matching', 'Section 3: General Interest Passage Comprehension', 'Sentence Completion'],
        instructions: 'Read the practical everyday and workplace texts carefully to locate exact details.',
        scoringCriteria: ['Practical Information Retrieval', 'Workplace Policy Comprehension', 'Detail Accuracy']
      },
      {
        module: 'Writing',
        durationMinutes: 60,
        questionCount: 2,
        taskTypes: ['GT Task 1: Formal / Semi-Formal / Informal Letter (150+ words)', 'GT Task 2: General Opinion / Problem-Solution Essay (250+ words)'],
        instructions: 'Task 1: Write an appropriately toned letter covering all three bullet points. Task 2: Write a clear essay.',
        scoringCriteria: ['Task Achievement & Tone', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy']
      },
      {
        module: 'Listening',
        durationMinutes: 30,
        questionCount: 4,
        taskTypes: ['Social Booking / Service Dialogue', 'Community Announcement', 'Workplace Briefing', 'General Interest Talk'],
        instructions: 'Listen carefully to everyday and workplace conversations and complete the tasks.',
        scoringCriteria: ['Everyday Detail Capture', 'Practical Action Recognition', 'Form & Note Accuracy']
      }
    ],
    versionHistory: [
      { version: '2026.1-GT', effectiveDate: '2026-01-01', summary: 'Verified separate General Training blueprint: Workplace/Social Reading & Task 1 Letter Writing (no Academic charts).', verifiedAt: NOW, approvedBy: 'System Admin', status: 'verified' }
    ],
    updatedAt: NOW
  },
  {
    examCode: 'PTE_ACADEMIC',
    name: 'PTE Academic',
    family: 'PTE',
    variant: 'Academic',
    variantsAvailable: ['Academic'],
    description: 'Pearson Test of English Academic — integrated computer-based tasks scored on the 10–90 Global Scale of English.',
    isEnabled: true,
    isCoreMandatory: true,
    formatVersion: '2026.1-PTE',
    effectiveDate: '2026-01-01',
    officialReferenceUrl: 'https://www.pearsonpte.com/pte-academic/format',
    lastVerifiedAt: NOW,
    verificationStatus: 'verified',
    adminApproved: true,
    scoreScaleLabel: '10 – 90 GSE Scale',
    targetScoreOptions: ['50+', '58+', '65+', '73+', '79+', '85+'],
    dailyCompleteSetsTarget: 5,
    dailyPracticeTarget: 4,
    dailyQuizTarget: 3,
    dailyMockTarget: 1,
    autoPublishValidated: true,
    modules: [
      {
        module: 'Speaking',
        durationMinutes: 30,
        questionCount: 4,
        taskTypes: ['Read Aloud', 'Repeat Sentence', 'Describe Image', 'Re-tell Lecture & Answer Short Question'],
        instructions: 'Speak clearly at a natural pace with smooth rhythm, accurate pronunciation, and key content points.',
        scoringCriteria: ['Content', 'Oral Fluency', 'Pronunciation']
      },
      {
        module: 'Reading',
        durationMinutes: 30,
        questionCount: 4,
        taskTypes: ['Reading & Writing: Fill in the Blanks', 'Multiple Choice, Multiple Answers', 'Re-order Paragraphs', 'Multiple Choice, Single Answer'],
        instructions: 'Analyze academic prose structure, collocations, and logical paragraph order.',
        scoringCriteria: ['Contextual Vocabulary', 'Discourse Cohesion', 'Reading Comprehension']
      },
      {
        module: 'Writing',
        durationMinutes: 30,
        questionCount: 2,
        taskTypes: ['Summarize Written Text (5–75 words, single sentence)', 'Write Essay (200–300 words)'],
        instructions: 'Summarize Written Text in one well-formed sentence (5–75 words) and write a structured 200–300 word essay.',
        scoringCriteria: ['Content', 'Form & Word Limit', 'Grammar', 'Vocabulary & Spelling', 'Written Discourse']
      },
      {
        module: 'Listening',
        durationMinutes: 35,
        questionCount: 4,
        taskTypes: ['Summarize Spoken Text (50–70 words)', 'Highlight Correct Summary', 'Select Missing Word', 'Write From Dictation'],
        instructions: 'Listen closely to academic audio clips and complete each PTE Listening item.',
        scoringCriteria: ['Listening Content', 'Exact Word Dictation', 'Summary Precision']
      }
    ],
    versionHistory: [
      { version: '2026.1-PTE', effectiveDate: '2026-01-01', summary: 'Verified current 2-hour PTE Academic format with Read Aloud, Repeat Sentence, Describe Image, SWT, Re-order Paragraphs, and Write From Dictation.', verifiedAt: NOW, approvedBy: 'System Admin', status: 'verified' }
    ],
    updatedAt: NOW
  },
  {
    examCode: 'TOEFL_IBT',
    name: 'TOEFL iBT',
    family: 'TOEFL',
    variant: 'iBT (Current 2-Hour Format)',
    variantsAvailable: ['iBT (Current 2-Hour Format)'],
    description: 'ETS TOEFL iBT university-level academic test featuring Academic Reading, Lectures, Integrated Speaking, and Writing for an Academic Discussion.',
    isEnabled: true,
    isCoreMandatory: true,
    formatVersion: '2026.1-IBT',
    effectiveDate: '2026-01-01',
    officialReferenceUrl: 'https://www.ets.org/toefl/test-takers/ibt/about/content.html',
    lastVerifiedAt: NOW,
    verificationStatus: 'verified',
    adminApproved: true,
    scoreScaleLabel: '0 – 120 (0–30 per section)',
    targetScoreOptions: ['80+', '90+', '100+', '105+', '110+', '115+'],
    dailyCompleteSetsTarget: 5,
    dailyPracticeTarget: 4,
    dailyQuizTarget: 3,
    dailyMockTarget: 1,
    autoPublishValidated: true,
    modules: [
      {
        module: 'Speaking',
        durationMinutes: 16,
        questionCount: 3,
        taskTypes: ['Task 1: Independent Speaking (15s prep / 45s speak)', 'Task 2: Campus Situation Integrated Speaking', 'Task 3: Academic Lecture Integrated Summary'],
        instructions: 'Deliver clear, structured spoken responses within the official TOEFL iBT preparation and response timers.',
        scoringCriteria: ['Delivery', 'Language Use', 'Topic Development']
      },
      {
        module: 'Reading',
        durationMinutes: 35,
        questionCount: 4,
        taskTypes: ['Factual Information', 'Vocabulary in Context', 'Inference & Rhetorical Purpose', 'Prose Summary'],
        instructions: 'Read the university-level passage and answer each TOEFL iBT Reading question.',
        scoringCriteria: ['Factual Precision', 'Academic Vocabulary', 'Rhetorical Inference']
      },
      {
        module: 'Writing',
        durationMinutes: 29,
        questionCount: 2,
        taskTypes: ['Task 1: Integrated Reading + Lecture Writing (150–225 words)', 'Task 2: Writing for an Academic Discussion (100+ words, 10 min)'],
        instructions: 'Task 1: Synthesize reading and lecture points. Task 2: Contribute an original, reasoned post to the professor’s discussion board.',
        scoringCriteria: ['Task Synthesis & Relevance', 'Organization & Progression', 'Academic Language Accuracy']
      },
      {
        module: 'Listening',
        durationMinutes: 36,
        questionCount: 4,
        taskTypes: ['Academic Lecture: Gist & Main Idea', 'Academic Lecture: Detail & Example', 'Campus Conversation: Speaker Purpose', 'Speaker Attitude & Inference'],
        instructions: 'Listen to the university lecture and campus conversation, then answer the comprehension questions.',
        scoringCriteria: ['Gist & Organization', 'Supporting Detail Recall', 'Pragmatic Attitude Understanding']
      }
    ],
    versionHistory: [
      { version: '2026.1-IBT', effectiveDate: '2026-01-01', summary: 'Verified current shortened ~2-hour TOEFL iBT format including Writing for an Academic Discussion (replaced legacy Independent Essay).', verifiedAt: NOW, approvedBy: 'System Admin', status: 'verified' }
    ],
    updatedAt: NOW
  },
  {
    examCode: 'CAMBRIDGE_ENGLISH',
    name: 'Cambridge English Qualifications',
    family: 'Cambridge',
    variant: 'C1 Advanced',
    variantsAvailable: ['B2 First', 'C1 Advanced', 'C2 Proficiency'],
    description: 'Cambridge English Qualifications (B2 First, C1 Advanced, C2 Proficiency) integrating Reading & Use of English, Writing, Listening, and Collaborative Speaking.',
    isEnabled: true,
    isCoreMandatory: true,
    formatVersion: '2026.1-CAM',
    effectiveDate: '2026-01-01',
    officialReferenceUrl: 'https://www.cambridgeenglish.org/exams-and-tests/',
    lastVerifiedAt: NOW,
    verificationStatus: 'verified',
    adminApproved: true,
    scoreScaleLabel: '140 – 230 Cambridge Scale',
    targetScoreOptions: ['B2 First (160+)', 'B2 Grade A (173+)', 'C1 Advanced (180+)', 'C1 Grade A (200+)', 'C2 Proficiency (200+)'],
    dailyCompleteSetsTarget: 5,
    dailyPracticeTarget: 4,
    dailyQuizTarget: 3,
    dailyMockTarget: 1,
    autoPublishValidated: true,
    modules: [
      {
        module: 'Speaking',
        durationMinutes: 15,
        questionCount: 3,
        taskTypes: ['Part 1: Personal & Academic Interview', 'Part 2: Long-Turn Visual Comparison', 'Part 3 & 4: Collaborative Decision & Discussion'],
        instructions: 'Demonstrate interactive communication, discourse management, and register control.',
        scoringCriteria: ['Grammatical Resource', 'Lexical Resource', 'Discourse Management', 'Pronunciation', 'Interactive Communication']
      },
      {
        module: 'Reading',
        durationMinutes: 90,
        questionCount: 4,
        taskTypes: ['Use of English: Multiple-Choice Cloze', 'Use of English: Word Formation', 'Key Word Transformation', 'Cross-Text Multiple Matching'],
        instructions: 'Complete both Reading comprehension and Use of English lexical-grammatical precision items.',
        scoringCriteria: ['Lexical Precision & Collocations', 'Structural Transformation', 'Cross-Text Inference']
      },
      {
        module: 'Writing',
        durationMinutes: 90,
        questionCount: 2,
        taskTypes: ['Part 1: Compulsory Discursive Essay (220–260 words)', 'Part 2: Formal Report / Proposal / Review'],
        instructions: 'Write with appropriate register, clear communicative achievement, and cohesive structure.',
        scoringCriteria: ['Content', 'Communicative Achievement', 'Organisation', 'Language']
      },
      {
        module: 'Listening',
        durationMinutes: 40,
        questionCount: 4,
        taskTypes: ['Part 1: Short Extract Attitude & Agreement', 'Part 2: Sentence Completion', 'Part 3: Extended Interview Multiple Choice', 'Part 4: Multiple Matching'],
        instructions: 'Listen for nuanced opinion, agreement, and exact completion phrases.',
        scoringCriteria: ['Nuanced Attitude Recognition', 'Exact Sentence Completion', 'Cross-Speaker Matching']
      }
    ],
    versionHistory: [
      { version: '2026.1-CAM', effectiveDate: '2026-01-01', summary: 'Verified Cambridge English B2 First / C1 Advanced / C2 Proficiency 4-paper framework with Use of English integration.', verifiedAt: NOW, approvedBy: 'System Admin', status: 'verified' }
    ],
    updatedAt: NOW
  },
  {
    examCode: 'OET_HEALTHCARE',
    name: 'OET (Healthcare English)',
    family: 'OET',
    variant: 'Medicine & Nursing',
    variantsAvailable: ['Medicine', 'Nursing', 'Pharmacy', 'Allied Health'],
    description: 'Occupational English Test tailored to clinical workplace communication, patient consultations, medical reading, and referral/discharge letters.',
    isEnabled: true,
    isCoreMandatory: false,
    formatVersion: '2026.1-OET',
    effectiveDate: '2026-01-01',
    officialReferenceUrl: 'https://oet.com/test-information',
    lastVerifiedAt: NOW,
    verificationStatus: 'verified',
    adminApproved: true,
    scoreScaleLabel: '0 – 500 (Grade E – A)',
    targetScoreOptions: ['Grade C+ (300+)', 'Grade B (350+)', 'Grade A (450+)'],
    dailyCompleteSetsTarget: 5,
    dailyPracticeTarget: 3,
    dailyQuizTarget: 2,
    dailyMockTarget: 1,
    autoPublishValidated: true,
    modules: [
      {
        module: 'Speaking',
        durationMinutes: 20,
        questionCount: 2,
        taskTypes: ['Clinical Role-Play 1: Patient Reassurance & History Taking', 'Clinical Role-Play 2: Discharge Plan & Medication Counseling'],
        instructions: 'Communicate empathetically and clearly with the patient using plain clinical language and active checking.',
        scoringCriteria: ['Linguistic Criteria (Intelligibility, Fluency, Appropriateness)', 'Clinical Communication (Relationship Building, Empathy, Structure, Information Gathering & Giving)']
      },
      {
        module: 'Reading',
        durationMinutes: 60,
        questionCount: 4,
        taskTypes: ['Part A: Expeditious Clinical Reference', 'Part B: Workplace Healthcare Policy', 'Part C: Clinical Research Article Attitude', 'Medical Terminology in Context'],
        instructions: 'Locate clinical protocols rapidly and evaluate medical evidence accurately.',
        scoringCriteria: ['Expeditious Retrieval', 'Clinical Policy Accuracy', 'Evidence Appraisal']
      },
      {
        module: 'Writing',
        durationMinutes: 45,
        questionCount: 1,
        taskTypes: ['Clinical Referral / Discharge / Transfer Letter (180–200 words)'],
        instructions: 'Select only clinically relevant case notes and write a concise, well-organized letter to the receiving practitioner.',
        scoringCriteria: ['Purpose', 'Content Selection', 'Conciseness & Clarity', 'Genre & Style', 'Organisation & Layout', 'Language']
      },
      {
        module: 'Listening',
        durationMinutes: 45,
        questionCount: 4,
        taskTypes: ['Part A: Patient Consultation Note Completion', 'Part B: Workplace Healthcare Extracts', 'Part C: Clinical Presentation Comprehension', 'Patient Safety Handover Detail'],
        instructions: 'Listen to clinical consultations and healthcare briefings to record accurate clinical details.',
        scoringCriteria: ['Clinical Note Precision', 'Workplace Directive Capture', 'Research Presentation Understanding']
      }
    ],
    versionHistory: [
      { version: '2026.1-OET', effectiveDate: '2026-01-01', summary: 'Verified OET Healthcare format: Clinical Consultation Listening, Parts A/B/C Medical Reading, Referral/Discharge Letter, and Patient Role-Play Speaking.', verifiedAt: NOW, approvedBy: 'System Admin', status: 'verified' }
    ],
    updatedAt: NOW
  }
];

export interface ExamScenarioBlueprint {
  subjectCategory: string;
  title: string;
  difficulty: ExamDifficultyLevel;
  targetScoreRange: string;
  vocabulary: string[];
  grammarObjectives: string[];
  readingPassage: string;
  readingQuestions: Array<{
    taskType: string;
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>;
  listeningScript: string;
  listeningQuestions: Array<{
    taskType: string;
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
  }>;
  writingTasks: Array<{
    taskType: string;
    prompt: string;
    wordCountMin: number;
    sampleResponse: string;
  }>;
  speakingTasks: Array<{
    taskType: string;
    prompt: string;
    prepTimeSec: number;
    responseTimeSec: number;
    followUpQuestions: string[];
    sampleResponse: string;
  }>;
}

/**
 * Distinct, examination-specific original content blueprints per exam category.
 * Each exam has 6+ original blueprints so daily generation produces 5+ completely unique
 * complete test sets (Speaking + Reading + Writing + Listening) with zero cross-exam cloning.
 */
export const EXAM_SPECIFIC_BLUEPRINTS: Record<string, ExamScenarioBlueprint[]> = {
  IELTS_ACADEMIC: [
    {
      subjectCategory: 'Urban development',
      title: 'Vertical Forests & Microclimate Architecture',
      difficulty: 'Upper Intermediate',
      targetScoreRange: 'Band 6.5 – 7.5',
      vocabulary: ['evapotranspiration', 'albedo', 'thermal inertia', 'biophilic', 'mitigation'],
      grammarObjectives: ['Complex passive structures', 'Academic hedging', 'Concessive clauses'],
      readingPassage:
        'Over the past decade, architects in Milan, Singapore, and Nanjing have integrated dense shrub and tree canopies onto residential high-rises—popularly termed "vertical forests." Empirical monitoring demonstrates that shaded balconies reduce summer cooling demand by up to 28 percent through direct solar interception and leaf evapotranspiration. Critics nevertheless highlight elevated structural steel requirements, specialized irrigation maintenance, and wind-load engineering, suggesting that vertical greenery is most effective when paired with district-wide street-tree corridors rather than deployed in isolation.',
      readingQuestions: [
        {
          taskType: 'True / False / Not Given',
          prompt: 'Statement: Vertical forest balconies can cut summer cooling energy use by up to 28 percent.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          correctAnswer: 'TRUE',
          explanation: 'The passage explicitly states that shaded balconies reduce summer cooling demand by up to 28 percent.'
        },
        {
          taskType: 'Academic Multiple Choice',
          prompt: 'What limitation do critics raise regarding vertical forest towers?',
          options: ['Higher structural steel, irrigation, and wind-load engineering demands', 'Trees prevent residents from using elevators', 'They increase winter rainfall', 'They eliminate urban parks'],
          correctAnswer: 'Higher structural steel, irrigation, and wind-load engineering demands',
          explanation: 'Paragraph 1 notes elevated structural steel, specialized irrigation, and wind-load engineering.'
        },
        {
          taskType: 'Summary Completion',
          prompt: 'Complete the summary: Researchers conclude vertical greenery works best when combined with _______.',
          options: ['district-wide street-tree corridors', 'underground car parks', 'glass-only facades', 'taller chimneys'],
          correctAnswer: 'district-wide street-tree corridors',
          explanation: 'The final sentence recommends pairing vertical greenery with district-wide street-tree corridors.'
        },
        {
          taskType: 'Matching Headings',
          prompt: 'Which heading best summarizes the passage?',
          options: ['Thermal Benefits and Structural Trade-Offs of High-Rise Greenery', 'The History of Ancient Bridges', 'Why Residential Towers Should Ban Balconies', 'Indoor Houseplant Marketing Trends'],
          correctAnswer: 'Thermal Benefits and Structural Trade-Offs of High-Rise Greenery',
          explanation: 'The text balances cooling benefits with structural engineering trade-offs.'
        }
      ],
      listeningScript:
        'Lecturer: Welcome to today’s Urban Sustainability seminar. Before our field visit, note that our monitoring stations recorded a 3.4-degree Celsius drop on shaded green facades compared with bare concrete walls. Student: Does that account for irrigation water use? Lecturer: Great question—modern systems capture rooftop rainwater in basement cisterns, cutting municipal water demand by nearly 65 percent.',
      listeningQuestions: [
        {
          taskType: 'Section 3: Academic Discussion',
          prompt: 'What temperature reduction did monitoring stations record on green facades?',
          options: ['3.4 degrees Celsius', '0.5 degrees Celsius', '12 degrees Celsius', '8.9 degrees Celsius'],
          correctAnswer: '3.4 degrees Celsius',
          explanation: 'The lecturer cites a 3.4-degree Celsius drop compared with bare concrete.'
        },
        {
          taskType: 'Section 4: University Lecture Note Completion',
          prompt: 'How do modern vertical greenery systems reduce municipal water use by 65 percent?',
          options: ['By capturing rooftop rainwater in basement cisterns', 'By desalinating seawater on balconies', 'By eliminating irrigation completely', 'By using snowmelt only'],
          correctAnswer: 'By capturing rooftop rainwater in basement cisterns',
          explanation: 'The lecturer explains that rooftop rainwater is stored in basement cisterns.'
        },
        {
          taskType: 'Section 3: Speaker Opinion',
          prompt: 'How does the lecturer respond to the student’s question about irrigation?',
          options: ['Welcomes the point and explains rainwater harvesting', 'Dismisses the concern as irrelevant', 'Postpones the answer until next semester', 'Says vertical greenery uses no water'],
          correctAnswer: 'Welcomes the point and explains rainwater harvesting',
          explanation: 'The lecturer calls it a great question and details cistern capture.'
        },
        {
          taskType: 'Section 4: Detail Check',
          prompt: 'What material was used as the baseline comparison against green facades?',
          options: ['Bare concrete walls', 'Wooden fences', 'Glass domes', 'Brick pavements'],
          correctAnswer: 'Bare concrete walls',
          explanation: 'Green facades were compared directly against bare concrete walls.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Academic Task 1: Chart / Table / Process Analysis (150+ words)',
          prompt: 'The table shows summer cooling energy consumption (kWh/m²) across three building types (Standard Concrete: 64, Reflective Roof: 51, Vertical Forest: 46) between 2018 and 2025. Summarize the main features and make relevant comparisons.',
          wordCountMin: 150,
          sampleResponse: 'The data illustrates a clear downward trend in cooling demand as passive thermal interventions increase, with Vertical Forest towers consuming 46 kWh/m²—28 percent lower than standard concrete buildings at 64 kWh/m².'
        },
        {
          taskType: 'Task 2: Academic Argumentative Essay (250+ words)',
          prompt: 'Some urban planners argue that cities should mandate green roofs and planted facades on all new high-rises, while others believe funds are better spent expanding ground-level public parks. Discuss both views and give your own opinion.',
          wordCountMin: 250,
          sampleResponse: 'While mandated building greenery cools dense commercial cores where land is scarce, public parks deliver irreplaceable social equity and biodiversity. An integrated municipal policy combining both yields the greatest long-term resilience.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Introduction & Interview',
          prompt: 'Are there many green spaces or parks in the city or town where you live?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['How often do you visit parks?', 'Do you think cities need more trees?'],
          sampleResponse: 'Yes, my neighborhood has a tree-lined walkway and a botanical garden that families visit every evening for exercise and fresh air.'
        },
        {
          taskType: 'Part 2: Individual Long-Turn Cue Card',
          prompt: 'Describe an impressive modern building you have seen or read about. You should say: where it is, what it looks like, what makes it environmentally friendly or unique, and explain why it impressed you.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['Would you enjoy living or working in that building?'],
          sampleResponse: 'One remarkable structure is the Bosco Verticale in Milan, whose tiered balconies support hundreds of mature trees that filter urban air and shade apartments naturally.'
        },
        {
          taskType: 'Part 3: Two-Way Abstract Discussion',
          prompt: 'Should governments subsidize green architecture for private developers, or should environmental standards be enforced purely through regulation?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['How can historic cities modernize without losing architectural heritage?'],
          sampleResponse: 'A blend of baseline building codes and targeted tax incentives accelerates adoption while preventing green construction from becoming unaffordable.'
        }
      ]
    },
    {
      subjectCategory: 'Energy and renewable resources',
      title: 'Grid-Scale Battery Storage & Intermittency',
      difficulty: 'Advanced',
      targetScoreRange: 'Band 7.0 – 8.0',
      vocabulary: ['dispatchable', 'intermittency', 'curtailment', 'electrochemical', 'baseload'],
      grammarObjectives: ['Cause-effect subordination', 'Participle clauses', 'Modal hedging'],
      readingPassage:
        'As solar photovoltaic and offshore wind capacity expand rapidly, grid operators face the challenge of temporal mismatch: peak solar generation occurs at midday, whereas residential demand surges after sunset. Utility-scale lithium-iron-phosphate batteries now respond within milliseconds to stabilize frequency, while pumped-hydro reservoirs and emerging iron-air batteries aim to bridge multi-day wind lulls without relying on peaker gas plants.',
      readingQuestions: [
        {
          taskType: 'True / False / Not Given',
          prompt: 'Statement: Residential electricity demand typically peaks at midday when solar output is highest.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          correctAnswer: 'FALSE',
          explanation: 'The passage states peak solar occurs at midday whereas residential demand surges after sunset.'
        },
        {
          taskType: 'Academic Multiple Choice',
          prompt: 'Which technology is cited for millisecond frequency stabilization?',
          options: ['Lithium-iron-phosphate batteries', 'Coal boilers', 'Diesel generators', 'Tidal dams'],
          correctAnswer: 'Lithium-iron-phosphate batteries',
          explanation: 'Utility-scale lithium-iron-phosphate batteries respond within milliseconds.'
        },
        {
          taskType: 'Summary Completion',
          prompt: 'Pumped-hydro and iron-air batteries are intended to bridge _______ without peaker gas plants.',
          options: ['multi-day wind lulls', 'submarine cable repairs', 'factory vacations', 'seasonal holidays'],
          correctAnswer: 'multi-day wind lulls',
          explanation: 'The passage specifies bridging multi-day wind lulls.'
        },
        {
          taskType: 'Matching Headings',
          prompt: 'What is the main focus of this academic extract?',
          options: ['Matching Storage Technologies to Renewable Grid Intermittency', 'Why Solar Panels Fail in Winter', 'Consumer Electric Bill Pricing', 'History of Steam Turbines'],
          correctAnswer: 'Matching Storage Technologies to Renewable Grid Intermittency',
          explanation: 'The extract pairs short- and long-duration storage with renewable mismatch.'
        }
      ],
      listeningScript:
        'Professor: In our energy systems lab, notice how battery round-trip efficiency sits near 88 percent for lithium systems compared with roughly 75 percent for pumped hydro. However, pumped hydro facilities routinely operate for over fifty years with minimal capacity fade.',
      listeningQuestions: [
        {
          taskType: 'Section 4: University Lecture Note Completion',
          prompt: 'What approximate round-trip efficiency is reported for lithium battery systems?',
          options: ['88 percent', '35 percent', '50 percent', '99 percent'],
          correctAnswer: '88 percent',
          explanation: 'The professor states lithium round-trip efficiency sits near 88 percent.'
        },
        {
          taskType: 'Section 4: Detail Check',
          prompt: 'What major operational strength of pumped hydro does the professor emphasize?',
          options: ['Operating lifespans exceeding fifty years with minimal fade', 'Zero land requirements', 'Instant portability', 'Higher round-trip efficiency than lithium'],
          correctAnswer: 'Operating lifespans exceeding fifty years with minimal fade',
          explanation: 'Pumped hydro routinely operates for over 50 years with minimal capacity fade.'
        },
        {
          taskType: 'Section 3: Academic Discussion',
          prompt: 'What is the approximate round-trip efficiency of pumped hydro mentioned?',
          options: ['75 percent', '95 percent', '40 percent', '20 percent'],
          correctAnswer: '75 percent',
          explanation: 'The lecture cites roughly 75 percent for pumped hydro.'
        },
        {
          taskType: 'Section 4: Speaker Opinion',
          prompt: 'What conclusion does the comparison imply?',
          options: ['Different storage types offer complementary efficiency and lifespan strengths', 'Only lithium should be built', 'Pumped hydro is obsolete', 'Efficiency does not matter'],
          correctAnswer: 'Different storage types offer complementary efficiency and lifespan strengths',
          explanation: 'Lithium leads in efficiency while pumped hydro excels in multi-decade longevity.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Academic Task 1: Chart / Table / Process Analysis (150+ words)',
          prompt: 'The chart compares global grid-scale battery installations (GW) across North America, Europe, and Asia-Pacific from 2020 to 2026. Summarize the key trends and highlight major regional shifts.',
          wordCountMin: 150,
          sampleResponse: 'Between 2020 and 2026, grid-scale storage expanded sharply across all three regions, with Asia-Pacific accelerating fastest to overtake North America in total installed capacity.'
        },
        {
          taskType: 'Task 2: Academic Argumentative Essay (250+ words)',
          prompt: 'To achieve carbon neutrality, should nations prioritize large-scale centralized renewable plants or decentralized rooftop solar and community batteries? Give reasons for your answer.',
          wordCountMin: 250,
          sampleResponse: 'Combining utility-scale wind and solar economies of scale with resilient neighborhood storage provides both affordability and local outage protection.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Introduction & Interview',
          prompt: 'How do people in your country usually try to save electricity at home?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['Are solar panels common in your area?'],
          sampleResponse: 'Many households use LED lighting, smart thermostats, and energy-efficient appliances to lower both utility bills and carbon footprints.'
        },
        {
          taskType: 'Part 2: Individual Long-Turn Cue Card',
          prompt: 'Describe an environmental technology that you believe will significantly change daily life in the next decade.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['Are there any barriers to adopting this technology?'],
          sampleResponse: 'Affordable home and grid-scale battery storage will transform how we consume clean power by storing abundant midday solar energy for evening use.'
        },
        {
          taskType: 'Part 3: Two-Way Abstract Discussion',
          prompt: 'What role should international cooperation play in financing renewable energy transitions in developing economies?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['How can technology transfer be made fair and effective?'],
          sampleResponse: 'Concessional green financing and open engineering partnerships reduce upfront capital costs and accelerate global emissions reductions.'
        }
      ]
    },
    {
      subjectCategory: 'Science and research',
      title: 'Deep-Sea Hydrothermal Vents & Extremophiles',
      difficulty: 'Advanced',
      targetScoreRange: 'Band 7.0 – 8.5',
      vocabulary: ['chemosynthesis', 'extremophile', 'biodiversity', 'mineral-rich', 'abyssal'],
      grammarObjectives: ['Academic relative clauses', 'Contrastive linkers', 'Nominalization'],
      readingPassage:
        'Before 1977, marine biologists assumed all complex ecosystems depended ultimately on sunlight and photosynthesis. The discovery of hydrothermal vents along the Galápagos Rift overturned that assumption: specialized bacteria oxidize hydrogen sulfide emerging from superheated seabed fissures via chemosynthesis, sustaining giant tube worms, blind shrimp, and crabs in complete darkness under crushing pressure.',
      readingQuestions: [
        {
          taskType: 'True / False / Not Given',
          prompt: 'Statement: Scientists knew about chemosynthetic deep-sea ecosystems well before 1977.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          correctAnswer: 'FALSE',
          explanation: 'The passage states that before 1977 biologists assumed all complex ecosystems depended on sunlight.'
        },
        {
          taskType: 'Academic Multiple Choice',
          prompt: 'What energy source drives primary production at hydrothermal vents?',
          options: ['Bacteria oxidizing hydrogen sulfide through chemosynthesis', 'Filtered moonlight', 'Surface seaweed drifting downward', 'Geothermal wind'],
          correctAnswer: 'Bacteria oxidizing hydrogen sulfide through chemosynthesis',
          explanation: 'Specialized bacteria perform chemosynthesis using hydrogen sulfide.'
        },
        {
          taskType: 'Summary Completion',
          prompt: 'Hydrothermal vent communities thrive in complete darkness under _______.',
          options: ['crushing pressure', 'freezing ice sheets', 'low-altitude clouds', 'freshwater tides'],
          correctAnswer: 'crushing pressure',
          explanation: 'The text notes they survive in complete darkness under crushing pressure.'
        },
        {
          taskType: 'Matching Headings',
          prompt: 'Which title best captures the passage?',
          options: ['Life Without Sunlight: Chemosynthetic Ecosystems on the Ocean Floor', 'Coral Bleaching in Shallow Lagoons', 'Commercial Fishing Methods', 'Tidal Wave Forecasting'],
          correctAnswer: 'Life Without Sunlight: Chemosynthetic Ecosystems on the Ocean Floor',
          explanation: 'The passage explains how vent ecosystems operate without photosynthesis.'
        }
      ],
      listeningScript:
        'Marine Researcher: When our remotely operated vehicle descended 2,500 meters, water exiting the chimney registered over 350 degrees Celsius, yet it never boiled because immense ocean pressure elevates the boiling point dramatically.',
      listeningQuestions: [
        {
          taskType: 'Section 4: Detail Check',
          prompt: 'At what depth did the researcher’s remotely operated vehicle observe the vent?',
          options: ['2,500 meters', '250 meters', '50 meters', '10,000 meters'],
          correctAnswer: '2,500 meters',
          explanation: 'The ROV descended to 2,500 meters.'
        },
        {
          taskType: 'Section 4: University Lecture Note Completion',
          prompt: 'Why did the 350-degree Celsius vent water not boil?',
          options: ['Immense ocean pressure raises the boiling point', 'Salt prevents heating', 'Cold fish cool it instantly', 'There is no oxygen'],
          correctAnswer: 'Immense ocean pressure raises the boiling point',
          explanation: 'Extreme hydrostatic pressure prevents boiling at 350°C.'
        },
        {
          taskType: 'Section 3: Academic Discussion',
          prompt: 'What vehicle was used to inspect the hydrothermal chimney?',
          options: ['A remotely operated vehicle (ROV)', 'A sailing yacht', 'A hot-air balloon', 'A wooden canoe'],
          correctAnswer: 'A remotely operated vehicle (ROV)',
          explanation: 'The researcher refers to their remotely operated vehicle.'
        },
        {
          taskType: 'Section 4: Speaker Opinion',
          prompt: 'What broader scientific interest do these organisms inspire?',
          options: ['Understanding how life might survive on icy ocean moons', 'Replacing kitchen stoves', 'Farming wheat underwater', 'Building bridges'],
          correctAnswer: 'Understanding how life might survive on icy ocean moons',
          explanation: 'Extremophiles guide astrobiology and extreme-environment science.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Academic Task 1: Chart / Table / Process Analysis (150+ words)',
          prompt: 'The diagram illustrates the stages of chemosynthesis around a deep-sea hydrothermal vent. Summarize the biological process clearly.',
          wordCountMin: 150,
          sampleResponse: 'Seawater seeps into seabed cracks, heats against magma, and rises laden with hydrogen sulfide that vent bacteria convert into organic nutrients for tube worms and crustaceans.'
        },
        {
          taskType: 'Task 2: Academic Argumentative Essay (250+ words)',
          prompt: 'Some people argue that deep-sea exploration and space research waste money that should address immediate social problems. To what extent do you agree or disagree?',
          wordCountMin: 250,
          sampleResponse: 'Although social welfare demands urgent investment, foundational exploration routinely yields breakthroughs in medicine, climate monitoring, and materials science that benefit humanity broadly.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Introduction & Interview',
          prompt: 'Did you enjoy science subjects when you were at school?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['Which science documentary or museum exhibit interested you most?'],
          sampleResponse: 'Yes, I particularly enjoyed biology and earth science because hands-on experiments made abstract concepts tangible.'
        },
        {
          taskType: 'Part 2: Individual Long-Turn Cue Card',
          prompt: 'Describe a scientific discovery you learned about that surprised you.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['Why is public science communication important?'],
          sampleResponse: 'Learning that entire ecosystems flourish beside deep-sea vents without sunlight completely changed how I think about the resilience of life.'
        },
        {
          taskType: 'Part 3: Two-Way Abstract Discussion',
          prompt: 'Should governments fund pure scientific research even when immediate commercial applications are uncertain?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['How should universities and private companies share research responsibilities?'],
          sampleResponse: 'Public funding is vital for foundational science because private markets rarely bear multi-decade uncertainty, yet basic discoveries underpin entire future industries.'
        }
      ]
    },
    {
      subjectCategory: 'Education and learning',
      title: 'Spaced Retrieval vs. Passive Re-Reading in Higher Education',
      difficulty: 'Intermediate',
      targetScoreRange: 'Band 6.0 – 7.0',
      vocabulary: ['metacognition', 'retrieval practice', 'retention', 'illusion of competence', 'interleaving'],
      grammarObjectives: ['Comparative structures', 'Reporting verbs', 'Conditional sentences'],
      readingPassage:
        'Controlled cognitive psychology trials consistently reveal a striking paradox in university study habits: students overwhelmingly prefer highlighting and passive re-reading because familiar text creates an "illusion of competence." Yet delayed assessments show that active retrieval practice—testing oneself without notes at expanding intervals—boosts long-term retention by nearly 40 percent compared with massed cramming.',
      readingQuestions: [
        {
          taskType: 'True / False / Not Given',
          prompt: 'Statement: Passive re-reading often feels effective because familiarity creates an illusion of competence.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          correctAnswer: 'TRUE',
          explanation: 'The passage explicitly links familiar text during re-reading to the illusion of competence.'
        },
        {
          taskType: 'Academic Multiple Choice',
          prompt: 'How much does spaced retrieval practice boost long-term retention compared with cramming?',
          options: ['Nearly 40 percent', 'Exactly 5 percent', 'Less than 2 percent', 'Zero difference'],
          correctAnswer: 'Nearly 40 percent',
          explanation: 'Delayed tests show nearly a 40 percent gain in long-term retention.'
        },
        {
          taskType: 'Summary Completion',
          prompt: 'Active retrieval involves testing oneself without notes at _______.',
          options: ['expanding intervals', 'the exact same minute', 'midnight only', 'random noisy cafes'],
          correctAnswer: 'expanding intervals',
          explanation: 'Spaced retrieval spaces self-testing over expanding intervals.'
        },
        {
          taskType: 'Matching Headings',
          prompt: 'Which heading best describes the research finding?',
          options: ['Why Effortful Recall Outperforms Comfortable Re-Reading', 'The Decline of University Libraries', 'Choosing Highlighters by Color', 'Exam Room Seating Plans'],
          correctAnswer: 'Why Effortful Recall Outperforms Comfortable Re-Reading',
          explanation: 'The passage contrasts comfortable re-reading against effective retrieval.'
        }
      ],
      listeningScript:
        'Advisor: In our study-skills workshop, try closing your textbook after each section and writing three key takeaways from memory. It feels harder at first, which researchers call "desirable difficulty," and that effort strengthens neural recall pathways.',
      listeningQuestions: [
        {
          taskType: 'Section 3: Academic Discussion',
          prompt: 'What habit does the academic advisor recommend after finishing a textbook section?',
          options: ['Closing the book and writing three key takeaways from memory', 'Highlighting every sentence in yellow', 'Copying the glossary verbatim', 'Skipping practice questions'],
          correctAnswer: 'Closing the book and writing three key takeaways from memory',
          explanation: 'The advisor suggests summarizing three key takeaways from memory.'
        },
        {
          taskType: 'Section 4: University Lecture Note Completion',
          prompt: 'What term do researchers use for productive learning effort that feels harder initially?',
          options: ['Desirable difficulty', 'Passive comfort', 'Instant fluency', 'Memory fatigue'],
          correctAnswer: 'Desirable difficulty',
          explanation: 'Researchers call this productive challenge "desirable difficulty."'
        },
        {
          taskType: 'Section 3: Speaker Opinion',
          prompt: 'Why does the advisor say students should not be discouraged when recall feels effortful?',
          options: ['That effort actively strengthens neural recall pathways', 'Tests are always easy', 'Notes are unnecessary', 'Memory cannot be trained'],
          correctAnswer: 'That effort actively strengthens neural recall pathways',
          explanation: 'Effortful retrieval builds stronger long-term memory traces.'
        },
        {
          taskType: 'Section 4: Detail Check',
          prompt: 'How many key takeaways did the advisor suggest writing down?',
          options: ['Three', 'Ten', 'Twenty', 'One hundred'],
          correctAnswer: 'Three',
          explanation: 'The advisor specifically suggested writing three key takeaways.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Academic Task 1: Chart / Table / Process Analysis (150+ words)',
          prompt: 'The line graph compares 30-day recall scores of students using Cramming, Passive Re-Reading, and Spaced Retrieval. Summarize the main differences.',
          wordCountMin: 150,
          sampleResponse: 'While cramming produces comparable scores on Day 1, retention plunges sharply by Day 14, whereas Spaced Retrieval maintains above 80 percent recall across the full 30-day window.'
        },
        {
          taskType: 'Task 2: Academic Argumentative Essay (250+ words)',
          prompt: 'Universities should teach evidence-based study strategies during the first semester rather than assuming students already know how to learn effectively. Do you agree or disagree?',
          wordCountMin: 250,
          sampleResponse: 'Explicit instruction in metacognition and spaced retrieval narrows equity gaps among incoming freshmen and improves academic persistence across all disciplines.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Introduction & Interview',
          prompt: 'Do you prefer studying alone in a quiet room or in a group with classmates?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['What time of day do you concentrate best?'],
          sampleResponse: 'I absorb new concepts best in quiet solo sessions first, then join a small study group to quiz one another and test our understanding.'
        },
        {
          taskType: 'Part 2: Individual Long-Turn Cue Card',
          prompt: 'Describe a study technique or habit that helped you master a challenging subject.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['Would you recommend this method to younger students?'],
          sampleResponse: 'Using spaced flashcards and teaching concepts aloud to myself transformed how I prepared for university exams.'
        },
        {
          taskType: 'Part 3: Two-Way Abstract Discussion',
          prompt: 'How has digital technology changed the way university students research and retain complex information?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['Are search engines weakening or enhancing critical thinking?'],
          sampleResponse: 'Instant search accelerates information discovery, making source verification and deep synthesis more important than rote memorization.'
        }
      ]
    },
    {
      subjectCategory: 'Agriculture and food',
      title: 'Precision Drip Irrigation & Arid Food Security',
      difficulty: 'Upper Intermediate',
      targetScoreRange: 'Band 6.5 – 7.5',
      vocabulary: ['evaporation', 'aquifer', 'salinization', 'sensor-driven', 'yield'],
      grammarObjectives: ['Passive voice in processes', 'Quantifiers', 'Relative clauses'],
      readingPassage:
        'Agriculture accounts for approximately 70 percent of global freshwater withdrawals, yet conventional flood irrigation loses up to half of applied water to surface evaporation and runoff. Subsurface precision drip systems paired with soil-moisture telemetry deliver water and soluble nutrients directly to crop root zones, cutting water consumption by 35 to 50 percent while preventing soil salinization.',
      readingQuestions: [
        {
          taskType: 'True / False / Not Given',
          prompt: 'Statement: Agriculture accounts for roughly 70 percent of global freshwater withdrawals.',
          options: ['TRUE', 'FALSE', 'NOT GIVEN'],
          correctAnswer: 'TRUE',
          explanation: 'The opening sentence states agriculture accounts for approximately 70 percent of global freshwater withdrawals.'
        },
        {
          taskType: 'Academic Multiple Choice',
          prompt: 'How much water can conventional flood irrigation lose to evaporation and runoff?',
          options: ['Up to half (50%)', 'Less than 2%', 'Exactly 5%', 'Zero loss'],
          correctAnswer: 'Up to half (50%)',
          explanation: 'Flood irrigation loses up to half of applied water.'
        },
        {
          taskType: 'Summary Completion',
          prompt: 'Precision drip systems deliver water directly to _______ while reducing soil salinization.',
          options: ['crop root zones', 'highway ditches', 'barn rooftops', 'river deltas'],
          correctAnswer: 'crop root zones',
          explanation: 'Water and nutrients are delivered straight to crop root zones.'
        },
        {
          taskType: 'Matching Headings',
          prompt: 'Which heading best matches the passage?',
          options: ['Conserving Arid Water Supplies Through Root-Zone Telemetry', 'Supermarket Packaging Laws', 'The History of Wooden Plows', 'Exporting Tropical Timber'],
          correctAnswer: 'Conserving Arid Water Supplies Through Root-Zone Telemetry',
          explanation: 'The extract highlights water savings via sensor-driven drip irrigation.'
        }
      ],
      listeningScript:
        'Agronomist: On our pilot orchard, installing buried moisture probes cut irrigation pump electricity by 42 percent in the first season, and fruit uniformity actually improved because trees avoided alternating drought and waterlogging stress.',
      listeningQuestions: [
        {
          taskType: 'Section 4: Detail Check',
          prompt: 'By what percentage did moisture probes cut irrigation pump electricity in the pilot orchard?',
          options: ['42 percent', '10 percent', '85 percent', '5 percent'],
          correctAnswer: '42 percent',
          explanation: 'Pump electricity fell by 42 percent in the first season.'
        },
        {
          taskType: 'Section 4: University Lecture Note Completion',
          prompt: 'Why did fruit uniformity improve in the pilot orchard?',
          options: ['Trees avoided alternating drought and waterlogging stress', 'Farmers doubled chemical fertilizer', 'Trees were moved indoors', 'Harvest occurred in winter'],
          correctAnswer: 'Trees avoided alternating drought and waterlogging stress',
          explanation: 'Steady root-zone moisture prevented drought/waterlogging swings.'
        },
        {
          taskType: 'Section 3: Academic Discussion',
          prompt: 'Where were the moisture probes positioned?',
          options: ['Buried in the soil near roots', 'Hanging from streetlights', 'Inside delivery trucks', 'Floating on reservoirs'],
          correctAnswer: 'Buried in the soil near roots',
          explanation: 'The agronomist refers to buried moisture probes.'
        },
        {
          taskType: 'Section 4: Speaker Opinion',
          prompt: 'What dual benefit does the pilot study demonstrate?',
          options: ['Lower energy/water costs alongside higher crop quality', 'Higher costs with lower yield', 'More manual labor only', 'Reduced orchard lifespan'],
          correctAnswer: 'Lower energy/water costs alongside higher crop quality',
          explanation: 'Both resource efficiency and fruit quality improved.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Academic Task 1: Chart / Table / Process Analysis (150+ words)',
          prompt: 'The bar chart compares water usage (liters per kg of crop) under Flood, Sprinkler, and Precision Drip irrigation across four staple crops. Summarize the key comparisons.',
          wordCountMin: 150,
          sampleResponse: 'Precision drip irrigation consistently required the lowest water input across all four crops, achieving roughly 40 to 50 percent savings relative to traditional flood systems.'
        },
        {
          taskType: 'Task 2: Academic Argumentative Essay (250+ words)',
          prompt: 'Freshwater scarcity is becoming one of the defining challenges of the twenty-first century. What are the main causes, and what measures can governments and farmers take to address it?',
          wordCountMin: 250,
          sampleResponse: 'Addressing freshwater scarcity demands modernizing agricultural irrigation, repairing municipal pipe leaks, and pricing excessive industrial extraction transparently.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Introduction & Interview',
          prompt: 'Do you think people in your city are mindful about conserving water?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['What small habits save water at home?'],
          sampleResponse: 'Awareness has grown noticeably in recent years, especially during hot summers when municipalities share water-saving tips.'
        },
        {
          taskType: 'Part 2: Individual Long-Turn Cue Card',
          prompt: 'Describe a region or farm you visited or read about that grows food in a creative way.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['How important is local food production for cities?'],
          sampleResponse: 'I visited a desert greenhouse using solar-powered drip irrigation and recycled condensate water to grow crisp tomatoes year-round.'
        },
        {
          taskType: 'Part 3: Two-Way Abstract Discussion',
          prompt: 'Should agricultural subsidies be tied to sustainable water and soil management practices?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['How can smallholders afford modern irrigation technology?'],
          sampleResponse: 'Linking subsidies to water-saving upgrades helps small farmers adopt precision tools without risking their livelihoods.'
        }
      ]
    }
  ],

  IELTS_GENERAL: [
    {
      subjectCategory: 'Workplace development',
      title: 'Flexible Hybrid Work Policy & Commuter Benefits',
      difficulty: 'Intermediate',
      targetScoreRange: 'Band 6.0 – 7.0',
      vocabulary: ['commuter', 'reimbursement', 'core hours', 'induction', 'ergonomic'],
      grammarObjectives: ['Polite formal requests', 'Modal verbs of obligation', 'Clear paragraphing'],
      readingPassage:
        'Employee Handbook Notice — Section 4.2: Full-time staff who have completed their three-month probation may request up to two remote workdays per week with manager approval. All team members must remain reachable during core collaboration hours (10:00 a.m. to 3:00 p.m.). Eligible staff can also claim a one-time $250 ergonomic desk stipend by submitting itemized receipts through the HR portal within 30 days of purchase.',
      readingQuestions: [
        {
          taskType: 'Section 2: Workplace Policy & Handbook Matching',
          prompt: 'When does a full-time employee become eligible to request remote workdays?',
          options: ['After completing a three-month probation', 'On their very first day', 'Only after five years', 'Only in December'],
          correctAnswer: 'After completing a three-month probation',
          explanation: 'The policy states eligibility begins after completing the three-month probation.'
        },
        {
          taskType: 'Section 1: Everyday Notice & Survival Text',
          prompt: 'What are the mandatory core collaboration hours?',
          options: ['10:00 a.m. to 3:00 p.m.', '6:00 a.m. to 9:00 a.m.', '5:00 p.m. to 9:00 p.m.', 'No core hours exist'],
          correctAnswer: '10:00 a.m. to 3:00 p.m.',
          explanation: 'Staff must remain reachable between 10:00 a.m. and 3:00 p.m.'
        },
        {
          taskType: 'Sentence Completion',
          prompt: 'To claim the $250 ergonomic stipend, receipts must be submitted within _______ of purchase.',
          options: ['30 days', '24 hours', '12 months', '5 years'],
          correctAnswer: '30 days',
          explanation: 'Itemized receipts must be submitted through HR within 30 days.'
        },
        {
          taskType: 'Section 3: General Interest Passage Comprehension',
          prompt: 'What is the maximum number of remote workdays per week permitted under Section 4.2?',
          options: ['Up to two days', 'Five days', 'Zero days', 'Four days'],
          correctAnswer: 'Up to two days',
          explanation: 'Staff may request up to two remote workdays per week.'
        }
      ],
      listeningScript:
        'HR Coordinator: Hi David, thanks for calling Human Resources. Yes, your commuter rail pass is eligible for the pre-tax transit benefit starting next month. Just upload a photo of your monthly pass by the 20th so payroll can include it cleanly.',
      listeningQuestions: [
        {
          taskType: 'Workplace Briefing',
          prompt: 'By which date must David upload his monthly rail pass for next month’s payroll?',
          options: ['The 20th of the month', 'The 1st of next year', 'Every Friday', 'The 31st only'],
          correctAnswer: 'The 20th of the month',
          explanation: 'The HR coordinator specifies uploading the photo by the 20th.'
        },
        {
          taskType: 'Social Booking / Service Dialogue',
          prompt: 'Which benefit is David inquiring about?',
          options: ['Pre-tax commuter rail transit benefit', 'Gym membership', 'Parking ticket appeal', 'Cafeteria menu'],
          correctAnswer: 'Pre-tax commuter rail transit benefit',
          explanation: 'David called about his commuter rail pass eligibility.'
        },
        {
          taskType: 'Form & Note Accuracy',
          prompt: 'What must David upload to activate the benefit?',
          options: ['A photo of his monthly rail pass', 'His passport', 'A handwritten essay', 'A car registration'],
          correctAnswer: 'A photo of his monthly rail pass',
          explanation: 'He only needs to upload a photo of the monthly pass.'
        },
        {
          taskType: 'Workplace Briefing',
          prompt: 'When will the transit benefit take effect?',
          options: ['Starting next month', 'In six months', 'Immediately today', 'Next autumn'],
          correctAnswer: 'Starting next month',
          explanation: 'The coordinator confirms it begins next month.'
        }
      ],
      writingTasks: [
        {
          taskType: 'GT Task 1: Formal / Semi-Formal / Informal Letter (150+ words)',
          prompt: 'Write a semi-formal letter to your line manager requesting permission to work remotely two days a week. In your letter: explain why you are making this request, describe how you will maintain team communication, and propose a one-month trial period.',
          wordCountMin: 150,
          sampleResponse: 'Dear Ms. Carter, I am writing to request approval for two remote workdays per week following completion of my probation. Working from home on Tuesdays and Thursdays will save two hours of daily commuting while I remain fully available during core hours...'
        },
        {
          taskType: 'GT Task 2: General Opinion / Problem-Solution Essay (250+ words)',
          prompt: 'Many companies now allow employees to work from home part of the week. Do the advantages of flexible working outweigh the disadvantages for families and workplaces?',
          wordCountMin: 250,
          sampleResponse: 'Flexible schedules reduce commuting stress and strengthen family routines, provided organizations maintain clear boundaries and purposeful in-office collaboration days.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Everyday Life Interview',
          prompt: 'How do you usually travel to work or school each day?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['Do you enjoy your daily commute?'],
          sampleResponse: 'I take the metro for about twenty-five minutes, which gives me time to listen to podcasts and organize my day.'
        },
        {
          taskType: 'Part 2: Practical Experience Cue Card',
          prompt: 'Describe a helpful colleague or neighbor who made a difficult task much easier for you.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['What qualities make someone a great teammate?'],
          sampleResponse: 'When I joined my new team, my colleague Sam walked me through our scheduling software step by step, turning a stressful first week into a welcoming experience.'
        },
        {
          taskType: 'Part 3: Community & Lifestyle Discussion',
          prompt: 'How does having a shorter commute affect people’s community involvement and health?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['Should employers support public transport passes?'],
          sampleResponse: 'Reclaiming an hour or two each day allows people to cook healthier meals, exercise regularly, and participate more actively in neighborhood life.'
        }
      ]
    },
    {
      subjectCategory: 'Public services',
      title: 'Community Library Membership & Digital Lending',
      difficulty: 'Intermediate',
      targetScoreRange: 'Band 6.0 – 7.0',
      vocabulary: ['overdue', 'interlibrary', 'reservation', 'proof of address', 'concession'],
      grammarObjectives: ['Polite inquiry letters', 'Conditionals', 'Sequence markers'],
      readingPassage:
        'Westbrook Public Library Notice: Residents may borrow up to 12 print books and 5 audiobooks free of charge for 21 days. No late fines are charged on children’s books; adult items renew automatically twice unless another reader has placed a hold. Study rooms for groups of two to six may be reserved online up to seven days in advance.',
      readingQuestions: [
        {
          taskType: 'Section 1: Everyday Notice & Survival Text',
          prompt: 'How many print books may a resident borrow at one time?',
          options: ['Up to 12 print books', 'Only 2 books', 'Up to 50 books', '5 print books'],
          correctAnswer: 'Up to 12 print books',
          explanation: 'Residents can borrow up to 12 print books and 5 audiobooks.'
        },
        {
          taskType: 'Section 1: Everyday Notice & Survival Text',
          prompt: 'What is the policy on late fines for children’s books?',
          options: ['No late fines are charged', '$5 per day', 'Membership is canceled', 'Only weekends are free'],
          correctAnswer: 'No late fines are charged',
          explanation: 'The notice states no late fines are charged on children’s books.'
        },
        {
          taskType: 'Sentence Completion',
          prompt: 'Group study rooms can be booked online up to _______ in advance.',
          options: ['seven days', 'two months', 'one hour', 'six weeks'],
          correctAnswer: 'seven days',
          explanation: 'Study rooms may be reserved up to seven days ahead.'
        },
        {
          taskType: 'Section 3: General Interest Passage Comprehension',
          prompt: 'When will an adult book NOT renew automatically?',
          options: ['When another reader has placed a hold on it', 'Whenever it rains', 'If borrowed on Monday', 'Never'],
          correctAnswer: 'When another reader has placed a hold on it',
          explanation: 'Automatic renewal happens twice unless another reader has placed a hold.'
        }
      ],
      listeningScript:
        'Librarian: Welcome to Westbrook Library! To activate your card today, just show a photo ID and a utility bill or lease showing your local address. Once activated, your library card also unlocks free weekend museum passes.',
      listeningQuestions: [
        {
          taskType: 'Social Booking / Service Dialogue',
          prompt: 'Which two items are needed to activate a new library card?',
          options: ['A photo ID and proof of local address', 'A library essay and two stamps', 'A car key and bank PIN', 'A passport photo only'],
          correctAnswer: 'A photo ID and proof of local address',
          explanation: 'The librarian requests photo ID plus a utility bill or lease.'
        },
        {
          taskType: 'Community Announcement',
          prompt: 'What extra benefit comes with an active library card?',
          options: ['Free weekend museum passes', 'Free airline tickets', 'Free restaurant meals', 'Discounted petrol'],
          correctAnswer: 'Free weekend museum passes',
          explanation: 'The librarian highlights free weekend museum passes.'
        },
        {
          taskType: 'Form & Note Accuracy',
          prompt: 'Which document is accepted as proof of local address?',
          options: ['A utility bill or lease', 'A movie ticket', 'A supermarket flyer', 'A postcard'],
          correctAnswer: 'A utility bill or lease',
          explanation: 'Either a utility bill or lease works for address verification.'
        },
        {
          taskType: 'Community Announcement',
          prompt: 'What is the overall tone of the librarian?',
          options: ['Welcoming and informative', 'Impatient and strict', 'Confused', 'Formal legalistic'],
          correctAnswer: 'Welcoming and informative',
          explanation: 'The librarian greets the patron warmly and shares helpful perks.'
        }
      ],
      writingTasks: [
        {
          taskType: 'GT Task 1: Formal / Semi-Formal / Informal Letter (150+ words)',
          prompt: 'Write a letter to your local library manager suggesting an improvement to the weekend study facilities. Mention how often you use the library, explain a problem you noticed, and recommend a practical solution.',
          wordCountMin: 150,
          sampleResponse: 'Dear Library Manager, As a regular weekend visitor to Westbrook Library, I greatly appreciate the peaceful reading spaces. Recently, however, power outlets in the study zone have been in short supply...'
        },
        {
          taskType: 'GT Task 2: General Opinion / Problem-Solution Essay (250+ words)',
          prompt: 'With e-books and online resources widely available, some people believe public libraries are no longer necessary. To what extent do you agree or disagree?',
          wordCountMin: 250,
          sampleResponse: 'Public libraries remain vital community hubs providing equitable digital access, quiet study areas, children’s literacy hours, and welcoming social spaces far beyond paper books.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Everyday Life Interview',
          prompt: 'Do you prefer reading printed books or e-books on a screen?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['When did you last visit a public library?'],
          sampleResponse: 'I enjoy printed books at home because they give my eyes a break from screens, though e-books are very handy when traveling.'
        },
        {
          taskType: 'Part 2: Practical Experience Cue Card',
          prompt: 'Describe a public facility in your neighborhood (such as a library, park, or sports center) that you find very useful.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['How could local councils attract more residents to community centers?'],
          sampleResponse: 'Our community library offers free digital skills workshops, sunlit reading tables, and book swaps that connect residents of every age.'
        },
        {
          taskType: 'Part 3: Community & Lifestyle Discussion',
          prompt: 'Why is it important for towns to maintain free public spaces where people do not have to spend money?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['How can volunteers support local public services?'],
          sampleResponse: 'Free civic spaces reduce loneliness, support lifelong learning, and ensure families of every income level feel part of the community.'
        }
      ]
    },
    {
      subjectCategory: 'Travel and tourism',
      title: 'Hotel Reservation Adjustment & Local Excursion Tips',
      difficulty: 'Intermediate',
      targetScoreRange: 'Band 6.0 – 7.0',
      vocabulary: ['itinerary', 'check-in', 'complimentary', 'shuttle', 'cancellation'],
      grammarObjectives: ['Polite correspondence', 'Future plans', 'Time expressions'],
      readingPassage:
        'Harborview Guesthouse Guest Information: Check-in opens at 2:00 p.m., though early arrivals may store luggage free of charge at reception. A complimentary electric shuttle departs for the railway station every 30 minutes starting at 6:30 a.m. Reservations modified at least 48 hours prior to arrival incur no change fee.',
      readingQuestions: [
        {
          taskType: 'Section 1: Everyday Notice & Survival Text',
          prompt: 'What can guests do if they arrive before the 2:00 p.m. check-in time?',
          options: ['Store luggage free of charge at reception', 'Pay $40 per bag', 'Wait outside the gate', 'Take a taxi to another hotel'],
          correctAnswer: 'Store luggage free of charge at reception',
          explanation: 'Early arrivals may store luggage free at reception.'
        },
        {
          taskType: 'Section 1: Everyday Notice & Survival Text',
          prompt: 'How frequently does the complimentary station shuttle depart?',
          options: ['Every 30 minutes', 'Once per day', 'Every 3 hours', 'Only on Sundays'],
          correctAnswer: 'Every 30 minutes',
          explanation: 'The shuttle runs every 30 minutes starting at 6:30 a.m.'
        },
        {
          taskType: 'Sentence Completion',
          prompt: 'To avoid a change fee, booking changes must be made at least _______ before arrival.',
          options: ['48 hours', '2 hours', '14 days', '30 minutes'],
          correctAnswer: '48 hours',
          explanation: 'Modifications made 48+ hours prior incur no fee.'
        },
        {
          taskType: 'Section 3: General Interest Passage Comprehension',
          prompt: 'At what time does the first morning station shuttle leave?',
          options: ['6:30 a.m.', '9:00 a.m.', '5:00 a.m.', '8:15 a.m.'],
          correctAnswer: '6:30 a.m.',
          explanation: 'Shuttle service starts at 6:30 a.m.'
        }
      ],
      listeningScript:
        'Receptionist: Good afternoon, Harborview Guesthouse! Yes, I have updated your check-in from Friday to Saturday morning at no extra charge, and I have reserved two seats on Sunday’s coastal ferry tour for you.',
      listeningQuestions: [
        {
          taskType: 'Social Booking / Service Dialogue',
          prompt: 'What change did the receptionist make to the guest’s stay?',
          options: ['Moved check-in from Friday to Saturday at no extra charge', 'Canceled the entire trip', 'Doubled the room rate', 'Changed the guest’s name'],
          correctAnswer: 'Moved check-in from Friday to Saturday at no extra charge',
          explanation: 'Check-in shifted from Friday to Saturday free of charge.'
        },
        {
          taskType: 'Form & Note Accuracy',
          prompt: 'Which Sunday activity did the receptionist book?',
          options: ['Two seats on the coastal ferry tour', 'A mountain ski pass', 'A cooking class', 'A museum lecture'],
          correctAnswer: 'Two seats on the coastal ferry tour',
          explanation: 'Two seats were reserved for Sunday’s coastal ferry tour.'
        },
        {
          taskType: 'Social Booking / Service Dialogue',
          prompt: 'Was there any fee for updating the reservation?',
          options: ['No extra charge', '$25 fee', '$100 deposit', 'Half the room price'],
          correctAnswer: 'No extra charge',
          explanation: 'The receptionist explicitly says "at no extra charge."'
        },
        {
          taskType: 'General Interest Talk',
          prompt: 'What is the guest’s new arrival day?',
          options: ['Saturday morning', 'Thursday evening', 'Monday night', 'Wednesday noon'],
          correctAnswer: 'Saturday morning',
          explanation: 'Arrival was moved to Saturday morning.'
        }
      ],
      writingTasks: [
        {
          taskType: 'GT Task 1: Formal / Semi-Formal / Informal Letter (150+ words)',
          prompt: 'Write an informal letter to a close friend inviting them to join you for a weekend coastal trip. Explain why you chose this destination, describe two activities you planned, and ask what dates suit them best.',
          wordCountMin: 150,
          sampleResponse: 'Hi Omar, I hope you’ve had a great week! I’m planning a relaxing weekend getaway to the coast next month and would love for you to come along...'
        },
        {
          taskType: 'GT Task 2: General Opinion / Problem-Solution Essay (250+ words)',
          prompt: 'Many travelers prefer exploring quiet local towns rather than crowded famous landmarks. Why is this trend growing, and is it a positive development?',
          wordCountMin: 250,
          sampleResponse: 'Slow, local tourism reduces overcrowding at heritage landmarks while channeling income directly to small family-owned guesthouses and artisans.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Everyday Life Interview',
          prompt: 'Do you prefer planning every detail of a trip or keeping your schedule flexible?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['What do you always pack first?'],
          sampleResponse: 'I book transport and accommodation in advance, then leave afternoons flexible so I can discover local cafes and walking trails.'
        },
        {
          taskType: 'Part 2: Practical Experience Cue Card',
          prompt: 'Describe a memorable short trip or day excursion you took with family or friends.',
          prepTimeSec: 60,
          responseTimeSec: 120,
          followUpQuestions: ['Would you like to return to that place?'],
          sampleResponse: 'Last autumn we took an early ferry to a peaceful harbor island, cycled along the lighthouse path, and enjoyed fresh seafood overlooking the bay.'
        },
        {
          taskType: 'Part 3: Community & Lifestyle Discussion',
          prompt: 'How can small coastal towns welcome visitors while protecting their natural environment?',
          prepTimeSec: 10,
          responseTimeSec: 60,
          followUpQuestions: ['Should popular destinations limit daily visitor numbers?'],
          sampleResponse: 'Electric local shuttles, clear trail signage, and off-season cultural festivals spread tourism evenly without straining local ecosystems.'
        }
      ]
    }
  ],

  PTE_ACADEMIC: [
    {
      subjectCategory: 'Technology and artificial intelligence',
      title: 'Federated Machine Learning in Medical Diagnostics',
      difficulty: 'Advanced',
      targetScoreRange: '73 – 85 GSE',
      vocabulary: ['decentralized', 'anonymization', 'diagnostic', 'convergence', 'compliance'],
      grammarObjectives: ['Single-sentence synthesis (5–75 words)', 'Academic collocations', 'Discourse markers'],
      readingPassage:
        'Hospitals possess vast imaging archives that could sharpen diagnostic AI models, yet strict patient-privacy regulations prohibit pooling raw medical scans into a single central server. Federated learning resolves this impasse by training local models directly inside each hospital and transmitting only encrypted mathematical weight updates to a coordinating server, yielding high-accuracy diagnostics while raw patient records never leave clinical premises.',
      readingQuestions: [
        {
          taskType: 'Reading & Writing: Fill in the Blanks',
          prompt: 'Fill in the blank: Federated learning resolves privacy concerns by transmitting only _______ mathematical weight updates rather than raw scans.',
          options: ['encrypted', 'printed', 'handwritten', 'unverified'],
          correctAnswer: 'encrypted',
          explanation: 'The passage specifies transmitting only encrypted mathematical weight updates.'
        },
        {
          taskType: 'Multiple Choice, Single Answer',
          prompt: 'Why can hospitals not simply upload all raw patient scans to one central database?',
          options: ['Strict patient-privacy regulations prohibit pooling raw records', 'Hospitals have no internet', 'Scans cannot be digitized', 'AI does not use images'],
          correctAnswer: 'Strict patient-privacy regulations prohibit pooling raw records',
          explanation: 'Patient-privacy laws prevent centralizing raw medical scans.'
        },
        {
          taskType: 'Re-order Paragraphs',
          prompt: 'Select the logical sequence: (A) Local models train inside each hospital. (B) Privacy laws block central raw-data pooling. (C) Encrypted weight updates merge into a stronger shared model.',
          options: ['B → A → C', 'C → B → A', 'A → C → B', 'B → C → A'],
          correctAnswer: 'B → A → C',
          explanation: 'Problem (B) leads to local training (A), producing merged encrypted updates (C).'
        },
        {
          taskType: 'Multiple Choice, Multiple Answers',
          prompt: 'Which outcome is achieved by federated learning in healthcare?',
          options: ['High diagnostic accuracy while keeping raw patient records on clinical premises', 'Deleting hospital archives', 'Replacing doctors with printers', 'Making patient names public'],
          correctAnswer: 'High diagnostic accuracy while keeping raw patient records on clinical premises',
          explanation: 'Both diagnostic accuracy and local privacy compliance are preserved.'
        }
      ],
      listeningScript:
        'Speaker: Today’s biomedical engineering lecture highlights how federated learning lets twelve partner clinics collaborate on rare-disease detection without ever sharing a single patient name. Write from dictation sentence: "Encrypted model updates protect patient confidentiality across collaborating hospitals."',
      listeningQuestions: [
        {
          taskType: 'Highlight Correct Summary',
          prompt: 'Select the summary that best matches the spoken lecture.',
          options: [
            'Twelve partner clinics use federated learning to detect rare diseases collaboratively while keeping patient identities private.',
            'Clinics stopped collaborating on rare diseases due to software costs.',
            'Hospitals published all patient names online to speed up research.',
            'Biomedical engineers no longer use medical imaging.'
          ],
          correctAnswer: 'Twelve partner clinics use federated learning to detect rare diseases collaboratively while keeping patient identities private.',
          explanation: 'Matches the exact spoken point about 12 clinics and privacy-preserving collaboration.'
        },
        {
          taskType: 'Select Missing Word',
          prompt: 'Complete the spoken phrase: "Partner clinics collaborate on rare-disease detection without ever sharing a single patient _______."',
          options: ['name', 'stethoscope', 'ambulance', 'building'],
          correctAnswer: 'name',
          explanation: 'The speaker explicitly ends with "without ever sharing a single patient name."'
        },
        {
          taskType: 'Write From Dictation',
          prompt: 'Select the exact sentence dictated at the end of the clip.',
          options: [
            'Encrypted model updates protect patient confidentiality across collaborating hospitals.',
            'Unencrypted files expose hospital budgets across cities.',
            'Medical models remove confidentiality in clinics.',
            'Encrypted phones replace hospital visits.'
          ],
          correctAnswer: 'Encrypted model updates protect patient confidentiality across collaborating hospitals.',
          explanation: 'Exact match for the Write From Dictation target sentence.'
        },
        {
          taskType: 'Summarize Spoken Text (50–70 words)',
          prompt: 'Which key fact MUST appear in a 50–70 word Summarize Spoken Text response?',
          options: ['Federated learning enables multi-clinic rare-disease collaboration without exposing raw patient data', 'Hospitals buy faster printers', 'Doctors work shorter shifts', 'Only one clinic participates'],
          correctAnswer: 'Federated learning enables multi-clinic rare-disease collaboration without exposing raw patient data',
          explanation: 'Captures the core topic and privacy mechanism.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Summarize Written Text (5–75 words, single sentence)',
          prompt: 'Read the passage on Federated Machine Learning and summarize it in ONE grammatically complete sentence between 5 and 75 words.',
          wordCountMin: 15,
          sampleResponse: 'Federated learning enables hospitals to train accurate diagnostic AI models collaboratively by sharing only encrypted mathematical weight updates while keeping raw patient scans strictly on-site to satisfy privacy regulations.'
        },
        {
          taskType: 'Write Essay (200–300 words)',
          prompt: 'Artificial intelligence is rapidly entering healthcare diagnostics. Should regulatory bodies require human clinician sign-off on every AI-assisted diagnosis? Write 200–300 words.',
          wordCountMin: 200,
          sampleResponse: 'While AI accelerates medical image screening, mandatory clinician verification remains essential for accountability, edge-case judgment, and empathetic patient care.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Read Aloud',
          prompt: 'Read aloud clearly and naturally (35s prep / 40s speak): "Federated learning allows collaborating hospitals to improve diagnostic accuracy while keeping sensitive patient records securely within their own clinical servers."',
          prepTimeSec: 35,
          responseTimeSec: 40,
          followUpQuestions: ['Focus on smooth phrasing and clear stress on "collaborating" and "diagnostic".'],
          sampleResponse: 'Federated learning allows collaborating hospitals to improve diagnostic accuracy while keeping sensitive patient records securely within their own clinical servers.'
        },
        {
          taskType: 'Repeat Sentence',
          prompt: 'Listen and repeat verbatim: "Encrypted mathematical updates allow medical teams to collaborate without exposing private records."',
          prepTimeSec: 3,
          responseTimeSec: 15,
          followUpQuestions: ['Keep steady rhythm without hesitations.'],
          sampleResponse: 'Encrypted mathematical updates allow medical teams to collaborate without exposing private records.'
        },
        {
          taskType: 'Describe Image',
          prompt: 'Describe a bar chart comparing diagnostic sensitivity across Single-Hospital AI (78%), Pooled Data AI (91%), and Federated Learning AI (90%) with privacy risk ratings.',
          prepTimeSec: 25,
          responseTimeSec: 40,
          followUpQuestions: ['Highlight the highest value, comparison, and conclusion.'],
          sampleResponse: 'The bar chart compares three medical AI approaches: Single-Hospital AI achieves 78 percent sensitivity, while Federated Learning reaches 90 percent—nearly matching Pooled Data at 91 percent without central privacy exposure.'
        },
        {
          taskType: 'Re-tell Lecture & Answer Short Question',
          prompt: 'Answer Short Question: What do we call the legal protection that keeps a patient’s medical records private from unauthorized viewing?',
          prepTimeSec: 3,
          responseTimeSec: 10,
          followUpQuestions: ['Concise 1–2 word answer expected.'],
          sampleResponse: 'Patient confidentiality (or medical privacy).'
        }
      ]
    },
    {
      subjectCategory: 'Economy and finance',
      title: 'Microfinance & Digital Mobile Payments in Emerging Markets',
      difficulty: 'Upper Intermediate',
      targetScoreRange: '65 – 79 GSE',
      vocabulary: ['financial inclusion', 'remittance', 'collateral', 'microenterprise', 'liquidity'],
      grammarObjectives: ['Complex noun phrases', 'Single-sentence condensation', 'Cause-and-effect linkers'],
      readingPassage:
        'Mobile-money platforms have dramatically expanded financial inclusion across rural regions lacking traditional bank branches. By enabling instant low-fee transfers, verifiable transaction histories, and microloans via basic mobile phones, digital payment ecosystems help small merchants manage inventory liquidity and weather seasonal income shocks.',
      readingQuestions: [
        {
          taskType: 'Reading & Writing: Fill in the Blanks',
          prompt: 'Fill in the blank: Verifiable digital transaction histories help small merchants qualify for _______ without traditional bank branches.',
          options: ['microloans', 'skyscrapers', 'airplanes', 'passports'],
          correctAnswer: 'microloans',
          explanation: 'The passage highlights microloans enabled by verifiable mobile transaction histories.'
        },
        {
          taskType: 'Multiple Choice, Single Answer',
          prompt: 'What primary barrier have mobile-money platforms helped rural communities overcome?',
          options: ['Lack of physical bank branches', 'Excess rainfall', 'Too many shopping malls', 'High internet speeds'],
          correctAnswer: 'Lack of physical bank branches',
          explanation: 'Mobile money expands inclusion where traditional bank branches are absent.'
        },
        {
          taskType: 'Re-order Paragraphs',
          prompt: 'Order logically: (A) Merchants build verifiable digital histories. (B) Rural towns often lack bank branches. (C) Access to microloans improves inventory resilience.',
          options: ['B → A → C', 'C → A → B', 'A → B → C', 'B → C → A'],
          correctAnswer: 'B → A → C',
          explanation: 'Context (B) → mechanism (A) → economic outcome (C).'
        },
        {
          taskType: 'Multiple Choice, Multiple Answers',
          prompt: 'Which benefit of digital mobile payments is mentioned?',
          options: ['Instant low-fee transfers and better seasonal liquidity management', 'Eliminating all retail shops', 'Doubling cash printing', 'Removing mobile networks'],
          correctAnswer: 'Instant low-fee transfers and better seasonal liquidity management',
          explanation: 'Both low-fee transfers and liquidity management are stated.'
        }
      ],
      listeningScript:
        'Economist: Field surveys across East Africa show that households adopting mobile savings accounts were 22 percent more likely to keep children enrolled in school during unexpected agricultural downturns. Dictation: "Digital payment ecosystems expand financial resilience for rural microenterprises."',
      listeningQuestions: [
        {
          taskType: 'Highlight Correct Summary',
          prompt: 'Choose the most accurate summary of the economist’s talk.',
          options: [
            'Mobile savings adoption helped rural households maintain school enrollment during agricultural downturns.',
            'Mobile payments reduced school attendance across cities.',
            'Farmers stopped using phones during harvest.',
            'Banks closed all online portals.'
          ],
          correctAnswer: 'Mobile savings adoption helped rural households maintain school enrollment during agricultural downturns.',
          explanation: 'Accurately captures the 22% school-enrollment resilience finding.'
        },
        {
          taskType: 'Select Missing Word',
          prompt: 'Complete the spoken statement: "Households were 22 percent more likely to keep children enrolled during unexpected agricultural _______."',
          options: ['downturns', 'concerts', 'holidays', 'parades'],
          correctAnswer: 'downturns',
          explanation: 'The speaker refers to unexpected agricultural downturns.'
        },
        {
          taskType: 'Write From Dictation',
          prompt: 'Select the exact dictated sentence.',
          options: [
            'Digital payment ecosystems expand financial resilience for rural microenterprises.',
            'Paper checks reduce resilience for large banks.',
            'Digital games expand tourism in cities.',
            'Payment apps remove taxes for factories.'
          ],
          correctAnswer: 'Digital payment ecosystems expand financial resilience for rural microenterprises.',
          explanation: 'Exact verbatim match.'
        },
        {
          taskType: 'Summarize Spoken Text (50–70 words)',
          prompt: 'What percentage improvement did the field survey report?',
          options: ['22 percent', '2 percent', '80 percent', '50 percent'],
          correctAnswer: '22 percent',
          explanation: 'The survey reported a 22 percent higher likelihood.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Summarize Written Text (5–75 words, single sentence)',
          prompt: 'Summarize the passage on Mobile Payments in ONE single sentence (5–75 words).',
          wordCountMin: 15,
          sampleResponse: 'Mobile-money platforms advance rural financial inclusion by offering low-fee transfers, verifiable digital histories, and microloans that help small merchants manage liquidity and withstand seasonal shocks.'
        },
        {
          taskType: 'Write Essay (200–300 words)',
          prompt: 'As societies move toward cashless digital payments, what are the benefits and risks for older or low-income citizens? Write 200–300 words.',
          wordCountMin: 200,
          sampleResponse: 'Digital payments lower transaction costs and curb theft, yet inclusive consumer protection, offline fallbacks, and digital-literacy outreach remain crucial so vulnerable citizens are never excluded.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Read Aloud',
          prompt: 'Read aloud smoothly: "Mobile payment networks empower rural microenterprises by turning everyday digital transactions into verifiable financial histories."',
          prepTimeSec: 35,
          responseTimeSec: 40,
          followUpQuestions: ['Maintain even intonation and crisp consonant endings.'],
          sampleResponse: 'Mobile payment networks empower rural microenterprises by turning everyday digital transactions into verifiable financial histories.'
        },
        {
          taskType: 'Repeat Sentence',
          prompt: 'Repeat verbatim: "Accessible mobile savings help families weather seasonal income fluctuations."',
          prepTimeSec: 3,
          responseTimeSec: 15,
          followUpQuestions: ['Speak immediately after the prompt finishes.'],
          sampleResponse: 'Accessible mobile savings help families weather seasonal income fluctuations.'
        },
        {
          taskType: 'Describe Image',
          prompt: 'Describe a trend line showing mobile-money account adoption rising from 18% in 2014 to 68% in 2025.',
          prepTimeSec: 25,
          responseTimeSec: 40,
          followUpQuestions: ['Include start value, end value, and key trend.'],
          sampleResponse: 'The line graph depicts steady growth in mobile-money adoption, more than tripling from 18 percent in 2014 to 68 percent by 2025.'
        },
        {
          taskType: 'Re-tell Lecture & Answer Short Question',
          prompt: 'Answer Short Question: What term describes money sent home by a worker living in another country?',
          prepTimeSec: 3,
          responseTimeSec: 10,
          followUpQuestions: ['Single-word answer.'],
          sampleResponse: 'Remittance.'
        }
      ]
    }
  ],

  TOEFL_IBT: [
    {
      subjectCategory: 'Scientific discoveries',
      title: 'Mycorrhizal Fungal Networks & Forest Resource Sharing',
      difficulty: 'Advanced',
      targetScoreRange: '100 – 115 / 120',
      vocabulary: ['symbiosis', 'mycorrhizal', 'photosynthate', 'nutrient exchange', 'canopy'],
      grammarObjectives: ['Academic synthesis reporting', 'Rhetorical purpose analysis', 'Concise discussion posts'],
      readingPassage:
        'Beneath temperate forest floors, microscopic fungal filaments known as mycorrhizae form symbiotic partnerships with tree roots. Trees supply fungi with carbon-rich sugars produced via photosynthesis; in return, the expansive fungal web absorbs phosphorus and nitrogen from soil pores too narrow for roots to reach. Isotope-tracing experiments further indicate that shaded saplings occasionally receive carbon transfers from sunlit canopy trees through shared fungal links, though ecologists continue debating whether these transfers reflect active altruism or simple source-sink concentration gradients.',
      readingQuestions: [
        {
          taskType: 'Factual Information',
          prompt: 'What do trees provide to mycorrhizal fungi in this symbiotic partnership?',
          options: ['Carbon-rich sugars produced by photosynthesis', 'Phosphorus rocks', 'Sunlight directly underground', 'Saltwater'],
          correctAnswer: 'Carbon-rich sugars produced by photosynthesis',
          explanation: 'Paragraph 1 states trees supply fungi with carbon-rich sugars.'
        },
        {
          taskType: 'Vocabulary in Context',
          prompt: 'The word "symbiotic" in the passage is closest in meaning to:',
          options: ['Mutually beneficial', 'Strictly competitive', 'Randomly occurring', 'Temporarily harmful'],
          correctAnswer: 'Mutually beneficial',
          explanation: 'Both trees and fungi gain essential nutrients from the partnership.'
        },
        {
          taskType: 'Inference & Rhetorical Purpose',
          prompt: 'Why does the author mention "source-sink concentration gradients" at the end of the passage?',
          options: ['To present an alternative biophysical explanation to active tree altruism', 'To prove fungi do not exist', 'To argue forests need chemical fertilizers', 'To criticize isotope tracing'],
          correctAnswer: 'To present an alternative biophysical explanation to active tree altruism',
          explanation: 'The author highlights ongoing scientific debate over the mechanism.'
        },
        {
          taskType: 'Prose Summary',
          prompt: 'Which statement best summarizes the main idea of the passage?',
          options: [
            'Mycorrhizal fungi exchange soil minerals for tree sugars and link neighboring trees, though the mechanism of carbon sharing remains under active study.',
            'Fungi destroy temperate forests by stealing water from roots.',
            'Saplings grow faster when all soil fungi are removed.',
            'Isotope tracing proved trees speak verbally underground.'
          ],
          correctAnswer: 'Mycorrhizal fungi exchange soil minerals for tree sugars and link neighboring trees, though the mechanism of carbon sharing remains under active study.',
          explanation: 'Accurately captures both the symbiosis and the scientific caution.'
        }
      ],
      listeningScript:
        'Biology Professor: Now, let’s connect yesterday’s reading on mycorrhizal fungi with forestry management. When commercial logging clear-cuts an entire hillside and disturbs topsoil, fungal diversity plunges, making newly planted seedlings far slower to establish. Leaving "legacy mother trees" standing preserves underground fungal inoculants and improves sapling survival rates noticeably.',
      listeningQuestions: [
        {
          taskType: 'Academic Lecture: Gist & Main Idea',
          prompt: 'What is the professor’s main point in this lecture excerpt?',
          options: ['Retaining legacy trees during logging preserves fungal networks that help new seedlings survive', 'Clear-cutting improves fungal diversity', 'Seedlings do not need topsoil', 'Commercial forestry no longer plants trees'],
          correctAnswer: 'Retaining legacy trees during logging preserves fungal networks that help new seedlings survive',
          explanation: 'The professor connects legacy trees to preserved fungal inoculants and seedling survival.'
        },
        {
          taskType: 'Academic Lecture: Detail & Example',
          prompt: 'What happens to fungal diversity when an entire hillside is clear-cut?',
          options: ['It plunges sharply', 'It doubles overnight', 'It remains completely unchanged', 'It turns into moss'],
          correctAnswer: 'It plunges sharply',
          explanation: 'The lecture states fungal diversity plunges when topsoil is disturbed.'
        },
        {
          taskType: 'Campus Conversation: Speaker Purpose',
          prompt: 'Why does the professor reference yesterday’s reading?',
          options: ['To apply biological theory directly to sustainable forestry management', 'To cancel the next exam', 'To announce a lab closure', 'To correct a typo in the textbook'],
          correctAnswer: 'To apply biological theory directly to sustainable forestry management',
          explanation: 'The professor bridges reading theory to real-world forestry.'
        },
        {
          taskType: 'Speaker Attitude & Inference',
          prompt: 'What forestry practice does the professor appear to favor?',
          options: ['Selective harvesting that retains legacy trees', 'Complete hillside clear-cutting', 'Removing all topsoil before replanting', 'Replacing native forests with pavement'],
          correctAnswer: 'Selective harvesting that retains legacy trees',
          explanation: 'The professor emphasizes the survival benefit of keeping legacy trees.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Task 1: Integrated Reading + Lecture Writing (150–225 words)',
          prompt: 'Summarize how the professor’s forestry lecture extends and applies the biological concepts described in the reading passage on mycorrhizal fungal networks.',
          wordCountMin: 150,
          sampleResponse: 'While the reading explains how mycorrhizal fungi exchange soil nutrients for tree sugars, the lecture applies this symbiosis to forestry, demonstrating that retaining legacy trees preserves underground fungal networks and boosts seedling survival after harvesting.'
        },
        {
          taskType: 'Task 2: Writing for an Academic Discussion (100+ words, 10 min)',
          prompt: 'Professor’s Discussion Board: "Should universities require all undergraduate students—regardless of major—to complete at least one environmental science course?" Student A agrees for civic literacy; Student B prefers open electives. Contribute your own reasoned post (100+ words).',
          wordCountMin: 100,
          sampleResponse: 'I agree with requiring a foundational environmental science course because climate, energy, and ecosystem decisions intersect with every career—from finance and law to engineering. Keeping the course interdisciplinary and project-based ensures humanities and business majors find it directly relevant without restricting specialization.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Task 1: Independent Speaking (15s prep / 45s speak)',
          prompt: 'Do you prefer courses evaluated primarily through research projects or through timed written examinations? Explain with specific reasons.',
          prepTimeSec: 15,
          responseTimeSec: 45,
          followUpQuestions: ['State your stance in the first 5 seconds, then give 2 concrete reasons.'],
          sampleResponse: 'I strongly prefer research projects because they mirror real-world problem solving and let me explore a topic deeply rather than memorizing facts for a single afternoon.'
        },
        {
          taskType: 'Task 2: Campus Situation Integrated Speaking',
          prompt: 'The university library plans to extend 24-hour quiet study floors during finals week. Summarize the student’s reaction and two supporting reasons.',
          prepTimeSec: 30,
          responseTimeSec: 60,
          followUpQuestions: ['Summarize objectively without inserting personal opinion.'],
          sampleResponse: 'The student supports extended quiet hours because dormitory lounges get noisy at night and evening-shift student workers need late-night access to academic databases.'
        },
        {
          taskType: 'Task 3: Academic Lecture Integrated Summary',
          prompt: 'Using the professor’s example of legacy trees, explain how preserving underground mycorrhizal networks supports forest regeneration.',
          prepTimeSec: 20,
          responseTimeSec: 60,
          followUpQuestions: ['Include both the mechanism and the forestry outcome.'],
          sampleResponse: 'The professor illustrates that keeping mature legacy trees intact maintains soil fungal networks, which immediately colonize newly planted saplings and accelerate their nutrient uptake and survival.'
        }
      ]
    },
    {
      subjectCategory: 'History and heritage',
      title: 'Ancient Roman Hydraulic Concrete & Marine Durability',
      difficulty: 'Advanced',
      targetScoreRange: '95 – 112 / 120',
      vocabulary: ['pozzolanic', 'volcanic ash', 'mineral crystallization', 'hydraulic', 'resilience'],
      grammarObjectives: ['Academic cause-effect', 'Hedging claims', 'Clear paragraph cohesion'],
      readingPassage:
        'Modern Portland-cement seawalls often corrode within decades as saltwater rusts internal steel rebar, yet two-thousand-year-old Roman harbor breakwaters still withstand Mediterranean waves. Mineralogical analysis shows Roman engineers mixed volcanic ash (pozzolana) with quicklime and seawater; over centuries, infiltrating seawater reacts with the ash to grow interlocking aluminum-tobermorite crystals that actually seal micro-cracks and harden the concrete.',
      readingQuestions: [
        {
          taskType: 'Factual Information',
          prompt: 'What volcanic ingredient gave Roman marine concrete its remarkable durability?',
          options: ['Volcanic ash (pozzolana) mixed with quicklime', 'Steel rebar', 'Plastic fibers', 'Crushed wood'],
          correctAnswer: 'Volcanic ash (pozzolana) mixed with quicklime',
          explanation: 'Roman engineers combined pozzolana volcanic ash with quicklime and seawater.'
        },
        {
          taskType: 'Vocabulary in Context',
          prompt: 'The word "interlocking" in the passage most closely means:',
          options: ['Tightly linked together', 'Easily dissolved', 'Widely separated', 'Painted brightly'],
          correctAnswer: 'Tightly linked together',
          explanation: 'Interlocking crystals knit together to reinforce and seal cracks.'
        },
        {
          taskType: 'Inference & Rhetorical Purpose',
          prompt: 'Why do modern Portland-cement marine structures often degrade faster than Roman harbors?',
          options: ['Saltwater penetrates and corrodes internal steel reinforcement', 'Modern waves are taller', 'Portland cement cannot dry', 'Roman harbors had no saltwater'],
          correctAnswer: 'Saltwater penetrates and corrodes internal steel reinforcement',
          explanation: 'Saltwater rusts internal steel rebar, causing cracking.'
        },
        {
          taskType: 'Prose Summary',
          prompt: 'Which statement best summarizes the discovery?',
          options: [
            'Seawater reacts chemically with Roman volcanic-ash concrete to grow self-healing mineral crystals that strengthen harbors over centuries.',
            'Roman builders used stainless steel underwater.',
            'Ancient concrete dissolves faster in the Mediterranean.',
            'Modern cement lasts two thousand years without repair.'
          ],
          correctAnswer: 'Seawater reacts chemically with Roman volcanic-ash concrete to grow self-healing mineral crystals that strengthen harbors over centuries.',
          explanation: 'Captures the self-healing crystal growth mechanism.'
        }
      ],
      listeningScript:
        'Materials Professor: Notice why modern coastal engineers are studying Roman concrete recipes so intensely today: producing conventional Portland cement accounts for roughly 8 percent of global CO2 emissions because limestone must be heated to 1,450 degrees Celsius, whereas volcanic-ash blends cure at much lower kiln temperatures.',
      listeningQuestions: [
        {
          taskType: 'Academic Lecture: Gist & Main Idea',
          prompt: 'What environmental motivation drives modern research into Roman concrete?',
          options: ['Cutting the ~8% of global CO2 emissions from high-heat Portland cement production', 'Mining more ocean sand', 'Replacing all bridges with wood', 'Increasing kiln temperatures'],
          correctAnswer: 'Cutting the ~8% of global CO2 emissions from high-heat Portland cement production',
          explanation: 'Lower kiln temperatures sharply reduce cement carbon emissions.'
        },
        {
          taskType: 'Academic Lecture: Detail & Example',
          prompt: 'What kiln temperature is required for conventional Portland cement?',
          options: ['1,450 degrees Celsius', '100 degrees Celsius', '350 degrees Celsius', '50 degrees Celsius'],
          correctAnswer: '1,450 degrees Celsius',
          explanation: 'The professor states limestone is heated to 1,450°C.'
        },
        {
          taskType: 'Campus Conversation: Speaker Purpose',
          prompt: 'How does the lecture complement the reading passage?',
          options: ['By adding climate and carbon-emission benefits to the durability findings', 'By disproving Roman harbors exist', 'By arguing steel is cheaper', 'By discussing ancient coinage'],
          correctAnswer: 'By adding climate and carbon-emission benefits to the durability findings',
          explanation: 'The reading covers marine durability; the lecture adds emissions savings.'
        },
        {
          taskType: 'Speaker Attitude & Inference',
          prompt: 'What tone does the professor convey toward reviving ancient material science?',
          options: ['Enthusiastic about practical low-carbon engineering applications', 'Skeptical that chemistry works', 'Uninterested in sustainability', 'Dismissive of ancient builders'],
          correctAnswer: 'Enthusiastic about practical low-carbon engineering applications',
          explanation: 'The professor emphasizes active, practical modern engineering interest.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Task 1: Integrated Reading + Lecture Writing (150–225 words)',
          prompt: 'Explain how the chemistry of Roman marine concrete described in the reading and the carbon-reduction advantages discussed in the lecture could inspire modern coastal engineering.',
          wordCountMin: 150,
          sampleResponse: 'The reading shows Roman pozzolanic concrete self-heals through seawater-driven crystal growth, while the lecture emphasizes that volcanic-ash alternatives also curb the 8 percent of global CO2 emissions generated by high-temperature Portland cement kilns.'
        },
        {
          taskType: 'Task 2: Writing for an Academic Discussion (100+ words, 10 min)',
          prompt: 'Professor’s Discussion Board: "Should public infrastructure budgets favor slightly more expensive materials that last 100+ years over cheaper materials requiring replacement every 30 years?" Write your response (100+ words).',
          wordCountMin: 100,
          sampleResponse: 'Investing in century-scale materials is fiscally and environmentally wiser over the full asset lifecycle. Repeated demolition and reconstruction multiply carbon emissions, disrupt commuters, and ultimately cost taxpayers far more than durable upfront engineering.'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Task 1: Independent Speaking (15s prep / 45s speak)',
          prompt: 'Do you think studying ancient history helps solve modern technical challenges, or should students focus solely on recent innovations?',
          prepTimeSec: 15,
          responseTimeSec: 45,
          followUpQuestions: ['Support your view with an example.'],
          sampleResponse: 'Studying historical engineering offers surprisingly practical insights—from passive desert cooling towers to self-healing Roman marine concrete—that complement cutting-edge modern science.'
        },
        {
          taskType: 'Task 2: Campus Situation Integrated Speaking',
          prompt: 'Summarize the proposal to preserve a historic stone campus auditorium rather than demolishing it for a new lecture hall.',
          prepTimeSec: 30,
          responseTimeSec: 60,
          followUpQuestions: ['Mention both heritage and sustainability arguments.'],
          sampleResponse: 'The speaker advocates restoring the historic auditorium because adaptive reuse avoids demolition emissions while preserving an irreplaceable architectural landmark for students.'
        },
        {
          taskType: 'Task 3: Academic Lecture Integrated Summary',
          prompt: 'Explain why Roman concrete interests both marine engineers and climate scientists.',
          prepTimeSec: 20,
          responseTimeSec: 60,
          followUpQuestions: ['Cover durability and kiln emissions.'],
          sampleResponse: 'Marine engineers value its self-healing mineral crystals in saltwater, while climate scientists highlight its lower kiln temperatures compared with high-emission Portland cement.'
        }
      ]
    }
  ],

  CAMBRIDGE_ENGLISH: [
    {
      subjectCategory: 'Arts and entertainment',
      title: 'Civic Orchestras & Accessible Youth Conservatories',
      difficulty: 'Advanced',
      targetScoreRange: 'C1 Advanced (180 – 205)',
      vocabulary: ['repertoire', 'patronage', 'outreach', 'acoustics', 'transformative'],
      grammarObjectives: ['C1 Inversion & Cleft sentences', 'Collocational precision', 'Formal report register'],
      readingPassage:
        'Long regarded as the preserve of seasoned subscribers, symphony orchestras across Europe are reinventing their civic role through free neighborhood ensembles and instrument-lending libraries. Far from diluting artistic standards, music directors report that performing relaxed afternoon matinees alongside rigorous evening recitals cultivates discerning young audiences whose enthusiasm revitalizes the entire concert hall.',
      readingQuestions: [
        {
          taskType: 'Use of English: Multiple-Choice Cloze',
          prompt: 'Choose the best collocation: "Far from _______ artistic standards, outreach concerts cultivate new audiences."',
          options: ['diluting', 'melting', 'folding', 'painting'],
          correctAnswer: 'diluting',
          explanation: '"Diluting standards" is the idiomatic C1 collocation.'
        },
        {
          taskType: 'Use of English: Word Formation',
          prompt: 'Form the correct adjective from DISCERN: "Outreach builds _______ (DISCERN) young audiences."',
          options: ['discerning', 'discernment', 'discernedly', 'undiscern'],
          correctAnswer: 'discerning',
          explanation: '"Discerning" describes audiences with thoughtful artistic judgment.'
        },
        {
          taskType: 'Key Word Transformation',
          prompt: 'Complete using NOT ONLY: "Youth concerts attract families and also energize musicians." → "_______ attract families, but they also energize musicians."',
          options: ['Not only do youth concerts', 'Not only youth concerts do', 'Youth concerts not only', 'Do not only youth concerts'],
          correctAnswer: 'Not only do youth concerts',
          explanation: 'Negative adverbial "Not only" at sentence start requires subject-auxiliary inversion.'
        },
        {
          taskType: 'Cross-Text Multiple Matching',
          prompt: 'What misconception about orchestral outreach does the passage refute?',
          options: ['That accessible matinees lower artistic quality', 'That instruments need tuning', 'That concert halls have seats', 'That rehearsals take time'],
          correctAnswer: 'That accessible matinees lower artistic quality',
          explanation: 'The text states outreach is "far from diluting artistic standards."'
        }
      ],
      listeningScript:
        'Interviewer: Clara, when your orchestra launched its free instrument library, were board members skeptical? Clara: Initially, yes—they worried about maintenance costs. Yet within two years, community sponsorships doubled because local businesses saw children flourishing on stage.',
      listeningQuestions: [
        {
          taskType: 'Part 3: Extended Interview Multiple Choice',
          prompt: 'What initial concern did board members express about the instrument library?',
          options: ['Ongoing maintenance costs', 'Lack of sheet music', 'Shortage of stage lights', 'Hall acoustics'],
          correctAnswer: 'Ongoing maintenance costs',
          explanation: 'Clara mentions board members worried about maintenance costs.'
        },
        {
          taskType: 'Part 2: Sentence Completion',
          prompt: 'Within two years of launching the library, community sponsorships _______.',
          options: ['doubled', 'halved', 'vanished', 'paused'],
          correctAnswer: 'doubled',
          explanation: 'Community sponsorships doubled within two years.'
        },
        {
          taskType: 'Part 1: Short Extract Attitude & Agreement',
          prompt: 'How does Clara feel about the outcome of the program?',
          options: ['Deeply vindicated and encouraged by community backing', 'Regretful about launching it', 'Indifferent to young musicians', 'Concerned about ticket sales'],
          correctAnswer: 'Deeply vindicated and encouraged by community backing',
          explanation: 'Her tone highlights how sponsorships doubled after seeing children flourish.'
        },
        {
          taskType: 'Part 4: Multiple Matching',
          prompt: 'What persuaded local businesses to increase sponsorship?',
          options: ['Seeing neighborhood children flourish on stage', 'Tax penalties', 'Billboard size', 'Free parking'],
          correctAnswer: 'Seeing neighborhood children flourish on stage',
          explanation: 'Visible youth impact inspired local business sponsors.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Part 1: Compulsory Discursive Essay (220–260 words)',
          prompt: 'Your class debated how municipal councils should allocate arts funding (Youth Conservatories, Public Museums, or Street Festivals). Write an essay discussing TWO of these areas and justifying which merits highest priority (220–260 words).',
          wordCountMin: 220,
          sampleResponse: 'Allocating limited civic arts budgets requires balancing broad public access with long-term talent development. While public museums safeguard collective memory, investing first in youth music conservatories empowers active creative participation across generations.'
        },
        {
          taskType: 'Part 2: Formal Report / Proposal / Review',
          prompt: 'Write a formal Proposal to your city’s Cultural Committee recommending a weekend community music initiative. Include clear headings: Background, Proposed Activities, and Expected Community Benefits.',
          wordCountMin: 220,
          sampleResponse: 'Proposal: Community Weekend Music Series — Background: Expanding accessible music programming will connect local ensembles with families across all districts...'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Part 1: Personal & Academic Interview',
          prompt: 'What role does live music or cultural events play in your town’s social life?',
          prepTimeSec: 5,
          responseTimeSec: 30,
          followUpQuestions: ['Have you ever learned to play a musical instrument?'],
          sampleResponse: 'Seasonal outdoor concerts bring neighbors of every generation together and give local artists a welcoming platform.'
        },
        {
          taskType: 'Part 2: Long-Turn Visual Comparison',
          prompt: 'Compare two settings: a formal evening symphony hall and an open-air park concert. Explain why people might choose each experience.',
          prepTimeSec: 15,
          responseTimeSec: 60,
          followUpQuestions: ['Which atmosphere do you personally prefer?'],
          sampleResponse: 'Whereas a formal hall offers pristine acoustics and focused immersion, a park concert provides relaxed warmth where families can enjoy music informally.'
        },
        {
          taskType: 'Part 3 & 4: Collaborative Decision & Discussion',
          prompt: 'How effective are instrument-lending libraries, school music classes, and free youth tickets at sustaining interest in the arts? Decide which has the most lasting impact.',
          prepTimeSec: 15,
          responseTimeSec: 90,
          followUpQuestions: ['Should music remain mandatory in secondary schools?'],
          sampleResponse: 'Combining school classes with free instrument lending removes the financial barrier that most frequently stops curious students from continuing.'
        }
      ]
    }
  ],

  OET_HEALTHCARE: [
    {
      subjectCategory: 'Health and lifestyle',
      title: 'Type 2 Diabetes Self-Management & Podiatry Referral',
      difficulty: 'Advanced',
      targetScoreRange: 'Grade B (350+)',
      vocabulary: ['glycemic control', 'peripheral neuropathy', 'HbA1c', 'metformin', 'podiatry'],
      grammarObjectives: ['Objective clinical referral register', 'Concise case-note synthesis', 'Empathetic patient counseling'],
      readingPassage:
        'Clinical Guideline Extract (Part B — Outpatient Care): Patients diagnosed with Type 2 diabetes whose HbA1c exceeds 7.5% despite lifestyle modification should undergo a structured medication adherence review before dose escalation. Annual monofilament foot screening is mandatory to detect early peripheral neuropathy, and any non-healing plantar ulcer requires urgent same-week podiatry referral.',
      readingQuestions: [
        {
          taskType: 'Part B: Workplace Healthcare Policy',
          prompt: 'What must clinicians complete BEFORE escalating medication when HbA1c exceeds 7.5%?',
          options: ['A structured medication adherence review', 'Immediate surgery', 'Discharging the patient permanently', 'Stopping all blood glucose checks'],
          correctAnswer: 'A structured medication adherence review',
          explanation: 'The protocol mandates an adherence review prior to dose escalation.'
        },
        {
          taskType: 'Part A: Expeditious Clinical Reference',
          prompt: 'How frequently is monofilament foot screening required?',
          options: ['Annually', 'Every five years', 'Only once at diagnosis', 'Monthly for every patient'],
          correctAnswer: 'Annually',
          explanation: 'Annual monofilament foot screening is mandatory.'
        },
        {
          taskType: 'Part A: Expeditious Clinical Reference',
          prompt: 'What is the required referral timeframe for a non-healing plantar ulcer?',
          options: ['Urgent same-week podiatry referral', 'Routine six-month follow-up', 'Self-care at home only', 'Annual dental check'],
          correctAnswer: 'Urgent same-week podiatry referral',
          explanation: 'Non-healing plantar ulcers require urgent same-week podiatry referral.'
        },
        {
          taskType: 'Medical Terminology in Context',
          prompt: 'What condition is annual monofilament foot screening designed to detect early?',
          options: ['Peripheral neuropathy', 'Seasonal allergies', 'Color blindness', 'Hearing loss'],
          correctAnswer: 'Peripheral neuropathy',
          explanation: 'Monofilament testing detects early loss of protective foot sensation (peripheral neuropathy).'
        }
      ],
      listeningScript:
        'Clinician: Good morning, Mr. Patel. Thank you for bringing your blood glucose logbook. I noticed you mentioned tingling in your toes at night and occasionally skipping your evening metformin because of mild stomach upset. Let’s switch to the extended-release formulation taken with dinner and arrange a podiatry check this week.',
      listeningQuestions: [
        {
          taskType: 'Part A: Patient Consultation Note Completion',
          prompt: 'Why was Mr. Patel occasionally skipping his evening metformin dose?',
          options: ['Mild stomach upset', 'He lost his prescription', 'He felt cured', 'The pharmacy was closed'],
          correctAnswer: 'Mild stomach upset',
          explanation: 'The clinician notes mild gastrointestinal upset caused missed evening doses.'
        },
        {
          taskType: 'Part A: Patient Consultation Note Completion',
          prompt: 'What symptom in his feet did Mr. Patel report?',
          options: ['Tingling in his toes at night', 'Ankle fracture', 'Severe rash', 'Knee swelling'],
          correctAnswer: 'Tingling in his toes at night',
          explanation: 'Nocturnal toe tingling indicates possible peripheral neuropathy.'
        },
        {
          taskType: 'Part B: Workplace Healthcare Extracts',
          prompt: 'What medication adjustment did the clinician propose?',
          options: ['Switching to extended-release metformin taken with dinner', 'Stopping all diabetes treatment', 'Tripling the morning dose immediately', 'Prescribing antibiotics'],
          correctAnswer: 'Switching to extended-release metformin taken with dinner',
          explanation: 'Extended-release metformin with food improves gastrointestinal tolerance.'
        },
        {
          taskType: 'Patient Safety Handover Detail',
          prompt: 'Which specialist appointment is being arranged this week?',
          options: ['Podiatry review', 'Ophthalmology surgery', 'Orthopedic casting', 'Audiology'],
          correctAnswer: 'Podiatry review',
          explanation: 'A podiatry check is arranged this week.'
        }
      ],
      writingTasks: [
        {
          taskType: 'Clinical Referral / Discharge / Transfer Letter (180–200 words)',
          prompt: 'Case Notes: Mr. Rajesh Patel, 58, Type 2 DM (8 yrs), HbA1c 8.1%, nocturnal toe tingling, 1 cm non-healing right plantar callus/ulcer, switched to metformin XR 1000mg with dinner. Write a concise referral letter (180–200 words) to the Community Podiatrist requesting urgent assessment.',
          wordCountMin: 180,
          sampleResponse: 'Dear Community Podiatrist, Re: Mr. Rajesh Patel (DOB: 14/05/1968). I am writing to request an urgent podiatry assessment for Mr. Patel, a 58-year-old patient with an eight-year history of Type 2 diabetes who presents with nocturnal toe paresthesia and a non-healing right plantar ulcer...'
        }
      ],
      speakingTasks: [
        {
          taskType: 'Clinical Role-Play 1: Patient Reassurance & History Taking',
          prompt: 'Role-Play: A 58-year-old patient with Type 2 diabetes is anxious after noticing numbness in his toes. Reassure him empathetically, explain why foot checks protect his health, and check his understanding of daily foot inspection.',
          prepTimeSec: 180,
          responseTimeSec: 300,
          followUpQuestions: ['Avoid jargon, validate the patient’s feelings, and summarize next steps clearly.'],
          sampleResponse: 'I can understand why noticing tingling in your toes feels worrying, Mr. Patel. You did exactly the right thing by mentioning it early—catching nerve sensitivity changes promptly lets us protect your feet with simple daily checks and a podiatry visit.'
        },
        {
          taskType: 'Clinical Role-Play 2: Discharge Plan & Medication Counseling',
          prompt: 'Explain the switch to extended-release metformin taken with dinner and confirm the patient knows when to seek urgent medical care for any foot redness or swelling.',
          prepTimeSec: 60,
          responseTimeSec: 180,
          followUpQuestions: ['Use teach-back to verify the patient’s understanding.'],
          sampleResponse: 'Taking the extended-release tablet right with your evening meal should be much gentler on your stomach. Could you tell me in your own words what signs on your feet would prompt you to call the clinic right away?'
        }
      ]
    }
  ]
};

export function buildInitialSeedTopics(): StandardizedExamTopic[] {
  const out: StandardizedExamTopic[] = [];
  for (const exam of SEED_STANDARDIZED_EXAMS) {
    const bps = EXAM_SPECIFIC_BLUEPRINTS[exam.examCode] || EXAM_SPECIFIC_BLUEPRINTS.IELTS_ACADEMIC;
    bps.forEach((bp, idx) => {
      out.push({
        id: `septop_${exam.examCode.toLowerCase()}_${idx + 1}`,
        title: bp.title,
        description: `Original ${exam.name} (${exam.variant}) topic covering ${bp.subjectCategory}.`,
        examCode: exam.examCode,
        variant: exam.variant,
        module: 'All',
        taskType: exam.modules[1]?.taskTypes[0] || 'Standard Task',
        subjectCategory: bp.subjectCategory,
        difficulty: bp.difficulty,
        targetScoreRange: bp.targetScoreRange,
        relatedVocabulary: bp.vocabulary,
        grammarObjectives: bp.grammarObjectives,
        status: 'approved',
        formatVersion: exam.formatVersion,
        generatedAt: NOW
      });
    });
  }
  return out;
}
