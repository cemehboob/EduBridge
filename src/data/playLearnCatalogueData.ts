import type { AgeCohortId } from '../types';
import type { PlayLearnContentItem, PlayLearnEngineType, PlayLearnGame } from '../types/playLearn';

export const PLAY_LEARN_CATEGORIES: string[] = [
  'Matching and Association',
  'Memory and Recall',
  'Mathematics and Numbers',
  'Colours and Shapes',
  'Alphabet and Vocabulary',
  'Reading and Comprehension',
  'Listening and Sound Recognition',
  'Picture and Object Recognition',
  'Logical Reasoning',
  'Pattern Recognition',
  'Sequencing and Ordering',
  'Puzzle Solving',
  'Science Exploration',
  'Geography and General Knowledge',
  'Coding and Computational Thinking',
  'Critical Thinking',
  'Word Games',
  'Attention and Concentration',
  'Strategy and Decision Making',
  'Cognitive Training and Mental Agility',
  'Creative Thinking',
  'Spatial Reasoning',
  'Educational Quizzes',
  'Daily Challenges'
];

interface GameSpec {
  code: string;
  title: string;
  desc: string;
  cat: string;
  eng: PlayLearnEngineType;
  icon: string;
  obj: string;
  inst: string;
  time?: number;
  featured?: boolean;
}

function buildCohortGames(cohort: AgeCohortId, specs: GameSpec[], startOrder: number): PlayLearnGame[] {
  const diffMap: Record<AgeCohortId, Array<'Beginner' | 'Intermediate' | 'Advanced'>> = {
    early: ['Beginner'],
    junior: ['Beginner', 'Intermediate'],
    academy: ['Intermediate', 'Advanced'],
    pro: ['Intermediate', 'Advanced'],
    senior: ['Beginner', 'Intermediate']
  };
  const ageBounds: Record<AgeCohortId, { minAge: number; maxAge: number }> = {
    early: { minAge: 3, maxAge: 8 },
    junior: { minAge: 9, maxAge: 14 },
    academy: { minAge: 15, maxAge: 24 },
    pro: { minAge: 25, maxAge: 54 },
    senior: { minAge: 55, maxAge: 120 }
  };
  return specs.map((s, idx) => ({
    id: `plg_${s.code.toLowerCase()}`,
    gameCode: s.code,
    title: s.title,
    description: s.desc,
    category: s.cat,
    engineType: s.eng,
    ageCohorts: [cohort],
    minAge: ageBounds[cohort].minAge,
    maxAge: ageBounds[cohort].maxAge,
    learningObjectives: s.obj,
    difficultyLevels: diffMap[cohort],
    instructions: s.inst,
    icon: s.icon,
    questionsPerSession: cohort === 'early' ? 4 : 5,
    objectsPerRound: cohort === 'early' ? 3 : 4,
    roundsCount: cohort === 'early' ? 2 : 3,
    attemptsAllowed: 3,
    timeLimitSec: s.time ?? 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: cohort === 'early' ? 12 : cohort === 'junior' ? 18 : 25,
    rewardStars: cohort === 'early' ? 2 : 3,
    isActive: true,
    isFeatured: Boolean(s.featured),
    publicationStatus: 'published',
    displayOrder: startOrder + idx,
    version: 1,
    updatedAt: '2026-12-09T00:00:00.000Z'
  }));
}

// 20 Distinct Games for Group 1: Little Explorers (early: Ages 5–8 & Early Years 3–5)
const EARLY_SPECS: GameSpec[] = [
  { code: 'EARLY_MATCH_PICTURE', title: 'Find the Same Picture', desc: 'Match identical fruits, toys, and animals.', cat: 'Matching and Association', eng: 'matching', icon: '🧩', obj: 'Visual recognition and attention', inst: 'Tap two pictures that match!', featured: true },
  { code: 'EARLY_COUNT_OBJECTS', title: 'Count the Objects', desc: 'Count apples, ducks, and stars up to 10.', cat: 'Mathematics and Numbers', eng: 'counting', icon: '🔢', obj: 'One-to-one counting & quantity awareness', inst: 'Count the pictures and tap the number!', featured: true },
  { code: 'EARLY_COLOUR_SPLASH', title: 'Colour Recognition', desc: 'Find bright primary and secondary colours.', cat: 'Colours and Shapes', eng: 'object_recognition', icon: '🎨', obj: 'Colour discrimination', inst: 'Tap the colour Bridgie asks for!', featured: true },
  { code: 'EARLY_ANIMAL_EXPLORER', title: 'Animal Explorer', desc: 'Meet friendly animals and hear their habitats.', cat: 'Listening and Sound Recognition', eng: 'listening', icon: '🦁', obj: 'Animal vocabulary and listening', inst: 'Listen and tap the friendly animal!', featured: true },
  { code: 'EARLY_FEELINGS_FACES', title: 'Feelings & Emotions', desc: 'Recognize happy, sad, surprised, and calm faces.', cat: 'Picture and Object Recognition', eng: 'multiple_choice', icon: '😊', obj: 'Emotional vocabulary & empathy', inst: 'How is this friend feeling?', featured: true },
  { code: 'EARLY_MEMORY_CARDS', title: 'Memory Flip Cards', desc: 'Untimed card flipping to find matching pairs.', cat: 'Memory and Recall', eng: 'memory', icon: '🃏', obj: 'Working memory & visual recall', inst: 'Turn over two cards to find a match!' },
  { code: 'EARLY_SHAPE_SORTER', title: 'Shape Sorting', desc: 'Identify circles, squares, triangles, and stars.', cat: 'Colours and Shapes', eng: 'spatial', icon: '🔺', obj: 'Geometric shape recognition', inst: 'Tap the shape that matches!' },
  { code: 'EARLY_ALPHABET_EXPLORER', title: 'Alphabet Explorer', desc: 'Connect letters A–Z with familiar pictures.', cat: 'Alphabet and Vocabulary', eng: 'word_game', icon: '🔤', obj: 'Letter-sound awareness', inst: 'Find the picture that starts with the letter!' },
  { code: 'EARLY_WORD_BUILDER', title: 'Phonics Word Builder', desc: 'Build 3-letter words like CAT, SUN, and DOG.', cat: 'Word Games', eng: 'word_game', icon: '🧱', obj: 'Early phonics blending', inst: 'Tap the word that matches the picture!' },
  { code: 'EARLY_PICTURE_VOCAB', title: 'Picture Vocabulary', desc: 'Learn everyday home, food, and school words.', cat: 'Alphabet and Vocabulary', eng: 'object_recognition', icon: '📘', obj: 'Expressive vocabulary', inst: 'Tap the picture for the spoken word!' },
  { code: 'EARLY_PATTERN_DETECTIVE', title: 'Pattern Detective', desc: 'Spot what comes next in simple AB patterns.', cat: 'Pattern Recognition', eng: 'pattern', icon: '🔷', obj: 'Early pattern prediction', inst: 'Look at the pattern and tap what comes next!' },
  { code: 'EARLY_COMPLETE_SEQUENCE', title: 'Complete the Sequence', desc: 'Order numbers 1–5 and daily routines.', cat: 'Sequencing and Ordering', eng: 'sequencing', icon: '🪜', obj: 'Sequential ordering', inst: 'Find the missing step in the order!' },
  { code: 'EARLY_NATURE_EXPLORER', title: 'Nature Explorer', desc: 'Explore sun, moon, rain, plants, and seasons.', cat: 'Science Exploration', eng: 'object_recognition', icon: '🌻', obj: 'Environmental awareness', inst: 'Tap the nature picture that answers the clue!' },
  { code: 'EARLY_STORY_TIME', title: 'Kindness Story Time', desc: 'Short narrated picture stories with friendly questions.', cat: 'Reading and Comprehension', eng: 'quiz', icon: '📖', obj: 'Listening comprehension', inst: 'Listen to the story and answer the question!' },
  { code: 'EARLY_ODD_ONE_OUT', title: 'Find What Does Not Belong', desc: 'Spot the item that belongs to a different group.', cat: 'Logical Reasoning', eng: 'multiple_choice', icon: '🔍', obj: 'Early categorization', inst: 'Which picture is different from the rest?' },
  { code: 'EARLY_SHADOW_MATCH', title: 'Match Pairs & Shadows', desc: 'Match everyday objects with their silhouettes.', cat: 'Spatial Reasoning', eng: 'matching', icon: '🌗', obj: 'Visual-spatial discrimination', inst: 'Match each object with its partner!' },
  { code: 'EARLY_LISTEN_IDENTIFY', title: 'Listen and Identify', desc: 'Hear clues and tap the matching sound source.', cat: 'Listening and Sound Recognition', eng: 'listening', icon: '🔊', obj: 'Auditory attention', inst: 'Listen carefully and tap the right picture!' },
  { code: 'EARLY_PUZZLE_BUILDER', title: 'Mini Picture Puzzle', desc: 'Solve gentle 2-step visual logic puzzles.', cat: 'Puzzle Solving', eng: 'puzzle', icon: '🧠', obj: 'Early problem-solving', inst: 'Pick the piece that completes the puzzle!' },
  { code: 'EARLY_WEATHER_WATCH', title: 'Weather & Sky Quiz', desc: 'Recognize sunny, rainy, snowy, and starry skies.', cat: 'Geography and General Knowledge', eng: 'quiz', icon: '🌦️', obj: 'Everyday science observation', inst: 'Which sky matches the clue?' },
  { code: 'EARLY_DAILY_CHALLENGE', title: 'Daily Little Explorer Quest', desc: 'Fresh daily mix of counting, colours, and animals.', cat: 'Daily Challenges', eng: 'quiz', icon: '⭐', obj: 'Daily playful practice', inst: 'Complete today’s fun mini-quest!' }
];

