// Question bank for Block Trivia (Jeopardy!): 24 family-night categories x 5 clues
// ordered easiest to hardest, plus 20 Final Block clues. Paired 1-to-1 with Tagalog.
import { FINAL_CLUES_TL, JEOPARDY_CATEGORIES_TL } from './jeopardyQuestions.tl.js'

const RAW_CATEGORIES = [
  {
    id: 'c01',
    title: 'Pinoy Food & Snacks',
    clues: [
      ['Famous savory dish made of pork or chicken braised in soy sauce, vinegar, and garlic.', 'Adobo'],
      ['Sweet shaved-ice dessert topped with milk, beans, jellies, and leche flan.', 'Halo-Halo'],
      ['Crispy fried spring rolls that are a staple party appetizer and fiesta favorite.', 'Lumpiang Shanghai'],
      ['Tangy tamarind-based soup cooked with vegetables and pork, shrimp, or fish.', 'Sinigang'],
      ['Classic garlic-rice breakfast combo served with cured beef and a fried egg.', 'Tapsilog'],
    ],
  },
  {
    id: 'c02',
    title: 'Around the Philippines',
    clues: [
      ['The national capital city of the Philippines.', 'Manila'],
      ['Iconic volcano in Albay famous for its near-perfect cone shape.', 'Mayon Volcano'],
      ['Visayas island celebrated around the world for powdery White Beach.', 'Boracay'],
      ['Historic city in Ilocos Sur known for cobblestone streets and horse carriages.', 'Vigan'],
      ['Nickname holder as the “Summer Capital of the Philippines” for its cool climate.', 'Baguio'],
    ],
  },
  {
    id: 'c03',
    title: 'World Geography',
    clues: [
      ['The largest continent on Earth by both land area and population.', 'Asia'],
      ['Country famous for the Eiffel Tower, croissants, and the Louvre museum.', 'France'],
      ['The largest hot desert on Earth, spanning northern Africa.', 'Sahara'],
      ['The smallest independent country in the world by area.', 'Vatican City'],
      ['Towering mountain range running down the western edge of South America.', 'Andes'],
    ],
  },
  {
    id: 'c04',
    title: 'Movies & TV',
    clues: [
      ['Hit Disney animated movie featuring sisters Elsa and Anna.', 'Frozen'],
      ['Pixar’s first feature film starring Woody and Buzz Lightyear.', 'Toy Story'],
      ['Billionaire superhero Tony Stark flies around in red-and-gold armor as this hero.', 'Iron Man'],
      ['Global K-drama phenomenon where players compete in deadly childhood games.', 'Squid Game'],
      ['Co-founder of Studio Ghibli who directed “Spirited Away” and “My Neighbor Totoro”.', 'Hayao Miyazaki'],
    ],
  },
  {
    id: 'c05',
    title: 'Science & Space',
    clues: [
      ['The star at the center of our solar system that gives Earth light and warmth.', 'The Sun'],
      ['Gas giant famous for having the brightest, widest ring system.', 'Saturn'],
      ['The gas humans and most land animals must breathe in to survive.', 'Oxygen'],
      ['Cell organelle famously nicknamed the “powerhouse of the cell”.', 'Mitochondria'],
      ['The fastest thing in the universe, traveling near 300,000 km per second.', 'Light'],
    ],
  },
  {
    id: 'c06',
    title: 'Animals & Nature',
    clues: [
      ['Often called the “King of the Jungle”, the male sports a thick mane.', 'Lion'],
      ['A flightless tuxedo-colored bird built for swimming in icy waters.', 'Penguin'],
      ['The fastest land animal on Earth, topping over 100 km/h in short bursts.', 'Cheetah'],
      ['Tiny Bohol primate known for huge round eyes and fitting in your palm.', 'Tarsier'],
      ['The largest living fish on Earth — a gentle filter-feeding giant.', 'Whale Shark'],
    ],
  },
  {
    id: 'c07',
    title: 'Music & Pop Culture',
    clues: [
      ['Global K-pop group behind chart-topping hits “Dynamite” and “Butter”.', 'BTS'],
      ['Legendary OPM band behind “Ang Huling El Bimbo” and “Ligaya”.', 'Eraserheads'],
      ['The “King of Pop” who made the moonwalk world famous.', 'Michael Jackson'],
      ['Small four-stringed Hawaiian instrument with a bright, cheerful sound.', 'Ukulele'],
      ['The Philippine national anthem composed by Julian Felipe.', 'Lupang Hinirang'],
    ],
  },
  {
    id: 'c08',
    title: 'Sports & Games',
    clues: [
      ['Sport where players shoot a ball through a hoop hanging 10 feet high.', 'Basketball'],
      ['Classic strategy board game where the goal is to checkmate the king.', 'Chess'],
      ['Filipino boxing legend who won world titles in eight weight divisions.', 'Manny Pacquiao'],
      ['Fast racket sport played across a net using a feathered shuttlecock.', 'Badminton'],
      ['First Filipino athlete to win an Olympic gold medal, at Tokyo 2020.', 'Hidilyn Diaz'],
    ],
  },
  {
    id: 'c09',
    title: 'History & Heroes',
    clues: [
      ['Philippine national hero who wrote the novel “Noli Me Tángere”.', 'Jose Rizal'],
      ['Founder of the Katipunan who sparked the 1896 Philippine Revolution.', 'Andres Bonifacio'],
      ['Famous passenger liner that sank on its maiden voyage in April 1912.', 'Titanic'],
      ['Ancient civilization that built the Great Pyramids of Giza.', 'Ancient Egypt'],
      ['The first president of the First Philippine Republic in 1899.', 'Emilio Aguinaldo'],
    ],
  },
  {
    id: 'c10',
    title: 'Tech & Inventions',
    clues: [
      ['The world’s most popular internet search engine, founded in 1998.', 'Google'],
      ['Wireless local-area networking tech used in nearly every home and café.', 'Wi-Fi'],
      ['Apple co-founder who introduced the very first iPhone in 2007.', 'Steve Jobs'],
      ['Tiny smiley faces and icons used in text messages to show emotion.', 'Emoji'],
      ['Video-sharing platform whose very first upload was “Me at the zoo”.', 'YouTube'],
    ],
  },
  {
    id: 'c11',
    title: 'Wordplay & Riddles',
    clues: [
      ['Riddle: It falls from the sky without eyes and walks without feet.', 'Rain'],
      ['A word spelled the same forward and backward, like “kayak” or “level”.', 'Palindrome'],
      ['Pinoy riddle: A little princess sitting on top of a cup.', 'Cashew (Kasoy)'],
      ['Pinoy riddle: Still small, yet already knows how to sing and chirp.', 'Cricket (Kuliglig)'],
      ['A word that means the opposite of another word, like “hot” and “cold”.', 'Antonym'],
    ],
  },
  {
    id: 'c12',
    title: 'Human Body',
    clues: [
      ['The muscular organ that tirelessly pumps blood through your body.', 'Heart'],
      ['The largest external organ covering and protecting your entire body.', 'Skin'],
      ['The sensory organs that let you see light, motion, and color.', 'Eyes'],
      ['The control center responsible for thoughts, memories, and movement.', 'Brain'],
      ['The longest and strongest bone in the human body, found in the thigh.', 'Femur'],
    ],
  },
  {
    id: 'c13',
    title: 'World Food',
    clues: [
      ['Baked Italian flatbread topped with tomato sauce, cheese, and toppings.', 'Pizza'],
      ['Japanese dish of vinegared rice paired with seafood, egg, or nori.', 'Sushi'],
      ['Folded Mexican tortilla filled with seasoned meat, cheese, and salsa.', 'Taco'],
      ['Fragrant Vietnamese noodle soup served with herbs, lime, and broth.', 'Pho'],
      ['Flaky, crescent-shaped French pastry beloved at breakfast.', 'Croissant'],
    ],
  },
  {
    id: 'c14',
    title: 'Myths & Legends',
    clues: [
      ['In Greek mythology, this ruler of Mount Olympus throws lightning bolts.', 'Zeus'],
      ['Filipino legend explaining why this tropical fruit has so many “eyes”.', 'Pineapple (Pinya)'],
      ['Mythical white horse with a single spiral horn on its forehead.', 'Unicorn'],
      ['Norse god of thunder who wields the mighty hammer Mjölnir.', 'Thor'],
      ['Tall Philippine folklore giant often said to live inside a balete tree.', 'Kapre'],
    ],
  },
  {
    id: 'c15',
    title: 'Filipino Celebrations',
    clues: [
      ['Colorful star-shaped lantern hung outside Filipino homes at Christmas.', 'Parol'],
      ['Nine early-morning Masses held before Christmas Day.', 'Simbang Gabi'],
      ['Cebu’s grand January festival honoring the Santo Niño.', 'Sinulog'],
      ['Baguio’s February festival of flowers and floats.', 'Panagbenga'],
      ['Lucban, Quezon festival where houses are covered in colorful kiping.', 'Pahiyas'],
    ],
  },
  {
    id: 'c16',
    title: 'OPM Through the Years',
    clues: [
      ['Girl group known as the “Nation’s Girl Group” behind “Pantropiko”.', 'BINI'],
      ['P-pop boy group behind “Gento” and “MAPA”.', 'SB19'],
      ['Singer called “Asia’s Songbird”.', 'Regine Velasquez'],
      ['Freddie Aguilar’s world-famous song about a child who goes astray.', 'Anak'],
      ['Singer whose “Christmas in Our Hearts” returns every September.', 'Jose Mari Chan'],
    ],
  },
  {
    id: 'c17',
    title: 'Larong Pinoy',
    clues: [
      ['Game where runners cross lines without being tagged by the guards.', 'Patintero'],
      ['Game of knocking down a can with a slipper.', 'Tumbang Preso'],
      ['Folded-shell board game with seeds or cowries dropped into holes.', 'Sungka'],
      ['Wooden top spun with a string.', 'Trumpo'],
      ['Climbing a tall greased bamboo pole to reach the prize.', 'Palosebo'],
    ],
  },
  {
    id: 'c18',
    title: 'Superheroes',
    clues: [
      ['Bitten by a radioactive spider, he swings across New York.', 'Spider-Man'],
      ['Filipina heroine who swallows a stone and shouts her own name.', 'Darna'],
      ['Gotham City’s masked hero, secretly Bruce Wayne.', 'Batman'],
      ['Amazon princess with a Lasso of Truth.', 'Wonder Woman'],
      ['The fictional metal in Captain America’s shield.', 'Vibranium'],
    ],
  },
  {
    id: 'c19',
    title: 'Capital Cities',
    clues: [
      ['Capital of Japan.', 'Tokyo'],
      ['Capital of South Korea.', 'Seoul'],
      ['Capital of Egypt, close to the Giza pyramids.', 'Cairo'],
      ['Capital of Vietnam.', 'Hanoi'],
      ['Capital of Brazil, built from scratch in the 1950s.', 'Brasília'],
    ],
  },
  {
    id: 'c20',
    title: 'Fairy Tales & Stories',
    clues: [
      ['She lost a glass slipper at the royal ball.', 'Cinderella'],
      ['His nose grew every time he told a lie.', 'Pinocchio'],
      ['In a fable Rizal retold, he outsmarts the monkey he shared a banana plant with.', 'The Turtle (Pagong)'],
      ['Lazy man who waited under a tree for a guava to fall into his mouth.', 'Juan Tamad'],
      ['Author of “The Little Mermaid” and “The Ugly Duckling”.', 'Hans Christian Andersen'],
    ],
  },
  {
    id: 'c21',
    title: 'Numbers',
    clues: [
      ['How many minutes are in one hour?', '60'],
      ['How many eggs are in a dozen?', '12'],
      ['How many years are in a century?', '100'],
      ['How many stars are on the Philippine flag?', '3'],
      ['How many rays does the sun on the Philippine flag have?', '8'],
    ],
  },
  {
    id: 'c22',
    title: 'Things in the Kitchen',
    clues: [
      ['Appliance that cooks rice and then keeps it warm.', 'Rice cooker'],
      ['Round pan with sloping sides, used for stir-frying.', 'Wok (Kawali)'],
      ['Purple yam used in ice cream and halaya.', 'Ube'],
      ['Small green-yellow citrus squeezed on pancit.', 'Calamansi'],
      ['Red-orange seeds that color kare-kare.', 'Annatto (Atsuete)'],
    ],
  },
  {
    id: 'c23',
    title: 'K-Drama & K-Pop',
    clues: [
      ['Four-member girl group behind “DDU-DU DDU-DU”.', 'BLACKPINK'],
      ['PSY’s horse-riding dance hit of 2012.', 'Gangnam Style'],
      ['Drama where a South Korean heiress paraglides into North Korea.', 'Crash Landing on You'],
      ['K-drama with Gong Yoo as an immortal, also titled “Goblin”.', 'Guardian: The Lonely and Great God (Goblin)'],
      ['Korean dish of fermented spicy cabbage seen in almost every drama meal.', 'Kimchi'],
    ],
  },
  {
    id: 'c24',
    title: 'Weather & Earth',
    clues: [
      ['Loud sound that follows a flash of lightning.', 'Thunder'],
      ['A storm called a hurricane in the Atlantic gets this name in our part of the Pacific.', 'Typhoon'],
      ['Melted rock after it flows out of a volcano.', 'Lava'],
      ['Giant sea wave often caused by an undersea earthquake.', 'Tsunami'],
      ['Horseshoe-shaped belt of volcanoes and earthquakes around the Pacific.', 'Ring of Fire'],
    ],
  },
]

