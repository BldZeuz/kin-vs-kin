// Words for "Oo, Hindi, Pwede!". One category per line group; words are split by commas.
// Tagalog and English are mixed on purpose: each word is what Filipinos usually say.
import { plain } from './tuneSongs.js'

const list = (text) => text.split(',').map((w) => w.trim()).filter(Boolean)

export const HENYO_GROUPS = [
  { id: 'animals', name: 'Animals', words: list(`Aso, Pusa, Kalabaw, Manok, Baboy, Baka, Kambing, Kabayo, Daga, Ipis, Butiki, Langgam, Lamok, Langaw, Paru-paro, Gagamba, Palaka, Ahas, Buwaya, Pagong, Unggoy, Elepante, Leon, Tigre, Giraffe, Zebra, Kangaroo, Panda, Penguin, Pating, Balyena, Dolphin, Octopus, Pusit, Hipon, Alimango, Bangus, Agila, Maya, Kuwago, Paniki, Tarsier, Bubuyog, Uod, Itik, Pabo, Tupa, Kuneho, Oso, Tuko`) },
  { id: 'things', name: 'Things', words: list(`Walis tambo, Tabo, Tsinelas, Payong, Salamin, Suklay, Unan, Kumot, Banig, Kandila, Posporo, Kutsara, Tinidor, Kawali, Kaldero, Sandok, Baso, Plato, Rice cooker, Electric fan, Aircon, Refrigerator, Telebisyon, Remote control, Cellphone, Charger, Laptop, Relo, Pitaka, Susi, Bag, Lapis, Ballpen, Papel, Gunting, Martilyo, Pako, Lagari, Hagdan, Upuan, Mesa, Orasan, Sepilyo, Toothpaste, Sabon, Shampoo, Tuwalya, Timba, Parol, Bote, Sinturon, Medyas`) },
  { id: 'person', name: 'Person', words: list(`Jose Rizal, Andres Bonifacio, Emilio Aguinaldo, Apolinario Mabini, Melchora Aquino, Lapu-Lapu, Ferdinand Magellan, Gabriela Silang, Manny Pacquiao, Lea Salonga, Hidilyn Diaz, Carlos Yulo, Efren Bata Reyes, Dolphy, Fernando Poe Jr., Michael Jackson, Albert Einstein, Michael Jordan, Santa Claus, Lola, Lolo, Nanay, Tatay, Ninong, Ninang, Pinsan, Biyenan, Manugang, Kapitbahay, Kumare, Best friend, Crush, Ex, Bagong kasal, Buntis, Sanggol, Kambal, Tsismosa, Lasing, Balikbayan, Superman, Batman, Darna, Captain Barbell, Cinderella, Snow White, Harry Potter`) },
  { id: 'body', name: 'Parts of the body', words: list(`Ulo, Buhok, Noo, Kilay, Mata, Pilikmata, Ilong, Bibig, Labi, Ngipin, Dila, Gilagid, Pisngi, Baba, Tenga, Leeg, Lalamunan, Balikat, Kilikili, Braso, Siko, Pulso, Kamay, Palad, Daliri, Hinlalaki, Kuko, Dibdib, Likod, Tiyan, Pusod, Baywang, Balakang, Puwet, Hita, Tuhod, Binti, Bukung-bukong, Paa, Talampakan, Sakong, Puso, Utak, Baga, Atay, Bato, Bituka, Buto, Balat, Dugo`) },
  { id: 'food', name: 'Food', words: list(`Adobo, Sinigang, Lechon, Kare-kare, Tinola, Sisig, Pancit, Lumpia, Balut, Isaw, Fishball, Kwek-kwek, Turon, Banana cue, Halo-halo, Taho, Bibingka, Puto bumbong, Leche flan, Ube, Champorado, Tuyo, Longganisa, Tocino, Tapa, Itlog na maalat, Kanin, Tinapay, Pandesal, Spaghetti, Hotdog, Hamburger, Pizza, French fries, Fried chicken, Ice cream, Chocolate, Kape, Mangga, Saging, Pinya, Durian, Pakwan, Buko, Lansones, Rambutan, Kalamansi, Ampalaya, Talong, Kamote, Bagoong, Chicharon`) },
  { id: 'place', name: 'Place', words: list(`Palengke, Sari-sari store, Simbahan, Paaralan, Ospital, Sementeryo, Airport, Palikuran, Kusina, Sala, Beach, Bundok, Bukid, Mall, Sinehan, Karinderya, Barangay hall, Munisipyo, Bangko, Botika, Library, Zoo, Presinto, Kulungan, Gym, Parlor, Barber shop, Basketball court, Terminal ng bus, MRT, Tulay, Luneta, Intramuros, Boracay, Palawan, Baguio, Tagaytay, Vigan, Cebu, Davao, Siargao, Divisoria, Quiapo, EDSA, Bulkang Mayon, Bulkang Taal, Chocolate Hills, Paris, Japan, Hong Kong, Saudi Arabia, America`) },
  { id: 'jobs', name: 'Jobs', words: list(`Guro, Doktor, Nars, Dentista, Pulis, Bumbero, Sundalo, Piloto, Flight attendant, Seaman, Tsuper ng jeep, Konduktor, Magsasaka, Mangingisda, Karpintero, Tubero, Electrician, Mekaniko, Mananahi, Barbero, Labandera, Kasambahay, Yaya, Kusinero, Waiter, Panadero, Kahera, Security guard, Janitor, Basurero, Abogado, Huwes, Engineer, Architect, Accountant, Call center agent, Reporter, Artista, Mang-aawit, Direktor, Komedyante, Pintor, Litratista, Pari, Madre, Presidente, Mayor, Beterinaryo, Lifeguard, Albularyo`) },
  { id: 'pinoy', name: 'Pinoy life', words: list(`Jeepney, Tricycle, Fiesta, Simbang Gabi, Noche Buena, Videoke, Sabong, Bayanihan, Mano po, Harana, Pasalubong, Balikbayan box, Tingi, Utang, Tsismis, Brownout, Baha, Bagyo, Lamay, Binyag, Kasal, Debut, Aguinaldo, Monito-monita, Perya, Bingo, Lotto, Tong-its, Tinikling, Barong Tagalog, Baro't saya, Bahay kubo, Banderitas, Santacruzan, Flores de Mayo, Ati-Atihan, Undas, Aswang, Kapre, Tikbalang, White lady, Manananggal, Duwende, Pagpag, Gayuma, Tabi-tabi po, Hugot, Selfie, Palabunutan, Boodle fight`) },
  { id: 'games', name: 'Sports and games', words: list(`Basketball, Volleyball, Boxing, Swimming, Badminton, Billiards, Bowling, Tennis, Table tennis, Football, Baseball, Golf, Cycling, Surfing, Skateboarding, Weightlifting, Gymnastics, Karate, Arnis, Sepak takraw, Patintero, Tumbang preso, Luksong baka, Luksong tinik, Piko, Taguan, Habulan, Sipa, Holen, Trumpo, Saranggola, Pogs, Jackstone, Chinese garter, Langit-lupa, Pabitin, Palosebo, Chess, Dama, Sungka, Scrabble, Monopoly, Mobile Legends, Tekken, Jack en poy, Bring me, Trip to Jerusalem, Hula hoop`) },
  { id: 'nature', name: 'Nature and weather', words: list(`Araw, Buwan, Bituin, Ulap, Ulan, Bahaghari, Kidlat, Kulog, Hangin, Lindol, Bulkan, Dagat, Ilog, Lawa, Talon, Isla, Kweba, Buhangin, Putik, Yelo, Niyebe, Apoy, Usok, Anino, Puno, Dahon, Ugat, Bulaklak, Sampaguita, Rosas, Gumamela, Sunflower, Santan, Makahiya, Damo, Kawayan, Niyog, Palay, Narra, Balete, Cactus, Kabute, Perlas, Ginto, Diyamante, Tsunami, Ipo-ipo, Tagsibol, Tag-init, Tag-ulan`) },
  { id: 'actions', name: 'Actions', words: list(`Pagtulog, Pagligo, Paglalaba, Pagluluto, Pagsayaw, Pagkanta, Pagtakbo, Paglangoy, Pagtawa, Pag-iyak, Pagsusulat, Pagbabasa, Pagmamaneho, Pamamalantsa, Pagwawalis, Paghuhugas ng plato, Pangingisda, Pagtatanim, Pamimili, Panliligaw, Pagdarasal, Paghilik, Pagbahing, Paghikab, Pag-utot, Pagsesepilyo, Pagsusuklay, Pag-aahit, Pagmamasahe, Pagpapakasal, Pagsakay sa jeep, Pagbibiyahe, Pagsusugal, Pag-inom ng alak, Paglalaro ng cellphone, Pagte-text, Pag-akyat ng bundok, Pagtalon, Pagtatago, Pagkukuwento`) },
]

