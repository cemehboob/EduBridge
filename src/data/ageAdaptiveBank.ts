import { AgeCohortId, ExamType, IELTSPracticeTest, MockTest, PracticeTestQuestion } from '../types';
import type { CohortQuizQuestion } from './cohortQuizzesData';
import { deduplicateQuestionList } from '../utils/questionDeduplicator';
import { EXTRA_COHORT_TOPICS } from './ageAdaptiveExtraTopics';

export interface AgeCohortConfig {
  id: AgeCohortId;
  minAge: number;
  maxAge: number;
  label: string;
  difficulty: 'Foundation' | 'Standard' | 'Advanced';
  targetScore: string;
  durationMin: number;
  eduLevel: string;
}

export const AGE_COHORT_CONFIGS: Record<AgeCohortId, AgeCohortConfig> = {
  early: {
    id: 'early',
    minAge: 5,
    maxAge: 8,
    label: 'Ages 5–8 (Early Primary & Phonics)',
    difficulty: 'Foundation',
    targetScore: 'Starter Level',
    durationMin: 15,
    eduLevel: 'Early Primary & Phonics (Ages 5–8)'
  },
  junior: {
    id: 'junior',
    minAge: 9,
    maxAge: 14,
    label: 'Ages 9–14 (Elementary & Middle School)',
    difficulty: 'Foundation',
    targetScore: 'Band 5.5–6.5 / Junior Level',
    durationMin: 20,
    eduLevel: 'Elementary & Middle School (Ages 9–14)'
  },
  academy: {
    id: 'academy',
    minAge: 15,
    maxAge: 24,
    label: 'Ages 15–24 (High School & College Prep)',
    difficulty: 'Standard',
    targetScore: 'Band 7.5+ / Academic',
    durationMin: 30,
    eduLevel: 'High School & College Prep (Ages 15–24)'
  },
  pro: {
    id: 'pro',
    minAge: 25,
    maxAge: 54,
    label: 'Ages 25–54 (Professional & Career Fluency)',
    difficulty: 'Advanced',
    targetScore: 'Band 8.0–9.0 / Executive',
    durationMin: 35,
    eduLevel: 'Professional & Career Fluency (Ages 25–54)'
  },
  senior: {
    id: 'senior',
    minAge: 55,
    maxAge: 60,
    label: 'Ages 55–60+ (Golden Age & Lifelong Learning)',
    difficulty: 'Standard',
    targetScore: 'Clear Mastery / Lifelong',
    durationMin: 25,
    eduLevel: 'Golden Age & Lifelong Learning (Ages 55+)'
  }
};

interface TopicTemplate {
  subject: string;
  passage: string;
  audioTranscript: string;
  facts: {
    prompt: string;
    options: string[];
    correct: string;
    explanation: string;
  }[];
  writingPrompt: string;
  writingSample: string;
  speakingPrompt: string;
  speakingSample: string;
}

