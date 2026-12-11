/**
 * Seed Data for:
 * 1. Scenario-Specific How to Play Guides (10 Adventure Environments + 5 Pet Academy Guides)
 * 2. Admin-Only Ideal Scenarios & Benchmarks (NEVER sent to Student APIs)
 * 3. Separate Student Preview Configs (Adventure World & AI Pet Academy)
 */
import type { AgeCohortId } from '../types';
import type {
  AdminIdealScenario,
  BenchmarkCriterion,
  PreviewExperienceConfig,
  ScenarioGuideSection
} from '../types/adventureBenchmarks';

const ALL_COHORTS: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];
const NOW = '2026-12-11T00:00:00.000Z';

export const DEFAULT_PREVIEW_CONFIGS: Record<'adventure_world' | 'pet_academy', PreviewExperienceConfig> = {
  adventure_world: {
    experienceId: 'adventure_world',
    enabled: true,
    durationSec: 4,
    title: 'Welcome to Adventure World!',
    tagline: 'Build islands, plant botanical gardens, unlock space labs, and earn rewards through learning.',
    highlights: ['🌻 Lush Gardens & Cottages', '🌉 Bridges, Ponds & Solar Labs', '🎥 Switch between 2D, 2.5D & 3D Views'],
    updatedAt: NOW
  },
  pet_academy: {
    experienceId: 'pet_academy',
    enabled: true,
    durationSec: 4,
    title: 'Welcome to AI Pet Academy!',
    tagline: 'Adopt a friendly companion, care for it, train new skills, and unlock accessories as you learn.',
    highlights: ['🐱 Adopt & Name Your Companion', '🫐 Feed, Play, Groom, Rest & Train', '🎓 Positive Growth — Pets Always Stay Safe'],
    updatedAt: NOW
  }
};

const STANDARD_ADVENTURE_CRITERIA: BenchmarkCriterion[] = [
  { key: 'required_objects', label: 'Required Structures Placed', weight: 30 },
  { key: 'object_categories', label: 'Category Variety (Nature, Building, Decor)', weight: 20 },
  { key: 'environment_elements', label: 'Environment Readiness & Theme Fit', weight: 20 },
  { key: 'objectives_completed', label: 'Learning Objectives Met', weight: 20 },
  { key: 'creative_arrangement', label: 'Balanced Island Layout', weight: 10 }
];

const STANDARD_PET_CRITERIA: BenchmarkCriterion[] = [
  { key: 'required_objects', label: 'Pet Adopted & Active', weight: 25 },
  { key: 'object_categories', label: 'Care Balance (Happiness, Energy, Cleanliness)', weight: 30 },
  { key: 'environment_elements', label: 'Accessories & Habitat Equipped', weight: 20 },
  { key: 'objectives_completed', label: 'Training Level & Pet XP', weight: 15 },
  { key: 'creative_arrangement', label: 'Consistent Positive Engagement', weight: 10 }
];

const DEFAULT_TIER_REWARDS = {
  bronze: { resources: { wood: 10, stone: 10, coins: 15 }, xp: 15 },
  silver: { resources: { wood: 15, stone: 15, seeds: 10, coins: 25 }, xp: 25 },
  gold: { resources: { wood: 25, stone: 20, seeds: 15, water: 15, coins: 40 }, xp: 40 },
  platinum: { resources: { wood: 35, stone: 30, seeds: 20, water: 20, energy: 15, coins: 60 }, xp: 60 }
};

