import { EarlyYearsActivity, EarlyYearsCategoryId } from '../types/earlyYears';

export interface EarlyYearsCategoryMeta {
  id: EarlyYearsCategoryId;
  title: string;
  shortTitle: string;
  emoji: string;
  gradient: string;
  border: string;
  audioIntro: string;
  whatItDevelops: string;
  offlineSuggestion: string;
}

export const EARLY_YEARS_CATEGORIES: EarlyYearsCategoryMeta[] = [
  {
    id: 'match_learn',
    title: 'Match & Learn',
    shortTitle: 'Match',
    emoji: '🧩',
    gradient: 'from-amber-400 to-orange-500',
    border: 'border-amber-300',
    audioIntro: 'Let us play Match and Learn! Tap two pictures that go together.',
    whatItDevelops: 'Visual recognition, attention to detail, and early categorization.',
    offlineSuggestion: 'Match pairs of socks or spoons together while tidying up at home.'
  },
  {
    id: 'number_fun',
    title: 'Number Fun',
    shortTitle: 'Numbers',
    emoji: '🔢',
    gradient: 'from-sky-400 to-blue-500',
    border: 'border-sky-300',
    audioIntro: 'Welcome to Number Fun! Let us count together.',
    whatItDevelops: 'One-to-one counting, number recognition, and early quantity awareness.',
    offlineSuggestion: 'Count 3 to 5 apples, blocks, or steps as you walk up the stairs together.'
  },
  {
    id: 'colours_shapes',
    title: 'Colours & Shapes',
    shortTitle: 'Colours',
    emoji: '🎨',
    gradient: 'from-pink-400 to-rose-500',
    border: 'border-pink-300',
    audioIntro: 'Let us explore bright Colours and Shapes!',
    whatItDevelops: 'Colour discrimination, geometric shape awareness, and visual sorting.',
    offlineSuggestion: 'Go on a colour hunt in your room or garden to find something red, blue, or round.'
  },
  {
    id: 'animal_explorer',
    title: 'Animal Explorer',
    shortTitle: 'Animals',
    emoji: '🦁',
    gradient: 'from-emerald-400 to-green-500',
    border: 'border-emerald-300',
    audioIntro: 'Hello little explorer! Let us meet friendly animals.',
    whatItDevelops: 'Auditory discrimination, vocabulary building, and curiosity about living things.',
    offlineSuggestion: 'Take turns making animal sounds and guessing which animal it is.'
  },
  {
    id: 'feelings_emotions',
    title: 'Feelings & Emotions',
    shortTitle: 'Feelings',
    emoji: '😊',
    gradient: 'from-yellow-400 to-amber-500',
    border: 'border-yellow-300',
    audioIntro: 'Let us learn about friendly Feelings and Emotions!',
    whatItDevelops: 'Emotional vocabulary, empathy, and recognizing facial expressions.',
    offlineSuggestion: 'Make happy, surprised, or sleepy faces in a mirror together and talk about them.'
  },
  {
    id: 'memory_games',
    title: 'Memory Games',
    shortTitle: 'Memory',
    emoji: '🃏',
    gradient: 'from-violet-400 to-purple-500',
    border: 'border-violet-300',
    audioIntro: 'Time for Memory Games! Can you find the matching pairs?',
    whatItDevelops: 'Working memory, spatial recall, and calm concentration without time pressure.',
    offlineSuggestion: 'Place 3 toys on a tray, cover one with a cloth, and ask which toy is hiding.'
  },
  {
    id: 'sounds_words',
    title: 'Sounds & Words',
    shortTitle: 'Words',
    emoji: '🔊',
    gradient: 'from-cyan-400 to-teal-500',
    border: 'border-cyan-300',
    audioIntro: 'Listen closely! Let us play Sounds and Words.',
    whatItDevelops: 'Listening comprehension, phonemic awareness, and everyday vocabulary.',
    offlineSuggestion: 'Point to everyday objects at home and say their beginning sound together.'
  },
  {
    id: 'patterns_logic',
    title: 'Patterns & Logic',
    shortTitle: 'Patterns',
    emoji: '🔷',
    gradient: 'from-indigo-400 to-blue-600',
    border: 'border-indigo-300',
    audioIntro: 'Let us look for patterns and see what comes next!',
    whatItDevelops: 'Sequential reasoning, pattern prediction, and early logical thinking.',
    offlineSuggestion: 'Line up spoons and forks in an alternating pattern and let your child place the next one.'
  },
  {
    id: 'story_time',
    title: 'Story Time',
    shortTitle: 'Stories',
    emoji: '📖',
    gradient: 'from-fuchsia-400 to-pink-500',
    border: 'border-fuchsia-300',
    audioIntro: 'Snuggle up for Story Time! Tap to listen to a gentle story.',
    whatItDevelops: 'Listening attention, narrative understanding, kindness, and curiosity.',
    offlineSuggestion: 'Read a picture book together and ask what the friendly character might do next.'
  },
  {
    id: 'nature_explorer',
    title: 'Nature Explorer',
    shortTitle: 'Nature',
    emoji: '🌻',
    gradient: 'from-lime-400 to-emerald-500',
    border: 'border-lime-300',
    audioIntro: 'Let us step outside and explore Nature!',
    whatItDevelops: 'Environmental awareness, observation of weather, plants, sun, moon, and stars.',
    offlineSuggestion: 'Look at the sky together to spot clouds, sunshine, or the moon before bedtime.'
  }
];