const RAW_FINAL = [
  { id: 'f01', category: 'World Languages', clue: 'This language has the most native speakers of any language on Earth.', answer: 'Mandarin Chinese' },
  { id: 'f02', category: 'Philippine History', clue: 'Philippine Independence was first proclaimed in 1898 in this province.', answer: 'Cavite (Kawit)' },
  { id: 'f03', category: 'Science', clue: 'Both sparkling diamonds and ordinary pencil graphite are pure forms of this element.', answer: 'Carbon' },
  { id: 'f04', category: 'Geography', clue: 'This is the only continent on Earth with no permanent human residents.', answer: 'Antarctica' },
  { id: 'f05', category: 'Space', clue: 'This 1969 NASA mission successfully landed the first humans on the Moon.', answer: 'Apollo 11' },
  { id: 'f06', category: 'Literature', clue: 'Playwright behind “Romeo and Juliet”, “Hamlet”, and “Macbeth”.', answer: 'William Shakespeare' },
  { id: 'f07', category: 'Oceans', clue: 'The deepest known trench on Earth, located in the western Pacific Ocean.', answer: 'Mariana Trench' },
  { id: 'f08', category: 'Music', clue: 'German composer who wrote his celebrated Ninth Symphony while completely deaf.', answer: 'Ludwig van Beethoven' },
  { id: 'f09', category: 'Fine Art', clue: 'Vincent van Gogh painted swirling night skies over a quiet village in this masterpiece.', answer: 'The Starry Night' },
  { id: 'f10', category: 'Sports', clue: 'Country that hosted both the ancient Olympic Games and the first modern ones in 1896.', answer: 'Greece' },
  { id: 'f11', category: 'Philippines', clue: 'The longest river in the Philippines, flowing north through the Cagayan Valley.', answer: 'Cagayan River' },
  { id: 'f12', category: 'Technology', clue: 'The year Apple released the very first iPhone to the public.', answer: '2007' },
  { id: 'f13', category: 'Philippine Geography', clue: 'The country’s largest lake, found just southeast of Metro Manila.', answer: 'Laguna de Bay' },
  { id: 'f14', category: 'Philippine Heroes', clue: 'The chieftain whose warriors defeated Magellan at Mactan in 1521.', answer: 'Lapulapu' },
  { id: 'f15', category: 'Animals', clue: 'The national bird of the Philippines, among the world’s largest eagles.', answer: 'Philippine Eagle' },
  { id: 'f16', category: 'Movies', clue: 'This 1997 film about a doomed ship won 11 Academy Awards.', answer: 'Titanic' },
  { id: 'f17', category: 'World Landmarks', clue: 'This white marble tomb in Agra was built by Shah Jahan for his wife.', answer: 'Taj Mahal' },
  { id: 'f18', category: 'Inventions', clue: 'Johannes Gutenberg brought this machine to Europe around 1440.', answer: 'Printing press' },
  { id: 'f19', category: 'Space', clue: 'The first artificial satellite, launched by the Soviet Union in 1957.', answer: 'Sputnik 1' },
  { id: 'f20', category: 'Money', clue: 'The currency shared by 20 or more countries of the European Union.', answer: 'Euro' },
]