function makeEnvGuide(
  code: string,
  name: string,
  intro: string,
  objective: string,
  tips: string[],
  cohorts: AgeCohortId[]
): ScenarioGuideSection {
  return {
    id: `guide_${code.toLowerCase()}`,
    scenarioCode: `SCEN_${code}`,
    experienceId: 'adventure_world',
    environmentOrActivityCode: code,
    title: `${name} — Playing Guide`,
    introduction: intro,
    objective,
    playingRules: [
      'Use resources earned from verified EduBridge learning activities and Learning Missions.',
      'Select any unlocked building, tree, or decoration from the right-hand Building & Decoration Palette.',
      'Each grid tile holds one structure; you can remove or rearrange structures freely without losing your world.',
      'Submit your finished island using the "Submit Challenge for Evaluation" button to earn achievement rewards.'
    ],
    stepByStep: [
      `Open ${name} from the World Environments selector below your island.`,
      'Check your resource bar at the top (Wood, Stone, Seeds, Water, Energy, Coins).',
      'Pick a structure or nature element from the Building & Decoration Palette on the right.',
      'Click any open plot on the 6×4 island grid to place your selected item.',
      'Switch between 2D, 2.5D, or 3D views (where enabled) to inspect your layout from every angle.',
      'When your world feels balanced and welcoming, click "Submit Challenge" to evaluate your progress and claim rewards!'
    ],
    playingTips: tips,
    controls: [
      'Click Palette Item: Choose which structure to build next.',
      'Click Island Tile: Place the selected structure on that grid cell.',
      'Hover + Trash Icon: Clear a tile to redesign your layout.',
      '2D / 2.5D / 3D Switcher: Change visual perspective (3D includes Rotate, Tilt & Zoom buttons).',
      'Submit Challenge Button: Evaluate your world and unlock Bronze, Silver, Gold, or Platinum rewards.'
    ],
    completionAndRewards:
      'Achieving 50% or higher on your creative evaluation qualifies for Bronze, Silver, Gold, or Platinum building resource packs and XP. Creative layouts are encouraged!',
    commonMistakes: [
      'Clicking a plot without enough Wood, Stone, Seeds, Water, Energy, or Coins — visit Learning Missions first to claim earned resources.',
      'Placing only one type of object instead of mixing nature, buildings, and decorations.',
      'Forgetting to click "Submit Challenge" after finishing your island design.'
    ],
    ageCohorts: cohorts,
    version: 1,
    status: 'published',
    updatedBy: 'system',
    updatedAt: NOW
  };
}

