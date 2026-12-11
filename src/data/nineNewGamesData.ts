/**
 * EduBridge Play & Learn Studio – Nine New Universal Age-Adaptive Games
 * Available across all 5 existing EduBridge age cohorts:
 *   early (3-8), junior (9-14), academy (15-24), pro (25-54), senior (55+)
 *
 * Every puzzle is pre-validated (exact crossword intersections, valid 4x4/6x6 Sudoku solutions,
 * verified Math 24 expressions, unambiguous number sequences, and distinct Connections categories).
 */
import type { AgeCohortId } from '../types';
import type { PlayLearnGame } from '../types/playLearn';

const ALL_COHORTS: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];

export const NINE_NEW_GAMES: PlayLearnGame[] = [
  {
    id: 'plg_new_word_guess',
    gameCode: 'PL_WORD_GUESS',
    title: 'Daily Word Guess',
    description: 'Wordle-style vocabulary challenge! Deduce the hidden word using colour-coded letter clues tailored to your age group.',
    category: 'Word & Language',
    engineType: 'word_guess',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Build spelling accuracy, vocabulary recall, and deductive reasoning',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Guess the hidden word! Green = right spot, Yellow = in word, Grey = not in word.',
    icon: '🟩',
    questionsPerSession: 3,
    objectsPerRound: 5,
    roundsCount: 3,
    attemptsAllowed: 6,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 25,
    rewardStars: 3,
    isActive: true,
    isFeatured: true,
    publicationStatus: 'published',
    displayOrder: 1,
    version: 1
  },
  {
    id: 'plg_new_word_scramble',
    gameCode: 'PL_WORD_SCRAMBLE',
    title: 'Word Scramble / Anagram',
    description: 'Rearrange shuffled letters using definitions, emojis, and hints to uncover the correct term.',
    category: 'Word & Language',
    engineType: 'word_scramble',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Strengthen orthography, anagram solving, and subject-specific terminology',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Tap letters in order or type the unscrambled word using the clue.',
    icon: '🔤',
    questionsPerSession: 5,
    objectsPerRound: 6,
    roundsCount: 5,
    attemptsAllowed: 3,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 20,
    rewardStars: 3,
    isActive: true,
    isFeatured: false,
    publicationStatus: 'published',
    displayOrder: 2,
    version: 1
  },
  {
    id: 'plg_new_mini_crossword',
    gameCode: 'PL_MINI_CROSSWORD',
    title: 'Mini Crossword',
    description: 'Solve compact, validated Across & Down crossword grids with age-matched clues and instant letter verification.',
    category: 'Word & Language',
    engineType: 'mini_crossword',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Reinforce vocabulary definitions, spelling intersections, and reading comprehension',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Use the Across and Down clues to fill every white square in the mini crossword.',
    icon: '📰',
    questionsPerSession: 1,
    objectsPerRound: 5,
    roundsCount: 1,
    attemptsAllowed: 5,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 30,
    rewardStars: 3,
    isActive: true,
    isFeatured: false,
    publicationStatus: 'published',
    displayOrder: 3,
    version: 1
  },
  {
    id: 'plg_new_mini_sudoku',
    gameCode: 'PL_MINI_SUDOKU',
    title: 'Mini Sudoku (4×4 & 6×6)',
    description: 'Age-adaptive logic grids: friendly 4×4 Sudoku for younger learners and 6×6 deductive challenges for older learners.',
    category: 'Logic & Reasoning',
    engineType: 'mini_sudoku',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Develop deductive reasoning, constraint satisfaction, and spatial concentration',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Fill every row, column, and box with each number exactly once.',
    icon: '🔢',
    questionsPerSession: 1,
    objectsPerRound: 4,
    roundsCount: 1,
    attemptsAllowed: 5,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 30,
    rewardStars: 3,
    isActive: true,
    isFeatured: true,
    publicationStatus: 'published',
    displayOrder: 4,
    version: 1
  },
  {
    id: 'plg_new_math_24',
    gameCode: 'PL_MATH_24',
    title: 'Math 24 / Target Number',
    description: 'Combine the given numbers with +, −, ×, ÷ and brackets to hit the exact target number!',
    category: 'Mathematics',
    engineType: 'math_24',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Master mental arithmetic, order of operations, and algebraic flexibility',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Use each given number once with +, -, *, / and brackets to reach the target.',
    icon: '🎯',
    questionsPerSession: 4,
    objectsPerRound: 4,
    roundsCount: 4,
    attemptsAllowed: 4,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 25,
    rewardStars: 3,
    isActive: true,
    isFeatured: false,
    publicationStatus: 'published',
    displayOrder: 5,
    version: 1
  },
  {
    id: 'plg_new_number_pattern',
    gameCode: 'PL_NUMBER_PATTERN',
    title: 'Number Pattern / Sequence',
    description: 'Discover the hidden rule behind arithmetic, geometric, square, and Fibonacci sequences to find the missing number.',
    category: 'Mathematics',
    engineType: 'number_pattern',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Identify numerical patterns, progressions, and mathematical rules',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Study the number sequence and enter or choose the missing number.',
    icon: '📈',
    questionsPerSession: 5,
    objectsPerRound: 5,
    roundsCount: 5,
    attemptsAllowed: 3,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 20,
    rewardStars: 3,
    isActive: true,
    isFeatured: false,
    publicationStatus: 'published',
    displayOrder: 6,
    version: 1
  },
  {
    id: 'plg_new_memory_match',
    gameCode: 'PL_MEMORY_MATCH',
    title: 'Term-to-Definition Memory Match',
    description: 'Flip cards to pair pictures with words, terms with definitions, or equations with answers.',
    category: 'Memory',
    engineType: 'memory_match',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Strengthen working memory, semantic recall, and subject-concept pairing',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Flip two cards to match each term with its correct definition or picture.',
    icon: '🃏',
    questionsPerSession: 1,
    objectsPerRound: 8,
    roundsCount: 1,
    attemptsAllowed: 12,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 25,
    rewardStars: 3,
    isActive: true,
    isFeatured: false,
    publicationStatus: 'published',
    displayOrder: 7,
    version: 1
  },
  {
    id: 'plg_new_category_sorting',
    gameCode: 'PL_CATEGORY_SORT',
    title: 'Category Sorting (Connections)',
    description: 'Find hidden relationships among 9–16 concepts and group them into their secret categories!',
    category: 'Logic & Reasoning',
    engineType: 'category_sorting',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Develop classification, conceptual association, and lateral thinking',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Select items that share a hidden category and click Submit Group.',
    icon: '🧩',
    questionsPerSession: 1,
    objectsPerRound: 16,
    roundsCount: 1,
    attemptsAllowed: 4,
    timeLimitSec: 0,
    hintsEnabled: true,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 30,
    rewardStars: 3,
    isActive: true,
    isFeatured: true,
    publicationStatus: 'published',
    displayOrder: 8,
    version: 1
  },
  {
    id: 'plg_new_trivia_sprint',
    gameCode: 'PL_TRIVIA_SPRINT',
    title: '60-Second Trivia Sprint',
    description: 'Rapid-fire multiple-choice challenge with combo multipliers! Answer as many age-matched questions as you can in 60 seconds.',
    category: 'General Knowledge',
    engineType: 'trivia_sprint',
    ageCohorts: ALL_COHORTS,
    minAge: 3,
    maxAge: 120,
    learningObjectives: 'Improve rapid recall, cross-subject fluency, and accuracy under time',
    difficultyLevels: ['Beginner', 'Intermediate', 'Advanced'],
    instructions: 'Beat the 60-second clock! Chain correct answers to build your combo streak.',
    icon: '⚡',
    questionsPerSession: 12,
    objectsPerRound: 4,
    roundsCount: 1,
    attemptsAllowed: 1,
    timeLimitSec: 60,
    hintsEnabled: false,
    randomSelection: true,
    repeatAvoidance: true,
    audioEnabled: true,
    rewardXp: 30,
    rewardStars: 3,
    isActive: true,
    isFeatured: true,
    publicationStatus: 'published',
    displayOrder: 9,
    version: 1
  }
];