// 20 Distinct Games for Group 2: Junior Scholars (junior: Ages 9–14)
const JUNIOR_SPECS: GameSpec[] = [
  { code: 'JUNIOR_MATH_QUEST', title: 'Mathematical Challenge', desc: 'Mental arithmetic, fractions, and multi-step word problems.', cat: 'Mathematics and Numbers', eng: 'counting', icon: '➕', obj: 'Fluency in arithmetic & ratios', inst: 'Solve the math challenge accurately!', featured: true },
  { code: 'JUNIOR_SCIENCE_EXPLORER', title: 'Science Explorer Lab', desc: 'Forces, ecosystems, matter, and human body trivia.', cat: 'Science Exploration', eng: 'quiz', icon: '🔬', obj: 'Scientific inquiry & concepts', inst: 'Choose the scientifically accurate answer!', featured: true },
  { code: 'JUNIOR_CODING_SEQUENCE', title: 'Coding Sequence', desc: 'Arrange logic blocks, loops, and conditionals.', cat: 'Coding and Computational Thinking', eng: 'sequencing', icon: '💻', obj: 'Algorithmic thinking', inst: 'Predict the next step in the code sequence!', featured: true },
  { code: 'JUNIOR_LOGIC_MASTER', title: 'Logic Master', desc: 'Deductive reasoning riddles and truth tables.', cat: 'Logical Reasoning', eng: 'multiple_choice', icon: '♟️', obj: 'Deductive reasoning', inst: 'Use logic clues to pick the valid conclusion!', featured: true },
  { code: 'JUNIOR_WORD_ASSOCIATION', title: 'Word Association', desc: 'Connect synonyms, antonyms, and root words.', cat: 'Word Games', eng: 'matching', icon: '📝', obj: 'Semantic vocabulary depth', inst: 'Match each word with its closest pair!' },
  { code: 'JUNIOR_MEMORY_MATRIX', title: 'Memory Matrix Recall', desc: 'Recall multi-item scientific & historical pairs.', cat: 'Memory and Recall', eng: 'memory', icon: '🧠', obj: 'Working memory capacity', inst: 'Match all pairs in as few flips as possible!' },
  { code: 'JUNIOR_GEOGRAPHY_ATLAS', title: 'World Geography Explorer', desc: 'Continents, capitals, landmarks, and climates.', cat: 'Geography and General Knowledge', eng: 'quiz', icon: '🌍', obj: 'Global geographic literacy', inst: 'Answer the geography clue!' },
  { code: 'JUNIOR_PATTERN_MATRIX', title: 'Number & Visual Patterns', desc: 'Decode Fibonacci-style and geometric progressions.', cat: 'Pattern Recognition', eng: 'pattern', icon: '📐', obj: 'Abstract pattern recognition', inst: 'Identify the missing element in the pattern!' },
  { code: 'JUNIOR_READING_DETECTIVE', title: 'Reading Comprehension Detective', desc: 'Infer main idea and evidence from short passages.', cat: 'Reading and Comprehension', eng: 'quiz', icon: '📚', obj: 'Critical reading comprehension', inst: 'Read the passage and answer carefully!' },
  { code: 'JUNIOR_SPATIAL_ROTATION', title: 'Spatial Reasoning Challenge', desc: 'Symmetry, angles, and 3D shape nets.', cat: 'Spatial Reasoning', eng: 'spatial', icon: '🧊', obj: 'Mental rotation & geometry', inst: 'Select the matching geometric view!' },
  { code: 'JUNIOR_VOCAB_BUILDER', title: 'Academic Vocabulary Builder', desc: 'Master middle-school tier-2 academic words.', cat: 'Alphabet and Vocabulary', eng: 'word_game', icon: '🏛️', obj: 'Academic lexicon growth', inst: 'Choose the word that fits the definition!' },
  { code: 'JUNIOR_PUZZLE_VAULT', title: 'STEM Puzzle Vault', desc: 'Solve balance-scale and algebraic puzzles.', cat: 'Puzzle Solving', eng: 'puzzle', icon: '🔐', obj: 'Algebraic problem-solving', inst: 'Crack the puzzle code!' },
  { code: 'JUNIOR_CRITICAL_CLUES', title: 'Fact vs Opinion Lab', desc: 'Distinguish verifiable facts from opinions.', cat: 'Critical Thinking', eng: 'multiple_choice', icon: '⚖️', obj: 'Media & evidence literacy', inst: 'Identify the evidence-backed statement!' },
  { code: 'JUNIOR_ATTENTION_SPRINT', title: 'Focus & Attention Sprint', desc: 'Rapidly spot target symbols under calm timing.', cat: 'Attention and Concentration', eng: 'timed_challenge', icon: '🎯', obj: 'Sustained visual attention', inst: 'Find the right target before the timer ends!', time: 45 },
  { code: 'JUNIOR_STRATEGY_MOVES', title: 'Resource Strategy Quest', desc: 'Make optimal choices in resource scenarios.', cat: 'Strategy and Decision Making', eng: 'multiple_choice', icon: '🧭', obj: 'Strategic planning', inst: 'Pick the smartest next move!' },
  { code: 'JUNIOR_CREATIVE_STORY', title: 'Creative Story Twist', desc: 'Choose vivid metaphors and narrative endings.', cat: 'Creative Thinking', eng: 'word_game', icon: '✨', obj: 'Creative expression', inst: 'Pick the strongest literary device!' },
  { code: 'JUNIOR_AUDIO_DICTATION', title: 'Listen & Spell Challenge', desc: 'Hear spoken academic terms and match them.', cat: 'Listening and Sound Recognition', eng: 'listening', icon: '🎧', obj: 'Auditory processing', inst: 'Listen to the clue and select the matching term!' },
  { code: 'JUNIOR_BRAIN_TEASERS', title: 'Junior Brain Teasers', desc: 'Lateral thinking riddles and number tricks.', cat: 'Cognitive Training and Mental Agility', eng: 'puzzle', icon: '💡', obj: 'Cognitive flexibility', inst: 'Think outside the box to solve the teaser!' },
  { code: 'JUNIOR_PERIODIC_MATCH', title: 'Elements & Planets Match', desc: 'Pair planets, elements, and discoveries.', cat: 'Matching and Association', eng: 'matching', icon: '🪐', obj: 'STEM conceptual association', inst: 'Pair each scientific item with its match!' },
  { code: 'JUNIOR_DAILY_SCHOLAR', title: 'Daily Junior Scholar Challenge', desc: 'Mixed daily STEM, logic, and vocabulary quest.', cat: 'Daily Challenges', eng: 'quiz', icon: '🏆', obj: 'Consistent daily mastery', inst: 'Complete today’s Junior Scholar challenge!' }
];