export const SEED_SCENARIO_GUIDES: ScenarioGuideSection[] = [
  makeEnvGuide(
    'GARDEN_WORLD',
    'Garden World',
    'Garden World is your sunlit botanical meadow where you design a thriving garden with cozy spaces, shade trees, and vibrant flower beds.',
    'Create a balanced, welcoming garden combining trees, flowers, water features, and a cozy place to rest or read.',
    [
      'Start with affordable Blooming Oak Trees and Rainbow Flower Beds using Seeds and Water.',
      'Pair nature items with a Cozy Cottage or Tranquil Pond for a harmonious garden.',
      'Leave open pathways so your garden feels spacious and inviting.'
    ],
    ALL_COHORTS
  ),
  makeEnvGuide(
    'FAIRY_TALE_ISLAND',
    'Fairy Tale Island',
    'Fairy Tale Island is a magical storybook land ready for enchanted bridges, cottages, and blooming paths.',
    'Build a charming storybook island with inviting bridges, cottages, and colourful flora.',
    [
      'Arch Bridges look great connecting cottages and flower gardens.',
      'Mix nature and buildings so the island feels alive with imagination.'
    ],
    ['early', 'junior']
  ),
  makeEnvGuide(
    'ANIMAL_FOREST',
    'Animal Forest',
    'Animal Forest is a lush woodland sanctuary where trees, ponds, and shelters create a safe habitat.',
    'Design a shaded forest sanctuary with plenty of greenery, fresh water, and sheltered rest areas.',
    [
      'Plant multiple trees and a Tranquil Pond to give woodland friends shade and water.',
      'Add a Botanical Greenhouse to support forest biodiversity.'
    ],
    ['early', 'junior', 'senior']
  ),
  makeEnvGuide(
    'OCEAN_WORLD',
    'Ocean World',
    'Ocean World is a coastal reef sanctuary combining tranquil water features, bridges, and coastal research hubs.',
    'Build a thriving coastal island with bridges, water elements, and observation spaces.',
    [
      'Combine Tranquil Ponds, Arch Bridges, and a Solar Science Lab to study marine ecosystems.'
    ],
    ALL_COHORTS
  ),
  makeEnvGuide(
    'SCIENCE_CITY',
    'Science City',
    'Science City is a clean-energy STEM campus built for discovery, experiments, and innovation.',
    'Construct a modern science campus powered by renewable energy and research laboratories.',
    [
      'Complete STEM Learning Missions to gather Energy for Solar Science Labs and Wind Turbines.',
      'Add a Grand Library Hall and greenery to keep your campus sustainable.'
    ],
    ['junior', 'academy', 'pro']
  ),
  makeEnvGuide(
    'SPACE_STATION',
    'Space Station',
    'Space Station is an orbital research hub among the stars powered by clean energy and observatories.',
    'Assemble an advanced orbital station featuring observatories, solar labs, and botanical life-support greenhouses.',
    [
      'Stock up on Energy and Stone before unlocking the Star Observatory Dome.',
      'Include a Botanical Greenhouse to represent oxygen production in space!'
    ],
    ['junior', 'academy', 'pro']
  ),
  makeEnvGuide(
    'ENGINEERING_TOWN',
    'Engineering Town',
    'Engineering Town challenges you to design smart infrastructure with bridges, turbines, and civic buildings.',
    'Build a functional engineering town balancing clean infrastructure, housing, and public spaces.',
    [
      'Connect your town with Arch Bridges and power it using Wind Energy Turbines.',
      'Balance engineering structures with green parks.'
    ],
    ['junior', 'academy', 'pro']
  ),
  makeEnvGuide(
    'KNOWLEDGE_CITY',
    'Knowledge City',
    'Knowledge City is a peaceful academic citadel celebrating libraries, study halls, and inspiring gardens.',
    'Design an inspiring campus anchored by a Grand Library Hall, serene ponds, and study cottages.',
    [
      'Place your Grand Library Hall near a Tranquil Pond and Oak Trees for a serene campus feel.'
    ],
    ['academy', 'pro', 'senior']
  ),
  makeEnvGuide(
    'HISTORICAL_WORLD',
    'Historical World',
    'Historical World invites you to preserve classic architecture, stone bridges, and heritage gardens.',
    'Restore a timeless heritage site with classic stone halls, bridges, and landscaped gardens.',
    [
      'Combine Grand Library Halls, Arch Bridges, and Flower Beds for classic architectural harmony.'
    ],
    ['junior', 'academy', 'pro', 'senior']
  ),
  makeEnvGuide(
    'NATURE_RESERVE',
    'Nature Reserve',
    'Nature Reserve is a calm conservation park dedicated to trees, botanical greenhouses, and clean habitats.',
    'Create a flourishing conservation sanctuary prioritizing trees, flowers, water, and eco-greenhouses.',
    [
      'Focus on Seeds and Water to fill your reserve with Oak Trees, Flower Beds, and a Greenhouse.'
    ],
    ALL_COHORTS
  ),
  // AI Pet Academy Specific Guides
  {
    id: 'guide_pet_adoption',
    scenarioCode: 'SCEN_PET_ADOPTION',
    experienceId: 'pet_academy',
    environmentOrActivityCode: 'PET_ADOPTION',
    title: 'AI Pet Academy — Adoption & Getting Started',
    introduction: 'Adopt a friendly virtual companion who celebrates your EduBridge learning journey.',
    objective: 'Choose an age-appropriate pet, give it a nickname, and welcome it to your sanctuary.',
    playingRules: [
      'Starter pets (Cat & Dog) are free to adopt right away.',
      'Special companions unlock as you complete EduBridge learning activities and earn Coins.',
      'Pets are always safe and happy — they never get harmed or disappear if you take a break.'
    ],
    stepByStep: [
      'Switch to the "🐾 AI Pet Academy" tab at the top of Adventure & Pet World.',
      'Type a friendly nickname in the Pet Adoption Centre on the right.',
      'Click "Adopt" next to any unlocked pet to welcome it to your sanctuary.'
    ],
    playingTips: [
      'You can adopt multiple companions and switch between them anytime!',
      'Complete Learning Missions to earn Coins for rare companions like the Aurora Phoenix or Byte Robot.'
    ],
    controls: [
      'Nickname Input: Name your new companion.',
      'Adopt Button: Add the pet to your personal academy.',
      'Pet Switcher Pills: Switch between your adopted pets.'
    ],
    completionAndRewards: 'Adopting and caring for your pet prepares you to submit Pet Academy challenges for Bronze through Platinum rewards.',
    commonMistakes: [
      'Trying to adopt a milestone pet before completing the required number of learning activities.'
    ],
    ageCohorts: ALL_COHORTS,
    version: 1,
    status: 'published',
    updatedBy: 'system',
    updatedAt: NOW
  },
  {
    id: 'guide_pet_feed',
    scenarioCode: 'SCEN_PET_CARE_FEED',
    experienceId: 'pet_academy',
    environmentOrActivityCode: 'PET_CARE_FEED',
    title: 'Pet Care — Feeding & Nutrition Guide',
    introduction: 'Keep your companion energized and smiling with healthy snacks.',
    objective: 'Maintain high Happiness and Energy levels by feeding your pet regularly.',
    playingRules: [
      'Click "🫐 Feed" to boost your pet’s Energy (+12%) and Happiness (+8%) while earning Pet XP.',
      'Pair Feeding with Resting when Energy is low.'
    ],
    stepByStep: [
      'Select your adopted pet in AI Pet Academy.',
      'Check the Energy and Happiness meters below the stage.',
      'Click "🫐 Feed" to give your pet a nutritious snack and read Bridgie’s companion note.'
    ],
    playingTips: ['Feed your pet before starting a Training or Explore session so it has plenty of energy!'],
    controls: ['🫐 Feed Button: Restores Energy & Happiness and adds +5 Pet XP.'],
    completionAndRewards: 'Balanced care boosts your Pet Academy Challenge score toward 50%+ qualifying rewards.',
    commonMistakes: ['Running back-to-back Training sessions without letting your pet eat or rest.'],
    ageCohorts: ALL_COHORTS,
    version: 1,
    status: 'published',
    updatedBy: 'system',
    updatedAt: NOW
  },
  {
    id: 'guide_pet_play',
    scenarioCode: 'SCEN_PET_CARE_PLAY',
    experienceId: 'pet_academy',
    environmentOrActivityCode: 'PET_CARE_PLAY',
    title: 'Pet Care — Playing, Grooming & Resting Guide',
    introduction: 'Keep your companion joyful, sparkling clean, and well-rested.',
    objective: 'Balance Play, Groom, and Rest actions to keep all three care meters strong.',
    playingRules: [
      'Play boosts Happiness (+15%) and Pet XP (+8).',
      'Groom boosts Cleanliness (+18%) and Happiness (+6%).',
      'Rest restores Energy (+20%) cleanly.'
    ],
    stepByStep: [
      'Click "⚽ Play" for a fun activity session.',
      'If Cleanliness dips, click "✨ Groom" to brush your pet.',
      'If Energy dips, click "😴 Rest" for a cozy nap.'
    ],
    playingTips: ['Watch all three bars — a balanced pet earns higher evaluation scores!'],
    controls: ['⚽ Play, ✨ Groom, and 😴 Rest care buttons below your pet’s sanctuary stage.'],
    completionAndRewards: 'Balanced care qualifies your pet for Pet Academy achievement rewards.',
    commonMistakes: ['Ignoring Cleanliness after multiple Play or Explore sessions.'],
    ageCohorts: ALL_COHORTS,
    version: 1,
    status: 'published',
    updatedBy: 'system',
    updatedAt: NOW
  },
  {
    id: 'guide_pet_train',
    scenarioCode: 'SCEN_PET_CARE_TRAIN',
    experienceId: 'pet_academy',
    environmentOrActivityCode: 'PET_CARE_TRAIN',
    title: 'Pet Academy — Training & Exploration Guide',
    introduction: 'Level up your pet by practicing academy skills and going on learning adventures.',
    objective: 'Train and explore with your pet to grow its Level and Pet XP.',
    playingRules: [
      'Training grants +12 Pet XP; Exploring grants +15 Pet XP.',
      'Every 50 Pet XP raises your companion to the next Academy Level.'
    ],
    stepByStep: [
      'Make sure your pet has good Energy (feed or rest first if needed).',
      'Click "🎓 Train" or "🗺️ Explore" to practice skills together.',
      'Click "Submit Pet Challenge" when your pet is happy, trained, and accessorized!'
    ],
    playingTips: ['Alternate Train/Explore with Feed/Rest to level up smoothly.'],
    controls: ['🎓 Train Button, 🗺️ Explore Button, and Submit Pet Challenge Button.'],
    completionAndRewards: 'Reaching 50%+ on the Pet Academy Challenge unlocks Bronze, Silver, Gold, or Platinum rewards!',
    commonMistakes: ['Forgetting to submit your Pet Challenge after leveling up your companion.'],
    ageCohorts: ALL_COHORTS,
    version: 1,
    status: 'published',
    updatedBy: 'system',
    updatedAt: NOW
  },
  {
    id: 'guide_pet_habitat',
    scenarioCode: 'SCEN_PET_HABITAT',
    experienceId: 'pet_academy',
    environmentOrActivityCode: 'PET_HABITAT',
    title: 'Pet Accessories & Sanctuary Customization Guide',
    introduction: 'Unlock scholar glasses, graduation caps, toys, and cozy habitats as you complete EduBridge lessons.',
    objective: 'Equip at least one accessory or habitat item to personalize your pet’s sanctuary.',
    playingRules: [
      'Accessories unlock using Coins and verified learning milestones.',
      'Equipped items display right on your pet’s 2D / 2.5D / 3D stage.'
    ],
    stepByStep: [
      'Scroll to "Pet Accessories, Toys & Habitats" below the care buttons.',
      'Click any unlocked item (such as Scholar Glasses or Puzzle Play Ball) to equip it.',
      'Switch between 2D, 2.5D, and 3D views to admire your customized pet!'
    ],
    playingTips: ['Start with Scholar Glasses (15 Coins) or Berry Bowl (10 Coins) to customize early.'],
    controls: ['Accessory Cards: Click to unlock & equip.', '2D / 2.5D / 3D Switcher: Inspect your pet in 3D spin view.'],
    completionAndRewards: 'Equipping accessories boosts your Pet Academy Challenge evaluation score!',
    commonMistakes: ['Spending all Coins on buildings before saving 15 Coins for your first pet accessory.'],
    ageCohorts: ALL_COHORTS,
    version: 1,
    status: 'published',
    updatedBy: 'system',
    updatedAt: NOW
  }
];

