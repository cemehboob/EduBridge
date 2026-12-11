import type { AgeCohortId } from '../types';
import type {
  AdventureEnvironmentDef,
  AdventureMissionDef,
  AdventureObjectDef,
  PetAccessoryDef,
  PetCatalogueDef
} from '../types/adventurePet';

const ALL_COHORTS: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];

export const SEED_ADVENTURE_ENVIRONMENTS: AdventureEnvironmentDef[] = [
  {
    id: 'apw_env_garden',
    code: 'GARDEN_WORLD',
    name: 'Garden World',
    description: 'A sunlit botanical meadow where learners grow trees, flowers, and reading cottages.',
    themeGradient: 'from-emerald-400 via-teal-300 to-sky-200',
    groundColor: '#bbf7d0',
    icon: '🌻',
    ageCohorts: ALL_COHORTS,
    unlockCostCoins: 0,
    requiredLearningCount: 0,
    isActive: true,
    displayOrder: 1
  },
  {
    id: 'apw_env_fairytale',
    code: 'FAIRY_TALE_ISLAND',
    name: 'Fairy Tale Island',
    description: 'A whimsical storybook island with enchanted bridges and rainbow gardens.',
    themeGradient: 'from-pink-300 via-purple-200 to-sky-200',
    groundColor: '#f5d0fe',
    icon: '🏰',
    ageCohorts: ['early', 'junior'],
    unlockCostCoins: 40,
    requiredLearningCount: 2,
    isActive: true,
    displayOrder: 2
  },
  {
    id: 'apw_env_forest',
    code: 'ANIMAL_FOREST',
    name: 'Animal Forest',
    description: 'A lively woodland sanctuary filled with friendly wildlife and treehouses.',
    themeGradient: 'from-green-500 via-emerald-300 to-lime-200',
    groundColor: '#d9f99d',
    icon: '🌲',
    ageCohorts: ['early', 'junior', 'senior'],
    unlockCostCoins: 50,
    requiredLearningCount: 3,
    isActive: true,
    displayOrder: 3
  },
  {
    id: 'apw_env_ocean',
    code: 'OCEAN_WORLD',
    name: 'Ocean World',
    description: 'A sparkling coastal reef with coral gardens and marine research stations.',
    themeGradient: 'from-cyan-500 via-sky-300 to-blue-200',
    groundColor: '#bae6fd',
    icon: '🌊',
    ageCohorts: ALL_COHORTS,
    unlockCostCoins: 60,
    requiredLearningCount: 4,
    isActive: true,
    displayOrder: 4
  },
  {
    id: 'apw_env_science',
    code: 'SCIENCE_CITY',
    name: 'Science City',
    description: 'A futuristic STEM campus with solar laboratories and discovery hubs.',
    themeGradient: 'from-indigo-500 via-blue-400 to-cyan-200',
    groundColor: '#dbeafe',
    icon: '🔬',
    ageCohorts: ['junior', 'academy', 'pro'],
    unlockCostCoins: 80,
    requiredLearningCount: 5,
    isActive: true,
    displayOrder: 5
  },
  {
    id: 'apw_env_space',
    code: 'SPACE_STATION',
    name: 'Space Station',
    description: 'An orbital observatory among the stars powered by renewable fusion energy.',
    themeGradient: 'from-slate-900 via-indigo-900 to-violet-800',
    groundColor: '#312e81',
    icon: '🚀',
    ageCohorts: ['junior', 'academy', 'pro'],
    unlockCostCoins: 120,
    requiredLearningCount: 8,
    isActive: true,
    displayOrder: 6
  },
  {
    id: 'apw_env_engineering',
    code: 'ENGINEERING_TOWN',
    name: 'Engineering Town',
    description: 'Design smart bridges, wind turbines, and sustainable urban infrastructure.',
    themeGradient: 'from-amber-400 via-orange-300 to-yellow-200',
    groundColor: '#fef3c7',
    icon: '⚙️',
    ageCohorts: ['junior', 'academy', 'pro'],
    unlockCostCoins: 90,
    requiredLearningCount: 6,
    isActive: true,
    displayOrder: 7
  },
  {
    id: 'apw_env_knowledge',
    code: 'KNOWLEDGE_CITY',
    name: 'Knowledge City',
    description: 'A serene academic citadel of grand libraries, lecture halls, and gardens.',
    themeGradient: 'from-violet-500 via-indigo-300 to-slate-200',
    groundColor: '#e0e7ff',
    icon: '🏛️',
    ageCohorts: ['academy', 'pro', 'senior'],
    unlockCostCoins: 100,
    requiredLearningCount: 7,
    isActive: true,
    displayOrder: 8
  },
  {
    id: 'apw_env_historical',
    code: 'HISTORICAL_WORLD',
    name: 'Historical World',
    description: 'Restore classic heritage arches, amphitheatres, and ancient libraries.',
    themeGradient: 'from-amber-600 via-amber-300 to-orange-100',
    groundColor: '#fde68a',
    icon: '🏺',
    ageCohorts: ['junior', 'academy', 'pro', 'senior'],
    unlockCostCoins: 85,
    requiredLearningCount: 5,
    isActive: true,
    displayOrder: 9
  },
  {
    id: 'apw_env_nature',
    code: 'NATURE_RESERVE',
    name: 'Nature Reserve',
    description: 'A peaceful eco-sanctuary with tranquil ponds, botanical greenhouses, and trails.',
    themeGradient: 'from-teal-500 via-emerald-300 to-green-100',
    groundColor: '#a7f3d0',
    icon: '🌿',
    ageCohorts: ALL_COHORTS,
    unlockCostCoins: 70,
    requiredLearningCount: 4,
    isActive: true,
    displayOrder: 10
  }
];