// 20 Distinct Games for Group 3: Academy & High-Stakes Exams (academy: Ages 15–24)
const ACADEMY_SPECS: GameSpec[] = [
  { code: 'ACADEMY_TFNG_LOGIC', title: 'True / False / Not Given Arena', desc: 'High-stakes IELTS reading inference precision.', cat: 'Reading and Comprehension', eng: 'multiple_choice', icon: '📜', obj: 'Strict textual evidence verification', inst: 'Evaluate the claim strictly against the passage!', featured: true },
  { code: 'ACADEMY_ADVANCED_MATH', title: 'Calculus & Algebra Sprint', desc: 'Derivatives, quadratics, and probability.', cat: 'Mathematics and Numbers', eng: 'timed_challenge', icon: '∫', obj: 'Timed quantitative fluency', inst: 'Solve the quantitative problem quickly!', time: 60, featured: true },
  { code: 'ACADEMY_ALGORITHM_TRACE', title: 'Algorithm & Big-O Trace', desc: 'Trace loops, recursion, and time complexity.', cat: 'Coding and Computational Thinking', eng: 'sequencing', icon: '⚙️', obj: 'Computational analysis', inst: 'Identify the correct output or complexity!', featured: true },
  { code: 'ACADEMY_CRITICAL_ARGUMENT', title: 'Fallacy & Argument Spotter', desc: 'Detect strawman, ad hominem, and weak premises.', cat: 'Critical Thinking', eng: 'multiple_choice', icon: '🎓', obj: 'Analytical argumentation', inst: 'Identify the logical flaw or strongest premise!', featured: true },
  { code: 'ACADEMY_BAND9_VOCAB', title: 'Band 9 Academic Lexicon', desc: 'Precision collocations for IELTS/TOEFL writing.', cat: 'Alphabet and Vocabulary', eng: 'word_game', icon: '🖋️', obj: 'C1/C2 academic vocabulary', inst: 'Select the most precise academic collocation!' },
  { code: 'ACADEMY_PHYSICS_SIM', title: 'Physics & Chemistry Reasoning', desc: 'Kinematics, thermodynamics, and stoichiometry.', cat: 'Science Exploration', eng: 'quiz', icon: '⚛️', obj: 'Applied physical sciences', inst: 'Apply the governing law to solve!' },
  { code: 'ACADEMY_MEMORY_CONCEPTS', title: 'Concept Recall Matrix', desc: 'Pair theorems, formulas, and historical treaties.', cat: 'Memory and Recall', eng: 'memory', icon: '🧬', obj: 'Rapid conceptual recall', inst: 'Match each theorem with its pair!' },
  { code: 'ACADEMY_LOGIC_DEDUCTION', title: 'Formal Logic Deduction', desc: 'Syllogisms, contrapositives, and set logic.', cat: 'Logical Reasoning', eng: 'puzzle', icon: '⚖️', obj: 'Formal deductive reasoning', inst: 'Determine which statement must be true!' },
  { code: 'ACADEMY_PATTERN_QUANT', title: 'Quantitative Sequence Lab', desc: 'Non-linear series and matrix reasoning.', cat: 'Pattern Recognition', eng: 'pattern', icon: '📈', obj: 'Abstract quantitative reasoning', inst: 'Find the next term in the sequence!' },
  { code: 'ACADEMY_SPATIAL_VECTORS', title: '3D Spatial & Vector Match', desc: 'Coordinate transformations and geometric proofs.', cat: 'Spatial Reasoning', eng: 'spatial', icon: '🧭', obj: 'Spatial-mathematical modeling', inst: 'Select the valid geometric transformation!' },
  { code: 'ACADEMY_GLOBAL_ECONOMICS', title: 'Global Affairs & Economics', desc: 'Macroeconomics, geopolitics, and climate policy.', cat: 'Geography and General Knowledge', eng: 'quiz', icon: '🌐', obj: 'General academic awareness', inst: 'Select the accurate policy or economic concept!' },
  { code: 'ACADEMY_LISTENING_CUE', title: 'Academic Lecture Listening', desc: 'Extract key claims from spoken academic cues.', cat: 'Listening and Sound Recognition', eng: 'listening', icon: '🎙️', obj: 'Academic listening focus', inst: 'Listen to the spoken note and answer!' },
  { code: 'ACADEMY_SYNONYM_MATCH', title: 'Nuance & Register Match', desc: 'Pair formal academic verbs with definitions.', cat: 'Matching and Association', eng: 'matching', icon: '🔗', obj: 'Register & lexical precision', inst: 'Match each formal term with its meaning!' },
  { code: 'ACADEMY_STRATEGY_CASE', title: 'Exam Time Strategy', desc: 'Optimize pacing and triage in high-stakes exams.', cat: 'Strategy and Decision Making', eng: 'multiple_choice', icon: '⏱️', obj: 'Test-taking strategy', inst: 'Choose the optimal exam strategy!' },
  { code: 'ACADEMY_CRYPTO_PUZZLE', title: 'Cipher & Logic Puzzle', desc: 'Decode substitution ciphers and logic grids.', cat: 'Puzzle Solving', eng: 'puzzle', icon: '🔑', obj: 'Structured deduction', inst: 'Crack the cipher clue!' },
  { code: 'ACADEMY_ATTENTION_DATA', title: 'Data Interpretation Sprint', desc: 'Spot anomalies in rapid statistical prompts.', cat: 'Attention and Concentration', eng: 'timed_challenge', icon: '📊', obj: 'Quantitative attention', inst: 'Spot the accurate data conclusion!', time: 45 },
  { code: 'ACADEMY_CREATIVE_RHETORIC', title: 'Rhetoric & Synthesis', desc: 'Craft persuasive thesis statements and hooks.', cat: 'Creative Thinking', eng: 'word_game', icon: '🎭', obj: 'Rhetorical composition', inst: 'Pick the strongest rhetorical framing!' },
  { code: 'ACADEMY_MENTAL_AGILITY', title: 'Cognitive Switch Drill', desc: 'Alternate rapidly between verbal and math rules.', cat: 'Cognitive Training and Mental Agility', eng: 'timed_challenge', icon: '⚡', obj: 'Task-switching agility', inst: 'Answer accurately before time expires!', time: 40 },
  { code: 'ACADEMY_ORDER_TIMELINE', title: 'Scientific Discovery Timeline', desc: 'Sequence landmark scientific breakthroughs.', cat: 'Sequencing and Ordering', eng: 'sequencing', icon: '🕰️', obj: 'Historical-scientific synthesis', inst: 'Identify the next milestone in sequence!' },
  { code: 'ACADEMY_DAILY_EXAM', title: 'Daily Academy Mastery Drill', desc: 'Daily mixed IELTS/STEM/Logic readiness drill.', cat: 'Daily Challenges', eng: 'quiz', icon: '🏅', obj: 'Daily exam readiness', inst: 'Complete today’s Academy challenge!' }
];