function makeEnvBenchmark(
  code: string,
  name: string,
  studentInstructions: string,
  idealSummary: string,
  idealObjects: AdminIdealScenario['idealObjects'],
  requiredCategories: string[],
  minTotalStructures: number,
  cohorts: AgeCohortId[],
  difficulty: AdminIdealScenario['difficulty']
): AdminIdealScenario {
  return {
    id: `bench_${code.toLowerCase()}`,
    scenarioCode: `SCEN_${code}`,
    experienceId: 'adventure_world',
    environmentOrActivityCode: code,
    name: `${name} — Creative Builder Challenge`,
    adminDescription: `Confidential Admin benchmark for ${name}. Accepts creative layouts satisfying object & category balance.`,
    studentInstructions,
    idealSceneSummary: idealSummary,
    idealObjects,
    requiredCategories,
    minTotalStructures,
    objectives: [
      `Place at least ${minTotalStructures} structures in ${name}`,
      `Include items from ${requiredCategories.join(' & ')} categories`,
      'Arrange structures across distinct island plots'
    ],
    scoringCriteria: STANDARD_ADVENTURE_CRITERIA,
    qualifyingThresholdPct: 50,
    tierRewards: DEFAULT_TIER_REWARDS,
    ageCohorts: cohorts,
    difficulty,
    version: 1,
    status: 'published',
    updatedAt: NOW
  };
}

