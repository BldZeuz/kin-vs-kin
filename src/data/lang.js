import { normalize } from '../game/match.js'
import { surveysTl } from './surveys.tl.js'
import { surveysCeb } from './surveys.ceb.js'
import { quickTl } from './quickQuestions.tl.js'
import { quickCeb } from './quickQuestions.ceb.js'

export const LANGS = [
  { id: 'en', label: 'English' },
  { id: 'tl', label: 'Tagalog' },
  { id: 'ceb', label: 'Bisaya' },
]

const TABLES = {
  tl: { ...surveysTl, ...quickTl },
  ceb: { ...surveysCeb, ...quickCeb },
}

const LANG_KEY = 'kvk-lang'

export const savedLang = () => {
  try {
    const v = localStorage.getItem(LANG_KEY)
    return LANGS.some((l) => l.id === v) ? v : 'en'
  } catch {
    return 'en'
  }
}

export const saveLang = (id) => {
  try {
    localStorage.setItem(LANG_KEY, id)
  } catch { /* ignore */ }
}

// Returns a localized copy of a survey whose display text uses `lang`, while
// `also` merges wordings from all three languages so guesses match in any.
export function localize(survey, lang = 'en') {
  const chosenId = LANGS.some((l) => l.id === lang) ? lang : 'en'
  const chosenTable = TABLES[chosenId]?.[survey.id]
  const validChosen = chosenTable && chosenTable.answers.length === survey.answers.length ? chosenTable : null
  const otherLangs = LANGS.map((l) => l.id).filter((id) => id !== chosenId)

  const question = validChosen ? validChosen.question : survey.question
  const displayTexts = survey.answers.map((a, i) => (validChosen ? validChosen.answers[i].text : a.text))

  // Priority order: chosen lang -> en -> other lang(s)
  const priority = [chosenId, ...otherLangs.filter((id) => id === 'en'), ...otherLangs.filter((id) => id !== 'en')]
  const owner = new Map()
  const alsoByIndex = survey.answers.map(() => [])

  const claim = (index, raw, skipDisplay = false) => {
    const key = normalize(raw)
    if (!key) return
    if (owner.has(key)) return
    owner.set(key, index)
    if (skipDisplay) return
    alsoByIndex[index].push(raw)
  }

  // First reserve every display text for its own answer index.
  displayTexts.forEach((text, i) => claim(i, text, true))

  for (const id of priority) {
    if (id === 'en') {
      survey.answers.forEach((a, i) => {
        claim(i, a.text)
        a.also.forEach((w) => claim(i, w))
      })
    } else {
      const entry = TABLES[id]?.[survey.id]
      if (!entry || entry.answers.length !== survey.answers.length) continue
      entry.answers.forEach((a, i) => {
        claim(i, a.text)
        a.also.forEach((w) => claim(i, w))
      })
    }
  }

  const viewFor = (id) => {
    if (id === 'en') return { question: survey.question, answers: survey.answers.map((a) => a.text) }
    const entry = TABLES[id]?.[survey.id]
    return entry && entry.answers.length === survey.answers.length
      ? { question: entry.question, answers: entry.answers.map((a) => a.text) }
      : { question: survey.question, answers: survey.answers.map((a) => a.text) }
  }

  return {
    id: survey.id,
    question,
    answers: survey.answers.map((a, i) => ({
      text: displayTexts[i],
      points: a.points,
      also: alsoByIndex[i],
    })),
    byLang: { en: viewFor('en'), tl: viewFor('tl'), ceb: viewFor('ceb') },
  }
}
