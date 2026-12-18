import { pick } from './pick.js'
import { tierForRung } from '../game/ladder.js'

const q = (id, tier, question, options, correct, note = '') => ({
  id,
  tier,
  question,
  options,
  correct,
  note,
})

// 60 original, timeless, family-friendly trivia questions across 3 difficulty tiers.
export const millionaireQuestions = [
  // ---- Tier 1: Easy (20) ----
  q('me01', 1, 'How many continents are there on Earth?', ['Five', 'Six', 'Seven', 'Eight'], 2, 'Asia, Africa, North America, South America, Antarctica, Europe, and Australia.'),
  q('me02', 1, 'Which planet is known as the Red Planet?', ['Venus', 'Mars', 'Jupiter', 'Mercury'], 1, 'Iron oxide dust on its surface gives Mars its reddish color.'),
  q('me03', 1, 'What do bees collect from flowers to make honey?', ['Dew', 'Sap', 'Pollen', 'Nectar'], 3, 'Bees gather nectar and transform it into honey inside the hive.'),
  q('me04', 1, 'How many legs does a spider typically have?', ['Eight', 'Six', 'Ten', 'Twelve'], 0, 'Spiders are arachnids, which have eight legs unlike six-legged insects.'),
  q('me05', 1, 'What is the freezing point of water in Celsius?', ['-10°C', '0°C', '32°C', '100°C'], 1, 'Water freezes at 0°C (32°F) and boils at 100°C (212°F).'),
  q('me06', 1, 'Which ocean is the largest on Earth?', ['Atlantic', 'Indian', 'Arctic', 'Pacific'], 3, 'The Pacific Ocean covers about one-third of Earth’s surface.'),
  q('me07', 1, 'What color do you get by mixing blue and yellow paint?', ['Green', 'Purple', 'Orange', 'Brown'], 0, 'Blue and yellow are primary pigment colors that combine to make green.'),
  q('me08', 1, 'How many sides does a hexagon have?', ['Five', 'Seven', 'Six', 'Eight'], 2, 'Honeycombs are naturally built in six-sided hexagons.'),
  q('me09', 1, 'Which animal is the tallest living land animal?', ['Elephant', 'Giraffe', 'Ostrich', 'Horse'], 1, 'Adult giraffes can stand up to about 5.5 meters (18 feet) tall.'),
  q('me10', 1, 'What is the main ingredient in traditional guacamole?', ['Cucumber', 'Broccoli', 'Peas', 'Avocado'], 3, 'Guacamole is mashed avocado seasoned with lime juice, salt, and herbs.'),
  q('me11', 1, 'How many players from one team are on a basketball court at a time?', ['Five', 'Six', 'Seven', 'Four'], 0, 'Each team fields five players on the court during play.'),
  q('me12', 1, 'Which season follows summer?', ['Winter', 'Spring', 'Autumn', 'Monsoon'], 2, 'Autumn (also called fall) comes between summer and winter.'),
  q('me13', 1, 'What instrument has 88 black and white keys?', ['Accordion', 'Piano', 'Xylophone', 'Harp'], 1, 'A standard full-size piano has 52 white keys and 36 black keys.'),
  q('me14', 1, 'Which gas do humans need to breathe in to survive?', ['Nitrogen', 'Carbon dioxide', 'Helium', 'Oxygen'], 3, 'Air is about 21% oxygen, which our lungs absorb into the bloodstream.'),
  q('me15', 1, 'How many days are in a leap year?', ['366', '365', '364', '360'], 0, 'Leap years add February 29 to stay aligned with Earth’s orbit.'),
  q('me16', 1, 'What is a baby kangaroo called?', ['Cub', 'Pup', 'Joey', 'Calf'], 2, 'Young marsupials—including kangaroos and koalas—are called joeys.'),
  q('me17', 1, 'Which famous clock tower stands beside the UK Parliament in London?', ['Eiffel Tower', 'Elizabeth Tower', 'CN Tower', 'Space Needle'], 1, 'Elizabeth Tower houses the great bell nicknamed Big Ben.'),
  q('me18', 1, 'In which direction does the Sun appear to rise?', ['West', 'North', 'South', 'East'], 3, 'Earth rotates eastward, making the Sun appear to rise in the east.'),
  q('me19', 1, 'What is the hardest naturally occurring mineral?', ['Diamond', 'Quartz', 'Topaz', 'Granite'], 0, 'Diamond sits at 10, the top of the Mohs hardness scale.'),
  q('me20', 1, 'Which fruit is traditionally used to make raisins?', ['Plums', 'Figs', 'Grapes', 'Dates'], 2, 'Raisins are simply dried grapes; dried plums are prunes.'),

  // ---- Tier 2: Medium (20) ----
  q('mm01', 2, 'What is the chemical symbol for gold?', ['Gd', 'Au', 'Ag', 'Go'], 1, 'Au comes from the Latin word aurum, meaning gold.'),
  q('mm02', 2, 'Which country gifted the Statue of Liberty to the United States?', ['France', 'United Kingdom', 'Spain', 'Italy'], 0, 'France presented the statue in 1886 as a symbol of friendship.'),
  q('mm03', 2, 'What is the capital city of Canada?', ['Toronto', 'Vancouver', 'Montreal', 'Ottawa'], 3, 'Ottawa became Canada’s capital in 1857, though Toronto is larger.'),
  q('mm04', 2, 'How many bones does an average adult human body have?', ['186', '242', '206', '198'], 2, 'Babies are born with around 300 bones, many of which fuse as they grow.'),
  q('mm05', 2, 'Which planet has the most prominent ring system in our solar system?', ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], 1, 'Saturn’s bright rings are made mostly of ice and rock particles.'),
  q('mm06', 2, 'Who painted the Mona Lisa?', ['Leonardo da Vinci', 'Michelangelo', 'Vincent van Gogh', 'Pablo Picasso'], 0, 'Da Vinci painted the portrait in the early 1500s; it hangs in the Louvre.'),
  q('mm07', 2, 'What is the largest mammal ever known to live on Earth?', ['African elephant', 'Fin whale', 'Woolly mammoth', 'Blue whale'], 3, 'Blue whales can reach nearly 30 meters (100 feet) in length.'),
  q('mm08', 2, 'Which river flows through the city of Cairo?', ['Amazon', 'Danube', 'Nile', 'Tigris'], 2, 'The Nile flows northward through northeastern Africa into the Mediterranean.'),
  q('mm09', 2, 'What is the Japanese art of folding paper called?', ['Bonsai', 'Origami', 'Ikebana', 'Haiku'], 1, 'Origami literally translates to “folding paper.”'),
  q('mm10', 2, 'Which blood type is considered the universal red-cell donor?', ['O negative', 'AB positive', 'A positive', 'B negative'], 0, 'O negative red blood cells lack A, B, and Rh antigens.'),
  q('mm11', 2, 'In chess, which piece can move in an L-shape?', ['Bishop', 'Rook', 'Queen', 'Knight'], 3, 'The knight moves two squares in one direction and one square perpendicular.'),
  q('mm12', 2, 'What is the tallest mountain above sea level on Earth?', ['K2', 'Kilimanjaro', 'Mount Everest', 'Denali'], 2, 'Mount Everest stands at 8,849 meters (29,032 feet) in the Himalayas.'),
  q('mm13', 2, 'Which country is famous for originating the tango dance?', ['Spain', 'Argentina', 'Portugal', 'Greece'], 1, 'Tango emerged in the late 19th century around Buenos Aires and Montevideo.'),
  q('mm14', 2, 'What is the smallest country in the world by area?', ['Vatican City', 'Monaco', 'San Marino', 'Liechtenstein'], 0, 'Vatican City covers only about 0.44 square kilometers inside Rome.'),
  q('mm15', 2, 'Which vitamin is produced when your skin is exposed to sunlight?', ['Vitamin A', 'Vitamin C', 'Vitamin B12', 'Vitamin D'], 3, 'UVB rays trigger Vitamin D synthesis in the skin.'),
  q('mm16', 2, 'How many teeth are in a full set of permanent adult human teeth?', ['28', '30', '32', '34'], 2, 'That count includes the four wisdom teeth.'),
  q('mm17', 2, 'What is the currency of Japan?', ['Won', 'Yen', 'Yuan', 'Baht'], 1, 'The yen has been Japan’s official currency since 1871.'),
  q('mm18', 2, 'Which fictional detective lived at 221B Baker Street?', ['Sherlock Holmes', 'Hercule Poirot', 'Miss Marple', 'Philip Marlowe'], 0, 'Arthur Conan Doyle introduced Sherlock Holmes in 1887.'),
  q('mm19', 2, 'Which element makes up roughly 78% of Earth’s atmosphere?', ['Oxygen', 'Argon', 'Hydrogen', 'Nitrogen'], 3, 'Nitrogen makes up about 78% and oxygen about 21%.'),
  q('mm20', 2, 'In what year did humans first walk on the Moon?', ['1965', '1967', '1969', '1972'], 2, 'Apollo 11 landed on the Moon on July 20, 1969.'),

  // ---- Tier 3: Hard (20) ----
  q('mh01', 3, 'What is the chemical symbol for the element tungsten?', ['Tu', 'W', 'Tg', 'Tn'], 1, 'W comes from wolfram, an older name derived from the mineral wolframite.'),
  q('mh02', 3, 'Which country has the most natural lakes in the world?', ['Canada', 'Finland', 'Russia', 'Sweden'], 0, 'Canada contains over half of the world’s natural lakes.'),
  q('mh03', 3, 'What is the only planet in our solar system that rotates clockwise as seen from above its north pole?', ['Mars', 'Mercury', 'Uranus', 'Venus'], 3, 'Venus has retrograde rotation—on Venus, the Sun rises in the west.'),
  q('mh04', 3, 'How many hearts does an octopus have?', ['One', 'Two', 'Three', 'Four'], 2, 'Two pump blood to the gills, and one pumps it to the rest of the body.'),
  q('mh05', 3, 'Which city is the capital of Australia?', ['Sydney', 'Canberra', 'Melbourne', 'Brisbane'], 1, 'Canberra was purpose-built as a compromise between Sydney and Melbourne.'),
  q('mh06', 3, 'Who wrote the classic science-fiction novel Frankenstein?', ['Mary Shelley', 'Bram Stoker', 'H. G. Wells', 'Jules Verne'], 0, 'Mary Shelley began writing Frankenstein in 1816 at age 18.'),
  q('mh07', 3, 'Which mountain range separates Europe from Asia in Russia?', ['Alps', 'Andes', 'Rockies', 'Urals'], 3, 'The Ural Mountains run roughly north-to-south for about 2,500 kilometers.'),
  q('mh08', 3, 'What is the rarest naturally occurring blood type among the eight ABO/Rh groups?', ['O negative', 'B negative', 'AB negative', 'A negative'], 2, 'AB negative appears in less than 1% of the global population.'),
  q('mh09', 3, 'Which composer became deaf later in life yet still wrote his Ninth Symphony?', ['Mozart', 'Beethoven', 'Bach', 'Chopin'], 1, 'Ludwig van Beethoven conducted the premiere of his Ninth Symphony in 1824 while profoundly deaf.'),
  q('mh10', 3, 'What is the smallest bone in the human body?', ['Stapes', 'Incus', 'Malleus', 'Vomer'], 0, 'The stapes (stirrup bone) sits inside the middle ear.'),
  q('mh11', 3, 'Which African country is home to the most pyramids in the world?', ['Egypt', 'Morocco', 'Ethiopia', 'Sudan'], 3, 'Sudan has over 200 ancient Nubian pyramids—more than Egypt.'),
  q('mh12', 3, 'What is the capital of Kazakhstan?', ['Almaty', 'Baku', 'Astana', 'Tashkent'], 2, 'Astana replaced Almaty as the capital in 1997.'),
  q('mh13', 3, 'Which scientist developed the periodic table organized by atomic mass?', ['Isaac Newton', 'Dmitri Mendeleev', 'Michael Faraday', 'Niels Bohr'], 1, 'Mendeleev published his table in 1869 and even predicted undiscovered elements.'),
  q('mh14', 3, 'In which year did the Berlin Wall fall?', ['1989', '1985', '1991', '1987'], 0, 'The Berlin Wall opened on November 9, 1989.'),
  q('mh15', 3, 'What term describes animals that are active mainly at dawn and dusk?', ['Nocturnal', 'Diurnal', 'Arboreal', 'Crepuscular'], 3, 'Deer, rabbits, and many bats are crepuscular.'),
  q('mh16', 3, 'Which metal is liquid at standard room temperature?', ['Gallium', 'Sodium', 'Mercury', 'Lead'], 2, 'Mercury melts at -38.8°C and was historically known as quicksilver.'),
  q('mh17', 3, 'What is the longest river in South America?', ['Paraná', 'Amazon', 'Orinoco', 'Magdalena'], 1, 'The Amazon also carries by far the largest water volume of any river on Earth.'),
  q('mh18', 3, 'Which island nation’s name means “Lion City” in Sanskrit?', ['Singapore', 'Sri Lanka', 'Madagascar', 'Cyprus'], 0, 'Singapore derives from Singapura—simha (lion) and pura (city).'),
  q('mh19', 3, 'Which vitamin is chemically known as ascorbic acid?', ['Vitamin B1', 'Vitamin E', 'Vitamin K', 'Vitamin C'], 3, 'Citrus fruits and bell peppers are rich sources of ascorbic acid.'),
  q('mh20', 3, 'What is the SI unit of electrical resistance?', ['Volt', 'Ampere', 'Ohm', 'Watt'], 2, 'Named after German physicist Georg Simon Ohm.'),
]

