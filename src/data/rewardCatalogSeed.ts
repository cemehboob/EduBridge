export interface RewardCatalogItem {
  id: string;
  categoryKey: 'stars' | 'medals' | 'flowers' | 'gifts' | 'badges';
  categoryLabel: string;
  name: string;
  description: string;
  iconKey: string;
  ageGroups: string[];
  bonusPoints: number;
  isActive: boolean;
  sortOrder: number;
}

export const REWARD_CATEGORY_META: Record<string, { label: string; emoji: string; color: string }> = {
  stars: { label: 'Stars & Achievement Symbols', emoji: '⭐', color: 'amber' },
  medals: { label: 'Medals & Trophies', emoji: '🏆', color: 'indigo' },
  flowers: { label: 'Flowers & Appreciation', emoji: '🌸', color: 'rose' },
  gifts: { label: 'Friendly & Cute Virtual Gifts', emoji: '🎁', color: 'pink' },
  badges: { label: 'Educational & Motivational Badges', emoji: '🎖️', color: 'emerald' }
};

export const REWARD_ICON_EMOJI: Record<string, string> = {
  star: '⭐',
  stars_2: '⭐⭐',
  stars_3: '🌟',
  golden_star: '🌠',
  shining_star: '✨',
  superstar: '💫',
  gold_medal: '🥇',
  silver_medal: '🥈',
  bronze_medal: '🥉',
  excellence_medal: '🏅',
  effort_medal: '🎗️',
  champion_trophy: '🏆',
  outstanding_trophy: '🏆',
  flower: '🌷',
  bouquet: '💐',
  rose: '🌹',
  sunflower: '🌻',
  rainbow_flower: '🌺',
  special_bouquet: '💐',
  teddy: '🧸',
  panda: '🐼',
  smile: '😊',
  heart: '❤️',
  butterfly: '🦋',
  rainbow: '🌈',
  cake: '🎂',
  wand: '🪄',
  crown: '👑',
  rocket: '🚀',
  gift_box: '🎁',
  book: '📚',
  math: '➗',
  science: '🔬',
  creative: '💡',
  solver: '🧩',
  pen: '✍️',
  story: '📖',
  consistency: '📅',
  homework: '📝',
  improved: '📈',
  attendance: '✅',
  attitude: '🌞',
  resilience: '💪',
  super_learner: '🎓'
};

export const APPRECIATION_REASONS = [
  'Excellent academic performance',
  'Significant improvement',
  'Completion of an assessment',
  'Consistent daily practice',
  'Excellent behaviour',
  'Helping others',
  'Creativity and innovation',
  'Exceptional effort',
  'Achieving a personal learning target'
];

export const DEFAULT_EVALUATION_CONFIG = {
  criteria: [
    'Understanding of concepts',
    'Problem-solving ability',
    'Creativity and innovation',
    'Critical thinking',
    'Communication skills',
    'Reading and writing skills',
    'Practical application',
    'Participation and engagement',
    'Independent learning',
    'Consistency and discipline',
    'Completion of assigned tasks',
    'Improvement compared with previous performance'
  ],
  ratingScale: ['Excellent', 'Very Good', 'Good', 'Satisfactory', 'Needs Improvement', 'Not Applicable'],
  gradingBands: [
    { minPct: 90, grade: 'A+', label: 'Outstanding' },
    { minPct: 80, grade: 'A', label: 'Excellent' },
    { minPct: 70, grade: 'B', label: 'Very Good' },
    { minPct: 60, grade: 'C', label: 'Good' },
    { minPct: 50, grade: 'D', label: 'Satisfactory' },
    { minPct: 0, grade: 'E', label: 'Needs Improvement' }
  ],
  motivationalMessages: [
    'I am proud of your hard work!',
    'You are improving every day!',
    'Your dedication makes us proud!',
    'Never stop learning and believing in yourself!',
    'Excellent effort! Keep moving forward!'
  ]
};