export const SEED_ADVENTURE_OBJECTS: AdventureObjectDef[] = [
  { id: 'apw_obj_cottage', code: 'COZY_COTTAGE', name: 'Cozy Cottage', description: 'Warm timber home for your island.', category: 'building', icon: '🏡', cost: { wood: 15, stone: 10 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 0, isActive: true },
  { id: 'apw_obj_tree', code: 'OAK_TREE', name: 'Blooming Oak Tree', description: 'Adds shade and fresh oxygen.', category: 'nature', icon: '🌳', cost: { seeds: 5, water: 5 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 0, isActive: true },
  { id: 'apw_obj_flowers', code: 'FLOWER_BED', name: 'Rainbow Flower Bed', description: 'Colourful garden patch.', category: 'nature', icon: '🌷', cost: { seeds: 8, water: 4 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 0, isActive: true },
  { id: 'apw_obj_bridge', code: 'WOODEN_BRIDGE', name: 'Arch Bridge', description: 'Connects pathways across streams.', category: 'infrastructure', icon: '🌉', cost: { wood: 20, stone: 15 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 1, isActive: true },
  { id: 'apw_obj_pond', code: 'KOI_POND', name: 'Tranquil Pond', description: 'Peaceful water feature with lilies.', category: 'decoration', icon: '⛲', cost: { stone: 12, water: 15 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 1, isActive: true },
  { id: 'apw_obj_greenhouse', code: 'GREENHOUSE', name: 'Botanical Greenhouse', description: 'Cultivates rare plants year-round.', category: 'nature', icon: '🪴', cost: { wood: 15, seeds: 15, water: 10 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 2, isActive: true },
  { id: 'apw_obj_library', code: 'LIBRARY_HALL', name: 'Grand Library Hall', description: 'A quiet palace of books and wisdom.', category: 'building', icon: '🏛️', cost: { stone: 25, wood: 20, coins: 20 }, ageCohorts: ALL_COHORTS, requiredLearningCount: 3, isActive: true },
  { id: 'apw_obj_solar', code: 'SOLAR_LAB', name: 'Solar Science Lab', description: 'Clean-energy research facility.', category: 'science', icon: '🔬', cost: { stone: 20, energy: 15, coins: 25 }, ageCohorts: ['junior', 'academy', 'pro', 'senior'], requiredLearningCount: 3, isActive: true },
  { id: 'apw_obj_turbine', code: 'WIND_TURBINE', name: 'Wind Energy Turbine', description: 'Generates clean renewable energy.', category: 'infrastructure', icon: '🌀', cost: { stone: 15, energy: 10, coins: 15 }, ageCohorts: ['junior', 'academy', 'pro', 'senior'], requiredLearningCount: 2, isActive: true },
  { id: 'apw_obj_observatory', code: 'OBSERVATORY', name: 'Star Observatory Dome', description: 'Explore planets and constellations.', category: 'science', icon: '🔭', cost: { stone: 30, energy: 20, coins: 35 }, ageCohorts: ['junior', 'academy', 'pro', 'senior'], requiredLearningCount: 5, isActive: true }
];

export const SEED_PET_CATALOGUE: PetCatalogueDef[] = [
  { id: 'apw_pet_cat', code: 'PET_CAT', name: 'Whiskers Cat', species: 'Cat', icon: '🐱', description: 'Curious feline companion who loves reading time.', ageCohorts: ALL_COHORTS, unlockCostCoins: 0, requiredLearningCount: 0, isActive: true },
  { id: 'apw_pet_dog', code: 'PET_DOG', name: 'Sunny Puppy', species: 'Dog', icon: '🐶', description: 'Loyal friend who cheers you on during quizzes.', ageCohorts: ALL_COHORTS, unlockCostCoins: 0, requiredLearningCount: 0, isActive: true },
  { id: 'apw_pet_rabbit', code: 'PET_RABBIT', name: 'Clover Rabbit', species: 'Rabbit', icon: '🐰', description: 'Gentle bunny who adores garden quests.', ageCohorts: ['early', 'junior', 'senior'], unlockCostCoins: 20, requiredLearningCount: 1, isActive: true },
  { id: 'apw_pet_panda', code: 'PET_PANDA', name: 'Bamboo Panda', species: 'Panda', icon: '🐼', description: 'Calm scholar panda who thrives on daily streaks.', ageCohorts: ALL_COHORTS, unlockCostCoins: 30, requiredLearningCount: 2, isActive: true },
  { id: 'apw_pet_fox', code: 'PET_FOX', name: 'Clever Fox', species: 'Fox', icon: '🦊', description: 'Sharp problem-solver who excels at math & logic.', ageCohorts: ['junior', 'academy', 'pro', 'senior'], unlockCostCoins: 40, requiredLearningCount: 3, isActive: true },
  { id: 'apw_pet_dino', code: 'PET_DINO', name: 'Sparky Dino', species: 'Dinosaur', icon: '🦕', description: 'Friendly prehistoric buddy for young explorers.', ageCohorts: ['early', 'junior'], unlockCostCoins: 35, requiredLearningCount: 2, isActive: true },
  { id: 'apw_pet_bird', code: 'PET_BIRD', name: 'Melody Owl', species: 'Bird', icon: '🦉', description: 'Wise feathered friend who guides vocabulary study.', ageCohorts: ALL_COHORTS, unlockCostCoins: 35, requiredLearningCount: 2, isActive: true },
  { id: 'apw_pet_turtle', code: 'PET_TURTLE', name: 'Pebble Turtle', species: 'Turtle', icon: '🐢', description: 'Steady companion celebrating consistent progress.', ageCohorts: ALL_COHORTS, unlockCostCoins: 25, requiredLearningCount: 1, isActive: true },
  { id: 'apw_pet_phoenix', code: 'PET_PHOENIX', name: 'Aurora Phoenix', species: 'Fantasy', icon: '🦚', description: 'Radiant mythical companion unlocked by milestones.', ageCohorts: ['junior', 'academy', 'pro'], unlockCostCoins: 75, requiredLearningCount: 6, isActive: true },
  { id: 'apw_pet_robot', code: 'PET_ROBOT', name: 'Byte Companion', species: 'Robot', icon: '🤖', description: 'Smart STEM companion for coding and science quests.', ageCohorts: ['junior', 'academy', 'pro', 'senior'], unlockCostCoins: 60, requiredLearningCount: 4, isActive: true }
];

export const SEED_PET_ACCESSORIES: PetAccessoryDef[] = [
  { id: 'apw_acc_glasses', code: 'SCHOLAR_GLASSES', name: 'Scholar Glasses', category: 'accessory', icon: '👓', costCoins: 15, ageCohorts: ALL_COHORTS, requiredLearningCount: 0, isActive: true },
  { id: 'apw_acc_cap', code: 'GRAD_CAP', name: 'Graduation Cap', category: 'accessory', icon: '🎓', costCoins: 30, ageCohorts: ALL_COHORTS, requiredLearningCount: 2, isActive: true },
  { id: 'apw_acc_collar', code: 'STAR_COLLAR', name: 'Starlight Collar', category: 'accessory', icon: '⭐', costCoins: 20, ageCohorts: ALL_COHORTS, requiredLearningCount: 1, isActive: true },
  { id: 'apw_acc_ball', code: 'MATH_BALL', name: 'Puzzle Play Ball', category: 'toy', icon: '⚽', costCoins: 15, ageCohorts: ALL_COHORTS, requiredLearningCount: 0, isActive: true },
  { id: 'apw_acc_book', code: 'STORY_BOOK', name: 'Reading Cushion', category: 'toy', icon: '📚', costCoins: 25, ageCohorts: ALL_COHORTS, requiredLearningCount: 1, isActive: true },
  { id: 'apw_acc_bed', code: 'COZY_BED', name: 'Cloud Pet Bed', category: 'habitat', icon: '🛏️', costCoins: 25, ageCohorts: ALL_COHORTS, requiredLearningCount: 1, isActive: true },
  { id: 'apw_acc_pod', code: 'SPACE_POD', name: 'Orbital Pet Pod', category: 'habitat', icon: '🛸', costCoins: 50, ageCohorts: ['junior', 'academy', 'pro'], requiredLearningCount: 4, isActive: true },
  { id: 'apw_acc_berries', code: 'BERRY_BOWL', name: 'Organic Berry Bowl', category: 'food', icon: '🫐', costCoins: 10, ageCohorts: ALL_COHORTS, requiredLearningCount: 0, isActive: true }
];

export const SEED_ADVENTURE_MISSIONS: AdventureMissionDef[] = [
  {
    id: 'apw_mis_starter',
    code: 'DAILY_LEARNING_STARTER',
    title: 'Daily Learning Starter',
    description: 'Complete at least 1 EduBridge quiz, game, or practice activity today to earn building supplies.',
    missionType: 'daily',
    subject: 'Any Subject',
    requiredActivities: 1,
    rewardResources: { wood: 20, stone: 15, seeds: 10, water: 10, coins: 25 },
    rewardXp: 20,
    ageCohorts: ALL_COHORTS,
    isActive: true
  },
  {
    id: 'apw_mis_math',
    code: 'MATH_BUILDER_QUEST',
    title: 'Math Builder Challenge',
    description: 'Complete 2 learning sessions to unlock sturdy wood & stone for cottages and bridges.',
    missionType: 'subject',
    subject: 'Mathematics',
    requiredActivities: 2,
    rewardResources: { wood: 30, stone: 25, coins: 30 },
    rewardXp: 30,
    ageCohorts: ALL_COHORTS,
    isActive: true
  },
  {
    id: 'apw_mis_reading',
    code: 'READING_GARDEN_QUEST',
    title: 'Reading Garden Quest',
    description: 'Complete 3 reading, language, or game activities to earn rare garden seeds and fresh water.',
    missionType: 'subject',
    subject: 'Reading & Language',
    requiredActivities: 3,
    rewardResources: { seeds: 25, water: 25, coins: 35 },
    rewardXp: 35,
    ageCohorts: ALL_COHORTS,
    isActive: true
  },
  {
    id: 'apw_mis_science',
    code: 'SCIENCE_ENERGY_LAB',
    title: 'STEM Energy Discovery',
    description: 'Complete 5 total educational activities to harvest clean Energy for Labs & Observatories.',
    missionType: 'milestone',
    subject: 'Science & STEM',
    requiredActivities: 5,
    rewardResources: { energy: 30, stone: 20, coins: 50 },
    rewardXp: 50,
    ageCohorts: ['junior', 'academy', 'pro', 'senior'],
    isActive: true
  },
  {
    id: 'apw_mis_weekly',
    code: 'WEEKLY_EXPLORER',
    title: 'Weekly World Explorer',
    description: 'Complete 8 learning activities to earn a Grand Builder resource chest.',
    missionType: 'weekly',
    subject: 'All Subjects',
    requiredActivities: 8,
    rewardResources: { wood: 40, stone: 40, seeds: 20, water: 20, energy: 25, coins: 80 },
    rewardXp: 75,
    ageCohorts: ALL_COHORTS,
    isActive: true
  }
];