// The same word counts as one, however it was typed or in whichever category.
export const wordId = (text) => plain(text).slice(0, 60)
export const toWord = (text, category) => ({ id: wordId(text), text: text.trim().slice(0, 40), category })

export function cleanWords(words) {
  const seen = new Set()
  return words.map((w) => String(w).trim().replace(/\s+/g, ' ').slice(0, 40)).filter((w) => {
    const id = wordId(w)
    if (!id || seen.has(id)) return false
    seen.add(id)
    return true
  })
}

// ---- the host's own changes, kept in this browser -----------------------------
// { edited: { [group id]: [words] }, mine: [{ id, name, words }] }
const KEY = 'kvk-word-groups'
export function loadWordEdits() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return { edited: saved?.edited ?? {}, mine: Array.isArray(saved?.mine) ? saved.mine : [] }
  } catch {
    return { edited: {}, mine: [] }
  }
}
export function saveWordEdits(edits) {
  try { localStorage.setItem(KEY, JSON.stringify(edits)); return true } catch { return false }
}

export const allGroups = (edits) => [
  ...HENYO_GROUPS.map((g) => (edits.edited[g.id] ? { ...g, words: edits.edited[g.id], edited: true } : g)),
  ...edits.mine.map((g) => ({ ...g, own: true })),
]

const shuffle = (items, random) => {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Mixes the chosen categories. Words played before come last.
export function henyoDeck(groups, used = [], random = Math.random) {
  const pool = new Map()
  for (const g of groups) for (const text of g.words) if (wordId(text) && !pool.has(wordId(text))) pool.set(wordId(text), toWord(text, g.name))
  const old = new Set(used)
  const all = shuffle([...pool.values()], random)
  const fresh = all.filter((w) => !old.has(w.id))
  return { deck: [...fresh, ...all.filter((w) => old.has(w.id))], fresh: fresh.length }
}