export const DEFAULT_EMAIL_TEMPLATES = {
  evaluation_student: {
    subject: 'Evaluation Published: {{ASSESSMENT_TITLE}} ({{SUBJECT_NAME}})',
    body: '<p>Dear <strong>{{STUDENT_NAME}}</strong>,</p><p>Your evaluation for <strong>{{ASSESSMENT_TITLE}}</strong> ({{SUBJECT_NAME}}) was published on {{PUBLICATION_DATE}} by {{TEACHER_NAME}}.</p><p><strong>Score:</strong> {{OBTAINED_MARKS}} / {{TOTAL_MARKS}} ({{PERCENTAGE}}% · Grade {{GRADE}})</p><p><strong>Feedback:</strong> {{FEEDBACK_SUMMARY}}</p><p><strong>Appreciation &amp; Rewards:</strong> {{REWARD_ITEMS}}</p><p><em>{{APPRECIATION_MESSAGE}}</em></p><p><a href="{{APPLICATION_URL}}">Open Full Evaluation &amp; Appreciation Gallery</a></p>'
  },
  evaluation_parent: {
    subject: 'Parent Update: {{STUDENT_NAME}} Evaluation Published ({{ASSESSMENT_TITLE}})',
    body: '<p>Dear <strong>{{PARENT_NAME}}</strong>,</p><p>{{TEACHER_NAME}} published an evaluation for <strong>{{STUDENT_NAME}}</strong> on {{PUBLICATION_DATE}} for <strong>{{ASSESSMENT_TITLE}}</strong> ({{SUBJECT_NAME}}).</p><p><strong>Score:</strong> {{OBTAINED_MARKS}} / {{TOTAL_MARKS}} ({{PERCENTAGE}}% · Grade {{GRADE}})</p><p><strong>Summary:</strong> {{FEEDBACK_SUMMARY}}</p><p><strong>Rewards Awarded:</strong> {{REWARD_ITEMS}}</p><p><a href="{{APPLICATION_URL}}">View in Parent Portal</a></p>'
  },
  achievement_appreciation: {
    subject: 'Congratulations {{STUDENT_NAME}}! New Achievement & Appreciation',
    body: '<p>Dear <strong>{{STUDENT_NAME}}</strong>,</p><p>{{TEACHER_NAME}} awarded you: <strong>{{REWARD_ITEMS}}</strong></p><p><em>{{APPRECIATION_MESSAGE}}</em></p><p><a href="{{APPLICATION_URL}}">View My Achievements &amp; Appreciation</a></p>'
  },
  surprise_gift: {
    subject: 'Surprise Appreciation Gift for {{STUDENT_NAME}}!',
    body: '<p>Dear <strong>{{STUDENT_NAME}}</strong>,</p><p>{{TEACHER_NAME}} sent you a surprise appreciation gift: <strong>{{REWARD_ITEMS}}</strong></p><p><em>{{APPRECIATION_MESSAGE}}</em></p><p><a href="{{APPLICATION_URL}}">Open My Appreciation Gallery</a></p>'
  }
};