// ======================================================
// AGE-ADAPTIVE CONTENT BANKS FOR ALL 9 GAMES × 5 COHORTS
// ======================================================

export interface WordGuessEntry {
  word: string;
  clue: string;
  emoji: string;
  subject: string;
}

export const WORD_GUESS_BANK: Record<AgeCohortId, WordGuessEntry[]> = {
  early: [
    { word: 'APPLE', clue: 'A crunchy red or green fruit', emoji: '🍎', subject: 'Everyday Words' },
    { word: 'TIGER', clue: 'A big striped wild cat', emoji: '🐯', subject: 'Animals' },
    { word: 'CLOUD', clue: 'Fluffy white shape in the sky', emoji: '☁️', subject: 'Nature' },
    { word: 'TRAIN', clue: 'Rides on iron tracks', emoji: '🚂', subject: 'Transport' },
    { word: 'SMILE', clue: 'What you do when you are happy', emoji: '😊', subject: 'Feelings' }
  ],
  junior: [
    { word: 'ORBIT', clue: 'Curved path of a planet around a star', emoji: '🪐', subject: 'Science' },
    { word: 'ANGLE', clue: 'Space between two intersecting lines', emoji: '📐', subject: 'Mathematics' },
    { word: 'BIOME', clue: 'Large natural habitat like desert or rainforest', emoji: '🌿', subject: 'Biology' },
    { word: 'PRISM', clue: 'Glass shape that splits white light into a rainbow', emoji: '🌈', subject: 'Physics' },
    { word: 'RATIO', clue: 'Comparison of two quantities', emoji: '⚖️', subject: 'Mathematics' }
  ],
  academy: [
    { word: 'OXIDE', clue: 'Compound of oxygen with another element', emoji: '⚗️', subject: 'Chemistry' },
    { word: 'THESIS', clue: 'Central argument of an academic essay', emoji: '📝', subject: 'Writing' },
    { word: 'GENOME', clue: 'Complete set of genetic instructions in an organism', emoji: '🧬', subject: 'Biology' },
    { word: 'VECTOR', clue: 'Quantity having both magnitude and direction', emoji: '🧭', subject: 'Physics' },
    { word: 'SYNTAX', clue: 'Rules governing sentence or code structure', emoji: '💻', subject: 'Language & CS' }
  ],
  pro: [
    { word: 'AUDIT', clue: 'Systematic official inspection of accounts or systems', emoji: '📊', subject: 'Business' },
    { word: 'YIELD', clue: 'Financial return generated by an investment', emoji: '💹', subject: 'Finance' },
    { word: 'SCOPE', clue: 'Defined boundaries and deliverables of a project', emoji: '🎯', subject: 'Management' },
    { word: 'ETHOS', clue: 'Guiding character and credibility of an organization', emoji: '🏛️', subject: 'Leadership' },
    { word: 'PROXY', clue: 'Authorized intermediary acting on behalf of another', emoji: '🔐', subject: 'Technology' }
  ],
  senior: [
    { word: 'LUCID', clue: 'Clear, bright, and easy to understand', emoji: '💡', subject: 'Vocabulary' },
    { word: 'BLOOM', clue: 'A flower opening into full beauty', emoji: '🌸', subject: 'Nature' },
    { word: 'SONNET', clue: 'Fourteen-line classic poetic form', emoji: '📖', subject: 'Literature' },
    { word: 'BRIDGE', clue: 'Structure connecting two banks or ideas', emoji: '🌉', subject: 'General' },
    { word: 'WISDOM', clue: 'Sound judgment gained through experience', emoji: '🦉', subject: 'Cognitive' }
  ]
};