function shuffle(list, random) {
  const bag = [...list]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

// Draws a deck matching the ladder tiers, honoring custom host overrides and
// stocking `backups` so Swap/Switch Question remain pure reducer actions.
export function drawMillionaireDeck(pool, count, usedIds = [], customByRung = {}, random = Math.random) {
  const tierNeeds = { 1: 0, 2: 0, 3: 0 }
  for (let i = 0; i < count; i++) {
    if (!customByRung[i]) tierNeeds[tierForRung(i, count)]++
  }

  let nextUsed = [...usedIds]
  const drawn = { 1: [], 2: [], 3: [] }
  const backups = { 1: [], 2: [], 3: [] }

  for (const tier of [1, 2, 3]) {
    const tierPool = pool.filter((item) => item.tier === tier)
    const need = tierNeeds[tier]
    let pickedIds = new Set()
    if (need > 0 && tierPool.length > 0) {
      const tierUsed = nextUsed.filter((id) => tierPool.some((item) => item.id === id))
      const res = pick(tierPool, Math.min(need, tierPool.length), tierUsed, random)
      drawn[tier] = res.chosen
      pickedIds = new Set(res.chosen.map((item) => item.id))
      const otherUsed = nextUsed.filter((id) => !tierPool.some((item) => item.id === id))
      nextUsed = [...otherUsed, ...res.used]
    }
    backups[tier] = shuffle(tierPool.filter((item) => !pickedIds.has(item.id)), random)
  }

  const questions = []
  for (let i = 0; i < count; i++) {
    const custom = customByRung[i]
    if (custom) {
      questions.push({
        id: custom.id || `custom-${i + 1}`,
        tier: tierForRung(i, count),
        question: custom.question.trim(),
        options: custom.options.map((o) => o.trim()),
        correct: custom.correct,
        note: custom.note?.trim() || '',
      })
    } else {
      const tier = tierForRung(i, count)
      const qItem = drawn[tier].shift() ?? backups[tier].shift() ?? pool[i % pool.length]
      questions.push(qItem)
    }
  }

  return { questions, backups, used: nextUsed }
}