export const SEED_ADMIN_IDEAL_SCENARIOS: AdminIdealScenario[] = [
  makeEnvBenchmark(
    'GARDEN_WORLD',
    'Garden World',
    'Create a beautiful garden with trees, flowers, and a comfortable place to relax.',
    'Cozy Cottage surrounded by 2 Blooming Oak Trees, 2 Rainbow Flower Beds, an Arch Bridge, and a Tranquil Pond.',
    [
      { objectCode: 'COZY_COTTAGE', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'OAK_TREE', minQty: 2, suggestedX: 1, suggestedY: 1, positions: [{ x: 1, y: 1 }, { x: 4, y: 2 }] },
      { objectCode: 'FLOWER_BED', minQty: 2, suggestedX: 2, suggestedY: 2, positions: [{ x: 2, y: 2 }, { x: 3, y: 2 }] },
      { objectCode: 'WOODEN_BRIDGE', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] },
      { objectCode: 'KOI_POND', minQty: 1, suggestedX: 4, suggestedY: 1, positions: [{ x: 4, y: 1 }] }
    ],
    ['nature', 'building', 'decoration'],
    4,
    ALL_COHORTS,
    'Beginner'
  ),
  makeEnvBenchmark(
    'FAIRY_TALE_ISLAND',
    'Fairy Tale Island',
    'Build a magical storybook island with cozy homes, bridges, and colourful blooms.',
    'Storybook Cozy Cottage linked by an Arch Bridge to 2 Rainbow Flower Beds, a Blooming Oak Tree, and a Tranquil Pond.',
    [
      { objectCode: 'COZY_COTTAGE', minQty: 1, suggestedX: 1, suggestedY: 1, positions: [{ x: 1, y: 1 }] },
      { objectCode: 'WOODEN_BRIDGE', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'FLOWER_BED', minQty: 2, suggestedX: 3, suggestedY: 2, positions: [{ x: 2, y: 2 }, { x: 3, y: 2 }] },
      { objectCode: 'OAK_TREE', minQty: 1, suggestedX: 4, suggestedY: 1, positions: [{ x: 4, y: 1 }] },
      { objectCode: 'KOI_POND', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] }
    ],
    ['building', 'nature', 'infrastructure'],
    4,
    ['early', 'junior'],
    'Beginner'
  ),
  makeEnvBenchmark(
    'ANIMAL_FOREST',
    'Animal Forest',
    'Create a safe, shaded woodland sanctuary with greenery and fresh water.',
    'Woodland grove of 3 Blooming Oak Trees, a Tranquil Pond, Rainbow Flower Bed, and a Botanical Greenhouse shelter.',
    [
      { objectCode: 'OAK_TREE', minQty: 3, suggestedX: 1, suggestedY: 1, positions: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }] },
      { objectCode: 'KOI_POND', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] },
      { objectCode: 'GREENHOUSE', minQty: 1, suggestedX: 4, suggestedY: 2, positions: [{ x: 4, y: 2 }] },
      { objectCode: 'FLOWER_BED', minQty: 1, suggestedX: 3, suggestedY: 2, positions: [{ x: 3, y: 2 }] }
    ],
    ['nature', 'decoration'],
    4,
    ['early', 'junior', 'senior'],
    'Beginner'
  ),
  makeEnvBenchmark(
    'OCEAN_WORLD',
    'Ocean World',
    'Build a welcoming coastal reef sanctuary with bridges, ponds, and exploration spaces.',
    'Coastal Cozy Cottage connected by an Arch Bridge to 2 Tranquil Ponds, a Solar Science Lab, and a Rainbow Flower Bed.',
    [
      { objectCode: 'COZY_COTTAGE', minQty: 1, suggestedX: 1, suggestedY: 2, positions: [{ x: 1, y: 2 }] },
      { objectCode: 'WOODEN_BRIDGE', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'KOI_POND', minQty: 2, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }, { x: 3, y: 2 }] },
      { objectCode: 'SOLAR_LAB', minQty: 1, suggestedX: 4, suggestedY: 1, positions: [{ x: 4, y: 1 }] },
      { objectCode: 'FLOWER_BED', minQty: 1, suggestedX: 2, suggestedY: 2, positions: [{ x: 2, y: 2 }] }
    ],
    ['decoration', 'infrastructure', 'building'],
    4,
    ALL_COHORTS,
    'Intermediate'
  ),
  makeEnvBenchmark(
    'SCIENCE_CITY',
    'Science City',
    'Build a clean-energy science campus where learners can explore and innovate.',
    'Solar Science Lab powered by 2 Wind Energy Turbines alongside a Grand Library Hall and Botanical Greenhouse.',
    [
      { objectCode: 'SOLAR_LAB', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'WIND_TURBINE', minQty: 2, suggestedX: 4, suggestedY: 1, positions: [{ x: 4, y: 1 }, { x: 4, y: 2 }] },
      { objectCode: 'LIBRARY_HALL', minQty: 1, suggestedX: 1, suggestedY: 2, positions: [{ x: 1, y: 2 }] },
      { objectCode: 'GREENHOUSE', minQty: 1, suggestedX: 3, suggestedY: 2, positions: [{ x: 3, y: 2 }] }
    ],
    ['science', 'infrastructure', 'building'],
    4,
    ['junior', 'academy', 'pro'],
    'Intermediate'
  ),
  makeEnvBenchmark(
    'SPACE_STATION',
    'Space Station',
    'Assemble an orbital research station with observatories, solar labs, and life-support greenery.',
    'Star Observatory Dome, 2 Solar Science Labs, a Wind Energy Turbine, and a Botanical Greenhouse bio-dome.',
    [
      { objectCode: 'OBSERVATORY', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'SOLAR_LAB', minQty: 2, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }, { x: 3, y: 2 }] },
      { objectCode: 'GREENHOUSE', minQty: 1, suggestedX: 1, suggestedY: 2, positions: [{ x: 1, y: 2 }] },
      { objectCode: 'WIND_TURBINE', minQty: 1, suggestedX: 4, suggestedY: 1, positions: [{ x: 4, y: 1 }] }
    ],
    ['science', 'nature', 'infrastructure'],
    4,
    ['junior', 'academy', 'pro'],
    'Advanced'
  ),
  makeEnvBenchmark(
    'ENGINEERING_TOWN',
    'Engineering Town',
    'Design smart infrastructure connecting clean energy, bridges, and homes.',
    '2 Wind Energy Turbines, an Arch Bridge, Solar Science Lab, and Cozy Cottage connected cleanly.',
    [
      { objectCode: 'WIND_TURBINE', minQty: 2, suggestedX: 1, suggestedY: 1, positions: [{ x: 1, y: 1 }, { x: 4, y: 1 }] },
      { objectCode: 'WOODEN_BRIDGE', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'SOLAR_LAB', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] },
      { objectCode: 'COZY_COTTAGE', minQty: 1, suggestedX: 2, suggestedY: 2, positions: [{ x: 2, y: 2 }] }
    ],
    ['infrastructure', 'building', 'science'],
    4,
    ['junior', 'academy', 'pro'],
    'Intermediate'
  ),
  makeEnvBenchmark(
    'KNOWLEDGE_CITY',
    'Knowledge City',
    'Design an inspiring academic campus with libraries, serene gardens, and study spaces.',
    'Grand Library Hall flanked by 2 Blooming Oak Trees, a Tranquil Pond, and a Star Observatory Dome.',
    [
      { objectCode: 'LIBRARY_HALL', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'OAK_TREE', minQty: 2, suggestedX: 1, suggestedY: 2, positions: [{ x: 1, y: 2 }, { x: 3, y: 2 }] },
      { objectCode: 'KOI_POND', minQty: 1, suggestedX: 4, suggestedY: 1, positions: [{ x: 4, y: 1 }] },
      { objectCode: 'OBSERVATORY', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] }
    ],
    ['building', 'nature', 'decoration'],
    4,
    ['academy', 'pro', 'senior'],
    'Intermediate'
  ),
  makeEnvBenchmark(
    'HISTORICAL_WORLD',
    'Historical World',
    'Restore a timeless heritage site with classic stone halls, bridges, and gardens.',
    'Grand Library Hall, Arch Bridge, 2 Rainbow Flower Beds, a Blooming Oak Tree, and a Tranquil Pond.',
    [
      { objectCode: 'LIBRARY_HALL', minQty: 1, suggestedX: 2, suggestedY: 1, positions: [{ x: 2, y: 1 }] },
      { objectCode: 'WOODEN_BRIDGE', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] },
      { objectCode: 'FLOWER_BED', minQty: 2, suggestedX: 1, suggestedY: 2, positions: [{ x: 1, y: 2 }, { x: 2, y: 2 }] },
      { objectCode: 'OAK_TREE', minQty: 1, suggestedX: 1, suggestedY: 1, positions: [{ x: 1, y: 1 }] },
      { objectCode: 'KOI_POND', minQty: 1, suggestedX: 4, suggestedY: 2, positions: [{ x: 4, y: 2 }] }
    ],
    ['building', 'infrastructure', 'nature'],
    4,
    ['junior', 'academy', 'pro', 'senior'],
    'Intermediate'
  ),
  makeEnvBenchmark(
    'NATURE_RESERVE',
    'Nature Reserve',
    'Create a flourishing conservation park with trees, flowers, water, and a greenhouse.',
    '2 Blooming Oak Trees, Botanical Greenhouse, 2 Rainbow Flower Beds, and a Tranquil Pond.',
    [
      { objectCode: 'OAK_TREE', minQty: 2, suggestedX: 1, suggestedY: 1, positions: [{ x: 1, y: 1 }, { x: 2, y: 1 }] },
      { objectCode: 'GREENHOUSE', minQty: 1, suggestedX: 3, suggestedY: 1, positions: [{ x: 3, y: 1 }] },
      { objectCode: 'FLOWER_BED', minQty: 2, suggestedX: 2, suggestedY: 2, positions: [{ x: 2, y: 2 }, { x: 3, y: 2 }] },
      { objectCode: 'KOI_POND', minQty: 1, suggestedX: 4, suggestedY: 2, positions: [{ x: 4, y: 2 }] }
    ],
    ['nature', 'decoration'],
    4,
    ALL_COHORTS,
    'Beginner'
  ),
  // AI Pet Academy Master Benchmark
  {
    id: 'bench_pet_academy',
    scenarioCode: 'SCEN_PET_CARE_TRAIN',
    experienceId: 'pet_academy',
    environmentOrActivityCode: 'PET_CARE_TRAIN',
    name: 'AI Pet Academy — Care, Training & Growth Challenge',
    adminDescription: 'Confidential Admin benchmark evaluating pet adoption, care balance, training level, and accessories.',
    studentInstructions: 'Help your virtual pet stay happy, energetic, clean, trained, and accessorized!',
    idealSceneSummary: 'Adopted companion at Level 2+, 80%+ avg Happiness/Energy/Cleanliness, 1+ equipped accessory, and active training XP.',
    idealObjects: [],
    requiredCategories: ['care', 'training', 'accessories'],
    minTotalStructures: 1,
    minPetLevel: 2,
    minPetHappiness: 80,
    minPetAccessories: 1,
    objectives: [
      'Adopt and name a virtual companion (25%)',
      'Maintain balanced Happiness, Energy, and Cleanliness averaging 80%+ (30%)',
      'Equip at least 1 unlocked pet accessory or habitat item (20%)',
      'Train or Explore to reach Academy Level 2+ (15%)',
      'Earn active Pet XP through positive engagement (10%)'
    ],
    scoringCriteria: STANDARD_PET_CRITERIA,
    qualifyingThresholdPct: 50,
    tierRewards: DEFAULT_TIER_REWARDS,
    ageCohorts: ALL_COHORTS,
    difficulty: 'Beginner',
    version: 1,
    status: 'published',
    updatedAt: NOW
  }
];