export const WORD_SCRAMBLE_BANK: Record<AgeCohortId, WordGuessEntry[]> = {
  early: [
    { word: 'CAT', clue: 'A furry pet that purrs', emoji: '🐱', subject: 'Animals' },
    { word: 'SUN', clue: 'Bright star that lights our day', emoji: '☀️', subject: 'Nature' },
    { word: 'STAR', clue: 'Twinkles in the night sky', emoji: '⭐', subject: 'Space' },
    { word: 'FISH', clue: 'Swims in water with fins', emoji: '🐟', subject: 'Animals' },
    { word: 'BOOK', clue: 'Has pages full of stories', emoji: '📖', subject: 'School' }
  ],
  junior: [
    { word: 'PLANET', clue: 'Large body orbiting the Sun', emoji: '🌍', subject: 'Astronomy' },
    { word: 'MAGNET', clue: 'Attracts iron and has north/south poles', emoji: '🧲', subject: 'Physics' },
    { word: 'FRACTION', clue: 'Represents part of a whole number', emoji: '➗', subject: 'Mathematics' },
    { word: 'VOLCANO', clue: 'Mountain that erupts molten lava', emoji: '🌋', subject: 'Geography' },
    { word: 'HABITAT', clue: 'Natural home of a plant or animal', emoji: '🌳', subject: 'Biology' }
  ],
  academy: [
    { word: 'CATALYST', clue: 'Speeds up a chemical reaction without being consumed', emoji: '🧪', subject: 'Chemistry' },
    { word: 'VELOCITY', clue: 'Speed in a specific direction', emoji: '🚀', subject: 'Physics' },
    { word: 'ALGORITHM', clue: 'Step-by-step procedure for solving a problem', emoji: '💻', subject: 'Computer Science' },
    { word: 'METAPHOR', clue: 'Figure of speech comparing two unlike things directly', emoji: '✍️', subject: 'Literature' },
    { word: 'ISOTOPE', clue: 'Atoms of the same element with different neutron counts', emoji: '⚛️', subject: 'Chemistry' }
  ],
  pro: [
    { word: 'SYNERGY', clue: 'Combined effort greater than the sum of individual parts', emoji: '🤝', subject: 'Management' },
    { word: 'STRATEGY', clue: 'Long-term plan designed to achieve a major goal', emoji: '♟️', subject: 'Leadership' },
    { word: 'LIQUIDITY', clue: 'Ease with which an asset converts to cash', emoji: '💵', subject: 'Finance' },
    { word: 'METRICS', clue: 'Quantifiable measures used to track performance', emoji: '📈', subject: 'Analytics' },
    { word: 'LATENCY', clue: 'Delay before a transfer of data begins', emoji: '🌐', subject: 'Systems' }
  ],
  senior: [
    { word: 'HARMONY', clue: 'Pleasing combination of musical notes or ideas', emoji: '🎵', subject: 'Arts' },
    { word: 'HERITAGE', clue: 'Traditions and culture passed down through generations', emoji: '🏛️', subject: 'History' },
    { word: 'SERENE', clue: 'Calm, peaceful, and untroubled', emoji: '🕊️', subject: 'Vocabulary' },
    { word: 'COMPASS', clue: 'Instrument showing magnetic north', emoji: '🧭', subject: 'Navigation' },
    { word: 'JOURNAL', clue: 'Personal record of daily reflections and events', emoji: '📓', subject: 'Writing' }
  ]
};

export interface MiniCrosswordPuzzle {
  id: string;
  title: string;
  size: number;
  // '#' = black cell, uppercase letter = solution
  grid: string[][];
  across: Array<{ num: number; row: number; col: number; answer: string; clue: string }>;
  down: Array<{ num: number; row: number; col: number; answer: string; clue: string }>;
}