// 20 Distinct Games for Group 4: Professional & Career Fluency (pro: Ages 25–54)
const PRO_SPECS: GameSpec[] = [
  { code: 'PRO_EMAIL_DIPLOMACY', title: 'Executive Email Diplomacy', desc: 'Choose assertive, tactful stakeholder phrasing.', cat: 'Critical Thinking', eng: 'multiple_choice', icon: '💼', obj: 'Executive written communication', inst: 'Select the most diplomatic executive response!', featured: true },
  { code: 'PRO_DECISION_MATRIX', title: 'Strategic Decision Matrix', desc: 'Evaluate risk, ROI, and trade-offs under pressure.', cat: 'Strategy and Decision Making', eng: 'multiple_choice', icon: '♟️', obj: 'Structured executive decision-making', inst: 'Pick the highest-leverage strategic option!', featured: true },
  { code: 'PRO_SYSTEMS_ARCHITECTURE', title: 'Systems & Cloud Thinking', desc: 'Scalability, caching, and fault-tolerance scenarios.', cat: 'Coding and Computational Thinking', eng: 'quiz', icon: '☁️', obj: 'Technical architecture reasoning', inst: 'Select the resilient architectural pattern!', featured: true },
  { code: 'PRO_DATA_LITERACY', title: 'KPI & Financial Reasoning', desc: 'Margin, CAC/LTV, and variance interpretation.', cat: 'Mathematics and Numbers', eng: 'counting', icon: '📉', obj: 'Business quantitative fluency', inst: 'Compute the correct business metric!', featured: true },
  { code: 'PRO_NEGOTIATION_LAB', title: 'Negotiation & Conflict Lab', desc: 'Win-win framing and objection handling.', cat: 'Word Games', eng: 'word_game', icon: '🤝', obj: 'Principled negotiation skills', inst: 'Select the constructive negotiation response!' },
  { code: 'PRO_MEMORY_STAKEHOLDER', title: 'Executive Recall Grid', desc: 'Match frameworks (OKR, SWOT, RACI) cleanly.', cat: 'Memory and Recall', eng: 'memory', icon: '🗂️', obj: 'Framework recall', inst: 'Match each management framework pair!' },
  { code: 'PRO_AGILE_SEQUENCING', title: 'Project Critical Path', desc: 'Sequence sprint dependencies and releases.', cat: 'Sequencing and Ordering', eng: 'sequencing', icon: '📋', obj: 'Operations & delivery sequencing', inst: 'Identify the next critical-path milestone!' },
  { code: 'PRO_PATTERN_TRENDS', title: 'Market & Metric Patterns', desc: 'Spot leading indicators and seasonal anomalies.', cat: 'Pattern Recognition', eng: 'pattern', icon: '📊', obj: 'Analytical trend recognition', inst: 'Predict the next trend in the sequence!' },
  { code: 'PRO_GLOBAL_COMPLIANCE', title: 'Ethics, Privacy & Governance', desc: 'GDPR, AI governance, and security hygiene.', cat: 'Geography and General Knowledge', eng: 'quiz', icon: '🛡️', obj: 'Compliance & governance', inst: 'Select the compliant governance action!' },
  { code: 'PRO_PITCH_CONCISENESS', title: '60-Second Pitch Editor', desc: 'Replace jargon with crisp executive clarity.', cat: 'Alphabet and Vocabulary', eng: 'word_game', icon: '🎤', obj: 'Concise executive speaking', inst: 'Pick the clearest, jargon-free phrasing!' },
  { code: 'PRO_BRIEF_COMPREHENSION', title: 'Executive Brief Synthesis', desc: 'Extract the bottom-line recommendation fast.', cat: 'Reading and Comprehension', eng: 'quiz', icon: '📑', obj: 'Rapid brief synthesis', inst: 'Identify the key takeaway from the brief!' },
  { code: 'PRO_LOGIC_ROOTCAUSE', title: 'Root Cause 5-Whys Puzzle', desc: 'Isolate systemic root causes from symptoms.', cat: 'Logical Reasoning', eng: 'puzzle', icon: '🔎', obj: 'Root-cause analysis', inst: 'Pinpoint the true root cause!' },
  { code: 'PRO_FOCUS_SPRINT', title: 'Deep-Work Attention Sprint', desc: 'Filter signal from noise under timed focus.', cat: 'Attention and Concentration', eng: 'timed_challenge', icon: '🎯', obj: 'Distraction resistance', inst: 'Select the accurate item quickly!', time: 45 },
  { code: 'PRO_TERMINOLOGY_MATCH', title: 'Cross-Functional Jargon Match', desc: 'Bridge Finance, Engineering, and Product terms.', cat: 'Matching and Association', eng: 'matching', icon: '🌉', obj: 'Cross-functional alignment', inst: 'Match each role term with its definition!' },
  { code: 'PRO_AUDIO_BRIEFING', title: 'Commute Audio Briefing', desc: 'Listen to short executive prompts hands-free.', cat: 'Listening and Sound Recognition', eng: 'listening', icon: '🎧', obj: 'Auditory retention', inst: 'Listen to the brief and pick the answer!' },
  { code: 'PRO_INNOVATION_PIVOT', title: 'Creative Product Framing', desc: 'Reframe constraints into product opportunities.', cat: 'Creative Thinking', eng: 'multiple_choice', icon: '💡', obj: 'Product innovation thinking', inst: 'Choose the strongest creative reframe!' },
  { code: 'PRO_SCIENCE_AI', title: 'Applied AI & Science Literacy', desc: 'Evaluate LLM limits, RAG, and bias responsibly.', cat: 'Science Exploration', eng: 'quiz', icon: '🤖', obj: 'Practical AI literacy', inst: 'Select the accurate AI engineering principle!' },
  { code: 'PRO_SPATIAL_WORKFLOW', title: 'Workflow Topology Puzzle', desc: 'Optimize bottlenecks in process diagrams.', cat: 'Spatial Reasoning', eng: 'spatial', icon: '🔀', obj: 'Process flow optimization', inst: 'Pick the bottleneck-free topology!' },
  { code: 'PRO_MENTAL_AGILITY', title: 'Executive Cognitive Reset', desc: 'Quick 2-minute analytical agility refresher.', cat: 'Cognitive Training and Mental Agility', eng: 'puzzle', icon: '⚡', obj: 'Mental agility & stress reset', inst: 'Solve the quick analytical puzzle!' },
  { code: 'PRO_DAILY_BRIEF', title: 'Daily Leadership Micro-Drill', desc: 'Daily 3-minute leadership & strategy challenge.', cat: 'Daily Challenges', eng: 'quiz', icon: '🏆', obj: 'Continuous executive growth', inst: 'Complete today’s Leadership micro-drill!' }
];