export const JEOPARDY_CATEGORIES = RAW_CATEGORIES.map((cat) => {
  const tr = JEOPARDY_CATEGORIES_TL[cat.id]
  return {
    id: cat.id,
    title: cat.title,
    tlTitle: tr?.title ?? cat.title,
    clues: cat.clues.map(([clue, answer], i) => {
      const trClue = tr?.clues?.[i]
      return {
        id: `${cat.id}-${i + 1}`,
        clue,
        answer,
        tl: trClue ? { clue: trClue[0], answer: trClue[1] } : null,
      }
    }),
  }
})

export const FINAL_CLUES = RAW_FINAL.map((f) => ({
  ...f,
  tl: FINAL_CLUES_TL[f.id] ?? null,
}))

function shuffle(list, random) {
  const bag = [...list]
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}

// Draws `rounds` boards of `cols x rows` categories without repeats, prioritizing
// unused categories/final clues (falling back to oldest-played first once exhausted),
// and places Daily Doubles on rows 1..rows-1 (never the easiest row when rows > 1).
export function drawJeopardyBoard({
  categoriesPool = JEOPARDY_CATEGORIES,
  finalPool = FINAL_CLUES,
  usedCategories = [],
  usedFinal = [],
  rounds = 2,
  cols = 5,
  rows = 5,
  baseValue = 200,
  ddCounts = [1, 2],
  customRounds = null,
  customFinal = null,
  random = Math.random,
} = {}) {
  const usedCatSet = new Set(usedCategories)
  const freshCats = shuffle(categoriesPool.filter((c) => !usedCatSet.has(c.id)), random)
  const oldCats = [...categoriesPool.filter((c) => usedCatSet.has(c.id))]
    .sort((a, b) => usedCategories.lastIndexOf(a.id) - usedCategories.lastIndexOf(b.id))
  const deck = [...freshCats, ...oldCats]
  let cursor = 0
  const boards = Array.from({ length: rounds }, (_, rIdx) => {
    const multiplier = rIdx + 1
    const categories = Array.from({ length: cols }, (_, cIdx) => {
      const custom = customRounds?.[rIdx]?.[cIdx]
      const src = custom?.title?.trim() && custom?.clues?.length >= rows
        ? {
            id: `custom-${rIdx}-${cIdx}`,
            title: custom.title.trim(),
            tlTitle: custom.tlTitle?.trim() || custom.title.trim(),
            clues: custom.clues.slice(0, rows).map((cl, i) => ({
              id: `custom-${rIdx}-${cIdx}-${i}`,
              clue: cl.clue.trim(),
              answer: cl.answer.trim(),
              tl: cl.tl ?? null,
            })),
          }
        : deck[cursor++ % deck.length]
      return {
        id: src.id,
        title: src.title,
        tlTitle: src.tlTitle ?? src.title,
        clues: src.clues.slice(0, rows).map((cl, rowIdx) => ({
          id: cl.id,
          value: Math.max(1, Math.round(Number(baseValue) || 200)) * (rowIdx + 1) * multiplier,
          clue: cl.clue,
          answer: cl.answer,
          tl: cl.tl ?? null,
          dailyDouble: false,
          used: false,
        })),
      }
    })

    // Place Daily Doubles on rows 1..rows-1 (or row 0 if rows === 1)
    const minRow = rows > 1 ? 1 : 0
    const candidates = []
    for (let c = 0; c < cols; c++) {
      for (let r = minRow; r < rows; r++) candidates.push([c, r])
    }
    const wantDd = Math.min(candidates.length, Math.max(0, Number(ddCounts[rIdx] ?? 1)))
    shuffle(candidates, random).slice(0, wantDd).forEach(([c, r]) => {
      categories[c].clues[r].dailyDouble = true
    })

    return { round: rIdx, multiplier, categories }
  })

  const usedFinSet = new Set(usedFinal)
  const freshFinals = shuffle(finalPool.filter((f) => !usedFinSet.has(f.id)), random)
  const oldFinals = [...finalPool.filter((f) => usedFinSet.has(f.id))]
    .sort((a, b) => usedFinal.lastIndexOf(a.id) - usedFinal.lastIndexOf(b.id))
  const finalClue = customFinal?.category?.trim() && customFinal?.clue?.trim() && customFinal?.answer?.trim()
    ? {
        id: 'custom-final',
        category: customFinal.category.trim(),
        clue: customFinal.clue.trim(),
        answer: customFinal.answer.trim(),
        tl: null,
      }
    : (freshFinals[0] ?? oldFinals[0])

  return { boards, finalClue }
}