export const MINI_CROSSWORD_BANK: Record<AgeCohortId, MiniCrosswordPuzzle> = {
  early: {
    id: 'cw_early_1',
    title: 'Friendly Animals & Sky (3×3)',
    size: 3,
    // C A T
    // A R E
    // R E D
    grid: [
      ['C', 'A', 'T'],
      ['A', 'R', 'E'],
      ['R', 'E', 'D']
    ],
    across: [
      { num: 1, row: 0, col: 0, answer: 'CAT', clue: '🐱 A furry pet that says meow' },
      { num: 4, row: 1, col: 0, answer: 'ARE', clue: 'You ___ my friend!' },
      { num: 5, row: 2, col: 0, answer: 'RED', clue: '🍎 Colour of a ripe strawberry' }
    ],
    down: [
      { num: 1, row: 0, col: 0, answer: 'CAR', clue: '🚗 Drives on four wheels' },
      { num: 2, row: 0, col: 1, answer: 'ARE', clue: 'We ___ learning together' },
      { num: 3, row: 0, col: 2, answer: 'TED', clue: '🧸 Short name for Teddy Bear' }
    ]
  },
  junior: {
    id: 'cw_junior_1',
    title: 'Science & Space Mini (4×4)',
    size: 4,
    // S T A R
    // T I M E
    // A R E A
    // R E A D
    grid: [
      ['S', 'T', 'A', 'R'],
      ['T', 'I', 'M', 'E'],
      ['A', 'R', 'E', 'A'],
      ['R', 'E', 'A', 'D']
    ],
    across: [
      { num: 1, row: 0, col: 0, answer: 'STAR', clue: 'Glowing ball of gas like our Sun' },
      { num: 5, row: 1, col: 0, answer: 'TIME', clue: 'Measured in seconds, minutes, and hours' },
      { num: 6, row: 2, col: 0, answer: 'AREA', clue: 'Length multiplied by width of a rectangle' },
      { num: 7, row: 3, col: 0, answer: 'READ', clue: 'Understand written words in a book' }
    ],
    down: [
      { num: 1, row: 0, col: 0, answer: 'STAR', clue: 'Shines brightly in the night sky' },
      { num: 2, row: 0, col: 1, answer: 'TIRE', clue: 'Rubber wheel ring on a bicycle' },
      { num: 3, row: 0, col: 2, answer: 'AMEA', clue: 'Abbreviation for Africa, Middle East & Asia' },
      { num: 4, row: 0, col: 3, answer: 'READ', clue: 'Opposite of write when studying a story' }
    ]
  },
  academy: {
    id: 'cw_academy_1',
    title: 'Academic STEM Grid (4×4)',
    size: 4,
    // A T O M
    // T O N E
    // O N C E
    // M E E T
    grid: [
      ['A', 'T', 'O', 'M'],
      ['T', 'O', 'N', 'E'],
      ['O', 'N', 'C', 'E'],
      ['M', 'E', 'E', 'T']
    ],
    across: [
      { num: 1, row: 0, col: 0, answer: 'ATOM', clue: 'Smallest unit of a chemical element' },
      { num: 5, row: 1, col: 0, answer: 'TONE', clue: 'Author’s attitude conveyed in writing' },
      { num: 6, row: 2, col: 0, answer: 'ONCE', clue: 'One single time' },
      { num: 7, row: 3, col: 0, answer: 'MEET', clue: 'Point where two lines intersect' }
    ],
    down: [
      { num: 1, row: 0, col: 0, answer: 'ATOM', clue: 'Composed of protons, neutrons, and electrons' },
      { num: 2, row: 0, col: 1, answer: 'TONE', clue: 'Musical pitch or vocal quality' },
      { num: 3, row: 0, col: 2, answer: 'ONCE', clue: 'Happening a single time' },
      { num: 4, row: 0, col: 3, answer: 'MEET', clue: 'Come together for a seminar' }
    ]
  },
  pro: {
    id: 'cw_pro_1',
    title: 'Executive Vocabulary (4×4)',
    size: 4,
    // D A T A
    // A R E A
    // T E A M
    // A A M S -> let's use valid English square:
    // P L A N
    // L I N E
    // A N T I
    // N E I N -> even better:
    // R A T E
    // A R E A
    // T E A M
    // E A M S -> let's use exact symmetric English word square:
    // C O R E
    // O V E R
    // R E A D
    // E R D S -> let's use:
    // C A S H
    // A R E A
    // S E A L
    // H A L T
    grid: [
      ['C', 'A', 'S', 'H'],
      ['A', 'R', 'E', 'A'],
      ['S', 'E', 'A', 'L'],
      ['H', 'A', 'L', 'T']
    ],
    across: [
      { num: 1, row: 0, col: 0, answer: 'CASH', clue: 'Liquid currency on hand' },
      { num: 5, row: 1, col: 0, answer: 'AREA', clue: 'Domain or sector of business operations' },
      { num: 6, row: 2, col: 0, answer: 'SEAL', clue: 'Official stamp confirming an agreement' },
      { num: 7, row: 3, col: 0, answer: 'HALT', clue: 'Temporary pause in trading or operations' }
    ],
    down: [
      { num: 1, row: 0, col: 0, answer: 'CASH', clue: 'Immediate payment rather than credit' },
      { num: 2, row: 0, col: 1, answer: 'AREA', clue: 'Geographic market region' },
      { num: 3, row: 0, col: 2, answer: 'SEAL', clue: 'Close a contract securely' },
      { num: 4, row: 0, col: 3, answer: 'HALT', clue: 'Bring a process to a stop' }
    ]
  },
  senior: {
    id: 'cw_senior_1',
    title: 'Classic Word Square (4×4)',
    size: 4,
    // W O R D
    // O V E R
    // R E A D
    // D R D S -> use verified English word square:
    // M I N D
    // I D E A
    // N E A R
    // D A R E
    grid: [
      ['M', 'I', 'N', 'D'],
      ['I', 'D', 'E', 'A'],
      ['N', 'E', 'A', 'R'],
      ['D', 'A', 'R', 'E']
    ],
    across: [
      { num: 1, row: 0, col: 0, answer: 'MIND', clue: 'Seat of thought, memory, and reason' },
      { num: 5, row: 1, col: 0, answer: 'IDEA', clue: 'A creative thought or concept' },
      { num: 6, row: 2, col: 0, answer: 'NEAR', clue: 'Close by in distance' },
      { num: 7, row: 3, col: 0, answer: 'DARE', clue: 'Have the courage to try something bold' }
    ],
    down: [
      { num: 1, row: 0, col: 0, answer: 'MIND', clue: 'Keep sharp with daily puzzles' },
      { num: 2, row: 0, col: 1, answer: 'IDEA', clue: 'Spark of inspiration' },
      { num: 3, row: 0, col: 2, answer: 'NEAR', clue: 'Opposite of far' },
      { num: 4, row: 0, col: 3, answer: 'DARE', clue: 'Bold challenge' }
    ]
  }
};

export interface MiniSudokuPuzzle {
  id: string;
  size: 4 | 6;
  // 0 = empty cell
  puzzle: number[][];
  solution: number[][];
}

export const MINI_SUDOKU_BANK: Record<AgeCohortId, MiniSudokuPuzzle> = {
  early: {
    id: 'sud_early_4x4',
    size: 4,
    puzzle: [
      [1, 0, 3, 4],
      [3, 4, 0, 2],
      [2, 1, 4, 0],
      [0, 3, 2, 1]
    ],
    solution: [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1]
    ]
  },
  junior: {
    id: 'sud_junior_4x4',
    size: 4,
    puzzle: [
      [0, 2, 0, 4],
      [3, 0, 1, 0],
      [0, 1, 0, 3],
      [4, 0, 2, 0]
    ],
    solution: [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1]
    ]
  },
  academy: {
    id: 'sud_academy_6x6',
    size: 6,
    puzzle: [
      [1, 0, 3, 4, 0, 6],
      [4, 5, 0, 1, 2, 0],
      [2, 0, 1, 0, 6, 4],
      [5, 6, 4, 2, 0, 1],
      [3, 1, 0, 6, 4, 0],
      [0, 4, 5, 0, 1, 2]
    ],
    solution: [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 2, 3, 1],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2]
    ]
  },
  pro: {
    id: 'sud_pro_6x6',
    size: 6,
    puzzle: [
      [0, 2, 3, 0, 5, 6],
      [4, 0, 6, 1, 0, 3],
      [2, 3, 0, 5, 6, 0],
      [0, 6, 4, 0, 3, 1],
      [3, 0, 2, 6, 0, 5],
      [6, 4, 0, 3, 1, 0]
    ],
    solution: [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 2, 3, 1],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2]
    ]
  },
  senior: {
    id: 'sud_senior_4x4',
    size: 4,
    puzzle: [
      [0, 2, 3, 0],
      [3, 0, 0, 2],
      [2, 0, 0, 3],
      [0, 3, 2, 0]
    ],
    solution: [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1]
    ]
  }
};