// 20 Distinct Games for Group 5: Golden Age & Lifelong Learning (senior: Ages 55+)
const SENIOR_SPECS: GameSpec[] = [
  { code: 'SENIOR_MEMORY_GARDEN', title: 'Memory Garden Pairs', desc: 'Calm, untimed matching of classic proverbs & flowers.', cat: 'Memory and Recall', eng: 'memory', icon: '🌷', obj: 'Gentle visual & verbal recall', inst: 'Take your time and match each lovely pair!', featured: true },
  { code: 'SENIOR_WORD_ASSOCIATION', title: 'Classic Word Association', desc: 'Connect timeless idioms, synonyms, and pairs.', cat: 'Word Games', eng: 'matching', icon: '📖', obj: 'Verbal fluency & cognitive reserve', inst: 'Match each word with its familiar companion!', featured: true },
  { code: 'SENIOR_PATTERN_HARMONY', title: 'Pattern Harmony', desc: 'Peaceful visual and number pattern completion.', cat: 'Pattern Recognition', eng: 'pattern', icon: '🪷', obj: 'Pattern recognition without rush', inst: 'Look calmly at the pattern and pick what fits!', featured: true },
  { code: 'SENIOR_ATTENTION_FOCUS', title: 'Mindful Attention & Focus', desc: 'Spot subtle details in calm, clear layouts.', cat: 'Attention and Concentration', eng: 'object_recognition', icon: '🕊️', obj: 'Sustained calm concentration', inst: 'Find the matching detail at your own pace!', featured: true },
  { code: 'SENIOR_DIGITAL_SAFETY', title: 'Everyday Digital Safety', desc: 'Spot phishing texts, safe passwords, and scam calls.', cat: 'Critical Thinking', eng: 'multiple_choice', icon: '🛡️', obj: 'Practical online safety confidence', inst: 'Choose the safest everyday digital habit!' },
  { code: 'SENIOR_VOCAB_HERITAGE', title: 'Rich Vocabulary Treasury', desc: 'Explore expressive words and gentle definitions.', cat: 'Alphabet and Vocabulary', eng: 'word_game', icon: '🖋️', obj: 'Lexical preservation & curiosity', inst: 'Select the word that matches the meaning!' },
  { code: 'SENIOR_LOGIC_BRIDGE', title: 'Gentle Logic Puzzles', desc: 'Step-by-step everyday reasoning puzzles.', cat: 'Logical Reasoning', eng: 'puzzle', icon: '🧩', obj: 'Analytical agility without timers', inst: 'Use the clues to find the fitting answer!' },
  { code: 'SENIOR_WORLD_HERITAGE', title: 'World Heritage & History', desc: 'Explore famous landmarks, music, and history.', cat: 'Geography and General Knowledge', eng: 'quiz', icon: '🏛️', obj: 'Lifelong cultural exploration', inst: 'Select the landmark or historical fact!' },
  { code: 'SENIOR_CALM_LISTENING', title: 'Calm Listening & Recall', desc: 'Clear 0.82x spoken stories and gentle questions.', cat: 'Listening and Sound Recognition', eng: 'listening', icon: '📻', obj: 'Auditory clarity & recall', inst: 'Listen calmly and tap the matching answer!' },
  { code: 'SENIOR_NUMBER_WELLNESS', title: 'Everyday Number Agility', desc: 'Light mental math, budgeting, and number sequences.', cat: 'Mathematics and Numbers', eng: 'counting', icon: '🧮', obj: 'Numerical confidence', inst: 'Solve the gentle number question!' },
  { code: 'SENIOR_NATURE_SEASONS', title: 'Botany & Nature Wisdom', desc: 'Identify trees, birds, seasons, and constellations.', cat: 'Science Exploration', eng: 'object_recognition', icon: '🌿', obj: 'Natural science enjoyment', inst: 'Tap the natural wonder that matches!' },
  { code: 'SENIOR_SEQUENCE_RECIPES', title: 'Life & Story Sequencing', desc: 'Arrange classic proverbs and seasonal cycles.', cat: 'Sequencing and Ordering', eng: 'sequencing', icon: '🍂', obj: 'Sequential memory', inst: 'Pick what comes next in the sequence!' },
  { code: 'SENIOR_COLOUR_SHAPES_ART', title: 'Art & Symmetry Appreciation', desc: 'Recognize geometric mosaics and colour harmony.', cat: 'Colours and Shapes', eng: 'spatial', icon: '🖼️', obj: 'Visual-spatial appreciation', inst: 'Choose the harmonious pattern!' },
  { code: 'SENIOR_READING_REFLECTIONS', title: 'Short Classic Reflections', desc: 'Read uplifting micro-passages with clear type.', cat: 'Reading and Comprehension', eng: 'quiz', icon: '☕', obj: 'Reflective reading', inst: 'Read the short reflection and answer!' },
  { code: 'SENIOR_CREATIVE_PROVERBS', title: 'Proverb & Wisdom Builder', desc: 'Complete timeless sayings from world cultures.', cat: 'Creative Thinking', eng: 'word_game', icon: '🌟', obj: 'Cultural & creative recall', inst: 'Complete the classic proverb!' },
  { code: 'SENIOR_SPATIAL_TANGRAM', title: 'Calm Spatial Shapes', desc: 'Gentle shape-fitting and mirror-image puzzles.', cat: 'Spatial Reasoning', eng: 'spatial', icon: '🔷', obj: 'Visuospatial maintenance', inst: 'Pick the matching mirror shape!' },
  { code: 'SENIOR_STRATEGY_CHESS', title: 'Calm Strategy Choices', desc: 'Thoughtful next-move scenarios with zero rush.', cat: 'Strategy and Decision Making', eng: 'multiple_choice', icon: '♟️', obj: 'Planning & foresight', inst: 'Choose the most thoughtful next step!' },
  { code: 'SENIOR_COGNITIVE_AGILITY', title: 'Neuroplasticity Word Gym', desc: 'Errorless-learning word & category warmups.', cat: 'Cognitive Training and Mental Agility', eng: 'puzzle', icon: '🧠', obj: 'Cognitive reserve preservation', inst: 'Enjoy this zero-penalty brain warmup!' },
  { code: 'SENIOR_PHOTO_OBJECTS', title: 'Familiar Treasures Match', desc: 'Recognize classic instruments, tools, and crafts.', cat: 'Picture and Object Recognition', eng: 'matching', icon: '🎻', obj: 'Object naming & association', inst: 'Match each classic item with its pair!' },
  { code: 'SENIOR_DAILY_SUNRISE', title: 'Daily Sunrise Mindful Quiz', desc: 'Gentle daily mix of memory, words, and nature.', cat: 'Daily Challenges', eng: 'quiz', icon: '🌅', obj: 'Consistent joyful mental activity', inst: 'Enjoy today’s calm daily activity!' }
];

