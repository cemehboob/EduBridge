import type { AgeCohortId } from '../types';

export interface ExtraTopicTemplate {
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

/**
 * Sets 6–10 unique topics for each of the 5 EduBridge developmental age cohorts.
 * Eliminates all modulo-wrap duplication between Sets 1–5 and Sets 6–10.
 */
export const EXTRA_COHORT_TOPICS: Record<AgeCohortId, ExtraTopicTemplate[]> = {
  early: [
    {
      subject: 'Farm Friends & Morning Sounds',
      passage: 'When the sun rises on Maple Farm, the rooster crows cock-a-doodle-doo. Friendly cows eat green grass in the meadow, and little ducks splash happily in the cool farm pond.',
      audioTranscript: 'Good morning from Maple Farm! Listen to the rooster crow, the cows moo softly, and the yellow ducks quack by the pond.',
      facts: [
        { prompt: 'Which bird crows when the sun rises on the farm?', options: ['A rooster', 'A whale', 'A penguin', 'A bat'], correct: 'A rooster', explanation: 'Roosters crow early in the morning at sunrise.' },
        { prompt: 'What do the friendly cows eat in the meadow?', options: ['Green grass', 'Ice cream', 'Paper', 'Pebbles'], correct: 'Green grass', explanation: 'Cows graze on fresh green grass in the meadow.' },
        { prompt: 'Where do the little ducks splash?', options: ['In the farm pond', 'On a bookshelf', 'Inside a shoe', 'On the roof'], correct: 'In the farm pond', explanation: 'Ducks love swimming and splashing in cool ponds.' },
        { prompt: 'What sound does a happy cow make?', options: ['Moo', 'Meow', 'Tweet', 'Roar'], correct: 'Moo', explanation: 'Cows say moo.' },
        { prompt: 'What sound does a little duck make?', options: ['Quack', 'Bark', 'Hiss', 'Buzz'], correct: 'Quack', explanation: 'Ducks say quack when they splash in water.' }
      ],
      writingPrompt: 'Write 2 short sentences about your favorite farm animal.',
      writingSample: 'I like little yellow ducks on the farm. They swim in the pond and say quack.',
      speakingPrompt: 'Name two animals that live on a farm and the sounds they make.',
      speakingSample: 'Cows live on a farm and say moo. Ducks live on a farm and say quack.'
    },
    {
      subject: 'Counting Toys & Fun Games',
      passage: 'Maya has 4 wooden blocks and 3 bouncy balls in her playroom basket. She builds a tall tower with her blocks and rolls the bright blue ball to her little brother.',
      audioTranscript: 'Let us count toys together! Maya counts one, two, three, four wooden blocks and three bouncy balls in her basket.',
      facts: [
        { prompt: 'How many wooden blocks does Maya have?', options: ['4', '1', '9', '12'], correct: '4', explanation: 'The story says Maya has 4 wooden blocks.' },
        { prompt: 'How many bouncy balls are in the basket?', options: ['3', '8', '0', '10'], correct: '3', explanation: 'Maya has 3 bouncy balls.' },
        { prompt: 'How many toys does Maya have altogether (4 + 3)?', options: ['7', '2', '5', '11'], correct: '7', explanation: 'Four wooden blocks plus three balls equals 7 toys.' },
        { prompt: 'What does Maya build with her wooden blocks?', options: ['A tall tower', 'A soup pot', 'A bicycle', 'A blanket'], correct: 'A tall tower', explanation: 'Maya stacks her wooden blocks into a tall tower.' },
        { prompt: 'Who does Maya roll the blue ball to?', options: ['Her little brother', 'A cloud', 'A tree', 'A spoon'], correct: 'Her little brother', explanation: 'Maya shares the ball by rolling it to her brother.' }
      ],
      writingPrompt: 'Write 2 sentences about a toy you like to play with.',
      writingSample: 'I love building towers with colorful blocks. Playing games with my family is fun.',
      speakingPrompt: 'Tell us about your favorite toy and how you play with it.',
      speakingSample: 'My favorite toy is my red train. I push it along the track on the floor.'
    },
    {
      subject: 'Big Vehicles & City Rides',
      passage: 'In the busy town, a yellow school bus carries children safely to class. A shiny red fire truck rushes to help people, and a long silver train glides smoothly along steel tracks.',
      audioTranscript: 'Beep beep! Look at the big vehicles in town: the yellow school bus, the red fire truck, and the silver train on the tracks.',
      facts: [
        { prompt: 'What color is the school bus in the story?', options: ['Yellow', 'Purple', 'Pink', 'Black'], correct: 'Yellow', explanation: 'The school bus is bright yellow.' },
        { prompt: 'Which vehicle rushes to help put out fires?', options: ['A red fire truck', 'A sailboat', 'A skateboard', 'A tricycle'], correct: 'A red fire truck', explanation: 'Firefighters drive a red fire truck to help people.' },
        { prompt: 'Where does the silver train travel?', options: ['Along steel tracks', 'In the sky', 'Under the ocean', 'Up a tree'], correct: 'Along steel tracks', explanation: 'Trains ride on steel railroad tracks.' },
        { prompt: 'Who rides the yellow school bus?', options: ['Children going to class', 'Whales', 'Cactus plants', 'Bears'], correct: 'Children going to class', explanation: 'School buses take children safely to school.' },
        { prompt: 'Which vehicle flies high in the sky?', options: ['An airplane', 'A submarine', 'A tractor', 'A wagon'], correct: 'An airplane', explanation: 'Airplanes have wings to fly through the sky.' }
      ],
      writingPrompt: 'Write 2 sentences about a bus, train, or car ride you enjoyed.',
      writingSample: 'I rode a big silver train with my dad. We looked out the window at green hills.',
      speakingPrompt: 'Which vehicle would you like to ride and why?',
      speakingSample: 'I would like to ride a fast train because I can see trees and bridges through the window.'
    },
    {
      subject: 'Garden Bugs & Butterflies',
      passage: 'In the flower garden, a tiny red ladybug with black spots rests on a green leaf. Nearby, a bright orange butterfly flutters from flower to flower sipping sweet nectar.',
      audioTranscript: 'Look closely at the garden! A tiny red ladybug crawls on a leaf while a gentle butterfly flaps its colorful wings.',
      facts: [
        { prompt: 'What color spots does the red ladybug have?', options: ['Black spots', 'Silver stripes', 'Blue squares', 'White stars'], correct: 'Black spots', explanation: 'The ladybug is red with tiny black spots.' },
        { prompt: 'What does the butterfly sip from flowers?', options: ['Sweet nectar', 'Sand', 'Pebbles', 'Milk'], correct: 'Sweet nectar', explanation: 'Butterflies drink sweet nectar from flowers.' },
        { prompt: 'Where is the ladybug resting?', options: ['On a green leaf', 'Inside a toaster', 'On the moon', 'In a freezer'], correct: 'On a green leaf', explanation: 'The ladybug rests peacefully on a green leaf.' },
        { prompt: 'How does a butterfly move from flower to flower?', options: ['It flutters with its wings', 'It drives a truck', 'It swims underwater', 'It rolls like a wheel'], correct: 'It flutters with its wings', explanation: 'Butterflies fly gently using their colorful wings.' },
        { prompt: 'Which busy garden insect makes honey?', options: ['A honeybee', 'A worm', 'A snail', 'A spider'], correct: 'A honeybee', explanation: 'Honeybees collect nectar to make sweet honey.' }
      ],
      writingPrompt: 'Write 2 sentences about a butterfly or ladybug in a garden.',
      writingSample: 'A bright orange butterfly landed on a yellow flower. Its wings looked like a rainbow.',
      speakingPrompt: 'Describe a friendly bug you have seen outside.',
      speakingSample: 'I saw a tiny red ladybug with black dots walking slowly on a green leaf.'
    },
    {
      subject: 'Bedtime Stars & Moonbeams',
      passage: 'When evening arrives, the sky turns deep navy blue. A glowing silver moon rises above the rooftops, and thousands of twinkling stars shine softly while children read bedtime stories.',
      audioTranscript: 'Good night! Look up at the calm evening sky where the glowing moon and twinkling stars watch over the sleeping town.',
      facts: [
        { prompt: 'What color does the sky turn in the evening?', options: ['Deep navy blue', 'Bright orange juice', 'Lime green', 'Yellow polka dots'], correct: 'Deep navy blue', explanation: 'At night, the sky becomes deep navy blue.' },
        { prompt: 'What glows silver above the rooftops at night?', options: ['The moon', 'A watermelon', 'A school bus', 'A frog'], correct: 'The moon', explanation: 'The silver moon shines in the night sky.' },
        { prompt: 'What twinkles softly in the night sky?', options: ['Thousands of stars', 'Shoes', 'Bicycles', 'Pencils'], correct: 'Thousands of stars', explanation: 'Stars twinkle like tiny lights far away in space.' },
        { prompt: 'What is a calm activity children do before sleeping?', options: ['Read a bedtime story', 'Run a loud race', 'Bang pots and pans', 'Jump in puddles'], correct: 'Read a bedtime story', explanation: 'Reading a gentle story helps children relax before sleep.' },
        { prompt: 'When do we usually see the sun shining brightly?', options: ['During the daytime', 'At midnight', 'Inside a closet', 'Under a pillow'], correct: 'During the daytime', explanation: 'The sun lights up the sky during the day.' }
      ],
      writingPrompt: 'Write 2 sentences about what you see in the night sky.',
      writingSample: 'At night I see the bright silver moon outside my window. Little stars twinkle in the dark blue sky.',
      speakingPrompt: 'Tell us what you like to do to get ready for bedtime.',
      speakingSample: 'I brush my teeth, put on my cozy pajamas, and listen to a bedtime story.'
    }
  ],

  junior: [
    {
      subject: 'Ancient Egypt & Great Pyramids',
      passage: 'More than 4,500 years ago, ancient Egyptians built monumental stone pyramids along the fertile Nile River. The annual Nile floods left rich silt that allowed farmers to grow wheat and barley, supporting scribes who wrote in hieroglyphics on papyrus scrolls.',
      audioTranscript: 'Welcome to history lab! Discover how the Nile River sustained ancient Egyptian farming, hieroglyphic writing, and the engineering of the Great Pyramids.',
      facts: [
        { prompt: 'Which river made ancient Egyptian farming possible?', options: ['The Nile River', 'The Amazon River', 'The Thames River', 'The Danube River'], correct: 'The Nile River', explanation: 'Annual Nile floods deposited fertile silt along the riverbanks.' },
        { prompt: 'What writing system did ancient Egyptian scribes use?', options: ['Hieroglyphics', 'Morse code', 'Binary code', 'Braille'], correct: 'Hieroglyphics', explanation: 'Hieroglyphics used pictorial symbols carved in stone and painted on papyrus.' },
        { prompt: 'What material did ancient Egyptians make scrolls from?', options: ['Papyrus reeds', 'Plastic sheets', 'Aluminum foil', 'Rubber'], correct: 'Papyrus reeds', explanation: 'Papyrus reeds growing along the Nile were pressed into writing sheets.' },
        { prompt: 'What enriched the farmland after the river flooded each year?', options: ['Nutrient-rich silt', 'Volcanic lava', 'Ocean salt', 'Glacial ice'], correct: 'Nutrient-rich silt', explanation: 'Dark river silt nourished crops like wheat and barley.' },
        { prompt: 'Approximately how long ago were the Great Pyramids built?', options: ['Over 4,500 years ago', '50 years ago', '200 years ago', '500 years ago'], correct: 'Over 4,500 years ago', explanation: 'The Great Pyramid of Giza dates back over four and a half millennia.' }
      ],
      writingPrompt: 'Write 4–5 sentences explaining why the Nile River was essential to ancient Egypt.',
      writingSample: 'The Nile River was the lifeline of ancient Egypt. Its seasonal floods left rich silt that helped farmers grow abundant wheat and barley. People also used the river for boat travel and harvested papyrus reeds to make writing scrolls.',
      speakingPrompt: 'If you could visit ancient Egypt for one day, what would you want to see and why?',
      speakingSample: 'I would love to see scribes writing hieroglyphics on papyrus and watch engineers align the giant limestone blocks of the Great Pyramid.'
    },
    {
      subject: 'Electricity, Magnets & Simple Circuits',
      passage: 'A simple electrical circuit needs a power source like a battery, a conductive path such as copper wire, and a load like a light bulb. Electricity flows only when the circuit is closed; flipping a switch opens the loop and stops the current immediately.',
      audioTranscript: 'In today’s STEM workshop, we test batteries, copper wires, switches, and bar magnets to see how closed circuits power light bulbs.',
      facts: [
        { prompt: 'What condition is required for electric current to light a bulb?', options: ['A closed, complete circuit loop', 'A broken wire', 'Only a plastic ruler', 'Removing the battery'], correct: 'A closed, complete circuit loop', explanation: 'Electrons need an unbroken conductive loop to flow.' },
        { prompt: 'Which material is an electrical conductor used in wires?', options: ['Copper', 'Rubber', 'Dry wood', 'Glass'], correct: 'Copper', explanation: 'Copper lets electric current pass through easily.' },
        { prompt: 'Why are electrical cords wrapped in rubber or plastic?', options: ['They act as insulators to keep us safe', 'They make electricity faster', 'They attract lightning', 'They melt easily'], correct: 'They act as insulators to keep us safe', explanation: 'Insulators block electricity from shocking anyone touching the cord.' },
        { prompt: 'What happens when opposite poles of two bar magnets (North and South) meet?', options: ['They attract each other', 'They repel each other', 'They turn into wood', 'Nothing happens'], correct: 'They attract each other', explanation: 'Opposite magnetic poles attract; like poles repel.' },
        { prompt: 'What does a switch do in a simple circuit?', options: ['Opens or closes the path of current', 'Creates new batteries', 'Changes copper into glass', 'Cools the room'], correct: 'Opens or closes the path of current', explanation: 'A switch safely turns current on or off by closing or opening the loop.' }
      ],
      writingPrompt: 'Write a short paragraph explaining the difference between an electrical conductor and an insulator.',
      writingSample: 'An electrical conductor, such as copper or aluminum, allows electric current to flow through it easily. An insulator, like rubber or plastic, blocks the flow of electricity. Using insulators around copper wires keeps everyday appliances safe to touch.',
      speakingPrompt: 'Explain how a flashlight turns on when you push its switch.',
      speakingSample: 'When you slide the flashlight switch, it closes the metal circuit between the battery and the LED bulb so electricity flows and produces light.'
    },
    {
      subject: 'Volcanoes, Earthquakes & Earth Layers',
      passage: 'Beneath our feet, Earth is made of four main layers: the thin rocky crust, the hot semi-solid mantle, the liquid outer core, and the solid iron inner core. Giant slabs of crust called tectonic plates slowly shift, causing earthquakes and volcanic eruptions along their boundaries.',
      audioTranscript: 'Geology briefing! Let us journey beneath Earth’s crust to understand how moving tectonic plates shape mountains, earthquakes, and volcanoes.',
      facts: [
        { prompt: 'Which is the outermost rocky layer of Earth?', options: ['The crust', 'The inner core', 'The outer core', 'The atmosphere'], correct: 'The crust', explanation: 'We live on Earth’s thin solid crust.' },
        { prompt: 'What are the giant moving slabs of Earth’s crust called?', options: ['Tectonic plates', 'Solar panels', 'Cloud banks', 'Coral reefs'], correct: 'Tectonic plates', explanation: 'Tectonic plates slowly drift atop the mantle.' },
        { prompt: 'What is molten rock called while it is still underground?', options: ['Magma', 'Pebble', 'Glacier', 'Fossil'], correct: 'Magma', explanation: 'Molten rock is called magma underground and lava once it erupts.' },
        { prompt: 'What instrument do scientists use to measure earthquake waves?', options: ['A seismograph', 'A thermometer', 'A compass', 'A microscope'], correct: 'A seismograph', explanation: 'Seismographs detect and record ground vibrations.' },
        { prompt: 'Which Earth layer is made of solid metal at the very center?', options: ['The inner core', 'The topsoil', 'The crust', 'The ocean floor'], correct: 'The inner core', explanation: 'Intense pressure keeps Earth’s iron-nickel inner core solid.' }
      ],
      writingPrompt: 'Write 4–5 sentences describing Earth’s layers and how earthquakes occur.',
      writingSample: 'Earth consists of the crust, mantle, outer core, and solid inner core. The crust is broken into huge tectonic plates that slowly move over the mantle. When two plates grind or slip suddenly along a fault line, they release energy as an earthquake.',
      speakingPrompt: 'Explain the difference between magma and lava in your own words.',
      speakingSample: 'Magma is melted rock stored deep beneath Earth’s crust, and it is called lava as soon as it erupts onto the surface through a volcano.'
    },
    {
      subject: 'Coding Basics & Helpful Robots',
      passage: 'Computer programs are step-by-step instructions called algorithms. Coders use loops to repeat actions efficiently and conditionals like "if-then" statements so robots can react to sensors—for example, stopping automatically if an obstacle appears ahead.',
      audioTranscript: 'Welcome to Robotics Club! Today we learn how algorithms, loops, and sensor-driven conditionals help robots navigate classrooms safely.',
      facts: [
        { prompt: 'What is an algorithm in computer science?', options: ['A clear step-by-step set of instructions', 'A broken keyboard', 'A type of battery', 'A paper airplane'], correct: 'A clear step-by-step set of instructions', explanation: 'Algorithms tell computers the exact sequence of steps to solve a task.' },
        { prompt: 'Why do programmers use a loop?', options: ['To repeat steps without rewriting code', 'To turn off the monitor', 'To delete files randomly', 'To slow down a robot'], correct: 'To repeat steps without rewriting code', explanation: 'Loops automate repetitive actions cleanly.' },
        { prompt: 'What does an "if-then" conditional allow a robot to do?', options: ['Make decisions based on sensor input', 'Grow taller', 'Change color in sunlight', 'Ignore all commands'], correct: 'Make decisions based on sensor input', explanation: 'Conditionals let programs choose actions when a condition is true.' },
        { prompt: 'What is finding and fixing mistakes in code called?', options: ['Debugging', 'Painting', 'Folding', 'Baking'], correct: 'Debugging', explanation: 'Debugging removes errors ("bugs") so the program runs accurately.' },
        { prompt: 'Which part helps a robot detect a wall in front of it?', options: ['A distance sensor', 'A wooden wheel', 'A sticker', 'A speaker grille'], correct: 'A distance sensor', explanation: 'Sensors measure distance, light, or touch so the robot can react.' }
      ],
      writingPrompt: 'Write a 4-step algorithm for brushing your teeth or packing your school backpack.',
      writingSample: 'First, open your backpack and check your daily timetable. Second, place your notebooks and textbooks inside neatly. Third, add your pencil case and water bottle. Finally, zip the backpack closed and set it by the door.',
      speakingPrompt: 'If you could program a helpful classroom robot, what task would it perform?',
      speakingSample: 'I would program a library robot that scans returned books, sorts them by subject, and gently places them back on the right shelf.'
    },
    {
      subject: 'Recycling, Composting & Planet Care',
      passage: 'Reducing waste begins with the three Rs: Reduce, Reuse, and Recycle. Sorting clean paper, glass, and aluminum saves energy, while composting fruit peels and dry leaves turns kitchen scraps into nutrient-rich soil for school gardens.',
      audioTranscript: 'Eco-Explorers report! Learn how reducing single-use packaging, recycling aluminum cans, and composting food scraps protect our planet.',
      facts: [
        { prompt: 'What are the three Rs of waste reduction?', options: ['Reduce, Reuse, Recycle', 'Run, Rest, Read', 'Rain, River, Rock', 'Roll, Reach, Repeat'], correct: 'Reduce, Reuse, Recycle', explanation: 'Reducing, reusing, and recycling keep waste out of landfills.' },
        { prompt: 'What belongs in a garden compost bin?', options: ['Fruit peels and dry leaves', 'Plastic bottles', 'Metal batteries', 'Glass jars'], correct: 'Fruit peels and dry leaves', explanation: 'Organic scraps decompose naturally into rich garden compost.' },
        { prompt: 'Why is recycling aluminum cans helpful for the environment?', options: ['It saves huge amounts of energy compared to mining new metal', 'It creates more trash', 'It uses twice as much oil', 'It pollutes rivers'], correct: 'It saves huge amounts of energy compared to mining new metal', explanation: 'Recycling aluminum uses up to 95% less energy than refining raw ore.' },
        { prompt: 'What is the best first step before recycling?', options: ['Reducing unnecessary packaging and reusing items', 'Throwing everything away', 'Buying extra plastic bags', 'Leaving lights on'], correct: 'Reducing unnecessary packaging and reusing items', explanation: 'Preventing waste in the first place has the biggest positive impact.' },
        { prompt: 'How does finished compost help school gardens?', options: ['It adds natural nutrients to the soil', 'It blocks sunlight', 'It freezes plant roots', 'It turns soil into stone'], correct: 'It adds natural nutrients to the soil', explanation: 'Compost improves soil structure and feeds growing plants.' }
      ],
      writingPrompt: 'Write 4–5 sentences describing two eco-friendly habits your school can practice.',
      writingSample: 'Our school can reduce plastic waste by encouraging reusable water bottles at every refill station. We can also place clearly labeled recycling and compost bins in the cafeteria. Turning fruit scraps into compost will help our school vegetable garden flourish.',
      speakingPrompt: 'What is one simple change you can make at home to create less waste?',
      speakingSample: 'I can bring reusable cloth bags when shopping and use a refillable metal bottle instead of buying single-use plastic bottles.'
    }
  ],

  academy: [
    {
      subject: 'Behavioral Economics & Consumer Choice',
      passage: 'Classical economics assumed people always make perfectly rational calculations, yet behavioral economists show that cognitive biases heavily shape everyday decisions. Loss aversion makes losing $50 feel roughly twice as painful as gaining $50 feels rewarding, while default options strongly influence savings and organ-donation rates.',
      audioTranscript: 'Lecture 6 in Economics: Today we analyze how loss aversion, framing effects, and default nudges influence real-world consumer decisions.',
      facts: [
        { prompt: 'What does loss aversion describe in behavioral economics?', options: ['Losses feel psychologically more painful than equivalent gains feel rewarding', 'Consumers prefer losing money', 'Prices never change', 'Markets ignore psychology'], correct: 'Losses feel psychologically more painful than equivalent gains feel rewarding', explanation: 'Kahneman and Tversky demonstrated that losses weigh more heavily than equal gains.' },
        { prompt: 'How do default options act as "nudges"?', options: ['Most people stick with pre-selected choices without coercion', 'They ban all alternatives', 'They double product taxes', 'They hide prices'], correct: 'Most people stick with pre-selected choices without coercion', explanation: 'Opt-out defaults dramatically increase participation while preserving freedom of choice.' },
        { prompt: 'What is a framing effect?', options: ['Presenting the same fact differently alters how people choose', 'Hanging paintings in a museum', 'Lowering shipping costs', 'Calculating compound interest'], correct: 'Presenting the same fact differently alters how people choose', explanation: 'Saying "90% fat-free" feels more appealing than "10% fat" despite identical facts.' },
        { prompt: 'Which assumption of classical economics did behavioral economics challenge?', options: ['That humans always act with pure mathematical rationality', 'That scarcity exists', 'That banks lend money', 'That trade occurs'], correct: 'That humans always act with pure mathematical rationality', explanation: 'Real decision-makers use mental shortcuts (heuristics) prone to systematic bias.' },
        { prompt: 'What is anchoring bias during price negotiation?', options: ['Relying too heavily on the first number presented', 'Refusing to negotiate', 'Checking three competing stores', 'Paying in cash'], correct: 'Relying too heavily on the first number presented', explanation: 'An initial anchor skews subsequent estimates of fair value.' }
      ],
      writingPrompt: 'Write an academic paragraph discussing how default nudges can encourage healthier or greener choices without restricting freedom.',
      writingSample: 'Default nudges leverage human inertia to promote beneficial outcomes while preserving individual autonomy. For instance, enrolling new employees automatically into retirement savings plans—while allowing effortless opt-out—dramatically raises long-term financial security. Transparent ethical guidelines ensure such choice architecture serves public welfare rather than manipulation.',
      speakingPrompt: 'Give an example of how marketing framing can influence a buyer’s decision.',
      speakingSample: 'When a subscription is advertised as "less than two dollars a day" instead of "$700 per year," the smaller daily frame makes the expense feel much easier to justify.'
    },
    {
      subject: 'Biotechnology & Gene Editing Ethics',
      passage: 'CRISPR-Cas9 technology allows molecular biologists to edit specific DNA sequences with unprecedented precision, opening pathways to treat inherited blood disorders and engineer drought-tolerant crops. However, bioethicists emphasize strict governance distinguishing somatic therapy—which affects only one patient—from heritable germline edits.',
      audioTranscript: 'Bioethics seminar: Examine the clinical promise of CRISPR gene editing alongside the regulatory guardrails protecting future generations.',
      facts: [
        { prompt: 'What capability made CRISPR-Cas9 revolutionary in molecular biology?', options: ['Precise, targeted editing of specific DNA sequences', 'Replacing all microscopes', 'Creating instant vaccines without testing', 'Eliminating photosynthesis'], correct: 'Precise, targeted editing of specific DNA sequences', explanation: 'CRISPR guides the Cas9 enzyme to cut and modify exact genetic locations.' },
        { prompt: 'How does somatic gene therapy differ from germline editing?', options: ['Somatic edits affect only the treated individual, not future offspring', 'Somatic edits alter every species', 'Germline edits expire in one week', 'There is no biological difference'], correct: 'Somatic edits affect only the treated individual, not future offspring', explanation: 'Only germline modifications pass down to subsequent generations.' },
        { prompt: 'Which agricultural benefit is being researched with gene editing?', options: ['Developing drought- and disease-tolerant crops', 'Removing all soil microbes', 'Growing metal trees', 'Eliminating rainfall'], correct: 'Developing drought- and disease-tolerant crops', explanation: 'Resilient crops help secure food supplies under climate stress.' },
        { prompt: 'Why do bioethicists urge strict oversight of germline editing?', options: ['Heritable changes carry irreversible, multi-generational risks and consent concerns', 'It is too inexpensive', 'It works only on bacteria', 'It requires no laboratory equipment'], correct: 'Heritable changes carry irreversible, multi-generational risks and consent concerns', explanation: 'Unintended off-target edits could affect descendants who could not consent.' },
        { prompt: 'What clinical area has already seen approved CRISPR-based therapies?', options: ['Inherited blood disorders such as sickle cell disease', 'Broken bones', 'Common colds', 'Sunburns'], correct: 'Inherited blood disorders such as sickle cell disease', explanation: 'Somatic CRISPR therapies have achieved landmark regulatory approval for sickle cell disease.' }
      ],
      writingPrompt: 'Write a balanced essay paragraph weighing the medical promise of gene editing against its ethical responsibilities.',
      writingSample: 'Precision gene editing offers transformative relief for patients facing debilitating inherited disorders that once had no cure. Yet scientific capability must advance alongside transparent international oversight to prevent unsafe heritable interventions and ensure equitable access across global healthcare systems.',
      speakingPrompt: 'Should gene editing be used for medical treatment, non-medical enhancement, or both? Explain your view.',
      speakingSample: 'I support strictly regulated somatic gene editing for serious medical conditions, but non-medical enhancement raises serious fairness and safety concerns that society is not ready to accept.'
    },
    {
      subject: 'Global Trade & Maritime Corridors',
      passage: 'Roughly 80 percent of global merchandise volume travels by sea through strategic chokepoints such as the Suez Canal, Panama Canal, and Strait of Malacca. Standardized intermodal shipping containers slashed port turnaround times in the twentieth century, though geopolitical disruptions or drought-lowered canal water levels can rapidly ripple through global freight rates.',
      audioTranscript: 'International Trade briefing: Explore how containerization and maritime chokepoints connect factories, ports, and consumers worldwide.',
      facts: [
        { prompt: 'Approximately what share of global goods volume moves by maritime shipping?', options: ['Around 80 percent', 'Less than 5 percent', 'Exactly 15 percent', 'Only 25 percent'], correct: 'Around 80 percent', explanation: 'Ocean freight remains the backbone of international merchandise trade.' },
        { prompt: 'How did standardized intermodal containers transform global trade?', options: ['They dramatically cut port loading times and handling costs', 'They eliminated all cargo ships', 'They replaced railways', 'They made goods heavier'], correct: 'They dramatically cut port loading times and handling costs', explanation: 'Uniform steel containers transfer seamlessly between ships, trains, and trucks.' },
        { prompt: 'What is a maritime chokepoint?', options: ['A narrow, high-traffic sea passage vital to global shipping routes', 'An inland mountain road', 'A warehouse elevator', 'A retail checkout lane'], correct: 'A narrow, high-traffic sea passage vital to global shipping routes', explanation: 'Passages like Suez and Malacca concentrate massive shares of world trade.' },
        { prompt: 'What environmental factor can restrict ship transits through the Panama Canal?', options: ['Severe drought lowering freshwater lock reservoir levels', 'Excess snowfall', 'Volcanic ash only', 'High tides'], correct: 'Severe drought lowering freshwater lock reservoir levels', explanation: 'Panama Canal locks rely on rainfall-fed freshwater lakes.' },
        { prompt: 'What typically happens when vessels must reroute around a blocked canal?', options: ['Transit times, fuel burn, and freight rates increase', 'Deliveries arrive faster', 'Fuel usage drops to zero', 'Ports close permanently'], correct: 'Transit times, fuel burn, and freight rates increase', explanation: 'Longer voyages absorb vessel capacity and raise shipping costs.' }
      ],
      writingPrompt: 'Write an analytical paragraph explaining why maritime chokepoints represent both efficiency gains and systemic vulnerabilities.',
      writingSample: 'Canals and narrow straits shorten intercontinental voyages by thousands of nautical miles, lowering transport costs and emissions per ton of cargo. However, concentrating global supply chains through a handful of corridors creates systemic vulnerability whenever weather extremes or regional conflicts force costly detours.',
      speakingPrompt: 'How do global shipping delays eventually affect everyday shoppers?',
      speakingSample: 'When ships face long detours, freight costs rise and factory parts arrive late, which can cause temporary shortages and higher retail prices.'
    },
    {
      subject: 'Astrophysics & Exoplanet Discovery',
      passage: 'Astronomers have confirmed over 5,000 exoplanets orbiting distant stars, primarily using the transit method—measuring tiny, periodic dips in starlight when a planet crosses in front of its host star. Space telescopes like James Webb now analyze starlight filtering through exoplanet atmospheres to detect signatures of water vapor, methane, and carbon dioxide.',
      audioTranscript: 'Astrophysics lecture: Learn how transit photometry and atmospheric spectroscopy reveal rocky worlds orbiting distant stars.',
      facts: [
        { prompt: 'How does the transit method detect an exoplanet?', options: ['By measuring tiny periodic dips in a star’s brightness as a planet crosses in front of it', 'By landing a rover on the star', 'By listening to radio music', 'By weighing asteroids on Earth'], correct: 'By measuring tiny periodic dips in a star’s brightness as a planet crosses in front of it', explanation: 'A transiting planet briefly blocks a minuscule fraction of its star’s light.' },
        { prompt: 'What is the "habitable zone" around a star?', options: ['The orbital distance where liquid water could exist on a planet’s surface', 'The hottest layer inside a star', 'An asteroid belt', 'A region with zero gravity'], correct: 'The orbital distance where liquid water could exist on a planet’s surface', explanation: 'Also called the Goldilocks zone, it is neither too hot nor too cold for liquid water.' },
        { prompt: 'How do space telescopes study an exoplanet’s atmospheric gases?', options: ['Through spectroscopy of starlight filtering through the planet’s atmosphere', 'By scooping air with a net', 'By guessing from planet size alone', 'By using sonar'], correct: 'Through spectroscopy of starlight filtering through the planet’s atmosphere', explanation: 'Each molecule absorbs specific wavelengths of light, leaving a chemical fingerprint.' },
        { prompt: 'Approximately how many exoplanets have astronomers confirmed?', options: ['Over 5,000', 'Only 12', 'Fewer than 50', 'Exactly 100'], correct: 'Over 5,000', explanation: 'Missions like Kepler and TESS pushed confirmed exoplanet counts past 5,000.' },
        { prompt: 'Why is observing from space telescopes advantageous for infrared spectroscopy?', options: ['Earth’s atmosphere absorbs much infrared light and blurs observations', 'Space is closer to the Moon', 'Space telescopes need no power', 'Stars only shine in space'], correct: 'Earth’s atmosphere absorbs much infrared light and blurs observations', explanation: 'Orbiting above Earth’s atmosphere provides crystal-clear infrared spectra.' }
      ],
      writingPrompt: 'Write an academic paragraph explaining how spectroscopy helps scientists search for biosignatures on distant worlds.',
      writingSample: 'Transmission spectroscopy allows astronomers to decode the chemical makeup of exoplanet atmospheres light-years away. As starlight passes through a planet’s upper atmosphere during a transit, gases such as water vapor, methane, and carbon dioxide leave distinct absorption lines. Detecting disequilibrium combinations of these gases could eventually offer compelling evidence of biological activity.',
      speakingPrompt: 'Why do you think humanity invests so much effort in discovering planets outside our solar system?',
      speakingSample: 'Studying exoplanets helps us understand how solar systems form and brings us closer to answering whether Earth-like conditions—or life—exist elsewhere in the universe.'
    },
    {
      subject: 'Linguistics & Endangered Languages',
      passage: 'Linguists estimate that nearly half of the world’s roughly 7,000 languages face endangerment this century as globalization shifts younger generations toward dominant national tongues. When a language disappears, humanity loses irreplaceable oral histories, ecological knowledge of local plants, and unique grammatical frameworks for categorizing time and space.',
      audioTranscript: 'Linguistics seminar: Explore why preserving endangered languages safeguards cultural heritage, botanical knowledge, and human cognitive diversity.',
      facts: [
        { prompt: 'Roughly how many languages are spoken worldwide today?', options: ['About 7,000', 'Only 150', 'Around 500', 'More than 500,000'], correct: 'About 7,000', explanation: 'Linguistic catalogues document approximately 7,000 living languages.' },
        { prompt: 'What valuable knowledge is often embedded in indigenous languages?', options: ['Local ecological and medicinal plant knowledge plus oral histories', 'Software code', 'Stock market tickers', 'Satellite blueprints'], correct: 'Local ecological and medicinal plant knowledge plus oral histories', explanation: 'Traditional vocabularies encode centuries of local biodiversity observation.' },
        { prompt: 'What is a primary driver of language shift among younger speakers?', options: ['Economic and educational pressure favoring dominant national or global languages', 'Lack of alphabet letters', 'Too many dictionaries', 'Cold weather'], correct: 'Economic and educational pressure favoring dominant national or global languages', explanation: 'Urbanization and schooling often incentivize dominant languages over heritage tongues.' },
        { prompt: 'How are digital tools assisting language revitalization?', options: ['Through community audio archives, mobile dictionaries, and bilingual learning apps', 'By deleting dialects', 'By banning speech', 'By replacing grammar with numbers'], correct: 'Through community audio archives, mobile dictionaries, and bilingual learning apps', explanation: 'Digital archiving lets elders record pronunciation and stories for new learners.' },
        { prompt: 'What does "language immersion schooling" mean?', options: ['Teaching everyday subjects directly in the heritage language', 'Memorizing only isolated words once a year', 'Avoiding spoken practice', 'Studying silent films'], correct: 'Teaching everyday subjects directly in the heritage language', explanation: 'Immersion builds natural fluency by making the language a living medium of instruction.' }
      ],
      writingPrompt: 'Write an academic paragraph arguing why communities and universities should collaborate to document endangered languages.',
      writingSample: 'Collaborative language documentation preserves far more than vocabulary lists; it protects centuries of ecological insight, oral literature, and human cognitive diversity. When linguists partner respectfully with elder speakers to build digital audio archives and youth immersion curricula, communities regain agency over their cultural heritage.',
      speakingPrompt: 'How can technology help younger generations stay connected to their grandparents’ heritage language?',
      speakingSample: 'Short video stories, interactive pronunciation apps, and family voice-note journals make practicing a heritage language engaging and accessible every day.'
    }
  ],

  pro: [
    {
      subject: 'Zero-Trust Cybersecurity & Data Privacy',
      passage: 'Modern cloud enterprises have largely retired perimeter-only firewalls in favor of Zero-Trust Architecture, which operates on the principle of "never trust, always verify." Every API call and user session requires continuous identity verification, least-privilege access scoping, and micro-segmentation to contain lateral movement during a breach.',
      audioTranscript: 'Executive Security Briefing: Learn how Zero-Trust Architecture, least-privilege IAM, and encryption-in-transit protect distributed cloud organizations.',
      facts: [
        { prompt: 'What is the core guiding principle of Zero-Trust Architecture?', options: ['Never trust implicitly; continuously verify every user, device, and request', 'Trust all devices inside the office Wi-Fi', 'Disable multi-factor authentication', 'Share one admin password'], correct: 'Never trust implicitly; continuously verify every user, device, and request', explanation: 'Zero Trust assumes breaches can occur inside or outside the network perimeter.' },
        { prompt: 'What does "least-privilege access" enforce?', options: ['Granting each user or service only the minimum permissions required for its role', 'Giving every employee root database access', 'Removing all audit logs', 'Allowing anonymous admin logins'], correct: 'Granting each user or service only the minimum permissions required for its role', explanation: 'Least privilege sharply limits blast radius if credentials are compromised.' },
        { prompt: 'How does network micro-segmentation reduce breach impact?', options: ['By isolating workloads so attackers cannot move laterally across systems', 'By combining all databases into one public server', 'By turning off TLS encryption', 'By slowing customer checkouts'], correct: 'By isolating workloads so attackers cannot move laterally across systems', explanation: 'Segmentation contains incidents within a small boundary.' },
        { prompt: 'Why is data minimization important under privacy laws like GDPR?', options: ['Collecting only strictly necessary personal data reduces exposure and compliance risk', 'It encourages storing unneeded credit cards forever', 'It blocks backups', 'It eliminates user consent'], correct: 'Collecting only strictly necessary personal data reduces exposure and compliance risk', explanation: 'Data you never unnecessarily retain cannot be leaked in a breach.' },
        { prompt: 'What role does phishing-resistant MFA (such as FIDO2 passkeys) play?', options: ['Prevents stolen passwords alone from granting account access', 'Replaces software updates', 'Removes the need for backups', 'Disables logging'], correct: 'Prevents stolen passwords alone from granting account access', explanation: 'Hardware-bound cryptographic factors defeat credential stuffing and phishing.' }
      ],
      writingPrompt: 'Draft a concise executive memo proposing a 3-step roadmap to migrate a mid-sized SaaS company to Zero-Trust security.',
      writingSample: 'To strengthen our cloud resilience, I recommend a phased Zero-Trust transition. Phase 1 enforces phishing-resistant MFA and short-lived tokens across all engineering and admin accounts. Phase 2 audits IAM roles to apply strict least-privilege scoping, and Phase 3 introduces service-level micro-segmentation with automated anomaly alerting.',
      speakingPrompt: 'How would you explain the business value of Zero-Trust security to a non-technical board member?',
      speakingSample: 'Zero Trust works like hotel keycards that open only one specific room for a limited stay—even if one card is lost, the rest of the building stays completely secure.'
    },
    {
      subject: 'Circular Economy & Industrial Decarbonization',
      passage: 'Unlike the linear "take-make-dispose" industrial model, a circular economy designs products for durability, modular repair, remanufacturing, and closed-loop material recovery. Manufacturers adopting green steel, recycled aluminum, and product-as-a-service leases reduce Scope 3 supply-chain emissions while insulating themselves against raw-material volatility.',
      audioTranscript: 'Industrial Strategy Podcast: Discover how modular design, remanufacturing, and Scope 3 decarbonization create resilient circular business models.',
      facts: [
        { prompt: 'How does a circular economy differ from the traditional linear model?', options: ['It keeps materials in productive use through repair, reuse, and closed-loop recycling', 'It encourages single-use disposal', 'It bans product warranties', 'It maximizes landfill volume'], correct: 'It keeps materials in productive use through repair, reuse, and closed-loop recycling', explanation: 'Circular design eliminates waste by extending lifecycles and recovering raw inputs.' },
        { prompt: 'What are Scope 3 emissions for a manufacturing company?', options: ['Indirect emissions across upstream suppliers and downstream product use', 'Only office lightbulbs', 'Company parking fees', 'Employee lunch calories'], correct: 'Indirect emissions across upstream suppliers and downstream product use', explanation: 'Scope 3 covers value-chain emissions and often accounts for over 70% of a firm’s footprint.' },
        { prompt: 'Why does modular product architecture support circularity?', options: ['Worn components can be swapped or upgraded without discarding the entire device', 'It glues all parts permanently shut', 'It increases shipping weight', 'It prevents recycling'], correct: 'Worn components can be swapped or upgraded without discarding the entire device', explanation: 'Modularity lowers repair costs and extends asset lifespan.' },
        { prompt: 'What financial advantage can remanufacturing offer manufacturers?', options: ['Lower raw-material costs and protection against commodity price spikes', 'Higher landfill fees', 'Zero customer retention', 'Slower quality control'], correct: 'Lower raw-material costs and protection against commodity price spikes', explanation: 'Recovering high-value alloys and components reduces dependence on volatile virgin ore markets.' },
        { prompt: 'What is a "product-as-a-service" model?', options: ['Customers lease performance while the manufacturer retains ownership, maintenance, and recovery', 'Selling disposable goods at a loss', 'Ending customer support after purchase', 'Outsourcing billing only'], correct: 'Customers lease performance while the manufacturer retains ownership, maintenance, and recovery', explanation: 'Retaining ownership aligns manufacturer incentives with longevity and easy refurbishment.' }
      ],
      writingPrompt: 'Write an executive summary recommending how a hardware manufacturer can begin transitioning to a circular product lifecycle.',
      writingSample: 'Transitioning toward a circular lifecycle requires integrating modularity at the R&D stage so batteries and high-wear assemblies can be replaced cleanly. Pairing a certified refurbishment program with supplier recycled-content targets will cut Scope 3 emissions and unlock higher-margin recurring service revenue.',
      speakingPrompt: 'What is the biggest operational hurdle companies face when trying to reduce Scope 3 emissions?',
      speakingSample: 'The biggest challenge is data visibility across multi-tier suppliers, which requires collaborative reporting standards and shared incentives rather than one-sided mandates.'
    },
    {
      subject: 'Remote Workforce Leadership & Organizational Culture',
      passage: 'Leading distributed hybrid teams effectively requires shifting from "presence-based management" to clear outcome-based accountability. High-performing remote organizations invest in asynchronous documentation, transparent decision logs, and intentional synchronous rituals that prevent meeting fatigue while nurturing psychological safety and mentorship.',
      audioTranscript: 'Leadership Roundtable: Explore practical frameworks for asynchronous collaboration, outcome-based KPIs, and inclusive hybrid team culture.',
      facts: [
        { prompt: 'What management shift is essential for high-performing distributed teams?', options: ['Moving from tracking hours online to measuring clear outcomes and deliverables', 'Requiring constant webcam surveillance', 'Scheduling back-to-back status meetings all day', 'Eliminating written documentation'], correct: 'Moving from tracking hours online to measuring clear outcomes and deliverables', explanation: 'Outcome-based clarity builds trust and avoids performative "always-online" burnout.' },
        { prompt: 'Why is asynchronous documentation vital in global teams?', options: ['Teammates across time zones can review context and contribute without blocking meetings', 'It replaces all human conversation', 'It hides project decisions', 'It increases email clutter'], correct: 'Teammates across time zones can review context and contribute without blocking meetings', explanation: 'Written decision logs protect deep-work blocks and include remote colleagues equally.' },
        { prompt: 'What is "proximity bias" in hybrid workplaces?', options: ['Unintentionally favoring in-office employees over equally effective remote peers', 'Preferring shorter commutes', 'Working near windows', 'Using wireless mice'], correct: 'Unintentionally favoring in-office employees over equally effective remote peers', explanation: 'Structured performance rubrics help counteract unconscious visibility bias.' },
        { prompt: 'What fosters psychological safety on a distributed team?', options: ['Encouraging candid questions, admitting mistakes early, and giving constructive feedback', 'Penalizing anyone who raises a risk', 'Keeping strategy secret', 'Ignoring junior team members'], correct: 'Encouraging candid questions, admitting mistakes early, and giving constructive feedback', explanation: 'Psychological safety enables rapid learning and early risk escalation.' },
        { prompt: 'When are live synchronous meetings most valuable?', options: ['For complex brainstorming, conflict resolution, and team bonding', 'For reading routine status updates aloud', 'For sharing static spreadsheets', 'For reminding people to check email'], correct: 'For complex brainstorming, conflict resolution, and team bonding', explanation: 'Reserving live calls for high-bandwidth collaboration prevents Zoom fatigue.' }
      ],
      writingPrompt: 'Draft a short team charter outlining 3 communication norms for a hybrid team spanning three time zones.',
      writingSample: 'Our hybrid charter defaults to written proposals 24 hours before decisions so every time zone has an equal voice. Routine progress updates happen asynchronously in our shared workspace, while live sessions are reserved for design reviews, coaching, and cross-functional problem solving.',
      speakingPrompt: 'How can managers ensure remote employees receive the same mentorship and promotion opportunities as in-office staff?',
      speakingSample: 'Managers should run structured weekly one-on-ones, document project ownership publicly, and evaluate promotions against written impact criteria rather than office visibility.'
    },
    {
      subject: 'Regulatory Compliance & ESG Reporting Standards',
      passage: 'Global capital markets are converging around standardized sustainability disclosures such as IFRS S1/S2 and the EU CSRD, elevating Environmental, Social, and Governance (ESG) metrics to the same audit rigor as financial statements. Double materiality requires organizations to report both how climate risks impact enterprise value and how company operations affect society and ecosystems.',
      audioTranscript: 'Corporate Governance Update: Understand double materiality, auditable ESG data pipelines, and anti-greenwashing compliance.',
      facts: [
        { prompt: 'What does "double materiality" require in modern ESG reporting?', options: ['Disclosing both financial risks to the firm and the firm’s own impacts on people and planet', 'Printing reports twice', 'Doubling accounting fees', 'Ignoring environmental data'], correct: 'Disclosing both financial risks to the firm and the firm’s own impacts on people and planet', explanation: 'Double materiality captures both inward financial risk and outward environmental/social impact.' },
        { prompt: 'Why are ESG metrics increasingly subject to third-party assurance?', options: ['To give investors verifiable, audit-grade confidence and deter greenwashing', 'To delay annual filings', 'To replace financial audits', 'To hide emissions'], correct: 'To give investors verifiable, audit-grade confidence and deter greenwashing', explanation: 'Independent assurance verifies that sustainability claims rest on auditable evidence.' },
        { prompt: 'What does the "G" in ESG specifically evaluate?', options: ['Corporate governance, board oversight, ethics, and internal controls', 'Geographic coordinates', 'Graphic design', 'Gasoline prices'], correct: 'Corporate governance, board oversight, ethics, and internal controls', explanation: 'Governance ensures transparent accountability, risk oversight, and ethical leadership.' },
        { prompt: 'What is "greenwashing"?', options: ['Making misleading or unsubstantiated claims about environmental performance', 'Installing solar panels on a roof', 'Publishing verified lifecycle audits', 'Recycling office paper'], correct: 'Making misleading or unsubstantiated claims about environmental performance', explanation: 'Regulators increasingly penalize vague eco-claims lacking verifiable data.' },
        { prompt: 'How do IFRS S1 and S2 standards benefit institutional investors?', options: ['They provide consistent, comparable climate and sustainability disclosures across markets', 'They eliminate financial statements', 'They guarantee stock profits', 'They apply only to startups'], correct: 'They provide consistent, comparable climate and sustainability disclosures across markets', explanation: 'Global baselines let analysts compare sustainability risk accurately across companies.' }
      ],
      writingPrompt: 'Write a concise board briefing explaining why ESG data governance should be integrated with existing financial reporting controls.',
      writingSample: 'Integrating ESG metrics into existing financial-control workflows eliminates fragmented spreadsheets and prepares the organization for mandatory third-party assurance. Assigning clear data owners, documented audit trails, and quarterly board reviews protects both regulatory compliance and investor trust.',
      speakingPrompt: 'Why do investors care about governance and climate risk disclosures when valuing a long-term business?',
      speakingSample: 'Weak governance or unpriced climate exposure can trigger sudden regulatory fines, supply disruptions, or stranded assets that directly erode long-term shareholder value.'
    },
    {
      subject: 'Strategic Product Analytics & Decision Science',
      passage: 'Data-informed product teams distinguish between vanity metrics—such as raw page views—and actionable North Star metrics tied to genuine user value and long-term retention. Controlled A/B experiments isolate causal impact before full rollout, while guardrail metrics ensure short-term conversion gains never degrade reliability or user trust.',
      audioTranscript: 'Product Strategy Masterclass: Learn how cohort retention curves, A/B testing discipline, and guardrail metrics drive sustainable product growth.',
      facts: [
        { prompt: 'Why are "vanity metrics" misleading for product strategy?', options: ['They look impressive on paper without proving sustained user value or retention', 'They are impossible to measure', 'They require too few users', 'They only apply to hardware'], correct: 'They look impressive on paper without proving sustained user value or retention', explanation: 'Total sign-ups mean little if new users churn after day one.' },
        { prompt: 'What is the purpose of a guardrail metric during an A/B test?', options: ['To ensure a winning variant does not harm latency, crash rates, or user trust', 'To stop all experiments permanently', 'To inflate click counts', 'To hide negative results'], correct: 'To ensure a winning variant does not harm latency, crash rates, or user trust', explanation: 'Guardrails protect core product health while optimizing target KPIs.' },
        { prompt: 'What does a cohort retention curve reveal?', options: ['What percentage of users from a signup group continue returning over weeks or months', 'Only total annual revenue', 'Server CPU temperature', 'Office headcount'], correct: 'What percentage of users from a signup group continue returning over weeks or months', explanation: 'A flattening retention curve signals durable product-market fit.' },
        { prompt: 'Why is statistical power important before concluding an A/B experiment?', options: ['Stopping too early risks acting on random noise rather than true causal impact', 'It makes buttons larger', 'It eliminates the control group', 'It guarantees 100% lift'], correct: 'Stopping too early risks acting on random noise rather than true causal impact', explanation: 'Sufficient sample size prevents false positives ("peeking bias").' },
        { prompt: 'What characterizes a strong North Star metric?', options: ['It captures the core value delivered to customers and predicts long-term business health', 'It tracks only social media likes', 'It changes every afternoon', 'It ignores user satisfaction'], correct: 'It captures the core value delivered to customers and predicts long-term business health', explanation: 'Aligning teams around delivered customer value drives durable growth.' }
      ],
      writingPrompt: 'Write a short product decision brief proposing an A/B test for a new onboarding flow, including primary and guardrail metrics.',
      writingSample: 'To improve week-1 activation, we will run a 14-day 50/50 A/B test comparing our guided 3-step onboarding against the current flow. Our primary success metric is 7-day active retention, paired with guardrail metrics monitoring onboarding completion time, support ticket volume, and API error rates.',
      speakingPrompt: 'Explain the difference between correlation and causation when interpreting product usage data.',
      speakingSample: 'Observing that power users enable notifications shows correlation, not causation; only a randomized experiment proves whether prompting notifications actually increases retention.'
    }
  ],

  senior: [
    {
      subject: 'Classical Music, Opera & Acoustic Halls',
      passage: 'Historic concert halls such as Vienna’s Musikverein achieve warm, enveloping sound through shoebox-shaped proportions, rich wood paneling, and carefully angled balconies that scatter sound waves evenly. Listening regularly to symphonies or chamber music stimulates memory networks, lowers stress hormones, and brings joy across generations.',
      audioTranscript: 'Welcome to Arts & Acoustics! Explore how concert hall architecture shapes orchestral sound and why active music listening enriches lifelong wellbeing.',
      facts: [
        { prompt: 'What architectural shape is famous for warm orchestral acoustics?', options: ['A classic shoebox-shaped hall with wood paneling', 'A hollow metal tunnel', 'An open parking lot', 'A narrow glass elevator'], correct: 'A classic shoebox-shaped hall with wood paneling', explanation: 'Parallel walls and timber surfaces produce rich lateral sound reflections.' },
        { prompt: 'How does listening attentively to music benefit older adults?', options: ['It stimulates memory networks and reduces stress', 'It causes immediate fatigue', 'It prevents conversation', 'It lowers curiosity'], correct: 'It stimulates memory networks and reduces stress', explanation: 'Music engages auditory, emotional, and memory regions simultaneously.' },
        { prompt: 'What is "chamber music"?', options: ['Classical music written for a small ensemble such as a string quartet', 'Music played only in stadiums', 'Silent reading', 'Electronic alarm tones'], correct: 'Classical music written for a small ensemble such as a string quartet', explanation: 'Chamber music features intimate interplay among a small group of musicians.' },
        { prompt: 'Why do concert halls feature textured balconies and sculpted ceilings?', options: ['To diffuse sound waves evenly to every seat', 'Only to hold extra spotlights', 'To block the orchestra from view', 'To echo voices loudly'], correct: 'To diffuse sound waves evenly to every seat', explanation: 'Diffusion prevents harsh echoes and ensures clear sound throughout the hall.' },
        { prompt: 'Which instrument family includes the violin, viola, and cello?', options: ['The string family', 'The brass family', 'The percussion family', 'The woodwind family'], correct: 'The string family', explanation: 'Violins, violas, and cellos produce sound through bowed strings.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a favorite piece of music, concert, or song that holds special memories for you.',
      writingSample: 'Listening to Vivaldi’s Four Seasons always lifts my spirits on a quiet Sunday morning. The lively violins remind me of crisp spring walks in the park with family. Music has a wonderful way of bringing cherished memories back to life.',
      speakingPrompt: 'Share a memory of a live concert, traditional song, or musical performance you enjoyed.',
      speakingSample: 'I still remember hearing a local string quartet perform in a historic wooden hall; the warm sound filled the room so gently that everyone felt completely peaceful.'
    },
    {
      subject: 'Birdwatching, Nature Walks & Local Parks',
      passage: 'Early morning walks in neighborhood parks offer gentle cardiovascular exercise and a front-row seat to local birdlife. Carrying a lightweight pair of binoculars and a pocket field guide helps birdwatchers recognize robins, finches, and migrating warblers by both plumage patterns and distinctive melodies.',
      audioTranscript: 'Nature Stroll Guide: Bring comfortable walking shoes and binoculars as we listen for morning songbirds along peaceful park trails.',
      facts: [
        { prompt: 'When is generally the best time of day to observe active songbirds?', options: ['Early morning', 'Midnight', 'During a hailstorm', 'Midday inside a mall'], correct: 'Early morning', explanation: 'Birds forage and sing most actively shortly after dawn.' },
        { prompt: 'What two clues help birdwatchers identify a bird species?', options: ['Plumage (feather) patterns and bird calls', 'Car license plates', 'Cloud shapes', 'Shoe sizes'], correct: 'Plumage (feather) patterns and bird calls', explanation: 'Recognizing both visual markings and songs makes identification much easier.' },
        { prompt: 'What simple gear makes park birdwatching more enjoyable?', options: ['Lightweight binoculars and a pocket field guide', 'A heavy iron ladder', 'A loud megaphone', 'Bright flashing lights'], correct: 'Lightweight binoculars and a pocket field guide', explanation: 'Compact binoculars bring distant birds clearly into view without neck strain.' },
        { prompt: 'How do regular gentle nature walks support healthy aging?', options: ['They improve balance, circulation, and mood', 'They replace drinking water', 'They reduce flexibility', 'They cause isolation'], correct: 'They improve balance, circulation, and mood', explanation: 'Moderate outdoor walking supports heart health, joint mobility, and mental clarity.' },
        { prompt: 'Why should walkers move quietly along wooded trails?', options: ['Quiet movement avoids startling wildlife so birds stay visible longer', 'Birds only appear near loud horns', 'To walk faster than runners', 'To keep shoes clean'], correct: 'Quiet movement avoids startling wildlife so birds stay visible longer', explanation: 'Calm, unhurried steps allow wildlife to feel safe nearby.' }
      ],
      writingPrompt: 'Write 4–5 sentences describing a peaceful park, trail, or outdoor spot you enjoy visiting.',
      writingSample: 'My favorite morning walk follows a shaded path beside a duck pond in our community park. Along the way, I listen to songbirds in the willow trees and greet friendly neighbors walking their dogs. Spending thirty minutes outdoors leaves me energized for the entire day.',
      speakingPrompt: 'What do you enjoy noticing most during a quiet walk outdoors?',
      speakingSample: 'I love noticing how the morning light filters through the leaves and listening to the different bird songs near the water.'
    },
    {
      subject: 'Family History, Memoirs & Storytelling',
      passage: 'Recording personal memoirs and family stories preserves priceless heritage for grandchildren and future generations. Sorting old photographs by decade, labeling names and places on the back in soft pencil, and capturing short audio interviews keep family traditions vividly alive.',
      audioTranscript: 'Heritage Storytelling Workshop: Discover simple, joyful ways to organize family photo albums and record cherished life stories.',
      facts: [
        { prompt: 'Why is labeling old photographs on the back helpful?', options: ['Future generations will know who is pictured, where, and when', 'It makes photos heavier', 'It hides the faces', 'It erases dates'], correct: 'Future generations will know who is pictured, where, and when', explanation: 'Names, dates, and places turn mystery snapshots into lasting family history.' },
        { prompt: 'What writing tool is safest for labeling the back of vintage photo prints?', options: ['A soft archival pencil or photo-safe pen', 'Wet watercolor paint', 'A heavy carving knife', 'Thick glue'], correct: 'A soft archival pencil or photo-safe pen', explanation: 'Gentle pencil marks avoid ink bleed-through that can damage old prints.' },
        { prompt: 'What is an easy way to preserve a relative’s voice and stories?', options: ['Recording short, relaxed audio interviews on a phone or voice recorder', 'Waiting fifty years', 'Deleting old messages', 'Writing nothing down'], correct: 'Recording short, relaxed audio interviews on a phone or voice recorder', explanation: 'Hearing a loved one’s actual voice adds warmth that text alone cannot capture.' },
        { prompt: 'What makes a personal memoir engaging to read?', options: ['Specific everyday details, favorite recipes, and lessons learned', 'Only listing street numbers', 'Copying a dictionary', 'Leaving out all feelings'], correct: 'Specific everyday details, favorite recipes, and lessons learned', explanation: 'Vivid anecdotes bring personal history to life for younger readers.' },
        { prompt: 'How should cherished paper photos be stored at home?', options: ['In cool, dry, acid-free albums away from direct sunlight', 'In a damp basement', 'On a sunny windowsill', 'Loose in a kitchen drawer'], correct: 'In cool, dry, acid-free albums away from direct sunlight', explanation: 'Cool, dry, dark storage prevents fading and paper yellowing.' }
      ],
      writingPrompt: 'Write 4–5 sentences sharing a favorite childhood tradition or piece of wisdom from an elder in your family.',
      writingSample: 'Every winter evening, my grandmother gathered us around the kitchen table to tell stories while roasting chestnuts. She always reminded us that patience and kindness open more doors than haste ever could. I still share both her recipe and her advice with my own family today.',
      speakingPrompt: 'Tell a brief story about a treasured family photo or holiday tradition.',
      speakingSample: 'One of my favorite photos shows three generations baking bread together in our small kitchen, laughing with flour on our aprons.'
    },
    {
      subject: 'Culinary Traditions & Homemade Spices',
      passage: 'Traditional home cooking celebrates fresh seasonal produce and aromatic whole spices like cardamom, cinnamon, cumin, and saffron. Gently toasting whole spices in a dry skillet for thirty seconds releases their essential oils, enriching soups, stews, and teas with deep flavor without relying on excess salt.',
      audioTranscript: 'Kitchen Heritage Session: Learn how whole spices, fresh herbs, and slow simmering create comforting, heart-friendly meals.',
      facts: [
        { prompt: 'Why do cooks briefly toast whole spices in a dry pan?', options: ['Heat releases fragrant essential oils for deeper flavor', 'To freeze the spices', 'To remove all aroma', 'To add extra salt'], correct: 'Heat releases fragrant essential oils for deeper flavor', explanation: 'Light dry-toasting blooms natural spice aromatics quickly.' },
        { prompt: 'How do herbs and spices help support heart-healthy cooking?', options: ['They add rich flavor naturally so less sodium/salt is needed', 'They double sugar content', 'They replace vegetables', 'They remove vitamins'], correct: 'They add rich flavor naturally so less sodium/salt is needed', explanation: 'Aromatic seasonings keep meals delicious while lowering excess sodium.' },
        { prompt: 'Where should ground spices be stored to stay fragrant longest?', options: ['In airtight jars in a cool, dark cupboard away from stove heat', 'Uncovered next to a boiling kettle', 'In direct sunlight', 'In a wet sink'], correct: 'In airtight jars in a cool, dark cupboard away from stove heat', explanation: 'Heat, steam, and light quickly dull spice oils.' },
        { prompt: 'Which spice is prized for its golden color and floral aroma in rice dishes?', options: ['Saffron', 'Table salt', 'Baking soda', 'White vinegar'], correct: 'Saffron', explanation: 'A few threads of saffron impart warm golden color and delicate aroma.' },
        { prompt: 'What is a benefit of sharing family recipes across generations?', options: ['It preserves cultural identity and brings loved ones together around the table', 'It makes cooking lonely', 'It wastes ingredients', 'It discourages healthy eating'], correct: 'It preserves cultural identity and brings loved ones together around the table', explanation: 'Cooking heritage dishes fosters connection and warm memories.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a comforting homemade dish you love cooking or sharing with family.',
      writingSample: 'On cool evenings, I love simmering a pot of lentil soup seasoned with toasted cumin, fresh garlic, and a squeeze of lemon. The warm aroma fills the whole house and welcomes everyone to the table. Pairing it with crusty whole-grain bread makes a nourishing, joyful meal.',
      speakingPrompt: 'Describe a favorite family spice, tea, or homemade dish and what makes it special.',
      speakingSample: 'Cardamom tea brewed slowly with a cinnamon stick is my favorite afternoon comfort because its warm scent instantly makes guests feel at home.'
    },
    {
      subject: 'Lifelong Reading Clubs & Community Volunteering',
      passage: 'Joining a neighborhood book club or volunteering at a local library keeps the mind sharp and builds meaningful friendships. Discussing biographies, novels, and history with peers sparks fresh perspectives, while mentoring younger students turns decades of life experience into a lasting community gift.',
      audioTranscript: 'Community Connections: Hear how local reading circles and volunteer mentoring programs foster lifelong learning and warm social bonds.',
      facts: [
        { prompt: 'What are two major benefits of joining a community book club?', options: ['Mental stimulation and meaningful social friendships', 'Total silence', 'Avoiding new books', 'Less conversation'], correct: 'Mental stimulation and meaningful social friendships', explanation: 'Discussing books exercises memory, empathy, and social connection.' },
        { prompt: 'How can experienced adults make a big impact through volunteering?', options: ['By mentoring younger learners or helping at local libraries and gardens', 'By staying isolated at home', 'By throwing away books', 'By avoiding community events'], correct: 'By mentoring younger learners or helping at local libraries and gardens', explanation: 'Intergenerational mentoring benefits both students and mentors.' },
        { prompt: 'Why is reading a variety of genres—like history, fiction, and science—helpful?', options: ['It challenges different parts of the brain and broadens curiosity', 'It slows vocabulary', 'It causes boredom', 'It prevents discussion'], correct: 'It challenges different parts of the brain and broadens curiosity', explanation: 'Varied reading builds cognitive reserve and keeps learning exciting.' },
        { prompt: 'What makes a book club discussion welcoming for everyone?', options: ['Respectful listening and encouraging every member’s viewpoint', 'Letting only one person speak', 'Interrupting others', 'Grading members on tests'], correct: 'Respectful listening and encouraging every member’s viewpoint', explanation: 'Warm, inclusive conversation makes everyone feel valued.' },
        { prompt: 'What is "lifelong learning"?', options: ['Continuing to explore new skills, books, and ideas at every age', 'Stopping all learning after school', 'Memorizing only one page', 'Avoiding curiosity'], correct: 'Continuing to explore new skills, books, and ideas at every age', explanation: 'Curiosity and active learning enrich every stage of life.' }
      ],
      writingPrompt: 'Write 4–5 sentences about a book you enjoyed recently or a community activity you find rewarding.',
      writingSample: 'Our neighborhood reading circle meets every Thursday afternoon at the public library to discuss historical biographies. Hearing each member’s reflections always reveals details I had not noticed on my own. Afterwards, we share tea and plan our next community book drive for local schools.',
      speakingPrompt: 'What new hobby, book topic, or community activity would you enjoy exploring this year?',
      speakingSample: 'I would love to volunteer at our local library’s weekend reading hour to help young children discover the joy of storybooks.'
    }
  ]
};