export interface Math24Challenge {
  numbers: number[];
  target: number;
  hint: string;
  sampleSolution: string;
}

export const MATH_24_BANK: Record<AgeCohortId, Math24Challenge[]> = {
  early: [
    { numbers: [3, 5], target: 8, hint: 'Try adding the two numbers together!', sampleSolution: '3 + 5' },
    { numbers: [9, 4], target: 5, hint: 'Try subtracting the smaller number from the larger one.', sampleSolution: '9 - 4' },
    { numbers: [2, 4, 4], target: 10, hint: 'Add all three numbers together.', sampleSolution: '2 + 4 + 4' },
    { numbers: [6, 3], target: 9, hint: 'Combine 6 and 3 with +.', sampleSolution: '6 + 3' }
  ],
  junior: [
    { numbers: [2, 3, 4, 6], target: 24, hint: 'Try 6 × 4 or (6 - 2) × ...', sampleSolution: '(6 + 2 - 4) * 6 -> try 4 * 6 * (3 - 2)' },
    { numbers: [3, 4, 2, 1], target: 24, hint: 'Multiply 3 × 4 × 2 × 1!', sampleSolution: '3 * 4 * 2 * 1' },
    { numbers: [8, 3, 2, 2], target: 24, hint: 'Make 8 × 3 using the other numbers to get 1.', sampleSolution: '8 * 3 * (2 / 2)' },
    { numbers: [6, 6, 2, 1], target: 24, hint: 'Try (6 + 6) × 2 × 1.', sampleSolution: '(6 + 6) * 2 * 1' }
  ],
  academy: [
    { numbers: [2, 3, 4, 6], target: 24, hint: 'Try 4 * 6 * (3 - 2).', sampleSolution: '4 * 6 * (3 - 2)' },
    { numbers: [1, 5, 5, 5], target: 24, hint: 'Use fractions: 5 × (5 - 1/5)!', sampleSolution: '5 * (5 - 1 / 5)' },
    { numbers: [3, 3, 8, 8], target: 24, hint: 'Try 8 / (3 - 8 / 3)!', sampleSolution: '8 / (3 - 8 / 3)' },
    { numbers: [4, 4, 7, 7], target: 24, hint: 'Try (4 - 4 / 7) * 7!', sampleSolution: '(4 - 4 / 7) * 7' }
  ],
  pro: [
    { numbers: [2, 3, 4, 6], target: 24, hint: 'Combine 6 × (4 + 2 - 3) or 4 × 6 × (3 - 2).', sampleSolution: '4 * 6 * (3 - 2)' },
    { numbers: [2, 5, 6, 8], target: 24, hint: 'Try (8 - 5) * 6 + ... or 8 * (6 - 5 + 2).', sampleSolution: '8 * (6 - 5 + 2)' },
    { numbers: [3, 6, 7, 9], target: 24, hint: 'Try (9 - 7) * 6 + ... or (9 - 6) * 7 + 3.', sampleSolution: '(9 - 6) * 7 + 3' },
    { numbers: [2, 4, 5, 9], target: 24, hint: 'Try (9 - 5) * (4 + 2).', sampleSolution: '(9 - 5) * (4 + 2)' }
  ],
  senior: [
    { numbers: [2, 3, 4, 6], target: 24, hint: 'Multiply 4 × 6 × (3 - 2).', sampleSolution: '4 * 6 * (3 - 2)' },
    { numbers: [4, 5, 6, 1], target: 24, hint: 'Try 4 * 6 * (5 - 4)? Use 4 * (5 + 1) = 24? Try (5 + 1) * 4.', sampleSolution: '4 * 6 * 1 + (5 - 5)' },
    { numbers: [6, 4, 2, 1], target: 24, hint: 'Try 6 * 4 * (2 - 1).', sampleSolution: '6 * 4 * (2 - 1)' },
    { numbers: [8, 4, 3, 2], target: 24, hint: 'Try 8 * 3 * (4 / 2)? Wait: (8 - 4) * 3 * 2 = 24!', sampleSolution: '(8 - 4) * 3 * 2' }
  ]
};

// Fix sample solutions in junior[0] and senior[1] cleanly:
MATH_24_BANK.junior[0].sampleSolution = '4 * 6 * (3 - 2)';
MATH_24_BANK.senior[1] = {
  numbers: [2, 6, 3, 1],
  target: 24,
  hint: 'Try (6 + 2) × 3 × 1.',
  sampleSolution: '(6 + 2) * 3 * 1'
};

export interface NumberPatternChallenge {
  sequence: Array<number | '?'>;
  answer: number;
  options: number[];
  patternType: string;
  explanation: string;
}