export const SEED_PLAY_LEARN_GAMES: PlayLearnGame[] = [
  ...buildCohortGames('early', EARLY_SPECS, 1),
  ...buildCohortGames('junior', JUNIOR_SPECS, 21),
  ...buildCohortGames('academy', ACADEMY_SPECS, 41),
  ...buildCohortGames('pro', PRO_SPECS, 61),
  ...buildCohortGames('senior', SENIOR_SPECS, 81)
];

const NOW_ISO = '2026-12-09T00:00:00.000Z';

function makeItem(
  id: string,
  cohorts: AgeCohortId[],
  engineType: PlayLearnEngineType,
  category: string,
  topic: string,
  payload: PlayLearnContentItem['payload'],
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' = 'Beginner',
  gameCode?: string
): PlayLearnContentItem {
  return {
    id,
    contentType: engineType === 'matching' || engineType === 'memory' ? 'object' : 'question',
    category,
    subject: category,
    topic,
    ageCohorts: cohorts,
    difficulty,
    language: 'en',
    learningObjective: `Practice ${topic} in ${category}`,
    gameCode,
    engineType,
    payload,
    source: 'manual',
    approvalStatus: 'approved',
    version: 1,
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO
  };
}

export const SEED_PLAY_LEARN_CONTENT_BANK: PlayLearnContentItem[] = [
  // Matching & Memory items (reusable across cohorts)
  makeItem('cb_match_early_1', ['early'], 'matching', 'Matching and Association', 'Fruits & Toys', {
    prompt: 'Match each picture with its twin!',
    audioText: 'Match each picture with its twin!',
    options: [
      { id: 'l1', label: 'Apple', emoji: '🍎', matchKey: 'apple' },
      { id: 'l2', label: 'Teddy', emoji: '🧸', matchKey: 'teddy' },
      { id: 'l3', label: 'Rocket', emoji: '🚀', matchKey: 'rocket' },
      { id: 'r1', label: 'Rocket', emoji: '🚀', matchKey: 'rocket' },
      { id: 'r2', label: 'Apple', emoji: '🍎', matchKey: 'apple' },
      { id: 'r3', label: 'Teddy', emoji: '🧸', matchKey: 'teddy' }
    ]
  }),
  makeItem('cb_match_gen_2', ['junior', 'academy', 'pro', 'senior'], 'matching', 'Word Games', 'Synonyms & Concepts', {
    prompt: 'Match each concept with its partner!',
    audioText: 'Match each concept with its partner!',
    options: [
      { id: 'a1', label: 'Solar', emoji: '☀️', matchKey: 'sun' },
      { id: 'a2', label: 'Lunar', emoji: '🌙', matchKey: 'moon' },
      { id: 'a3', label: 'Oceanic', emoji: '🌊', matchKey: 'sea' },
      { id: 'b1', label: 'Sea', emoji: '🌊', matchKey: 'sea' },
      { id: 'b2', label: 'Sun', emoji: '☀️', matchKey: 'sun' },
      { id: 'b3', label: 'Moon', emoji: '🌙', matchKey: 'moon' }
    ]
  }),
  makeItem('cb_mem_early_1', ['early', 'senior'], 'memory', 'Memory and Recall', 'Garden Pairs', {
    prompt: 'Turn over two cards to find matching pairs!',
    audioText: 'Turn over two cards to find matching pairs!',
    options: [
      { id: 'm1', label: 'Sunflower', emoji: '🌻', matchKey: 'sunflower' },
      { id: 'm2', label: 'Sunflower', emoji: '🌻', matchKey: 'sunflower' },
      { id: 'm3', label: 'Butterfly', emoji: '🦋', matchKey: 'butterfly' },
      { id: 'm4', label: 'Butterfly', emoji: '🦋', matchKey: 'butterfly' },
      { id: 'm5', label: 'Tulip', emoji: '🌷', matchKey: 'tulip' },
      { id: 'm6', label: 'Tulip', emoji: '🌷', matchKey: 'tulip' }
    ]
  }),
  makeItem('cb_mem_adv_1', ['junior', 'academy', 'pro'], 'memory', 'Memory and Recall', 'STEM & Strategy Pairs', {
    prompt: 'Find all matching STEM pairs!',
    audioText: 'Find all matching STEM pairs!',
    options: [
      { id: 'm1', label: 'Atom', emoji: '⚛️', matchKey: 'atom' },
      { id: 'm2', label: 'Atom', emoji: '⚛️', matchKey: 'atom' },
      { id: 'm3', label: 'Compass', emoji: '🧭', matchKey: 'compass' },
      { id: 'm4', label: 'Compass', emoji: '🧭', matchKey: 'compass' },
      { id: 'm5', label: 'Microscope', emoji: '🔬', matchKey: 'scope' },
      { id: 'm6', label: 'Microscope', emoji: '🔬', matchKey: 'scope' }
    ]
  }),
  // Counting items
  makeItem('cb_cnt_early_1', ['early'], 'counting', 'Mathematics and Numbers', 'Counting Apples', {
    prompt: 'How many apples can you see?',
    audioText: 'How many apples can you see? Count them with me!',
    emoji: '🍎',
    visualCount: 3,
    hint: 'Count slowly: 1, 2, 3.',
    options: [
      { id: 'o1', label: '2', emoji: '2️⃣', isCorrect: false },
      { id: 'o2', label: '3', emoji: '3️⃣', isCorrect: true },
      { id: 'o3', label: '4', emoji: '4️⃣', isCorrect: false }
    ]
  }),
  makeItem('cb_cnt_early_2', ['early'], 'counting', 'Mathematics and Numbers', 'Counting Ducks', {
    prompt: 'How many ducks are swimming?',
    audioText: 'How many ducks are swimming?',
    emoji: '🦆',
    visualCount: 4,
    hint: 'Touch each duck as you count!',
    options: [
      { id: 'o1', label: '3', emoji: '3️⃣', isCorrect: false },
      { id: 'o2', label: '4', emoji: '4️⃣', isCorrect: true },
      { id: 'o3', label: '5', emoji: '5️⃣', isCorrect: false }
    ]
  }),
  makeItem('cb_cnt_adv_1', ['junior', 'academy', 'pro', 'senior'], 'counting', 'Mathematics and Numbers', 'Mental Math', {
    prompt: 'What is 15 × 4 − 12?',
    audioText: 'What is fifteen times four minus twelve?',
    hint: '15 × 4 = 60, then subtract 12.',
    options: [
      { id: 'o1', label: '48', emoji: '✅', isCorrect: true },
      { id: 'o2', label: '52', emoji: '🔢', isCorrect: false },
      { id: 'o3', label: '44', emoji: '🔢', isCorrect: false }
    ]
  }, 'Intermediate'),
  // Pattern & Sequencing items
  makeItem('cb_pat_1', ['early', 'junior', 'senior'], 'pattern', 'Pattern Recognition', 'Fruit Pattern', {
    prompt: 'What comes next in the pattern?',
    audioText: 'Apple, banana, apple, banana... what comes next?',
    sequence: [
      { label: 'Apple', emoji: '🍎' },
      { label: 'Banana', emoji: '🍌' },
      { label: 'Apple', emoji: '🍎' },
      { label: 'Banana', emoji: '🍌' }
    ],
    hint: 'Look at how apple and banana take turns!',
    options: [
      { id: 'o1', label: 'Apple', emoji: '🍎', isCorrect: true },
      { id: 'o2', label: 'Banana', emoji: '🍌', isCorrect: false },
      { id: 'o3', label: 'Grapes', emoji: '🍇', isCorrect: false }
    ]
  }),
  makeItem('cb_seq_1', ['early', 'junior', 'academy', 'pro', 'senior'], 'sequencing', 'Sequencing and Ordering', 'Number Sequence', {
    prompt: 'Which number completes the sequence: 2, 4, 6, ?, 10',
    audioText: 'Which number completes the sequence: two, four, six, missing number, ten?',
    sequence: [
      { label: '2', emoji: '2️⃣' },
      { label: '4', emoji: '4️⃣' },
      { label: '6', emoji: '6️⃣' },
      { label: '?', emoji: '❓' }
    ],
    hint: 'We are counting by twos!',
    options: [
      { id: 'o1', label: '7', emoji: '7️⃣', isCorrect: false },
      { id: 'o2', label: '8', emoji: '8️⃣', isCorrect: true },
      { id: 'o3', label: '9', emoji: '9️⃣', isCorrect: false }
    ]
  }),
  // Listening & Object Recognition & Spatial & Word & Quiz items
  makeItem('cb_lst_1', ['early', 'junior', 'senior'], 'listening', 'Listening and Sound Recognition', 'Animal Sounds', {
    prompt: 'Where is the Lion?',
    audioText: 'Where is the friendly lion? Roar! Tap the lion!',
    hint: 'The lion has a fluffy golden mane!',
    options: [
      { id: 'o1', label: 'Lion', emoji: '🦁', isCorrect: true },
      { id: 'o2', label: 'Frog', emoji: '🐸', isCorrect: false },
      { id: 'o3', label: 'Whale', emoji: '🐋', isCorrect: false }
    ]
  }),
  makeItem('cb_obj_1', ['early', 'senior'], 'object_recognition', 'Colours and Shapes', 'Primary Colours', {
    prompt: 'Tap the RED circle!',
    audioText: 'Can you tap the red circle?',
    hint: 'Red is the colour of a strawberry!',
    options: [
      { id: 'o1', label: 'Red Circle', emoji: '🔴', isCorrect: true },
      { id: 'o2', label: 'Blue Circle', emoji: '🔵', isCorrect: false },
      { id: 'o3', label: 'Yellow Star', emoji: '⭐', isCorrect: false }
    ]
  }),
  makeItem('cb_spa_1', ['early', 'junior', 'academy', 'pro', 'senior'], 'spatial', 'Spatial Reasoning', 'Geometry Shapes', {
    prompt: 'Which shape has 3 sides and 3 corners?',
    audioText: 'Which shape has three sides and three corners?',
    hint: 'Think of a slice of pizza!',
    options: [
      { id: 'o1', label: 'Triangle', emoji: '🔺', isCorrect: true },
      { id: 'o2', label: 'Square', emoji: '🟦', isCorrect: false },
      { id: 'o3', label: 'Circle', emoji: '🟢', isCorrect: false }
    ]
  }),
  makeItem('cb_wrd_1', ['early', 'junior'], 'word_game', 'Alphabet and Vocabulary', 'Beginning Sounds', {
    prompt: 'Which picture starts with the letter B?',
    audioText: 'Buh, buh! Which picture starts with the letter B?',
    hint: 'A round ball bounces!',
    options: [
      { id: 'o1', label: 'Ball', emoji: '⚽', isCorrect: true },
      { id: 'o2', label: 'Sun', emoji: '☀️', isCorrect: false },
      { id: 'o3', label: 'Tree', emoji: '🌳', isCorrect: false }
    ]
  }),
  makeItem('cb_wrd_2', ['academy', 'pro', 'senior'], 'word_game', 'Word Games', 'Precision Vocabulary', {
    prompt: 'Which word means "clear, brief, and to the point"?',
    audioText: 'Which word means clear, brief, and to the point?',
    hint: 'Starts with C!',
    options: [
      { id: 'o1', label: 'Concise', emoji: '✨', isCorrect: true },
      { id: 'o2', label: 'Ambiguous', emoji: '🌫️', isCorrect: false },
      { id: 'o3', label: 'Verbose', emoji: '📜', isCorrect: false }
    ]
  }, 'Intermediate'),
  makeItem('cb_mcq_early_emo', ['early'], 'multiple_choice', 'Picture and Object Recognition', 'Emotions', {
    prompt: 'Look at the big smile! How is this character feeling?',
    audioText: 'Look at the big smile! How is this character feeling?',
    emoji: '😄',
    hint: 'A big smile shows a happy feeling!',
    options: [
      { id: 'o1', label: 'Happy', emoji: '😄', isCorrect: true },
      { id: 'o2', label: 'Sad', emoji: '😢', isCorrect: false },
      { id: 'o3', label: 'Surprised', emoji: '😮', isCorrect: false }
    ]
  }),
  makeItem('cb_quiz_acad_1', ['academy', 'pro'], 'multiple_choice', 'Critical Thinking', 'Evidence & Logic', {
    prompt: 'A passage states: "Solar adoption rose 40% in 2025, though battery costs stayed flat." Claim: "Battery costs fell sharply in 2025."',
    audioText: 'Evaluate whether the claim is True, False, or Not Given.',
    hint: 'Check what the passage explicitly says about battery costs.',
    options: [
      { id: 'o1', label: 'False', emoji: '❌', isCorrect: true },
      { id: 'o2', label: 'True', emoji: '✅', isCorrect: false },
      { id: 'o3', label: 'Not Given', emoji: '❓', isCorrect: false }
    ]
  }, 'Advanced'),
  makeItem('cb_quiz_pro_1', ['pro', 'senior'], 'multiple_choice', 'Critical Thinking', 'Digital Safety', {
    prompt: 'You receive an urgent SMS asking you to click a shortened link to verify your bank PIN. What is the safest action?',
    audioText: 'What is the safest action when receiving an urgent SMS asking for your bank PIN?',
    hint: 'Banks never ask for PINs via shortened SMS links.',
    options: [
      { id: 'o1', label: 'Ignore & verify via official app', emoji: '🛡️', isCorrect: true },
      { id: 'o2', label: 'Click the link immediately', emoji: '⚠️', isCorrect: false },
      { id: 'o3', label: 'Reply with your PIN', emoji: '🚫', isCorrect: false }
    ]
  }, 'Intermediate'),
  makeItem('cb_puz_1', ['junior', 'academy', 'pro', 'senior'], 'puzzle', 'Puzzle Solving', 'Logical Deduction', {
    prompt: 'All roses are flowers. Some flowers fade quickly. Which statement MUST be true?',
    audioText: 'All roses are flowers. Some flowers fade quickly. Which statement must be true?',
    hint: 'Only rely on what is guaranteed for all roses.',
    options: [
      { id: 'o1', label: 'Every rose is a flower', emoji: '🌹', isCorrect: true },
      { id: 'o2', label: 'All roses fade quickly', emoji: '🥀', isCorrect: false },
      { id: 'o3', label: 'No flowers are roses', emoji: '🚫', isCorrect: false }
    ]
  }, 'Intermediate'),
  makeItem('cb_tim_1', ['junior', 'academy', 'pro'], 'timed_challenge', 'Attention and Concentration', 'Rapid Focus', {
    prompt: 'Which number is a prime number?',
    audioText: 'Which number is a prime number?',
    hint: 'A prime number has only two factors: 1 and itself.',
    options: [
      { id: 'o1', label: '29', emoji: '⚡', isCorrect: true },
      { id: 'o2', label: '21', emoji: '🔢', isCorrect: false },
      { id: 'o3', label: '27', emoji: '🔢', isCorrect: false }
    ]
  }, 'Intermediate'),
  makeItem('cb_quiz_sci_1', ['early', 'junior', 'academy', 'pro', 'senior'], 'quiz', 'Science Exploration', 'Earth & Sky', {
    prompt: 'Which force pulls objects toward the centre of the Earth?',
    audioText: 'Which force pulls objects toward the centre of the Earth?',
    hint: 'It keeps our feet on the ground!',
    options: [
      { id: 'o1', label: 'Gravity', emoji: '🌍', isCorrect: true },
      { id: 'o2', label: 'Magnetism', emoji: '🧲', isCorrect: false },
      { id: 'o3', label: 'Friction', emoji: '🛞', isCorrect: false }
    ]
  })
];