export const SEED_REWARD_CATALOG: RewardCatalogItem[] = [
  // A. Stars and Achievement Symbols
  { id: 'rw_star_1', categoryKey: 'stars', categoryLabel: 'Stars & Achievement Symbols', name: 'Single Star', description: 'Great start and positive effort!', iconKey: 'star', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 5, isActive: true, sortOrder: 1 },
  { id: 'rw_star_2', categoryKey: 'stars', categoryLabel: 'Stars & Achievement Symbols', name: 'Two Stars', description: 'Consistent progress and good focus!', iconKey: 'stars_2', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 10, isActive: true, sortOrder: 2 },
  { id: 'rw_star_3', categoryKey: 'stars', categoryLabel: 'Stars & Achievement Symbols', name: 'Three Stars', description: 'Outstanding dedication across tasks!', iconKey: 'stars_3', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 3 },
  { id: 'rw_star_gold', categoryKey: 'stars', categoryLabel: 'Stars & Achievement Symbols', name: 'Golden Star', description: 'Shining bright with accuracy and care!', iconKey: 'golden_star', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 20, isActive: true, sortOrder: 4 },
  { id: 'rw_star_shine', categoryKey: 'stars', categoryLabel: 'Stars & Achievement Symbols', name: 'Shining Star', description: 'Illuminating your learning journey!', iconKey: 'shining_star', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 20, isActive: true, sortOrder: 5 },
  { id: 'rw_star_super', categoryKey: 'stars', categoryLabel: 'Stars & Achievement Symbols', name: 'Superstar', description: 'Exceptional effort and achievement!', iconKey: 'superstar', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 30, isActive: true, sortOrder: 6 },

  // B. Medals and Trophies
  { id: 'rw_medal_gold', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Gold Medal', description: 'Top-tier mastery and excellence!', iconKey: 'gold_medal', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 30, isActive: true, sortOrder: 10 },
  { id: 'rw_medal_silver', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Silver Medal', description: 'Strong achievement and perseverance!', iconKey: 'silver_medal', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 20, isActive: true, sortOrder: 11 },
  { id: 'rw_medal_bronze', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Bronze Medal', description: 'Solid accomplishment and steady growth!', iconKey: 'bronze_medal', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 12 },
  { id: 'rw_medal_excel', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Excellence Medal', description: 'Recognized for quality and precision!', iconKey: 'excellence_medal', ageGroups: ['primary', 'middle', 'high_school', 'adult'], bonusPoints: 25, isActive: true, sortOrder: 13 },
  { id: 'rw_medal_effort', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Best Effort Medal', description: 'Honouring hard work and determination!', iconKey: 'effort_medal', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 25, isActive: true, sortOrder: 14 },
  { id: 'rw_trophy_champ', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Learning Champion Trophy', description: 'Champion of curiosity and growth!', iconKey: 'champion_trophy', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 40, isActive: true, sortOrder: 15 },
  { id: 'rw_trophy_out', categoryKey: 'medals', categoryLabel: 'Medals & Trophies', name: 'Outstanding Achievement Trophy', description: 'Remarkable milestone achievement!', iconKey: 'outstanding_trophy', ageGroups: ['primary', 'middle', 'high_school', 'adult'], bonusPoints: 50, isActive: true, sortOrder: 16 },

  // C. Flowers and Appreciation
  { id: 'rw_flw_single', categoryKey: 'flowers', categoryLabel: 'Flowers & Appreciation', name: 'Single Flower', description: 'A warm thank-you for your effort!', iconKey: 'flower', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 5, isActive: true, sortOrder: 20 },
  { id: 'rw_flw_bouquet', categoryKey: 'flowers', categoryLabel: 'Flowers & Appreciation', name: 'Beautiful Bouquet', description: 'Celebrating your wonderful progress!', iconKey: 'bouquet', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school'], bonusPoints: 15, isActive: true, sortOrder: 21 },
  { id: 'rw_flw_rose', categoryKey: 'flowers', categoryLabel: 'Flowers & Appreciation', name: 'Rose', description: 'Appreciating your kindness and care!', iconKey: 'rose', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school'], bonusPoints: 10, isActive: true, sortOrder: 22 },
  { id: 'rw_flw_sun', categoryKey: 'flowers', categoryLabel: 'Flowers & Appreciation', name: 'Sunflower', description: 'Bright positivity every single day!', iconKey: 'sunflower', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 10, isActive: true, sortOrder: 23 },
  { id: 'rw_flw_rainbow', categoryKey: 'flowers', categoryLabel: 'Flowers & Appreciation', name: 'Rainbow Flower', description: 'Creative and colourful thinking!', iconKey: 'rainbow_flower', ageGroups: ['early_childhood', 'primary'], bonusPoints: 15, isActive: true, sortOrder: 24 },
  { id: 'rw_flw_special', categoryKey: 'flowers', categoryLabel: 'Flowers & Appreciation', name: 'Special Appreciation Bouquet', description: 'Heartfelt appreciation for your dedication!', iconKey: 'special_bouquet', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 20, isActive: true, sortOrder: 25 },

  // D. Friendly and Cute Virtual Gifts
  { id: 'rw_gift_teddy', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Teddy Bear', description: 'A cheerful study buddy!', iconKey: 'teddy', ageGroups: ['early_childhood', 'primary'], bonusPoints: 10, isActive: true, sortOrder: 30 },
  { id: 'rw_gift_panda', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Cute Panda', description: 'Calm and focused learning!', iconKey: 'panda', ageGroups: ['early_childhood', 'primary'], bonusPoints: 10, isActive: true, sortOrder: 31 },
  { id: 'rw_gift_smile', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Smiling Emoji', description: 'Keep smiling and learning!', iconKey: 'smile', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 5, isActive: true, sortOrder: 32 },
  { id: 'rw_gift_heart', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Heart', description: 'Warm encouragement and support!', iconKey: 'heart', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 10, isActive: true, sortOrder: 33 },
  { id: 'rw_gift_butterfly', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Butterfly', description: 'Transforming effort into growth!', iconKey: 'butterfly', ageGroups: ['early_childhood', 'primary'], bonusPoints: 10, isActive: true, sortOrder: 34 },
  { id: 'rw_gift_rainbow', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Rainbow', description: 'Bright progress after every challenge!', iconKey: 'rainbow', ageGroups: ['early_childhood', 'primary'], bonusPoints: 10, isActive: true, sortOrder: 35 },
  { id: 'rw_gift_cake', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Birthday Cake', description: 'A sweet celebration of your milestone!', iconKey: 'cake', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 15, isActive: true, sortOrder: 36 },
  { id: 'rw_gift_wand', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Magic Wand', description: 'Turning curiosity into discovery!', iconKey: 'wand', ageGroups: ['early_childhood', 'primary'], bonusPoints: 10, isActive: true, sortOrder: 37 },
  { id: 'rw_gift_crown', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Crown', description: 'Royalty of hard work and focus!', iconKey: 'crown', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 20, isActive: true, sortOrder: 38 },
  { id: 'rw_gift_rocket', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Rocket', description: 'Launching to the next level!', iconKey: 'rocket', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school'], bonusPoints: 15, isActive: true, sortOrder: 39 },
  { id: 'rw_gift_box', categoryKey: 'gifts', categoryLabel: 'Friendly & Cute Virtual Gifts', name: 'Gift Box', description: 'A special surprise appreciation gift!', iconKey: 'gift_box', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school'], bonusPoints: 15, isActive: true, sortOrder: 40 },

  // E. Educational and Motivational Badges
  { id: 'rw_bdg_reading', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Reading Champion', description: 'Dedicated reading & comprehension!', iconKey: 'book', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 50 },
  { id: 'rw_bdg_math', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Mathematics Star', description: 'Strong mathematical reasoning!', iconKey: 'math', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 51 },
  { id: 'rw_bdg_science', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Science Explorer', description: 'Curious scientific inquiry!', iconKey: 'science', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 52 },
  { id: 'rw_bdg_creative', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Creative Thinker', description: 'Original and imaginative ideas!', iconKey: 'creative', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 53 },
  { id: 'rw_bdg_solver', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Problem Solver', description: 'Analytical thinking under challenge!', iconKey: 'solver', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 20, isActive: true, sortOrder: 54 },
  { id: 'rw_bdg_handwriting', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Excellent Handwriting', description: 'Neat, legible, careful presentation!', iconKey: 'pen', ageGroups: ['early_childhood', 'primary', 'middle'], bonusPoints: 15, isActive: true, sortOrder: 55 },
  { id: 'rw_bdg_writer', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Best Story Writer', description: 'Expressive storytelling & structure!', iconKey: 'story', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school'], bonusPoints: 20, isActive: true, sortOrder: 56 },
  { id: 'rw_bdg_consistency', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Consistency Champion', description: 'Steady daily learning habits!', iconKey: 'consistency', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 20, isActive: true, sortOrder: 57 },
  { id: 'rw_bdg_homework', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Homework Hero', description: 'On-time and thorough task completion!', iconKey: 'homework', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school'], bonusPoints: 15, isActive: true, sortOrder: 58 },
  { id: 'rw_bdg_improved', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Most Improved Student', description: 'Remarkable growth from previous attempts!', iconKey: 'improved', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 25, isActive: true, sortOrder: 59 },
  { id: 'rw_bdg_attendance', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Excellent Attendance', description: 'Reliable presence and engagement!', iconKey: 'attendance', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 60 },
  { id: 'rw_bdg_attitude', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Positive Attitude', description: 'Respectful, cheerful, and encouraging!', iconKey: 'attitude', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 15, isActive: true, sortOrder: 61 },
  { id: 'rw_bdg_nevergiveup', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Never Give Up', description: 'Resilience and determination!', iconKey: 'resilience', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 25, isActive: true, sortOrder: 62 },
  { id: 'rw_bdg_superlearner', categoryKey: 'badges', categoryLabel: 'Educational & Motivational Badges', name: 'Super Learner', description: 'All-around curiosity and excellence!', iconKey: 'super_learner', ageGroups: ['early_childhood', 'primary', 'middle', 'high_school', 'adult'], bonusPoints: 30, isActive: true, sortOrder: 63 }
];

export function computeGradeFromPercentage(
  pct: number,
  bands = DEFAULT_EVALUATION_CONFIG.gradingBands
): { grade: string; label: string } {
  const sorted = [...bands].sort((a, b) => b.minPct - a.minPct);
  const found = sorted.find((b) => pct >= b.minPct) || sorted[sorted.length - 1];
  return { grade: found?.grade || 'C', label: found?.label || 'Good' };
}