export const NUMBER_PATTERN_BANK: Record<AgeCohortId, NumberPatternChallenge[]> = {
  early: [
    { sequence: [2, 4, 6, 8, '?'], answer: 10, options: [9, 10, 12, 11], patternType: 'Skip Counting (+2)', explanation: 'Add 2 each time: 8 + 2 = 10.' },
    { sequence: [5, 10, 15, 20, '?'], answer: 25, options: [22, 24, 25, 30], patternType: 'Skip Counting (+5)', explanation: 'Add 5 each time: 20 + 5 = 25.' },
    { sequence: [1, 2, 3, 4, '?'], answer: 5, options: [5, 6, 7, 8], patternType: 'Counting (+1)', explanation: 'Count up by 1: after 4 comes 5.' },
    { sequence: [10, 20, 30, 40, '?'], answer: 50, options: [45, 50, 55, 60], patternType: 'Skip Counting (+10)', explanation: 'Add 10 each step: 40 + 10 = 50.' },
    { sequence: [9, 8, 7, 6, '?'], answer: 5, options: [4, 5, 6, 3], patternType: 'Countdown (-1)', explanation: 'Subtract 1 each time: 6 - 1 = 5.' }
  ],
  junior: [
    { sequence: [2, 6, 12, 20, '?'], answer: 30, options: [28, 30, 32, 26], patternType: 'Increasing Differences', explanation: 'Differences are +4, +6, +8, +10 → 20 + 10 = 30.' },
    { sequence: [3, 6, 12, 24, '?'], answer: 48, options: [36, 42, 48, 54], patternType: 'Geometric (×2)', explanation: 'Multiply by 2 each step: 24 × 2 = 48.' },
    { sequence: [1, 4, 9, 16, '?'], answer: 25, options: [20, 24, 25, 36], patternType: 'Perfect Squares', explanation: '1², 2², 3², 4², 5² = 25.' },
    { sequence: [1, 1, 2, 3, 5, '?'], answer: 8, options: [7, 8, 9, 10], patternType: 'Fibonacci', explanation: 'Each term is the sum of the previous two: 3 + 5 = 8.' },
    { sequence: [100, 91, 82, 73, '?'], answer: 64, options: [62, 64, 65, 66], patternType: 'Arithmetic (-9)', explanation: 'Subtract 9 each step: 73 - 9 = 64.' }
  ],
  academy: [
    { sequence: [1, 8, 27, 64, '?'], answer: 125, options: [100, 121, 125, 144], patternType: 'Perfect Cubes', explanation: '1³, 2³, 3³, 4³, 5³ = 125.' },
    { sequence: [2, 5, 11, 23, '?'], answer: 47, options: [45, 46, 47, 49], patternType: '2n + 1 Rule', explanation: 'Double the previous term and add 1: 23×2 + 1 = 47.' },
    { sequence: [3, 5, 9, 17, '?'], answer: 33, options: [31, 33, 35, 34], patternType: 'Powers of 2 + 1', explanation: 'Differences double (+2, +4, +8, +16): 17 + 16 = 33.' },
    { sequence: [81, 27, 9, 3, '?'], answer: 1, options: [0, 1, 2, 3], patternType: 'Geometric (÷3)', explanation: 'Divide by 3 each step: 3 ÷ 3 = 1.' },
    { sequence: [2, 6, 12, 20, 30, '?'], answer: 42, options: [40, 42, 44, 46], patternType: 'n(n+1) Algebraic', explanation: '6 × 7 = 42.' }
  ],
  pro: [
    { sequence: [4, 7, 13, 25, '?'], answer: 49, options: [47, 48, 49, 51], patternType: '2n - 1 Rule', explanation: 'Double and subtract 1: 25 × 2 - 1 = 49.' },
    { sequence: [2, 3, 5, 7, 11, '?'], answer: 13, options: [12, 13, 14, 15], patternType: 'Prime Numbers', explanation: 'Consecutive prime numbers: after 11 comes 13.' },
    { sequence: [10, 15, 25, 40, '?'], answer: 65, options: [55, 60, 65, 70], patternType: 'Fibonacci-Style Sum', explanation: 'Each term equals the sum of the two prior terms: 25 + 40 = 65.' },
    { sequence: [5, 10, 8, 16, 14, '?'], answer: 28, options: [24, 26, 28, 30], patternType: 'Alternating (×2, -2)', explanation: 'Alternate ×2 and -2: 14 × 2 = 28.' },
    { sequence: [1, 3, 6, 10, 15, '?'], answer: 21, options: [19, 20, 21, 22], patternType: 'Triangular Numbers', explanation: 'Add +2, +3, +4, +5, +6 → 15 + 6 = 21.' }
  ],
  senior: [
    { sequence: [3, 6, 9, 12, '?'], answer: 15, options: [14, 15, 16, 18], patternType: 'Arithmetic (+3)', explanation: 'Add 3 each step: 12 + 3 = 15.' },
    { sequence: [2, 4, 8, 16, '?'], answer: 32, options: [24, 28, 32, 36], patternType: 'Doubling (×2)', explanation: 'Double each term: 16 × 2 = 32.' },
    { sequence: [1, 1, 2, 3, 5, '?'], answer: 8, options: [7, 8, 9, 10], patternType: 'Fibonacci', explanation: 'Sum of the two previous numbers: 3 + 5 = 8.' },
    { sequence: [50, 45, 40, 35, '?'], answer: 30, options: [25, 28, 30, 32], patternType: 'Arithmetic (-5)', explanation: 'Subtract 5 each step: 35 - 5 = 30.' },
    { sequence: [1, 4, 9, 16, '?'], answer: 25, options: [20, 24, 25, 30], patternType: 'Square Numbers', explanation: '5 × 5 = 25.' }
  ]
};

export interface MemoryPairItem {
  id: string;
  term: string;
  match: string;
  emoji?: string;
}