export const SEED_EARLY_YEARS_ACTIVITIES: EarlyYearsActivity[] = [
  // 1. Match & Learn
  {
    id: 'ey_match_a1',
    category: 'match_learn',
    title: 'Find the Same Picture',
    description: 'Tap the picture that matches the big fruit or toy.',
    learningObjective: 'Practice visual matching with familiar everyday objects.',
    level: 'level_a',
    minAge: 3,
    maxAge: 5,
    difficulty: 1,
    instructionsAudioText: 'Can you find the same picture? Tap the matching one!',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 1,
    rounds: [
      {
        id: 'r1',
        prompt: 'Can you find the same Apple?',
        audioPrompt: 'Can you find the same apple?',
        hint: 'Look for the shiny red apple!',
        praise: 'Great matching! You found the red apple!',
        visualDisplay: '🍎',
        interactionType: 'tap_choice',
        options: [
          { id: 'o1', label: 'Apple', emoji: '🍎', isCorrect: true, audioText: 'Apple' },
          { id: 'o2', label: 'Banana', emoji: '🍌', isCorrect: false, audioText: 'Banana' },
          { id: 'o3', label: 'Ball', emoji: '⚽', isCorrect: false, audioText: 'Ball' }
        ]
      },
      {
        id: 'r2',
        prompt: 'Can you find the same Teddy Bear?',
        audioPrompt: 'Can you find the same teddy bear?',
        hint: 'Look for the cute brown teddy bear!',
        praise: 'Well done! You found the teddy bear!',
        visualDisplay: '🧸',
        interactionType: 'tap_choice',
        options: [
          { id: 'o1', label: 'Car', emoji: '🚗', isCorrect: false, audioText: 'Car' },
          { id: 'o2', label: 'Teddy Bear', emoji: '🧸', isCorrect: true, audioText: 'Teddy bear' },
          { id: 'o3', label: 'Star', emoji: '⭐', isCorrect: false, audioText: 'Star' }
        ]
      }
    ]
  },
  {
    id: 'ey_match_b1',
    category: 'match_learn',
    title: 'Match Pairs & Outlines',
    description: 'Connect matching objects and animal friends.',
    learningObjective: 'Strengthen visual discrimination by pairing related items.',
    level: 'level_b',
    minAge: 4,
    maxAge: 6,
    difficulty: 2,
    instructionsAudioText: 'Tap one picture on the left and its match on the right!',
    rewardStars: 3,
    rewardXp: 15,
    isPublished: true,
    isActive: true,
    sortOrder: 2,
    rounds: [
      {
        id: 'r1',
        prompt: 'Match each picture with its twin!',
        audioPrompt: 'Match each picture with its twin!',
        hint: 'Tap two pictures that look the same.',
        praise: 'Wonderful matching!',
        interactionType: 'pair_match',
        options: [
          { id: 'l1', label: 'Butterfly', emoji: '🦋', matchKey: 'butterfly' },
          { id: 'l2', label: 'Rocket', emoji: '🚀', matchKey: 'rocket' },
          { id: 'l3', label: 'Strawberry', emoji: '🍓', matchKey: 'strawberry' },
          { id: 'r1m', label: 'Rocket', emoji: '🚀', matchKey: 'rocket' },
          { id: 'r2m', label: 'Strawberry', emoji: '🍓', matchKey: 'strawberry' },
          { id: 'r3m', label: 'Butterfly', emoji: '🦋', matchKey: 'butterfly' }
        ]
      }
    ]
  },

  // 2. Number Fun
  {
    id: 'ey_num_a1',
    category: 'number_fun',
    title: 'Count the Apples',
    description: 'Count the yummy apples and tap the right number.',
    learningObjective: 'Develop one-to-one counting from 1 to 5.',
    level: 'level_a',
    minAge: 3,
    maxAge: 5,
    difficulty: 1,
    instructionsAudioText: 'Let us count together! How many can you see?',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 3,
    rounds: [
      {
        id: 'r1',
        prompt: 'How many apples can you see?',
        audioPrompt: 'How many apples can you see? Count them with me: one, two, three!',
        hint: 'Count slowly: 1, 2, 3.',
        praise: 'You counted 3 apples! Fantastic!',
        visualCount: 3,
        visualEmoji: '🍎',
        interactionType: 'tap_choice',
        options: [
          { id: 'n1', label: '2', emoji: '2️⃣', isCorrect: false, audioText: 'Two' },
          { id: 'n2', label: '3', emoji: '3️⃣', isCorrect: true, audioText: 'Three' },
          { id: 'n3', label: '4', emoji: '4️⃣', isCorrect: false, audioText: 'Four' }
        ]
      },
      {
        id: 'r2',
        prompt: 'How many ducks are swimming?',
        audioPrompt: 'How many ducks are swimming?',
        hint: 'Touch each duck as you count!',
        praise: 'Quack quack! 2 happy ducks!',
        visualCount: 2,
        visualEmoji: '🦆',
        interactionType: 'tap_choice',
        options: [
          { id: 'n1', label: '1', emoji: '1️⃣', isCorrect: false, audioText: 'One' },
          { id: 'n2', label: '2', emoji: '2️⃣', isCorrect: true, audioText: 'Two' },
          { id: 'n3', label: '5', emoji: '5️⃣', isCorrect: false, audioText: 'Five' }
        ]
      }
    ]
  },
  {
    id: 'ey_num_b1',
    category: 'number_fun',
    title: 'Picture Adding & More or Fewer',
    description: 'Add picture groups together and spot missing numbers.',
    learningObjective: 'Introduce early addition with pictures and number sequences.',
    level: 'level_b',
    minAge: 4,
    maxAge: 6,
    difficulty: 2,
    instructionsAudioText: 'Count the pictures together to find the total!',
    rewardStars: 3,
    rewardXp: 15,
    isPublished: true,
    isActive: true,
    sortOrder: 4,
    rounds: [
      {
        id: 'r1',
        prompt: '2 stars ⭐ ⭐ and 2 more stars ⭐ ⭐ make how many?',
        audioPrompt: 'Two stars and two more stars make how many stars altogether?',
        hint: 'Count all four stars together!',
        praise: 'Super! Two plus two makes four!',
        visualCount: 4,
        visualEmoji: '⭐',
        interactionType: 'tap_choice',
        options: [
          { id: 'n1', label: '3', emoji: '3️⃣', isCorrect: false, audioText: 'Three' },
          { id: 'n2', label: '4', emoji: '4️⃣', isCorrect: true, audioText: 'Four' },
          { id: 'n3', label: '5', emoji: '5️⃣', isCorrect: false, audioText: 'Five' }
        ]
      },
      {
        id: 'r2',
        prompt: 'Which number is missing? 1, 2, ?, 4',
        audioPrompt: 'Which number is missing? One, two, hmm, four!',
        hint: 'What comes right after two?',
        praise: 'Yes! One, two, three, four!',
        interactionType: 'tap_choice',
        options: [
          { id: 'n1', label: '3', emoji: '3️⃣', isCorrect: true, audioText: 'Three' },
          { id: 'n2', label: '5', emoji: '5️⃣', isCorrect: false, audioText: 'Five' },
          { id: 'n3', label: '1', emoji: '1️⃣', isCorrect: false, audioText: 'One' }
        ]
      }
    ]
  },

  // 3. Colours & Shapes
  {
    id: 'ey_col_a1',
    category: 'colours_shapes',
    title: 'Bright Colours & Shapes',
    description: 'Tap the matching colour or shape.',
    learningObjective: 'Recognize primary colours and basic geometric shapes.',
    level: 'level_a',
    minAge: 3,
    maxAge: 5,
    difficulty: 1,
    instructionsAudioText: 'Let us find bright colours and fun shapes!',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 5,
    rounds: [
      {
        id: 'r1',
        prompt: 'Tap the RED circle!',
        audioPrompt: 'Can you tap the red circle?',
        hint: 'Red is the colour of a strawberry!',
        praise: 'Yay! You found the red circle!',
        interactionType: 'tap_choice',
        options: [
          { id: 'c1', label: 'Red Circle', emoji: '🔴', colorHex: '#ef4444', isCorrect: true, audioText: 'Red circle' },
          { id: 'c2', label: 'Blue Circle', emoji: '🔵', colorHex: '#3b82f6', isCorrect: false, audioText: 'Blue circle' },
          { id: 'c3', label: 'Yellow Star', emoji: '⭐', colorHex: '#eab308', isCorrect: false, audioText: 'Yellow star' }
        ]
      },
      {
        id: 'r2',
        prompt: 'Which shape looks like a pizza slice (Triangle)?',
        audioPrompt: 'Which shape is a triangle with three sides?',
        hint: 'Look for the pointy triangle!',
        praise: 'Great job! That is a triangle!',
        interactionType: 'tap_choice',
        options: [
          { id: 's1', label: 'Square', emoji: '🟦', isCorrect: false, audioText: 'Square' },
          { id: 's2', label: 'Triangle', emoji: '🔺', isCorrect: true, audioText: 'Triangle' },
          { id: 's3', label: 'Circle', emoji: '🟢', isCorrect: false, audioText: 'Circle' }
        ]
      }
    ]
  },

  // 4. Animal Explorer
  {
    id: 'ey_ani_a1',
    category: 'animal_explorer',
    title: 'Meet Friendly Animals',
    description: 'Find the animal and listen to its friendly sound!',
    learningObjective: 'Identify common animals, their sounds, and fun facts.',
    level: 'level_a',
    minAge: 3,
    maxAge: 6,
    difficulty: 1,
    instructionsAudioText: 'Where is the friendly animal? Tap to hear its sound!',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 6,
    rounds: [
      {
        id: 'r1',
        prompt: 'Where is the Lion?',
        audioPrompt: 'Where is the lion? Tap the lion!',
        hint: 'The lion has a big fluffy mane!',
        praise: 'Roar! You found the lion! Lions live in sunny grasslands.',
        interactionType: 'tap_choice',
        options: [
          { id: 'a1', label: 'Lion', emoji: '🦁', isCorrect: true, soundCue: 'roar', fact: 'Lions live in sunny grasslands!', audioText: 'Lion! Roar!' },
          { id: 'a2', label: 'Frog', emoji: '🐸', isCorrect: false, soundCue: 'ribbit', audioText: 'Frog' },
          { id: 'a3', label: 'Duck', emoji: '🦆', isCorrect: false, soundCue: 'quack', audioText: 'Duck' }
        ]
      },
      {
        id: 'r2',
        prompt: 'Which animal lives in the ocean and swims?',
        audioPrompt: 'Which animal lives in the ocean and loves to swim?',
        hint: 'Look for the friendly whale in the blue water!',
        praise: 'Splash! The gentle whale swims in the deep ocean!',
        interactionType: 'tap_choice',
        options: [
          { id: 'a1', label: 'Elephant', emoji: '🐘', isCorrect: false, audioText: 'Elephant' },
          { id: 'a2', label: 'Whale', emoji: '🐋', isCorrect: true, fact: 'Whales are gentle ocean swimmers!', audioText: 'Whale! Splash!' },
          { id: 'a3', label: 'Chicken', emoji: '🐔', isCorrect: false, audioText: 'Chicken' }
        ]
      }
    ]
  },

  // 5. Feelings & Emotions
  {
    id: 'ey_emo_a1',
    category: 'feelings_emotions',
    title: 'How Are They Feeling?',
    description: 'Recognize happy, sad, surprised, and calm faces.',
    learningObjective: 'Build emotional vocabulary and empathy without judgment.',
    level: 'level_a',
    minAge: 3,
    maxAge: 6,
    difficulty: 1,
    instructionsAudioText: 'Let us look at the friendly face. How is this character feeling?',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 7,
    rounds: [
      {
        id: 'r1',
        prompt: 'How is this character feeling?',
        audioPrompt: 'How is this character feeling? Look at the big smile!',
        hint: 'A big smile shows a happy feeling!',
        praise: 'Yes! Happy! It feels nice to smile and play!',
        visualDisplay: '😄',
        interactionType: 'tap_choice',
        options: [
          { id: 'e1', label: 'Happy', emoji: '😄', isCorrect: true, audioText: 'Happy' },
          { id: 'e2', label: 'Sad', emoji: '😢', isCorrect: false, audioText: 'Sad' },
          { id: 'e3', label: 'Surprised', emoji: '😮', isCorrect: false, audioText: 'Surprised' }
        ]
      },
      {
        id: 'r2',
        prompt: 'When a toy falls down, someone might feel...',
        audioPrompt: 'When a favourite toy falls down, someone might feel sad. Can you tap the sad face?',
        hint: 'When we feel sad, a hug or deep breath helps!',
        praise: 'Good noticing! Everyone feels sad sometimes, and kind words help.',
        visualDisplay: '😢',
        interactionType: 'tap_choice',
        options: [
          { id: 'e1', label: 'Surprised', emoji: '😮', isCorrect: false, audioText: 'Surprised' },
          { id: 'e2', label: 'Sad', emoji: '😢', isCorrect: true, audioText: 'Sad' },
          { id: 'e3', label: 'Sleepy', emoji: '😴', isCorrect: false, audioText: 'Sleepy' }
        ]
      }
    ]
  },

  // 6. Memory Games
  {
    id: 'ey_mem_a1',
    category: 'memory_games',
    title: 'Flip & Find Pairs',
    description: 'Tap cards to turn them over and find matching twins!',
    learningObjective: 'Practice gentle working memory with zero timer pressure.',
    level: 'level_a',
    minAge: 3,
    maxAge: 6,
    difficulty: 1,
    instructionsAudioText: 'Tap two cards to see if they match! Take your time.',
    rewardStars: 3,
    rewardXp: 15,
    isPublished: true,
    isActive: true,
    sortOrder: 8,
    rounds: [
      {
        id: 'r1',
        prompt: 'Find all 3 matching pairs!',
        audioPrompt: 'Tap two cards to turn them over and find the matching pairs!',
        hint: 'Remember where you saw each cute picture!',
        praise: 'Amazing memory! You found every pair!',
        interactionType: 'memory_flip',
        options: [
          { id: 'm1', label: 'Cat', emoji: '🐱', matchKey: 'cat' },
          { id: 'm2', label: 'Cat', emoji: '🐱', matchKey: 'cat' },
          { id: 'm3', label: 'Sun', emoji: '☀️', matchKey: 'sun' },
          { id: 'm4', label: 'Sun', emoji: '☀️', matchKey: 'sun' },
          { id: 'm5', label: 'Flower', emoji: '🌸', matchKey: 'flower' },
          { id: 'm6', label: 'Flower', emoji: '🌸', matchKey: 'flower' }
        ]
      }
    ]
  },

  // 7. Sounds & Words
  {
    id: 'ey_snd_a1',
    category: 'sounds_words',
    title: 'Listen & Tap the Word',
    description: 'Listen to the spoken word and tap the matching picture.',
    learningObjective: 'Connect spoken words and beginning sounds to familiar pictures.',
    level: 'level_a',
    minAge: 3,
    maxAge: 6,
    difficulty: 1,
    instructionsAudioText: 'Listen to the word and tap the picture you hear!',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 9,
    rounds: [
      {
        id: 'r1',
        prompt: 'Tap the picture for "BALL"',
        audioPrompt: 'Buh, buh, Ball! Tap the ball!',
        hint: 'A round ball bounces high!',
        praise: 'Buh is for Ball! Great listening!',
        interactionType: 'tap_choice',
        options: [
          { id: 'w1', label: 'Ball', emoji: '⚽', isCorrect: true, audioText: 'Ball' },
          { id: 'w2', label: 'Book', emoji: '📘', isCorrect: false, audioText: 'Book' },
          { id: 'w3', label: 'Hat', emoji: '👒', isCorrect: false, audioText: 'Hat' }
        ]
      },
      {
        id: 'r2',
        prompt: 'Tap the picture that starts with "S" (Sun)',
        audioPrompt: 'Sss, sss, Sun! Tap the bright yellow sun!',
        hint: 'The sun shines in the daytime sky!',
        praise: 'Sss is for Sun! Wonderful!',
        interactionType: 'tap_choice',
        options: [
          { id: 'w1', label: 'Moon', emoji: '🌙', isCorrect: false, audioText: 'Moon' },
          { id: 'w2', label: 'Sun', emoji: '☀️', isCorrect: true, audioText: 'Sun' },
          { id: 'w3', label: 'Tree', emoji: '🌳', isCorrect: false, audioText: 'Tree' }
        ]
      }
    ]
  },

  // 8. Patterns & Logic
  {
    id: 'ey_pat_b1',
    category: 'patterns_logic',
    title: 'What Comes Next?',
    description: 'Look at the pattern and tap the picture that comes next.',
    learningObjective: 'Develop sequential pattern recognition and early logic.',
    level: 'level_b',
    minAge: 3,
    maxAge: 6,
    difficulty: 2,
    instructionsAudioText: 'Look at the pattern! What comes next?',
    rewardStars: 3,
    rewardXp: 15,
    isPublished: true,
    isActive: true,
    sortOrder: 10,
    rounds: [
      {
        id: 'r1',
        prompt: 'What comes next in the pattern?',
        audioPrompt: 'Red apple, yellow banana, red apple, yellow banana... what comes next?',
        hint: 'Apple, banana, apple, banana... now it is apple time!',
        praise: 'Clever! Red apple comes next!',
        interactionType: 'sequence_complete',
        sequencePreview: [
          { label: 'Apple', emoji: '🍎' },
          { label: 'Banana', emoji: '🍌' },
          { label: 'Apple', emoji: '🍎' },
          { label: 'Banana', emoji: '🍌' }
        ],
        options: [
          { id: 'p1', label: 'Apple', emoji: '🍎', isCorrect: true, audioText: 'Apple' },
          { id: 'p2', label: 'Banana', emoji: '🍌', isCorrect: false, audioText: 'Banana' },
          { id: 'p3', label: 'Grapes', emoji: '🍇', isCorrect: false, audioText: 'Grapes' }
        ]
      },
      {
        id: 'r2',
        prompt: 'Which one does NOT belong with the fruits?',
        audioPrompt: 'Look at the pictures. Which one is NOT a fruit?',
        hint: 'One of these is a toy car, not a yummy fruit!',
        praise: 'Great thinking! A car is not a fruit!',
        interactionType: 'tap_choice',
        options: [
          { id: 'p1', label: 'Orange', emoji: '🍊', isCorrect: false, audioText: 'Orange' },
          { id: 'p2', label: 'Car', emoji: '🚗', isCorrect: true, audioText: 'Car' },
          { id: 'p3', label: 'Pear', emoji: '🍐', isCorrect: false, audioText: 'Pear' }
        ]
      }
    ]
  },

  // 9. Story Time
  {
    id: 'ey_str_a1',
    category: 'story_time',
    title: 'Pip the Owl Shares Berry Pie',
    description: 'Listen to a gentle 3-page story about kindness and sharing.',
    learningObjective: 'Practice listening to short stories and answering a friendly question.',
    level: 'level_a',
    minAge: 3,
    maxAge: 6,
    difficulty: 1,
    instructionsAudioText: 'Let us read a short story together! Tap Next to turn the page.',
    rewardStars: 3,
    rewardXp: 15,
    isPublished: true,
    isActive: true,
    sortOrder: 11,
    rounds: [
      {
        id: 'r1',
        prompt: 'Read & Listen to the Story',
        audioPrompt: 'Pip the little owl baked a warm berry pie.',
        hint: 'Tap the speaker button anytime to hear the page again!',
        praise: 'What a lovely story!',
        interactionType: 'story_pages',
        options: [],
        storyPages: [
          {
            title: 'Page 1: A Sunny Morning',
            text: 'Pip the friendly owl picked sweet blue berries in the garden.',
            emoji: '🦉🫐',
            audioText: 'Pip the friendly owl picked sweet blue berries in the garden.'
          },
          {
            title: 'Page 2: Baking Together',
            text: 'Pip and Little Bunny stirred the bowl and baked a warm berry pie.',
            emoji: '🐰🥧',
            audioText: 'Pip and Little Bunny stirred the bowl and baked a warm berry pie.'
          },
          {
            title: 'Page 3: Sharing is Joy',
            text: 'Sharing the yummy pie with friends made everyone smile!',
            emoji: '🦉🐰🐻💛',
            audioText: 'Sharing the yummy pie with friends made everyone smile!'
          }
        ]
      },
      {
        id: 'r2',
        prompt: 'What did Pip and Little Bunny share?',
        audioPrompt: 'What yummy treat did Pip and Little Bunny share together?',
        hint: 'Remember Page 2! They baked something sweet.',
        praise: 'Yes! They shared a warm berry pie!',
        interactionType: 'tap_choice',
        options: [
          { id: 's1', label: 'Berry Pie', emoji: '🥧', isCorrect: true, audioText: 'Berry pie' },
          { id: 's2', label: 'Umbrella', emoji: '☂️', isCorrect: false, audioText: 'Umbrella' },
          { id: 's3', label: 'Shoe', emoji: '👟', isCorrect: false, audioText: 'Shoe' }
        ]
      }
    ]
  },

  // 10. Nature Explorer
  {
    id: 'ey_nat_a1',
    category: 'nature_explorer',
    title: 'Sun, Rain & Flowers',
    description: 'Explore weather, plants, day and night!',
    learningObjective: 'Recognize weather, day/night sky, and natural objects.',
    level: 'level_a',
    minAge: 3,
    maxAge: 6,
    difficulty: 1,
    instructionsAudioText: 'Let us explore nature! Look at the sky and plants.',
    rewardStars: 2,
    rewardXp: 10,
    isPublished: true,
    isActive: true,
    sortOrder: 12,
    rounds: [
      {
        id: 'r1',
        prompt: 'Which one shines in the NIGHT sky?',
        audioPrompt: 'Which one shines in the dark night sky while we sleep?',
        hint: 'Look for the glowing moon and stars!',
        praise: 'Twinkle twinkle! The moon and stars shine at night!',
        interactionType: 'tap_choice',
        options: [
          { id: 'na1', label: 'Moon & Stars', emoji: '🌙', isCorrect: true, audioText: 'Moon and stars' },
          { id: 'na2', label: 'Bright Sun', emoji: '☀️', isCorrect: false, audioText: 'Bright sun' },
          { id: 'na3', label: 'Sunflower', emoji: '🌻', isCorrect: false, audioText: 'Sunflower' }
        ]
      },
      {
        id: 'r2',
        prompt: 'What helps flowers grow tall in the garden?',
        audioPrompt: 'What gentle drops from the clouds help flowers grow tall?',
        hint: 'Plants love water from the rain!',
        praise: 'Splash! Rainwater helps flowers bloom!',
        interactionType: 'tap_choice',
        options: [
          { id: 'na1', label: 'Rain', emoji: '🌧️', isCorrect: true, audioText: 'Rain' },
          { id: 'na2', label: 'Bicycle', emoji: '🚲', isCorrect: false, audioText: 'Bicycle' },
          { id: 'na3', label: 'Drum', emoji: '🥁', isCorrect: false, audioText: 'Drum' }
        ]
      }
    ]
  }
];