const COHORT_TOPICS: Record<AgeCohortId, TopicTemplate[]> = {
  early: [
    {
      subject: 'Friendly Forest Animals',
      passage: 'A little brown squirrel named Sammy lives in a tall oak tree. Every morning, Sammy collects five shiny acorns and shares two with his friend Bella the rabbit.',
      audioTranscript: 'Hello! Today we visit the sunny forest. Sammy the squirrel climbs the big oak tree and waves hello to Bella the rabbit.',
      facts: [
        { prompt: 'Where does Sammy the squirrel live?', options: ['In a tall oak tree', 'Under the ocean', 'Inside a red bus', 'On the moon'], correct: 'In a tall oak tree', explanation: 'Sammy lives in a tall oak tree in the forest.' },
        { prompt: 'What does Sammy collect every morning?', options: ['Shiny acorns', 'Snowballs', 'Toy cars', 'Seashells'], correct: 'Shiny acorns', explanation: 'The story says Sammy collects five shiny acorns.' },
        { prompt: 'Who is Sammy’s friend?', options: ['Bella the rabbit', 'A giant whale', 'A purple dragon', 'A robot'], correct: 'Bella the rabbit', explanation: 'Bella the rabbit is Sammy’s friendly neighbor.' },
        { prompt: 'Which word rhymes with TREE?', options: ['Bee', 'Dog', 'Cup', 'Hat'], correct: 'Bee', explanation: 'Tree and Bee share the same "-ee" ending sound.' },
        { prompt: 'If Sammy has 5 acorns and gives away 2, how many are left?', options: ['3', '5', '7', '1'], correct: '3', explanation: '5 minus 2 equals 3 acorns left.' }
      ],
      writingPrompt: 'Write 2 simple sentences about your favorite animal and what it likes to eat.',
      writingSample: 'My favorite animal is a friendly cat. It likes to drink warm milk and play with a ball.',
      speakingPrompt: 'Say hello and tell us the name of your favorite animal and its color.',
      speakingSample: 'Hello! My favorite animal is a brown puppy because it is very playful.'
    },
    {
      subject: 'Colors, Shapes & Fruits',
      passage: 'At the fruit stand, Maya picks a bright yellow banana, a round red apple, and a sweet green pear. Her basket looks like a rainbow!',
      audioTranscript: 'Let us count the colorful fruits in Maya’s basket: one yellow banana, one round red apple, and one sweet green pear.',
      facts: [
        { prompt: 'What color is Maya’s banana?', options: ['Yellow', 'Blue', 'Purple', 'Black'], correct: 'Yellow', explanation: 'Bananas in the story are bright yellow.' },
        { prompt: 'Which shape describes the red apple?', options: ['Round', 'Square', 'Triangle', 'Star'], correct: 'Round', explanation: 'An apple is round like a ball.' },
        { prompt: 'What color is the sweet pear?', options: ['Green', 'Orange', 'Pink', 'Grey'], correct: 'Green', explanation: 'The story describes a sweet green pear.' },
        { prompt: 'How many fruits did Maya pick in total?', options: ['3', '1', '6', '10'], correct: '3', explanation: 'She picked 1 banana + 1 apple + 1 pear = 3 fruits.' },
        { prompt: 'Which word starts with the same sound as APPLE?', options: ['Ant', 'Ball', 'Cat', 'Sun'], correct: 'Ant', explanation: 'Both Apple and Ant start with the short "a" sound.' }
      ],
      writingPrompt: 'Write 2 short sentences naming your favorite fruit and its color.',
      writingSample: 'I like sweet red strawberries. They taste yummy in the morning.',
      speakingPrompt: 'Name three colors you can see in your room right now.',
      speakingSample: 'I can see blue on my shirt, white on the wall, and green on my notebook.'
    },
    {
      subject: 'Sunny Weather & Seasons',
      passage: 'In spring, warm rain helps little flowers grow. In summer, the bright sun shines in the blue sky and children play in the park.',
      audioTranscript: 'Look outside the window! When it rains gently in spring, colorful flowers open up and smile at the sun.',
      facts: [
        { prompt: 'What helps little flowers grow in spring?', options: ['Warm rain', 'Snowstorms', 'Loud thunder', 'Dark caves'], correct: 'Warm rain', explanation: 'Plants need gentle rain and sunlight to grow.' },
        { prompt: 'What shines in the blue sky during summer?', options: ['The bright sun', 'A silver spoon', 'A green frog', 'A train'], correct: 'The bright sun', explanation: 'The sun shines brightly in summer.' },
        { prompt: 'Which word is the opposite of HOT?', options: ['Cold', 'Big', 'Fast', 'Tall'], correct: 'Cold', explanation: 'Cold is the opposite of hot.' },
        { prompt: 'Where do children play in summer?', options: ['In the park', 'Inside a refrigerator', 'Under a bed', 'In a freezer'], correct: 'In the park', explanation: 'Children enjoy playing outdoors in the park.' },
        { prompt: 'Which word rhymes with SUN?', options: ['Fun', 'Cat', 'Box', 'Pen'], correct: 'Fun', explanation: 'Sun and Fun rhyme with the "-un" sound.' }
      ],
      writingPrompt: 'Write 2 sentences about what you like to do on a sunny day.',
      writingSample: 'On a sunny day, I ride my bike in the park. I also eat cold ice cream.',
      speakingPrompt: 'Tell us what the weather is like today and what clothes you are wearing.',
      speakingSample: 'Today is sunny and warm, so I am wearing a light blue t-shirt.'
    },
    {
      subject: 'My Family & Kind Helpers',
      passage: 'Leo helps his mom water the garden plants every afternoon. His big sister Mia reads him a fun bedtime story before sleep.',
      audioTranscript: 'Helping at home makes everyone happy! Leo waters the green plants, and Mia reads a cheerful story.',
      facts: [
        { prompt: 'What does Leo help his mom do?', options: ['Water the garden plants', 'Drive a tractor', 'Fly an airplane', 'Paint a bridge'], correct: 'Water the garden plants', explanation: 'Leo waters the garden plants every afternoon.' },
        { prompt: 'Who reads Leo a bedtime story?', options: ['His sister Mia', 'A fire truck', 'A goldfish', 'A cloud'], correct: 'His sister Mia', explanation: 'Mia reads Leo a story before sleep.' },
        { prompt: 'When does Leo water the plants?', options: ['Every afternoon', 'At midnight', 'Only in winter', 'Never'], correct: 'Every afternoon', explanation: 'The story states every afternoon.' },
        { prompt: 'Which word means the same as HAPPY?', options: ['Glad', 'Sad', 'Angry', 'Sleepy'], correct: 'Glad', explanation: 'Glad and happy mean feeling joyful.' },
        { prompt: 'How do you spell the number 2?', options: ['Two', 'Too', 'Toe', 'Tea'], correct: 'Two', explanation: 'T-W-O is the number 2.' }
      ],
      writingPrompt: 'Write 2 sentences about one kind thing you do to help your family.',
      writingSample: 'I put my toys back in the box after playing. My mom smiles and says thank you.',
      speakingPrompt: 'Say thank you to someone in your family and tell us why.',
      speakingSample: 'Thank you to my dad for helping me tie my shoes every morning.'
    },
    {
      subject: 'Ocean Friends & Boats',
      passage: 'A little blue boat sails gently over the calm sea. Under the water, three orange fish swim happily past a starfish.',
      audioTranscript: 'Splash, splash! Listen to the gentle ocean waves as three bright orange fish swim near a pink starfish.',
      facts: [
        { prompt: 'What color is the little boat?', options: ['Blue', 'Black', 'Brown', 'Grey'], correct: 'Blue', explanation: 'The passage mentions a little blue boat.' },
        { prompt: 'How many orange fish are swimming?', options: ['Three', 'One', 'Nine', 'Zero'], correct: 'Three', explanation: 'Three orange fish swim under the water.' },
        { prompt: 'What sea animal looks like a star?', options: ['Starfish', 'Elephant', 'Giraffe', 'Kangaroo'], correct: 'Starfish', explanation: 'A starfish has five arms shaped like a star.' },
        { prompt: 'Which word rhymes with BOAT?', options: ['Coat', 'Tree', 'Car', 'Milk'], correct: 'Coat', explanation: 'Boat and Coat rhyme with the "-oat" sound.' },
        { prompt: 'Where does a fish live?', options: ['In water', 'In a birdhouse', 'On a bicycle', 'In a shoe'], correct: 'In water', explanation: 'Fish breathe and swim in water.' }
      ],
      writingPrompt: 'Write 2 simple sentences about a boat or a fish.',
      writingSample: 'A little fish swims in the blue sea. It has bright orange fins.',
      speakingPrompt: 'Imagine you are on a small boat. Describe two things you see.',
      speakingSample: 'I see white clouds above me and blue water all around my boat.'
    }
  ],
  junior: [
    {
      subject: 'Our Amazing Solar System',
      passage: 'The Solar System has eight planets orbiting the Sun. Earth is the third planet from the Sun and is the only known world with liquid oceans on its surface. Mars, known as the Red Planet, gets its color from iron oxide dust.',
      audioTranscript: 'Welcome to Junior Space Club! Today we learn why Mars looks red from space and how Earth stays at just the right temperature for liquid water.',
      facts: [
        { prompt: 'How many planets orbit the Sun in our Solar System?', options: ['Eight', 'Five', 'Twelve', 'Two'], correct: 'Eight', explanation: 'There are eight recognized planets in our Solar System.' },
        { prompt: 'Which planet is third from the Sun?', options: ['Earth', 'Mars', 'Venus', 'Jupiter'], correct: 'Earth', explanation: 'Mercury is 1st, Venus is 2nd, and Earth is 3rd from the Sun.' },
        { prompt: 'Why is Mars called the Red Planet?', options: ['Iron oxide dust on its surface', 'Red oceans', 'Lava clouds', 'Red trees'], correct: 'Iron oxide dust on its surface', explanation: 'Rusty iron oxide dust gives Mars its reddish color.' },
        { prompt: 'What makes Earth special for living things?', options: ['Liquid oceans on its surface', 'No atmosphere', 'Freezing rings', 'Zero gravity'], correct: 'Liquid oceans on its surface', explanation: 'Liquid water supports life on Earth.' },
        { prompt: 'Which word best matches ORBITING?', options: ['Circling around', 'Digging under', 'Hiding behind', 'Stopping near'], correct: 'Circling around', explanation: 'To orbit means to travel in a curved path around an object.' }
      ],
      writingPrompt: 'Write a short paragraph (4–5 sentences) explaining which planet you would like to visit and why.',
      writingSample: 'I would like to visit Saturn because it has beautiful icy rings. Scientists say the rings are made of ice and rock pieces. Looking at Saturn through a telescope is exciting, and seeing it up close would be unforgettable.',
      speakingPrompt: 'Describe one interesting fact about Earth or Mars in 30 seconds.',
      speakingSample: 'Earth is the third planet from the Sun and has liquid oceans that help plants, animals, and people survive.'
    },
    {
      subject: 'How the Water Cycle Works',
      passage: 'Water moves continuously around Earth in the water cycle. Sunlight warms rivers and oceans, turning liquid water into invisible vapor through evaporation. High in the cool sky, vapor condenses into clouds and falls back as rain or snow.',
      audioTranscript: 'Have you ever wondered where raindrops come from? Let us follow a tiny drop of water as it rises into the sky and returns to a mountain stream.',
      facts: [
        { prompt: 'What warms rivers and oceans to start evaporation?', options: ['Sunlight', 'Moonlight', 'Windmills', 'Streetlights'], correct: 'Sunlight', explanation: 'Heat from the Sun turns liquid water into water vapor.' },
        { prompt: 'What happens when water vapor cools high in the sky?', options: ['It condenses into clouds', 'It turns into sand', 'It disappears forever', 'It becomes metal'], correct: 'It condenses into clouds', explanation: 'Cooling vapor condenses into tiny droplets that form clouds.' },
        { prompt: 'What do we call rain or snow falling from clouds?', options: ['Precipitation', 'Evaporation', 'Erosion', 'Magnetism'], correct: 'Precipitation', explanation: 'Precipitation is water falling from the atmosphere as rain, snow, or hail.' },
        { prompt: 'Where does most evaporation happen on Earth?', options: ['Oceans and rivers', 'Inside caves', 'On mountaintops only', 'Under rocks'], correct: 'Oceans and rivers', explanation: 'Oceans hold most of Earth’s surface water.' },
        { prompt: 'Why is the water cycle important?', options: ['It refreshes fresh water for plants and people', 'It stops all wind', 'It makes days shorter', 'It dries up all lakes'], correct: 'It refreshes fresh water for plants and people', explanation: 'The cycle distributes fresh water across land.' }
      ],
      writingPrompt: 'Write 4–5 sentences describing what happens to a drop of water during a rainy day.',
      writingSample: 'First, the sun warms water in the ocean until it rises as vapor. Next, the vapor cools in the sky and forms a dark cloud. When the cloud gets heavy, rain falls onto gardens and refills rivers.',
      speakingPrompt: 'Explain why saving clean water at home and school matters.',
      speakingSample: 'Saving water helps make sure there is enough clean water for drinking, farming, and wildlife even during dry months.'
    },
    {
      subject: 'Rainforest Wildlife & Habitats',
      passage: 'Tropical rainforests cover only a small part of Earth’s land, yet they are home to more than half of all plant and animal species. Tall canopy trees block harsh sunlight and create cool, shady layers underneath.',
      audioTranscript: 'Step into the Amazon rainforest! Listen carefully—you can hear colorful macaws calling from the leafy canopy high above the forest floor.',
      facts: [
        { prompt: 'Roughly what share of plant and animal species live in tropical rainforests?', options: ['More than half', 'Less than 1%', 'None', 'Exactly 10 species'], correct: 'More than half', explanation: 'Rainforests have extraordinary biodiversity.' },
        { prompt: 'What does the tall tree canopy do?', options: ['Blocks harsh sunlight and creates shade', 'Freezes the river', 'Stops all rain forever', 'Burns leaves'], correct: 'Blocks harsh sunlight and creates shade', explanation: 'The canopy acts like a giant green umbrella.' },
        { prompt: 'Which bird is mentioned in the audio guide?', options: ['Macaw', 'Penguin', 'Ostrich', 'Seagull'], correct: 'Macaw', explanation: 'Macaws live in tropical rainforest canopies.' },
        { prompt: 'What does SPECIES mean?', options: ['A distinct group of living plants or animals', 'A type of mountain', 'A weather storm', 'A building tool'], correct: 'A distinct group of living plants or animals', explanation: 'A species is a specific kind of organism.' },
        { prompt: 'How can students help protect forests?', options: ['Recycle paper and plant trees', 'Waste notebooks', 'Litter in parks', 'Cut young saplings'], correct: 'Recycle paper and plant trees', explanation: 'Recycling paper reduces the need to cut down trees.' }
      ],
      writingPrompt: 'Write a short paragraph about your favorite wild animal and how its habitat helps it survive.',
      writingSample: 'The Bengal tiger lives in forests and tall grasslands. Its orange and black stripes help it hide among shadows and tall grass. Protecting forests keeps tigers safe with plenty of food and space.',
      speakingPrompt: 'Describe one way we can keep our local environment clean.',
      speakingSample: 'We can put trash in recycling bins and plant trees in our neighborhood parks.'
    },
    {
      subject: 'School Science Fair Discovery',
      passage: 'Maya and Omar built a small solar-powered fan for their middle school science fair. When they placed the solar panel under a bright lamp, the fan blades spun smoothly without using any batteries.',
      audioTranscript: 'Welcome to the School Science Fair! Maya and Omar are demonstrating how clean solar energy turns light directly into electricity.',
      facts: [
        { prompt: 'What powered Maya and Omar’s fan?', options: ['A solar panel', 'AA batteries', 'Gasoline', 'Steam'], correct: 'A solar panel', explanation: 'A solar panel converts light energy into electrical energy.' },
        { prompt: 'What happened when the panel was placed under a bright lamp?', options: ['The fan blades spun smoothly', 'The lamp broke', 'The fan froze', 'Batteries leaked'], correct: 'The fan blades spun smoothly', explanation: 'Light from the lamp powered the solar panel.' },
        { prompt: 'Why is solar power called "clean energy"?', options: ['It does not create smoke or pollution', 'It uses soap', 'It only works indoors', 'It uses coal'], correct: 'It does not create smoke or pollution', explanation: 'Solar energy generates electricity without burning fossil fuels.' },
        { prompt: 'Which skill did Maya and Omar practice together?', options: ['Teamwork and experimenting', 'Sleeping in class', 'Ignoring measurements', 'Hiding results'], correct: 'Teamwork and experimenting', explanation: 'They collaborated to design and test their project.' },
        { prompt: 'What happens if you cover the solar panel with thick cardboard?', options: ['The fan stops spinning', 'The fan spins faster', 'It turns into a heater', 'It plays music'], correct: 'The fan stops spinning', explanation: 'Blocking light stops electricity generation.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a science experiment or project you would enjoy building.',
      writingSample: 'I would like to build a mini volcano using baking soda and vinegar. When they mix, safe gas bubbles push foam out like lava. It is a fun way to learn about chemical reactions.',
      speakingPrompt: 'Explain what you enjoy most about science or math class.',
      speakingSample: 'I enjoy doing hands-on experiments because seeing how things work in real life makes learning exciting.'
    },
    {
      subject: 'Healthy Habits & Daily Energy',
      passage: 'Eating a balanced breakfast with whole grains, fruit, and protein gives students steady energy for morning classes. Drinking water and getting 9 hours of sleep also help the brain focus and remember new lessons.',
      audioTranscript: 'Good morning, students! Remember that your brain works best when you eat nutritious food, drink water, and get enough sleep at night.',
      facts: [
        { prompt: 'What does a balanced breakfast provide?', options: ['Steady energy for morning classes', 'Instant tiredness', 'Sore muscles', 'Zero focus'], correct: 'Steady energy for morning classes', explanation: 'Whole grains, fruit, and protein fuel the body and brain.' },
        { prompt: 'How many hours of sleep help school-age students focus?', options: ['Around 9 hours', '2 hours', '1 hour', '20 hours'], correct: 'Around 9 hours', explanation: 'School-age learners need 9+ hours of quality sleep.' },
        { prompt: 'What drink helps keep the body hydrated?', options: ['Clean water', 'Sugary soda only', 'Salty seawater', 'Vinegar'], correct: 'Clean water', explanation: 'Water is the healthiest way to stay hydrated.' },
        { prompt: 'Which word means the same as FOCUS?', options: ['Concentrate', 'Forget', 'Wander', 'Nap'], correct: 'Concentrate', explanation: 'Focusing means paying close attention.' },
        { prompt: 'Which snack is healthiest after school?', options: ['Apple slices with nuts', 'Five candy bars', 'Deep-fried chips only', 'Frosting'], correct: 'Apple slices with nuts', explanation: 'Fruit and nuts provide vitamins and healthy energy.' }
      ],
      writingPrompt: 'Write 4–5 sentences about your healthy morning routine.',
      writingSample: 'Every morning I wake up at seven o’clock and brush my teeth. Then I eat oatmeal with sliced bananas and drink a glass of water. This routine helps me feel awake and ready to learn at school.',
      speakingPrompt: 'Share two healthy habits that help you feel energetic.',
      speakingSample: 'Playing soccer outdoors and going to bed on time help me stay strong and focused.'
    }
  ],
  academy: [
    {
      subject: 'Renewable Energy Transitions',
      passage: 'Global power grids are shifting from coal-fired generation toward utility-scale solar and wind installations paired with lithium-iron-phosphate battery storage. While intermittent weather patterns once limited grid reliability, modern forecasting algorithms and interconnected regional grids now balance supply and demand efficiently.',
      audioTranscript: 'In today’s university lecture, we examine how grid-scale battery storage solves the intermittency challenge of solar and wind power across national electricity networks.',
      facts: [
        { prompt: 'What technology helps address intermittent weather in solar and wind power?', options: ['Battery storage and forecasting algorithms', 'Disconnecting all regional grids', 'Burning more coal at noon', 'Removing transmission lines'], correct: 'Battery storage and forecasting algorithms', explanation: 'Storage and forecasting stabilize supply when wind or sun fluctuates.' },
        { prompt: 'What does INTERMITTENT mean in this passage?', options: ['Occurring at irregular intervals, not continuous', 'Permanent and unchanging', 'Underground', 'Extremely loud'], correct: 'Occurring at irregular intervals, not continuous', explanation: 'Sunlight and wind vary over time rather than staying constant.' },
        { prompt: 'Why are interconnected regional grids advantageous?', options: ['Surplus power from one region can support another', 'They eliminate the need for cables', 'They double fossil fuel waste', 'They prevent electricity flow'], correct: 'Surplus power from one region can support another', explanation: 'Regional sharing smooths out local weather variations.' },
        { prompt: 'Which battery chemistry is mentioned in the passage?', options: ['Lithium-iron-phosphate', 'Lead-acid only', 'Nickel-cadmium', 'Alkaline'], correct: 'Lithium-iron-phosphate', explanation: 'The passage explicitly cites lithium-iron-phosphate storage.' },
        { prompt: 'What is the main idea of the passage?', options: ['Modern storage and grids make renewables reliable', 'Coal is cleaner than solar', 'Wind turbines cannot connect to grids', 'Forecasting is impossible'], correct: 'Modern storage and grids make renewables reliable', explanation: 'The passage explains how engineering solves renewable intermittency.' }
      ],
      writingPrompt: 'Write an academic paragraph (120+ words) evaluating one benefit and one challenge of transitioning to renewable energy.',
      writingSample: 'Transitioning to renewable energy significantly reduces greenhouse gas emissions and lowers long-term fuel dependence. Solar and wind installations now generate electricity at competitive costs in many regions. However, upgrading aging transmission lines and expanding battery storage require substantial upfront investment. With coordinated policy and engineering innovation, countries can achieve both environmental sustainability and grid reliability.',
      speakingPrompt: 'Speak for 45 seconds about whether governments should subsidize clean energy technology.',
      speakingSample: 'Governments should support clean energy research and grid upgrades because early subsidies accelerate innovation, lower manufacturing costs, and reduce long-term climate risks.'
    },
    {
      subject: 'Marine Coral Reef Ecosystems',
      passage: 'Coral reefs occupy less than one percent of the ocean floor yet shelter nearly twenty-five percent of all marine species. Rising sea surface temperatures cause coral bleaching, a stress response in which corals expel symbiotic algae that provide both vibrant color and essential nutrients.',
      audioTranscript: 'Welcome to Marine Biology 101. Listen closely as Dr. Patel explains the delicate symbiosis between reef-building corals and microscopic algae.',
      facts: [
        { prompt: 'What percentage of marine species depend on coral reefs?', options: ['Nearly 25%', 'Under 1%', 'Exactly 90%', '0%'], correct: 'Nearly 25%', explanation: 'Reefs support roughly a quarter of all marine biodiversity.' },
        { prompt: 'What triggers coral bleaching?', options: ['Rising sea surface temperatures', 'Excessive snow', 'Lack of salt', 'Deep ocean currents only'], correct: 'Rising sea surface temperatures', explanation: 'Thermal stress causes corals to expel their symbiotic algae.' },
        { prompt: 'What do symbiotic algae provide to corals?', options: ['Color and essential nutrients', 'Plastic shells', 'Freshwater', 'Sandstone'], correct: 'Color and essential nutrients', explanation: 'Algae photosynthesize nutrients for the coral host.' },
        { prompt: 'What does SYMBIOTIC mean?', options: ['A mutually beneficial biological relationship', 'A volcanic eruption', 'A predatory chase', 'A mineral deposit'], correct: 'A mutually beneficial biological relationship', explanation: 'Corals and algae both benefit from living together.' },
        { prompt: 'Why is reef loss concerning for coastal communities?', options: ['Reefs buffer shorelines from storm waves and support fisheries', 'Reefs block sunlight from beaches', 'Reefs cause droughts', 'Reefs attract hurricanes'], correct: 'Reefs buffer shorelines from storm waves and support fisheries', explanation: 'Healthy reefs protect coasts and sustain food webs.' }
      ],
      writingPrompt: 'Write a structured paragraph explaining the causes and ecological consequences of coral bleaching.',
      writingSample: 'Coral bleaching occurs primarily when ocean temperatures rise above normal seasonal thresholds, forcing corals to expel the photosynthetic algae living in their tissues. Without these algae, corals turn white and lose their main energy source. Prolonged bleaching weakens entire reef ecosystems, threatening fish nurseries and coastal storm protection.',
      speakingPrompt: 'Explain why protecting marine biodiversity matters for future generations.',
      speakingSample: 'Marine biodiversity maintains healthy ocean food chains, supports coastal livelihoods, and provides resources for medicine and climate resilience.'
    },
    {
      subject: 'Digital Literacy & Critical Reading',
      passage: 'In an era of rapid online publishing, digital literacy requires evaluating source credibility before sharing information. Cross-checking primary citations, examining author expertise, and distinguishing empirical data from opinion prevent misinformation from spreading.',
      audioTranscript: 'Today’s seminar focuses on three practical steps every college student can use to verify an online article in under two minutes.',
      facts: [
        { prompt: 'What is a key practice of digital literacy?', options: ['Evaluating source credibility before sharing', 'Sharing every headline immediately', 'Ignoring citations', 'Reading only comments'], correct: 'Evaluating source credibility before sharing', explanation: 'Verification stops misinformation before it spreads.' },
        { prompt: 'Which of the following helps verify an article?', options: ['Cross-checking primary citations', 'Counting font colors', 'Checking page ads', 'Guessing the author'], correct: 'Cross-checking primary citations', explanation: 'Primary sources confirm whether claims are supported by evidence.' },
        { prompt: 'What does EMPIRICAL DATA refer to?', options: ['Information verified by observation or experiment', 'Personal rumors', 'Fictional stories', 'Advertisements'], correct: 'Information verified by observation or experiment', explanation: 'Empirical evidence comes from measurable observation.' },
        { prompt: 'Why should readers distinguish data from opinion?', options: ['Opinions reflect viewpoints while data tests facts', 'Data is always false', 'Opinions are mathematical formulas', 'There is no difference'], correct: 'Opinions reflect viewpoints while data tests facts', explanation: 'Separating fact from commentary improves critical judgment.' },
        { prompt: 'What is the tone of the passage?', options: ['Informative and analytical', 'Sarcastic', 'Poetic', 'Panic-stricken'], correct: 'Informative and analytical', explanation: 'It objectively outlines verification practices.' }
      ],
      writingPrompt: 'Write a short academic response explaining why source verification is essential in university research.',
      writingSample: 'Source verification ensures that academic arguments rest on reliable, peer-reviewed evidence rather than unverified claims. Checking primary data protects researchers from repeating flawed statistics and strengthens the credibility of their own conclusions.',
      speakingPrompt: 'Describe how you decide whether a news article or website is trustworthy.',
      speakingSample: 'I check who published the article, look for links to original studies or official reports, and compare it with at least one other reputable source.'
    },
    {
      subject: 'Urban Architecture & Green Cities',
      passage: 'Modern urban planners increasingly integrate vertical gardens, permeable pavements, and shaded pedestrian corridors into dense cities. These green infrastructure features absorb stormwater runoff and reduce urban heat-island temperatures by several degrees.',
      audioTranscript: 'Listen to an urban architect explain how replacing dark asphalt with permeable surfaces and green roofs cools crowded city neighborhoods.',
      facts: [
        { prompt: 'What is one benefit of permeable pavements?', options: ['They absorb stormwater runoff', 'They increase flooding', 'They trap extra heat', 'They block sidewalks'], correct: 'They absorb stormwater runoff', explanation: 'Permeable surfaces allow rainwater to drain into the soil.' },
        { prompt: 'What problem do vertical gardens help reduce?', options: ['The urban heat-island effect', 'Ocean tides', 'Mountain snowfall', 'Rural farming'], correct: 'The urban heat-island effect', explanation: 'Vegetation cools surfaces through shade and transpiration.' },
        { prompt: 'What does INTEGRATE mean here?', options: ['Combine smoothly into a whole system', 'Destroy completely', 'Separate by force', 'Ignore'], correct: 'Combine smoothly into a whole system', explanation: 'Planners weave green elements into city design.' },
        { prompt: 'Which feature encourages walking in hot cities?', options: ['Shaded pedestrian corridors', 'Unshaded highways', 'Concrete walls', 'Closed parks'], correct: 'Shaded pedestrian corridors', explanation: 'Shade makes walking comfortable and safe.' },
        { prompt: 'Who designs these city improvements?', options: ['Urban planners and architects', 'Deep-sea divers', 'Astronomers', 'Pilots'], correct: 'Urban planners and architects', explanation: 'Urban planners design sustainable city layouts.' }
      ],
      writingPrompt: 'Write a paragraph describing two changes that would make your city or town greener and more livable.',
      writingSample: 'Adding shaded bike lanes and planting native trees along main streets would make our city both cooler and safer for commuters. In addition, converting unused rooftops into community gardens would absorb rainwater and provide fresh produce locally.',
      speakingPrompt: 'Discuss whether cities should prioritize public parks or wider roads.',
      speakingSample: 'Cities should prioritize public parks and reliable transit because green spaces improve mental health, cool neighborhoods, and reduce traffic congestion.'
    },
    {
      subject: 'Cognitive Psychology & Memory',
      passage: 'Research in cognitive psychology demonstrates that spaced repetition—reviewing material at gradually increasing intervals—produces stronger long-term retention than last-minute cramming. Active recall, such as self-testing without notes, further reinforces neural pathways.',
      audioTranscript: 'Before your final exams, let us look at what memory research says about why testing yourself beats simply re-reading highlighted textbooks.',
      facts: [
        { prompt: 'What is spaced repetition?', options: ['Reviewing material at gradually increasing intervals', 'Reading everything once at midnight', 'Skipping review entirely', 'Highlighting every sentence'], correct: 'Reviewing material at gradually increasing intervals', explanation: 'Spacing study sessions strengthens memory consolidation.' },
        { prompt: 'Why is active recall effective?', options: ['Self-testing reinforces memory retrieval pathways', 'It avoids thinking', 'It takes no effort', 'It erases old notes'], correct: 'Self-testing reinforces memory retrieval pathways', explanation: 'Retrieving answers from memory builds stronger recall.' },
        { prompt: 'Which habit is less effective for long-term retention?', options: ['Last-minute cramming', 'Spaced practice', 'Practice quizzes', 'Teaching a friend'], correct: 'Last-minute cramming', explanation: 'Cramming leads to rapid forgetting after the exam.' },
        { prompt: 'What does RETENTION mean?', options: ['The ability to keep and remember information', 'Forgetting quickly', 'Writing fast', 'Listening to music'], correct: 'The ability to keep and remember information', explanation: 'Retention measures how well learned material stays in memory.' },
        { prompt: 'How can students apply this research daily?', options: ['Do short daily quizzes instead of passive re-reading', 'Study only once a month', 'Copy textbooks word for word', 'Skip sleep'], correct: 'Do short daily quizzes instead of passive re-reading', explanation: 'Short, frequent self-tests maximize learning.' }
      ],
      writingPrompt: 'Write an academic paragraph comparing active recall with passive re-reading for exam preparation.',
      writingSample: 'While passive re-reading creates a comforting illusion of familiarity, it rarely tests whether a student can reproduce concepts under exam pressure. Active recall, by contrast, forces the brain to retrieve information without cues, revealing gaps early and building durable memory.',
      speakingPrompt: 'Explain a study technique that has helped you learn a difficult subject.',
      speakingSample: 'I use flashcards with spaced repetition and summarize each chapter in my own words without looking at the book.'
    }
  ],
  pro: [
    {
      subject: 'Clinical Communication & Patient Safety',
      passage: 'Effective interdisciplinary handoffs in acute care rely on structured communication protocols such as SBAR (Situation, Background, Assessment, Recommendation). Standardizing terminology and confirming read-backs minimize medication discrepancies and improve patient outcomes during shift transitions.',
      audioTranscript: 'During today’s clinical briefing, Dr. Lin reviews how structured SBAR handoffs prevent critical omissions when transferring post-operative patients.',
      facts: [
        { prompt: 'What does the SBAR framework standardize?', options: ['Clinical handoff communication', 'Hospital parking schedules', 'Cafeteria menus', 'Building architecture'], correct: 'Clinical handoff communication', explanation: 'SBAR structures Situation, Background, Assessment, and Recommendation.' },
        { prompt: 'Why are read-backs used during handoffs?', options: ['To confirm accurate understanding and prevent errors', 'To delay treatment', 'To replace medical records', 'To shorten shifts'], correct: 'To confirm accurate understanding and prevent errors', explanation: 'Read-backs verify that critical details were heard correctly.' },
        { prompt: 'What risk does standardized handoff terminology reduce?', options: ['Medication discrepancies and omissions', 'Electricity outages', 'Equipment weight', 'Travel distance'], correct: 'Medication discrepancies and omissions', explanation: 'Clear handoffs prevent lost clinical information.' },
        { prompt: 'In OET and clinical practice, what does INTERDISCIPLINARY mean?', options: ['Involving multiple healthcare professions collaborating', 'Working strictly alone', 'Outside medicine', 'Automated billing'], correct: 'Involving multiple healthcare professions collaborating', explanation: 'Nurses, physicians, and pharmacists collaborate across disciplines.' },
        { prompt: 'Which tone is most appropriate in a clinical referral letter?', options: ['Objective, concise, and empathetic', 'Informal and slang-filled', 'Vague and emotional', 'Aggressive'], correct: 'Objective, concise, and empathetic', explanation: 'Professional clinical writing balances clarity, precision, and patient care.' }
      ],
      writingPrompt: 'Write a concise professional referral note (120+ words) summarizing a patient’s follow-up plan for a specialist.',
      writingSample: 'Dear Dr. Patel, I am referring Ms. Carter, aged 42, for specialist evaluation of persistent hypertension despite first-line therapy. Over the past six weeks, her home blood pressure readings averaged 152/94 mmHg, and she reports mild morning headaches. Routine renal function and electrolyte panels were within normal limits. Please assess her for secondary causes and advise on optimizing her antihypertensive regimen.',
      speakingPrompt: 'Role-play explaining a clear three-step recovery plan to an anxious patient.',
      speakingSample: 'I understand your concern, and we will take this one step at a time: first, rest for 48 hours; second, take the prescribed medication with food; and third, call our clinic if any symptoms worsen.'
    },
    {
      subject: 'Enterprise AI Governance & Risk',
      passage: 'As organizations deploy generative AI across customer operations and analytics, governance frameworks must address data lineage, model drift, and human-in-the-loop oversight. Transparent audit trails ensure regulatory compliance while preserving stakeholder trust.',
      audioTranscript: 'Welcome to the Executive Tech Briefing. Today we analyze why auditability and human oversight remain essential when scaling AI systems in regulated industries.',
      facts: [
        { prompt: 'What does "human-in-the-loop oversight" ensure?', options: ['Qualified people review critical AI decisions', 'Humans are removed completely', 'Models run without data', 'Logs are deleted'], correct: 'Qualified people review critical AI decisions', explanation: 'Human oversight catches edge-case errors and ensures accountability.' },
        { prompt: 'What is "model drift"?', options: ['Degradation in model accuracy as real-world data changes', 'Physical server movement', 'Faster CPU speed', 'Lower electricity bills'], correct: 'Degradation in model accuracy as real-world data changes', explanation: 'Changing real-world patterns reduce stale model performance.' },
        { prompt: 'Why are audit trails important in enterprise AI?', options: ['They support regulatory compliance and traceability', 'They hide errors', 'They replace encryption', 'They slow down Wi-Fi'], correct: 'They support regulatory compliance and traceability', explanation: 'Audit trails document inputs, decisions, and accountability.' },
        { prompt: 'What does DATA LINEAGE track?', options: ['Where data originates and how it transforms over time', 'Office seating charts', 'Employee vacation days', 'Printer ink levels'], correct: 'Where data originates and how it transforms over time', explanation: 'Lineage traces data provenance and transformations.' },
        { prompt: 'Which executive priority balances innovation with safety?', options: ['Structured governance with measurable controls', 'Unchecked deployment without testing', 'Banning all software', 'Ignoring privacy laws'], correct: 'Structured governance with measurable controls', explanation: 'Governance enables safe, sustainable scaling.' }
      ],
      writingPrompt: 'Write an executive memo paragraph recommending two safeguards before launching an internal AI assistant.',
      writingSample: 'Before deploying our internal AI assistant company-wide, we recommend implementing role-based access controls to prevent unauthorized exposure of sensitive HR records, alongside automated logging of all model outputs for quarterly compliance audits. These measures mitigate privacy risk while preserving productivity gains.',
      speakingPrompt: 'Present a 45-second executive summary on balancing speed and compliance in product launches.',
      speakingSample: 'To launch quickly without compromising trust, teams should embed privacy and security reviews into early sprint milestones rather than treating compliance as a last-minute gate.'
    },
    {
      subject: 'Supply Chain Resilience & Logistics',
      passage: 'Global supply chains increasingly favor dual-sourcing and regionalized inventory buffers over pure just-in-time optimization. Real-time telemetry across port and freight corridors enables logistics managers to reroute shipments proactively during disruptions.',
      audioTranscript: 'In this operations briefing, we explore how dual-sourcing and predictive freight analytics protect manufacturing schedules from port bottlenecks.',
      facts: [
        { prompt: 'Why are firms adopting dual-sourcing?', options: ['To reduce dependency on a single supplier during disruptions', 'To eliminate quality checks', 'To stop shipping', 'To double paperwork'], correct: 'To reduce dependency on a single supplier during disruptions', explanation: 'Dual-sourcing provides backup capacity if one route fails.' },
        { prompt: 'How does real-time telemetry help logistics managers?', options: ['It enables proactive rerouting before delays cascade', 'It cancels all orders', 'It removes inventory tracking', 'It slows customs'], correct: 'It enables proactive rerouting before delays cascade', explanation: 'Live visibility supports rapid contingency decisions.' },
        { prompt: 'What is the trade-off of pure just-in-time inventory?', options: ['Lower holding costs but higher vulnerability to shocks', 'Infinite warehouse cost', 'Zero delivery speed', 'Guaranteed surplus'], correct: 'Lower holding costs but higher vulnerability to shocks', explanation: 'Lean buffers leave little margin during supply interruptions.' },
        { prompt: 'What does PROACTIVELY mean?', options: ['Acting ahead of an expected problem', 'Reacting weeks too late', 'Ignoring warnings', 'Working randomly'], correct: 'Acting ahead of an expected problem', explanation: 'Proactive management anticipates issues early.' },
        { prompt: 'What is a practical resilience metric?', options: ['Mean time to recover from supplier disruption', 'Office paint color', 'Number of coffee mugs', 'Font size'], correct: 'Mean time to recover from supplier disruption', explanation: 'Recovery time measures operational resilience.' }
      ],
      writingPrompt: 'Write a professional recommendation proposing a contingency buffer for a critical component.',
      writingSample: 'To safeguard Q4 production targets, we propose qualifying a secondary regional supplier for Tier-1 microcontrollers and maintaining a three-week safety stock at our central hub. Although carrying costs will rise modestly, this buffer eliminates single-point failure risk.',
      speakingPrompt: 'Explain how clear communication with clients preserves trust during a shipping delay.',
      speakingSample: 'Notifying clients early with an honest revised timeline and alternative fulfillment options demonstrates accountability and protects long-term partnerships.'
    },
    {
      subject: 'Sustainable Urban Infrastructure Finance',
      passage: 'Green municipal bonds allow cities to finance transit electrification and flood-resilient drainage while attracting institutional ESG capital. Independent impact verification ensures proceeds are strictly allocated to measurable carbon-reduction projects.',
      audioTranscript: 'Today’s finance seminar examines how verified green bonds bridge the gap between public infrastructure needs and institutional sustainability mandates.',
      facts: [
        { prompt: 'What do green municipal bonds primarily fund?', options: ['Sustainable public infrastructure like electric transit', 'Private luxury yachts', 'Short-term retail ads', 'Unverified speculation'], correct: 'Sustainable public infrastructure like electric transit', explanation: 'Proceeds are earmarked for environmental projects.' },
        { prompt: 'Why is independent impact verification required?', options: ['To confirm funds deliver measurable environmental outcomes', 'To hide project budgets', 'To avoid investor reporting', 'To eliminate audits'], correct: 'To confirm funds deliver measurable environmental outcomes', explanation: 'Verification prevents greenwashing and builds investor confidence.' },
        { prompt: 'Who invests in green bonds?', options: ['Institutional ESG investors', 'Only elementary schools', 'Local sports clubs only', 'Tourists'], correct: 'Institutional ESG investors', explanation: 'ESG mandates seek verified sustainable fixed-income assets.' },
        { prompt: 'What does ALLOCATED mean?', options: ['Designated for a specific purpose', 'Wasted', 'Forgotten', 'Borrowed informally'], correct: 'Designated for a specific purpose', explanation: 'Allocated funds are assigned to specific projects.' },
        { prompt: 'Which project qualifies as flood-resilient infrastructure?', options: ['Upgraded stormwater bioswales and pumping stations', 'Unpaved dirt alleys', 'Removing drains', 'Blocking rivers'], correct: 'Upgraded stormwater bioswales and pumping stations', explanation: 'Drainage upgrades protect cities from extreme rainfall.' }
      ],
      writingPrompt: 'Write a concise policy brief paragraph explaining how transparency strengthens public-private infrastructure partnerships.',
      writingSample: 'Transparent reporting of project milestones, lifecycle costs, and verified environmental metrics aligns public accountability with private capital discipline. When risk-sharing terms and performance benchmarks are published clearly, both municipalities and investors achieve durable outcomes.',
      speakingPrompt: 'Summarize the value of investing in resilient public transport.',
      speakingSample: 'Resilient public transit lowers urban emissions, expands workforce access to jobs, and reduces long-term road maintenance costs.'
    },
    {
      subject: 'Cross-Cultural Executive Negotiation',
      passage: 'Successful international negotiations depend on distinguishing high-context communication—where meaning relies heavily on relationship and tone—from low-context, explicit contractual styles. Active listening and shared agenda-setting foster durable agreements across borders.',
      audioTranscript: 'In this leadership workshop, we compare high-context and low-context negotiation styles to help global teams avoid costly misunderstandings.',
      facts: [
        { prompt: 'What characterizes high-context communication?', options: ['Reliance on relationship, tone, and implicit cues', 'Zero body language', 'Only numerical tables', 'Ignoring rapport'], correct: 'Reliance on relationship, tone, and implicit cues', explanation: 'High-context cultures value relational nuance alongside words.' },
        { prompt: 'What characterizes low-context communication?', options: ['Explicit, direct verbal and written statements', 'Silent gestures only', 'Vague hints', 'Avoiding contracts'], correct: 'Explicit, direct verbal and written statements', explanation: 'Low-context styles state expectations explicitly.' },
        { prompt: 'What practice helps bridge cultural differences?', options: ['Active listening and shared agenda-setting', 'Interrupting counterparts', 'Rushing signatures without alignment', 'Using idioms'], correct: 'Active listening and shared agenda-setting', explanation: 'Shared agendas clarify goals respectfully.' },
        { prompt: 'Why should idioms be avoided in international meetings?', options: ['They can confuse non-native listeners', 'They are illegal', 'They shorten emails', 'They always mean numbers'], correct: 'They can confuse non-native listeners', explanation: 'Clear, plain phrasing prevents misinterpretation.' },
        { prompt: 'What does DURABLE mean in "durable agreements"?', options: ['Long-lasting and resilient', 'Temporary', 'Fragile', 'Secret'], correct: 'Long-lasting and resilient', explanation: 'Durable agreements hold up over time.' }
      ],
      writingPrompt: 'Write a follow-up email paragraph summarizing agreed action items after an international partner call.',
      writingSample: 'Thank you for a productive discussion today. To confirm our next steps: our engineering team will share the API specification by Thursday, and your team will review the localization timeline by Tuesday next week. Please let us know if any adjustments are needed.',
      speakingPrompt: 'Explain how you handle a disagreement constructively in a professional meeting.',
      speakingSample: 'I summarize the other person’s point to confirm understanding, focus on shared project objectives, and propose data-backed options we can test together.'
    }
  ],
  senior: [
    {
      subject: 'Cultural Heritage & World Museums',
      passage: 'Community museums preserve local stories, historic photographs, and traditional crafts for future generations. Many museums now offer comfortable morning walking tours, large-print guides, and interactive audio stories for lifelong learners.',
      audioTranscript: 'Welcome to the Heritage Museum! Today’s clear-paced audio tour highlights classic pottery, historic town maps, and stories from local families.',
      facts: [
        { prompt: 'What do community museums preserve?', options: ['Local stories, historic photographs, and crafts', 'Only modern video games', 'Fast food wrappers', 'Plastic toys'], correct: 'Local stories, historic photographs, and crafts', explanation: 'Museums safeguard cultural heritage and local history.' },
        { prompt: 'Which feature helps visitors read exhibits comfortably?', options: ['Large-print guides and clear audio tours', 'Tiny dark text', 'Loud flashing strobes', 'Locked doors'], correct: 'Large-print guides and clear audio tours', explanation: 'Accessible guides make museums welcoming for everyone.' },
        { prompt: 'Who benefits from lifelong learning programs?', options: ['Adults and seniors who enjoy exploring new topics', 'Nobody', 'Only robots', 'Only babies'], correct: 'Adults and seniors who enjoy exploring new topics', explanation: 'Curiosity and learning thrive at every age.' },
        { prompt: 'What does PRESERVE mean?', options: ['Protect and keep safe for the future', 'Throw away', 'Hide underground', 'Forget'], correct: 'Protect and keep safe for the future', explanation: 'To preserve is to maintain something in good condition.' },
        { prompt: 'Why are morning walking tours popular?', options: ['They offer relaxed pacing and friendly conversation', 'They require sprinting', 'They happen at 3 AM', 'They forbid questions'], correct: 'They offer relaxed pacing and friendly conversation', explanation: 'Relaxed tours support social connection and enjoyment.' }
      ],
      writingPrompt: 'Write a short reflection (4–5 sentences) about a memorable museum, historic place, or cultural tradition you enjoy.',
      writingSample: 'Visiting our town’s historic railway museum always brings back warm memories. Seeing the restored wooden carriages reminds me how communities grew along the rail line. Sharing these stories with my grandchildren keeps our local history alive.',
      speakingPrompt: 'Describe a favorite place in your city or town and why you enjoy visiting it.',
      speakingSample: 'I love visiting the botanical garden on quiet mornings because the walking paths are peaceful and the seasonal flowers are uplifting.'
    },
    {
      subject: 'Mediterranean Wellness & Daily Vitality',
      passage: 'A balanced routine combining brisk daily walks, fresh vegetables, olive oil, and social meals with family supports heart health and steady energy. Gentle stretching each morning also keeps joints flexible and improves balance.',
      audioTranscript: 'Good morning! Today we share simple, enjoyable habits for lifelong vitality—from a twenty-minute neighborhood walk to colorful home-cooked meals.',
      facts: [
        { prompt: 'Which foods are highlighted for heart health?', options: ['Fresh vegetables and olive oil', 'Excessive fried sugar', 'Salty chips only', 'Energy drinks'], correct: 'Fresh vegetables and olive oil', explanation: 'Mediterranean diets emphasize vegetables, olive oil, and whole foods.' },
        { prompt: 'What helps keep joints flexible and improve balance?', options: ['Gentle morning stretching', 'Sitting motionless all day', 'Skipping water', 'Heavy sprinting without warm-up'], correct: 'Gentle morning stretching', explanation: 'Gentle stretching supports mobility and balance.' },
        { prompt: 'Why are social meals with family beneficial?', options: ['They support emotional well-being and connection', 'They cause stress', 'They stop digestion', 'They waste time'], correct: 'They support emotional well-being and connection', explanation: 'Sharing meals strengthens community and happiness.' },
        { prompt: 'What does VITALITY mean?', options: ['Liveliness, strength, and good energy', 'Exhaustion', 'Boredom', 'Silence'], correct: 'Liveliness, strength, and good energy', explanation: 'Vitality refers to active, healthy energy.' },
        { prompt: 'How long is the suggested neighborhood walk?', options: ['Twenty minutes', 'Ten hours', 'Zero minutes', 'Five miles uphill'], correct: 'Twenty minutes', explanation: 'A comfortable 20-minute walk fits easily into daily life.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a daily habit or hobby that keeps you active and cheerful.',
      writingSample: 'Every morning I tend to my small balcony garden for twenty minutes before breakfast. Watering the herbs and tomatoes gets me moving in the fresh air. Afterward, I enjoy a cup of tea and read the morning news.',
      speakingPrompt: 'Share one healthy meal or activity you recommend to friends.',
      speakingSample: 'I recommend an evening walk with a friend followed by a warm homemade vegetable soup—it is relaxing and healthy.'
    },
    {
      subject: 'Smart Digital Safety & Everyday Banking',
      passage: 'Staying safe online is simple when you follow three golden rules: never share one-time passcodes over the phone, verify website addresses before entering passwords, and use strong unique passphrases for banking accounts.',
      audioTranscript: 'Welcome to our Digital Confidence session. Remember: your bank will never call and ask for your secret PIN or one-time verification code.',
      facts: [
        { prompt: 'What should you NEVER share over an unexpected phone call?', options: ['One-time passcodes or PINs', 'The weather forecast', 'Your favorite color', 'A book title'], correct: 'One-time passcodes or PINs', explanation: 'Legitimate banks never ask for your PIN or OTP by phone.' },
        { prompt: 'What should you check before typing your password on a website?', options: ['The website address (URL)', 'The background color', 'The font style', 'The time of day'], correct: 'The website address (URL)', explanation: 'Checking the exact domain prevents phishing.' },
        { prompt: 'What makes a passphrase strong?', options: ['A unique, memorable combination of words and numbers', 'Using "123456"', 'Using your birth year alone', 'Using the same password everywhere'], correct: 'A unique, memorable combination of words and numbers', explanation: 'Unique passphrases protect each account independently.' },
        { prompt: 'What should you do if an email demands urgent payment?', options: ['Verify directly using your bank’s official phone number', 'Click the unknown link immediately', 'Send cash', 'Reply with your password'], correct: 'Verify directly using your bank’s official phone number', explanation: 'Always verify independently through official channels.' },
        { prompt: 'What does VERIFY mean?', options: ['Confirm that something is true and genuine', 'Delete quickly', 'Guess blindly', 'Ignore'], correct: 'Confirm that something is true and genuine', explanation: 'Verification ensures authenticity.' }
      ],
      writingPrompt: 'Write 4–5 sentences explaining one safety rule you follow when using email or online services.',
      writingSample: 'Whenever I receive an unexpected message about a package or bank alert, I never click the link inside the message. Instead, I open the official website directly in my browser or call the trusted number on the back of my card. This simple habit keeps my accounts safe.',
      speakingPrompt: 'Explain why it is helpful to keep passwords written safely offline rather than reusing one password.',
      speakingSample: 'Using a unique password for each important account means that even if one site has an issue, your banking and email stay protected.'
    },
    {
      subject: 'Gardening, Botany & Seasonal Care',
      passage: 'Growing culinary herbs such as basil, rosemary, and mint on a sunny windowsill brings fresh flavor to home cooking. Checking soil moisture with your finger before watering prevents overwatering and keeps roots healthy.',
      audioTranscript: 'Welcome to Gardening Basics! Let us talk about how much sunlight kitchen herbs love and a simple trick to know when they truly need water.',
      facts: [
        { prompt: 'Which herbs are mentioned for windowsill gardening?', options: ['Basil, rosemary, and mint', 'Oak trees and pine', 'Cactus only', 'Seaweed'], correct: 'Basil, rosemary, and mint', explanation: 'Culinary herbs grow well in bright windowsill pots.' },
        { prompt: 'How can you avoid overwatering potted herbs?', options: ['Check soil moisture with your finger first', 'Pour a bucket every hour', 'Keep pots in dark closets', 'Use boiling water'], correct: 'Check soil moisture with your finger first', explanation: 'Feeling the soil tells you if the plant is actually dry.' },
        { prompt: 'Where do culinary herbs thrive indoors?', options: ['On a sunny windowsill', 'Inside a closed cupboard', 'Under a sofa', 'In a dark basement'], correct: 'On a sunny windowsill', explanation: 'Herbs need bright natural light to grow.' },
        { prompt: 'What does MOISTURE mean?', options: ['Slight wetness or water present in soil', 'Complete dryness', 'Icebergs', 'Smoke'], correct: 'Slight wetness or water present in soil', explanation: 'Moisture is the gentle dampness plants need.' },
        { prompt: 'Why is drainage important in flowerpots?', options: ['Extra water escapes so roots do not rot', 'It makes pots heavier', 'It attracts frost', 'It removes soil'], correct: 'Extra water escapes so roots do not rot', explanation: 'Drainage holes keep roots aerated and healthy.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a plant, flower, or tree you enjoy caring for or seeing.',
      writingSample: 'I love growing fragrant mint in a clay pot near my kitchen window. It grows quickly in the morning sunshine and needs only a little water every two days. Fresh mint leaves make wonderful afternoon tea.',
      speakingPrompt: 'Describe your favorite season of the year and what nature looks like then.',
      speakingSample: 'I enjoy autumn because the air feels crisp and refreshing, and the leaves turn warm shades of gold and amber.'
    },
    {
      subject: 'World Travel & Scenic Journeys',
      passage: 'Scenic rail journeys offer a relaxed way to admire mountains, coastlines, and historic towns without airport stress. Packing light, keeping travel documents in an easy-to-reach pouch, and arriving early make every trip enjoyable.',
      audioTranscript: 'All aboard! Today we share practical tips for comfortable rail travel and enjoying scenic views across historic countryside routes.',
      facts: [
        { prompt: 'Why do many travelers enjoy scenic rail journeys?', options: ['Relaxed views without airport stress', 'No windows', 'Standing the whole way', 'Zero luggage allowed'], correct: 'Relaxed views without airport stress', explanation: 'Trains offer spacious seating and scenic countryside views.' },
        { prompt: 'What helps keep travel documents organized?', options: ['An easy-to-reach travel pouch', 'Leaving tickets at home', 'Throwing receipts away', 'Packing them at the bottom of a trunk'], correct: 'An easy-to-reach travel pouch', explanation: 'A dedicated pouch keeps tickets and ID handy.' },
        { prompt: 'What is a smart packing tip?', options: ['Pack light with versatile layers', 'Bring five heavy suitcases', 'Forget shoes', 'Carry loose items'], correct: 'Pack light with versatile layers', explanation: 'Light luggage is much easier to lift and store.' },
        { prompt: 'What does SCENIC mean?', options: ['Offering beautiful natural views', 'Dark and underground', 'Crowded and noisy', 'Expensive'], correct: 'Offering beautiful natural views', explanation: 'Scenic routes feature attractive landscapes.' },
        { prompt: 'Why arrive at the station a little early?', options: ['To board calmly without rushing', 'To miss the train', 'To lose luggage', 'To skip breakfast'], correct: 'To board calmly without rushing', explanation: 'Extra time makes boarding stress-free.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a place you have visited or would love to visit.',
      writingSample: 'I would love to take a scenic train ride through the Swiss Alps. Looking out at snow-capped peaks and green valleys from a comfortable window seat sounds peaceful. Stopping in small mountain villages for warm pastries would make the trip unforgettable.',
      speakingPrompt: 'Tell us one travel tip you have learned from experience.',
      speakingSample: 'Always carry a small bottle of water, a light sweater, and a printed copy of your hotel address just in case your phone battery runs low.'
    }
  ]
};

const COHORT_IDS: AgeCohortId[] = ['early', 'junior', 'academy', 'pro', 'senior'];

/**
 * Full 10-topic bank per developmental age cohort (Sets 1–5 + Sets 6–10).
 * Guarantees zero repeated exam topics or questions within an age group.
 */
const FULL_COHORT_TOPICS: Record<AgeCohortId, TopicTemplate[]> = {
  early: [...COHORT_TOPICS.early, ...EXTRA_COHORT_TOPICS.early],
  junior: [...COHORT_TOPICS.junior, ...EXTRA_COHORT_TOPICS.junior],
  academy: [...COHORT_TOPICS.academy, ...EXTRA_COHORT_TOPICS.academy],
  pro: [...COHORT_TOPICS.pro, ...EXTRA_COHORT_TOPICS.pro],
  senior: [...COHORT_TOPICS.senior, ...EXTRA_COHORT_TOPICS.senior]
};
const EXAM_STANDARDS: ExamType[] = ['IELTS', 'PTE', 'TOEFL', 'OET', 'DET', 'Cambridge English'];
const MODULES: ('Listening' | 'Reading' | 'Writing' | 'Speaking')[] = ['Listening', 'Reading', 'Writing', 'Speaking'];

interface ExamStandardBlueprint {
  listeningTask: string[];
  readingTask: string[];
  writingInstruction: string;
  speakingInstruction: string;
  quizTag: string;
}

const EXAM_STANDARD_BLUEPRINTS: Record<string, ExamStandardBlueprint> = {
  IELTS: {
    listeningTask: ['IELTS Listening · Multiple Choice', 'IELTS Listening · Note Completion', 'IELTS Listening · Speaker Opinion', 'IELTS Listening · Detail Check'],
    readingTask: ['IELTS Reading · True / False / Not Given', 'IELTS Reading · Matching Information', 'IELTS Reading · Summary Comprehension', 'IELTS Reading · Multiple Choice'],
    writingInstruction: 'IELTS Writing Task (Assessed on Task Achievement, Coherence & Cohesion, Lexical Resource, Grammatical Range).',
    speakingInstruction: 'IELTS Speaking Part 2/3 (1-minute preparation & structured spoken response assessed on Fluency, Lexis, Grammar, Pronunciation).',
    quizTag: 'IELTS Band Standard'
  },
  PTE: {
    listeningTask: ['PTE Listening · Highlight Correct Summary', 'PTE Listening · Multiple-Choice Single Answer', 'PTE Listening · Select Missing Word', 'PTE Listening · Write from Dictation Focus'],
    readingTask: ['PTE Reading · Fill in the Blanks', 'PTE Reading · Multiple-Choice Single Answer', 'PTE Reading · Re-order & Logic Check', 'PTE Reading · Contextual Meaning'],
    writingInstruction: 'PTE Summarize Written Text / Essay (Express the core idea clearly with accurate academic grammar and vocabulary).',
    speakingInstruction: 'PTE Speaking · Retell Lecture / Describe & Respond (Speak clearly with natural rhythm and pronunciation).',
    quizTag: 'PTE Academic Standard'
  },
  TOEFL: {
    listeningTask: ['TOEFL Listening · Lecture Gist & Purpose', 'TOEFL Listening · Detail & Example', 'TOEFL Listening · Speaker Attitude', 'TOEFL Listening · Inference'],
    readingTask: ['TOEFL Reading · Factual Information', 'TOEFL Reading · Vocabulary-in-Context', 'TOEFL Reading · Inference Question', 'TOEFL Reading · Prose Summary'],
    writingInstruction: 'TOEFL Writing · Academic Discussion / Integrated Response (Support your claim with clear reasoning and examples).',
    speakingInstruction: 'TOEFL Speaking · Independent / Integrated Task (State your position clearly with 2 supporting reasons).',
    quizTag: 'TOEFL iBT Standard'
  },
  OET: {
    listeningTask: ['OET Listening · Consultation Extract', 'OET Listening · Patient Concern Identification', 'OET Listening · Care Plan Detail', 'OET Listening · Clinical Briefing'],
    readingTask: ['OET Reading · Part A Expeditious Reference', 'OET Reading · Part B Policy & Safety', 'OET Reading · Part C Main Finding', 'OET Reading · Clinical Terminology'],
    writingInstruction: 'OET Writing · Referral / Care Summary Letter (Clear, empathetic, objective communication).',
    speakingInstruction: 'OET Speaking · Patient-Centered Role-Play (Explain clearly, check understanding, and reassure).',
    quizTag: 'OET Healthcare Standard'
  },
  DET: {
    listeningTask: ['DET · Listen & Comprehend', 'DET · Interactive Listening Check', 'DET · Spoken Detail Recognition', 'DET · Audio Context Match'],
    readingTask: ['DET · Interactive Reading: Highlight the Answer', 'DET · Complete the Sentence', 'DET · Identify the Main Idea', 'DET · Vocabulary Precision'],
    writingInstruction: 'DET · Interactive Writing (Write a cohesive, well-structured response tailored to the prompt).',
    speakingInstruction: 'DET · Read & Speak Prompt (Speak naturally for 30–60 seconds with clear articulation).',
    quizTag: 'Duolingo English Test Standard'
  },
  'Cambridge English': {
    listeningTask: ['Cambridge Listening · Part 1 Short Extract', 'Cambridge Listening · Sentence Completion', 'Cambridge Listening · Multiple Matching', 'Cambridge Listening · Speaker Attitude'],
    readingTask: ['Cambridge Use of English · Multiple-Choice Cloze', 'Cambridge Reading · Detail & Tone', 'Cambridge Use of English · Word Meaning', 'Cambridge Reading · Cross-Text Inference'],
    writingInstruction: 'Cambridge Writing · Structured Article / Essay / Letter (Use appropriate register and cohesive linkers).',
    speakingInstruction: 'Cambridge Speaking · Collaborative & Topic Discussion (Express and justify opinions clearly).',
    quizTag: 'Cambridge CEFR Standard'
  }
};

function build10QuestionsForMock(cohort: AgeCohortId, exam: ExamType, topic: TopicTemplate, variantIdx: number): MockTest['questions'] {
  const bp = EXAM_STANDARD_BLUEPRINTS[exam] || EXAM_STANDARD_BLUEPRINTS.IELTS;
  const qs: MockTest['questions'] = [];
  // 4 Listening questions following the exam standard's Listening task types
  for (let i = 0; i < 4; i++) {
    const f = topic.facts[i % topic.facts.length];
    const taskLabel = bp.listeningTask[i % bp.listeningTask.length];
    qs.push({
      id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_l${i + 1}`,
      section: 'Listening',
      instruction: `${taskLabel} (${AGE_COHORT_CONFIGS[cohort].label}) — Listen carefully and answer based on ${topic.subject}.`,
      audioTranscript: topic.audioTranscript,
      questionText: `[${taskLabel}] ${f.prompt}`,
      options: f.options,
      correctAnswer: f.correct,
      modelAnswer: f.explanation,
      subject: topic.subject
    });
  }
  // 4 Reading questions following the exam standard's Reading task types (distinct from Listening stems)
  for (let i = 0; i < 4; i++) {
    const f = topic.facts[(i + 1) % topic.facts.length];
    const taskLabel = bp.readingTask[i % bp.readingTask.length];
    if (exam === 'IELTS' && i === 0) {
      qs.push({
        id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_r${i + 1}`,
        section: 'Reading',
        instruction: `${taskLabel} (${AGE_COHORT_CONFIGS[cohort].label}) — Decide if the statement agrees with the passage.`,
        passage: topic.passage,
        questionText: `[IELTS True / False / Not Given] Statement: ${f.explanation}`,
        options: ['TRUE', 'FALSE', 'NOT GIVEN'],
        correctAnswer: 'TRUE',
        modelAnswer: `TRUE — Directly supported by the passage on ${topic.subject}: ${f.explanation}`,
        subject: topic.subject
      });
    } else if (i === 1) {
      qs.push({
        id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_r${i + 1}`,
        section: 'Reading',
        instruction: `${taskLabel} (${AGE_COHORT_CONFIGS[cohort].label}) — Identify the central idea of the passage.`,
        passage: topic.passage,
        questionText: `[${taskLabel}] Which core takeaway is best supported by the passage on ${topic.subject}?`,
        options: [f.explanation, 'Unrelated speculative claims', 'Contradictory historical events', 'None of the above'],
        correctAnswer: f.explanation,
        modelAnswer: f.explanation,
        subject: topic.subject
      });
    } else if (i === 2) {
      qs.push({
        id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_r${i + 1}`,
        section: 'Reading',
        instruction: `${taskLabel} (${AGE_COHORT_CONFIGS[cohort].label}) — Verify factual evidence in the text.`,
        passage: topic.passage,
        questionText: `[${taskLabel}] Based on the passage, verify: "${f.explanation}"`,
        options: ['Supported by passage', 'Contradicted by passage', 'Not mentioned', 'Unclear'],
        correctAnswer: 'Supported by passage',
        modelAnswer: f.explanation,
        subject: topic.subject
      });
    } else {
      qs.push({
        id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_r${i + 1}`,
        section: 'Reading',
        instruction: `${taskLabel} (${AGE_COHORT_CONFIGS[cohort].label}) — Read the passage on ${topic.subject} and select the best answer.`,
        passage: topic.passage,
        questionText: `[${taskLabel}] In ${topic.subject}, ${f.prompt.charAt(0).toLowerCase() + f.prompt.slice(1)}`,
        options: f.options,
        correctAnswer: f.correct,
        modelAnswer: f.explanation,
        subject: topic.subject
      });
    }
  }
  // 1 Writing + 1 Speaking = 10 total questions
  qs.push({
    id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_w1`,
    section: 'Writing',
    instruction: `${bp.writingInstruction} (${AGE_COHORT_CONFIGS[cohort].label})`,
    questionText: topic.writingPrompt,
    modelAnswer: topic.writingSample,
    subject: topic.subject
  });
  qs.push({
    id: `q_${cohort}_${exam.replace(/\s+/g, '')}_${variantIdx}_s1`,
    section: 'Speaking',
    instruction: `${bp.speakingInstruction} (${AGE_COHORT_CONFIGS[cohort].label})`,
    questionText: topic.speakingPrompt,
    modelAnswer: topic.speakingSample,
    subject: topic.subject
  });
  return deduplicateQuestionList(qs).uniqueItems;
}

function build10QuestionsForPractice(
  cohort: AgeCohortId,
  mod: 'Listening' | 'Reading' | 'Writing' | 'Speaking',
  topic: TopicTemplate,
  variantIdx: number
): PracticeTestQuestion[] {
  if (mod === 'Writing') {
    return [
      {
        id: `ptq_${cohort}_${mod}_${variantIdx}_1`,
        questionNumber: 1,
        prompt: topic.writingPrompt,
        sampleAnswer: topic.writingSample,
        explanation: topic.facts[0].explanation,
        subject: topic.subject
      }
    ];
  }

  const qs: PracticeTestQuestion[] = [];
  for (let i = 0; i < 10; i++) {
    const f = topic.facts[i % topic.facts.length];
    if (mod === 'Speaking') {
      qs.push({
        id: `ptq_${cohort}_${mod}_${variantIdx}_${i + 1}`,
        questionNumber: i + 1,
        prompt:
          i === 0
            ? topic.speakingPrompt
            : i < topic.facts.length
            ? `Speaking Check ${i + 1} (${topic.subject}): ${f.prompt}`
            : `Speaking Follow-Up ${i + 1} (${topic.subject}): Explain why "${f.explanation}"`,
        options: i === 0 ? undefined : i < topic.facts.length ? f.options : ['Accurate explanation', 'Unrelated statement', 'Contradiction', 'Off-topic'],
        correctAnswer: i === 0 ? undefined : i < topic.facts.length ? f.correct : 'Accurate explanation',
        sampleAnswer: i === 0 ? topic.speakingSample : f.explanation,
        explanation: f.explanation,
        subject: topic.subject
      });
    } else {
      qs.push({
        id: `ptq_${cohort}_${mod}_${variantIdx}_${i + 1}`,
        questionNumber: i + 1,
        prompt:
          i < topic.facts.length
            ? f.prompt
            : `Comprehension Verification ${i + 1} (${topic.subject}): Confirm whether "${f.explanation}" is supported.`,
        options: i < topic.facts.length ? f.options : ['Supported by passage', 'Not supported', 'Unrelated claim', 'Contradicted'],
        correctAnswer: i < topic.facts.length ? f.correct : 'Supported by passage',
        explanation: f.explanation,
        subject: topic.subject
      });
    }
  }
  return deduplicateQuestionList(qs).uniqueItems;
}

/**
 * Generates 10 age-matched Sample/Mock Tests for EVERY Exam Standard × EVERY Age Cohort
 * (6 standards × 5 cohorts × 10 = 300 tests, ages 5 to 60+).
 */
export function generateAgeAdaptiveMockTests(): MockTest[] {
  const result: MockTest[] = [];
  for (const cohort of COHORT_IDS) {
    const cfg = AGE_COHORT_CONFIGS[cohort];
    const topics = FULL_COHORT_TOPICS[cohort];
    for (const exam of EXAM_STANDARDS) {
      const seenSubjects = new Set<string>();
      for (let i = 1; i <= topics.length; i++) {
        const topic = topics[i - 1];
        if (!topic || seenSubjects.has(topic.subject.toLowerCase())) continue;
        seenSubjects.add(topic.subject.toLowerCase());
        const questions = build10QuestionsForMock(cohort, exam, topic, i);
        result.push({
          id: `mock_age_${cohort}_${exam.toLowerCase().replace(/\s+/g, '_')}_${String(i).padStart(2, '0')}`,
          exam,
          title: `${exam} ${cfg.label} · Set ${i}: ${topic.subject}`,
          difficulty: cfg.difficulty,
          totalDurationMin: cfg.durationMin,
          targetBandRequirement: cfg.targetScore,
          subject: topic.subject,
          ageCohort: cohort,
          minAge: cfg.minAge,
          maxAge: cfg.maxAge,
          dateAdded: '2026-12-02',
          timestamp: '2026-12-02 00:00:00',
          sections: [
            {
              id: `sec_l_${cohort}_${i}`,
              name: 'Listening',
              durationMinutes: Math.max(4, Math.round(cfg.durationMin * 0.25)),
              questionsCount: 4,
              samplePrompt: topic.audioTranscript,
              rubric: [{ criteria: 'Comprehension', weight: '100%', description: `Tailored for ${cfg.label}` }]
            },
            {
              id: `sec_r_${cohort}_${i}`,
              name: 'Reading',
              durationMinutes: Math.max(4, Math.round(cfg.durationMin * 0.35)),
              questionsCount: 4,
              samplePrompt: topic.passage,
              rubric: [{ criteria: 'Reading Accuracy', weight: '100%', description: `Tailored for ${cfg.label}` }]
            },
            {
              id: `sec_w_${cohort}_${i}`,
              name: 'Writing',
              durationMinutes: Math.max(4, Math.round(cfg.durationMin * 0.25)),
              questionsCount: 1,
              samplePrompt: topic.writingPrompt,
              rubric: [{ criteria: 'Clarity & Structure', weight: '100%', description: `Tailored for ${cfg.label}` }]
            },
            {
              id: `sec_s_${cohort}_${i}`,
              name: 'Speaking',
              durationMinutes: Math.max(3, Math.round(cfg.durationMin * 0.15)),
              questionsCount: 1,
              samplePrompt: topic.speakingPrompt,
              rubric: [{ criteria: 'Fluency & Pronunciation', weight: '100%', description: `Tailored for ${cfg.label}` }]
            }
          ],
          questions
        });
      }
    }
  }
  return result;
}

/**
 * Generates 10 age-matched Practice Tests for EVERY Module × EVERY Age Cohort
 * (4 modules × 5 cohorts × 10 = 200 tests, ages 5 to 60+).
 */
export function generateAgeAdaptivePracticeTests(): IELTSPracticeTest[] {
  const result: IELTSPracticeTest[] = [];
  for (const cohort of COHORT_IDS) {
    const cfg = AGE_COHORT_CONFIGS[cohort];
    const topics = FULL_COHORT_TOPICS[cohort];
    for (const mod of MODULES) {
      const seenSubjects = new Set<string>();
      for (let i = 1; i <= topics.length; i++) {
        const topic = topics[i - 1];
        if (!topic || seenSubjects.has(topic.subject.toLowerCase())) continue;
        seenSubjects.add(topic.subject.toLowerCase());
        const questions = build10QuestionsForPractice(cohort, mod, topic, i);
        result.push({
          id: `pt_age_${cohort}_${mod.toLowerCase()}_${String(i).padStart(2, '0')}`,
          category: cohort === 'pro' || cohort === 'academy' ? 'IELTS Academic' : 'IELTS General Training',
          module: mod,
          title: `${mod} Practice (${cfg.label}) · Set ${i}: ${topic.subject}`,
          difficulty: cfg.difficulty,
          durationMinutes: cfg.durationMin,
          questionCount: questions.length,
          subject: topic.subject,
          ageCohort: cohort,
          minAge: cfg.minAge,
          maxAge: cfg.maxAge,
          questions,
          prompt: mod === 'Writing' ? topic.writingPrompt : mod === 'Speaking' ? topic.speakingPrompt : topic.facts[0].prompt,
          passage: mod === 'Reading' ? topic.passage : undefined,
          audioTranscript: mod === 'Listening' ? topic.audioTranscript : undefined,
          sampleAnswer: mod === 'Writing' ? topic.writingSample : mod === 'Speaking' ? topic.speakingSample : undefined,
          explanation: topic.facts[0].explanation,
          dateAdded: '2026-12-02',
          timestamp: '2026-12-02 00:00:00'
        });
      }
    }
  }
  return result;
}

/**
 * Generates 10+ additional age-matched quizzes per cohort (5 × 10 = 50 quizzes)
 * covering ages 5 to 60.
 */
export function generateAgeAdaptiveQuizzes(): CohortQuizQuestion[] {
  const result: CohortQuizQuestion[] = [];
  for (const cohort of COHORT_IDS) {
    const cfg = AGE_COHORT_CONFIGS[cohort];
    const topics = FULL_COHORT_TOPICS[cohort];
    const seenPrompts = new Set<string>();
    for (let i = 1; i <= topics.length; i++) {
      const topic = topics[i - 1];
      const fact = topic.facts[0];
      const normPrompt = fact.prompt.trim().toLowerCase();
      if (seenPrompts.has(normPrompt)) continue;
      seenPrompts.add(normPrompt);
      result.push({
        id: `quiz_age_${cohort}_${String(i).padStart(2, '0')}`,
        cohort,
        educationLevel: cfg.eduLevel,
        category: topic.subject,
        word: topic.subject,
        prompt: fact.prompt,
        options: fact.options,
        correctAnswer: fact.correct,
        explanation: fact.explanation,
        audioPrompt: topic.audioTranscript,
        praise: cohort === 'early' ? 'Super Star! Great job!' : 'Well done!'
      });
    }
  }
  return result;
}

export const ageAdaptiveMockTests: MockTest[] = generateAgeAdaptiveMockTests();
export const ageAdaptivePracticeTests: IELTSPracticeTest[] = generateAgeAdaptivePracticeTests();
export const ageAdaptiveQuizzes: CohortQuizQuestion[] = generateAgeAdaptiveQuizzes();