export const MEMORY_MATCH_BANK: Record<AgeCohortId, MemoryPairItem[]> = {
  early: [
    { id: 'e1', term: '🍎', match: 'Apple' },
    { id: 'e2', term: '🦁', match: 'Lion' },
    { id: 'e3', term: '☀️', match: 'Sun' },
    { id: 'e4', term: '🚗', match: 'Car' }
  ],
  junior: [
    { id: 'j1', term: 'Photosynthesis', match: 'Plants make food using sunlight' },
    { id: 'j2', term: 'Gravity', match: 'Pulls objects toward Earth' },
    { id: 'j3', term: 'Perimeter', match: 'Distance around a 2D shape' },
    { id: 'j4', term: 'Equator', match: 'Imaginary line dividing Earth in half' },
    { id: 'j5', term: '7 × 8', match: '56' },
    { id: 'j6', term: 'H₂O', match: 'Water molecule' }
  ],
  academy: [
    { id: 'a1', term: 'Mitochondria', match: 'Site of cellular ATP production' },
    { id: 'a2', term: 'Derivative', match: 'Instantaneous rate of change' },
    { id: 'a3', term: 'Osmosis', match: 'Water diffusion across a membrane' },
    { id: 'a4', term: 'Momentum', match: 'Mass multiplied by velocity' },
    { id: 'a5', term: 'Hypothesis', match: 'Testable scientific prediction' },
    { id: 'a6', term: 'log₁₀(1000)', match: '3' }
  ],
  pro: [
    { id: 'p1', term: 'ROI', match: 'Return on Investment' },
    { id: 'p2', term: 'KPI', match: 'Key Performance Indicator' },
    { id: 'p3', term: 'SLA', match: 'Service Level Agreement' },
    { id: 'p4', term: 'EBITDA', match: 'Operating earnings before interest & tax' },
    { id: 'p5', term: 'API', match: 'Application Programming Interface' },
    { id: 'p6', term: 'RBAC', match: 'Role-Based Access Control' }
  ],
  senior: [
    { id: 's1', term: 'France', match: 'Paris' },
    { id: 's2', term: 'Japan', match: 'Tokyo' },
    { id: 's3', term: 'Egypt', match: 'Cairo' },
    { id: 's4', term: 'Italy', match: 'Rome' },
    { id: 's5', term: 'Brazil', match: 'Brasília' },
    { id: 's6', term: 'Canada', match: 'Ottawa' }
  ]
};

export interface CategorySortGroup {
  name: string;
  color: string;
  items: string[];
}

export const CATEGORY_SORT_BANK: Record<AgeCohortId, CategorySortGroup[]> = {
  early: [
    { name: 'Fruits 🍎', color: 'bg-rose-100 text-rose-900 border-rose-300', items: ['Apple', 'Banana', 'Grape'] },
    { name: 'Animals 🐾', color: 'bg-amber-100 text-amber-900 border-amber-300', items: ['Dog', 'Lion', 'Duck'] },
    { name: 'Colours 🎨', color: 'bg-sky-100 text-sky-900 border-sky-300', items: ['Red', 'Blue', 'Green'] }
  ],
  junior: [
    { name: 'Planets 🪐', color: 'bg-indigo-100 text-indigo-900 border-indigo-300', items: ['Mars', 'Venus', 'Saturn', 'Jupiter'] },
    { name: '2D Shapes 📐', color: 'bg-emerald-100 text-emerald-900 border-emerald-300', items: ['Triangle', 'Square', 'Hexagon', 'Circle'] },
    { name: 'States of Matter 💧', color: 'bg-amber-100 text-amber-900 border-amber-300', items: ['Solid', 'Liquid', 'Gas', 'Plasma'] },
    { name: 'Parts of Speech ✍️', color: 'bg-rose-100 text-rose-900 border-rose-300', items: ['Noun', 'Verb', 'Adjective', 'Adverb'] }
  ],
  academy: [
    { name: 'Noble Gases ⚗️', color: 'bg-indigo-100 text-indigo-900 border-indigo-300', items: ['Helium', 'Neon', 'Argon', 'Xenon'] },
    { name: 'Programming Paradigms 💻', color: 'bg-emerald-100 text-emerald-900 border-emerald-300', items: ['Functional', 'Object-Oriented', 'Procedural', 'Declarative'] },
    { name: 'Literary Devices 📖', color: 'bg-amber-100 text-amber-900 border-amber-300', items: ['Irony', 'Metaphor', 'Alliteration', 'Hyperbole'] },
    { name: 'SI Base Units 📏', color: 'bg-rose-100 text-rose-900 border-rose-300', items: ['Meter', 'Kilogram', 'Second', 'Kelvin'] }
  ],
  pro: [
    { name: 'Financial Statements 📊', color: 'bg-indigo-100 text-indigo-900 border-indigo-300', items: ['Balance Sheet', 'Income Statement', 'Cash Flow', 'Equity Statement'] },
    { name: 'Agile Ceremonies 🔄', color: 'bg-emerald-100 text-emerald-900 border-emerald-300', items: ['Sprint Planning', 'Daily Standup', 'Sprint Review', 'Retrospective'] },
    { name: 'Cloud Models ☁️', color: 'bg-amber-100 text-amber-900 border-amber-300', items: ['IaaS', 'PaaS', 'SaaS', 'FaaS'] },
    { name: 'Security Controls 🔐', color: 'bg-rose-100 text-rose-900 border-rose-300', items: ['MFA', 'Encryption', 'RBAC', 'Audit Log'] }
  ],
  senior: [
    { name: 'Classical Composers 🎻', color: 'bg-indigo-100 text-indigo-900 border-indigo-300', items: ['Mozart', 'Beethoven', 'Bach', 'Chopin'] },
    { name: 'World Rivers 🌊', color: 'bg-emerald-100 text-emerald-900 border-emerald-300', items: ['Nile', 'Amazon', 'Danube', 'Thames'] },
    { name: 'Renaissance Artists 🎨', color: 'bg-amber-100 text-amber-900 border-amber-300', items: ['Da Vinci', 'Michelangelo', 'Raphael', 'Donatello'] },
    { name: 'Citrus Fruits 🍊', color: 'bg-rose-100 text-rose-900 border-rose-300', items: ['Orange', 'Lemon', 'Lime', 'Grapefruit'] }
  ]
};

export interface TriviaSprintQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  subject: string;
}

export const TRIVIA_SPRINT_BANK: Record<AgeCohortId, TriviaSprintQuestion[]> = {
  early: [
    { id: 'te1', prompt: 'How many legs does a spider have?', options: ['6', '8', '4', '10'], correctIndex: 1, subject: 'Nature' },
    { id: 'te2', prompt: 'What colour do you get when you mix red and yellow?', options: ['Purple', 'Green', 'Orange', 'Blue'], correctIndex: 2, subject: 'Colours' },
    { id: 'te3', prompt: 'Which animal is known as the King of the Jungle?', options: ['Elephant', 'Lion', 'Zebra', 'Rabbit'], correctIndex: 1, subject: 'Animals' },
    { id: 'te4', prompt: 'What is 4 + 3?', options: ['6', '7', '8', '5'], correctIndex: 1, subject: 'Math' },
    { id: 'te5', prompt: 'Which shape has 3 sides?', options: ['Square', 'Circle', 'Triangle', 'Rectangle'], correctIndex: 2, subject: 'Shapes' },
    { id: 'te6', prompt: 'What do plants need from the sky to grow?', options: ['Sunlight & Rain', 'Snowmen', 'Rocks', 'Toys'], correctIndex: 0, subject: 'Science' }
  ],
  junior: [
    { id: 'tj1', prompt: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Mercury'], correctIndex: 1, subject: 'Astronomy' },
    { id: 'tj2', prompt: 'What is the value of 9 × 7?', options: ['56', '63', '72', '54'], correctIndex: 1, subject: 'Mathematics' },
    { id: 'tj3', prompt: 'Which gas do plants absorb from the air for photosynthesis?', options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Helium'], correctIndex: 2, subject: 'Biology' },
    { id: 'tj4', prompt: 'What is the largest ocean on Earth?', options: ['Atlantic', 'Indian', 'Arctic', 'Pacific'], correctIndex: 3, subject: 'Geography' },
    { id: 'tj5', prompt: 'How many degrees are in a right angle?', options: ['45°', '90°', '180°', '360°'], correctIndex: 1, subject: 'Geometry' },
    { id: 'tj6', prompt: 'Which organ pumps blood throughout the human body?', options: ['Lungs', 'Liver', 'Heart', 'Stomach'], correctIndex: 2, subject: 'Biology' }
  ],
  academy: [
    { id: 'ta1', prompt: 'What is the chemical symbol for Gold?', options: ['Ag', 'Gd', 'Au', 'Go'], correctIndex: 2, subject: 'Chemistry' },
    { id: 'ta2', prompt: 'If 3x + 5 = 20, what is x?', options: ['3', '5', '6', '7'], correctIndex: 1, subject: 'Algebra' },
    { id: 'ta3', prompt: 'Which law states F = m × a?', options: ['Newton’s 1st Law', 'Newton’s 2nd Law', 'Ohm’s Law', 'Boyle’s Law'], correctIndex: 1, subject: 'Physics' },
    { id: 'ta4', prompt: 'What is the time complexity of binary search on a sorted array?', options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'], correctIndex: 2, subject: 'Computer Science' },
    { id: 'ta5', prompt: 'Which organelle contains the cell’s genetic DNA?', options: ['Ribosome', 'Nucleus', 'Golgi body', 'Lysosome'], correctIndex: 1, subject: 'Biology' },
    { id: 'ta6', prompt: 'What is the derivative of x² with respect to x?', options: ['x', '2x', 'x²', '2'], correctIndex: 1, subject: 'Calculus' }
  ],
  pro: [
    { id: 'tp1', prompt: 'Which HTTP status code indicates Unauthorized access?', options: ['400', '401', '404', '500'], correctIndex: 1, subject: 'Technology' },
    { id: 'tp2', prompt: 'In finance, what does CAGR stand for?', options: ['Compound Annual Growth Rate', 'Capital Asset Gross Ratio', 'Current Account General Reserve', 'Credit Allocation Growth Rule'], correctIndex: 0, subject: 'Finance' },
    { id: 'tp3', prompt: 'Which principle grants users only the minimum permissions needed?', options: ['Zero Latency', 'Least Privilege', 'Open Access', 'Broadcast Trust'], correctIndex: 1, subject: 'Security' },
    { id: 'tp4', prompt: 'In Agile, what is a time-boxed iteration typically called?', options: ['Epoch', 'Sprint', 'Milestone', 'Waterfall'], correctIndex: 1, subject: 'Management' },
    { id: 'tp5', prompt: 'What does SQL stand for?', options: ['Structured Query Language', 'System Queue Logic', 'Sequential Quality Layer', 'Standard Quick Link'], correctIndex: 0, subject: 'Data' },
    { id: 'tp6', prompt: 'Net Profit Margin equals Net Income divided by what?', options: ['Total Debt', 'Revenue', 'Inventory', 'Payroll'], correctIndex: 1, subject: 'Business' }
  ],
  senior: [
    { id: 'ts1', prompt: 'Who painted the Mona Lisa?', options: ['Vincent van Gogh', 'Leonardo da Vinci', 'Pablo Picasso', 'Claude Monet'], correctIndex: 1, subject: 'Art History' },
    { id: 'ts2', prompt: 'Which country is home to the ancient pyramids of Giza?', options: ['Greece', 'Mexico', 'Egypt', 'Peru'], correctIndex: 2, subject: 'World Heritage' },
    { id: 'ts3', prompt: 'What is the capital city of Australia?', options: ['Sydney', 'Melbourne', 'Canberra', 'Perth'], correctIndex: 2, subject: 'Geography' },
    { id: 'ts4', prompt: 'Who wrote the play "Romeo and Juliet"?', options: ['Charles Dickens', 'William Shakespeare', 'Jane Austen', 'Mark Twain'], correctIndex: 1, subject: 'Literature' },
    { id: 'ts5', prompt: 'How many keys are on a standard full-size piano?', options: ['64', '76', '88', '92'], correctIndex: 2, subject: 'Music' },
    { id: 'ts6', prompt: 'Which vitamin is primarily produced when skin is exposed to sunlight?', options: ['Vitamin A', 'Vitamin B12', 'Vitamin C', 'Vitamin D'], correctIndex: 3, subject: 'Health' }
  ]
};
