// Picks one complete story from the curated bank (stories.mjs) for a sound's mood and lays it out:
// hook -> content -> CTA as its own last slide. One text block per slide, no "Teil 2", no line combos.
import { STORIES } from './stories.mjs'

export const MOODS = { familie: 'Familie', business: 'Business mit Bro', realtalk: 'Realtalk', deep: 'Deep' }
// a mood with few stories borrows from the closest one so ten presses never run dry
const NEIGHBOUR = { familie: 'deep', business: 'realtalk', realtalk: 'business', deep: 'realtalk' }

const CAPTIONS = {
  familie: [['Für sie.', 'Glaubt an eure Träume', 'Es hat sich gelohnt', ''], ['#mama', '#familie', '#traum', '#story', '#ziele']],
  business: [['Es hat doch geklappt', 'Alles mit Bro', 'Zieht durch', 'Das war der Anfang'], ['#business', '#bro', '#onlinebusiness', '#skill', '#ziele']],
  realtalk: [['Stimmt doch einfach', 'Merkt euch das', 'Es ist doch so', 'Frei sein', ''], ['#realtalk', '#skill', '#9to5', '#leben', '#story']],
  deep: [['Man ist nie bereit', 'Fang einfach an', 'Merkt euch das', ''], ['#deep', '#leben', '#ziele', '#mindset', '#motivation']],
}

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = (r, list) => list[Math.floor(r() * list.length)]
const shuffle = (r, list) => list.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1])

/**
 * history = { stories: [id, newest last] }. Never one of the last stories (as many as the pool allows, up to 30);
 * the mood's own stories first, its neighbour's when the own ones are used up.
 */
export function makeStory(mood, seed, history = {}, storyId = null) {
  const r = rng(seed)
  const recent = new Set((history.stories ?? []).slice(-30))
  const own = STORIES.filter((s) => s.mood === mood)
  const near = STORIES.filter((s) => s.mood === NEIGHBOUR[mood])
  const fresh = (list) => list.filter((s) => !recent.has(s.id))
  const lastOf = (list) => {
    // least recently used: the one whose last use is oldest
    const pos = (s) => (history.stories ?? []).lastIndexOf(s.id)
    return [...list].sort((a, b) => pos(a) - pos(b))[0]
  }
  const story = STORIES.find((s) => s.id === storyId) ?? (fresh(own).length ? pick(r, fresh(own)) : fresh(near).length ? pick(r, fresh(near)) : lastOf(own))

  // customer 2026-11-18: only a headline / announcement ("Die besten Business-Modelle", Top-X lists, countdowns)
  // goes on top and a bit bigger; every other story keeps all slides, the first included, cleanly in the middle
  const first = String(story.slides[0]?.[0] ?? '')
  const headline = story.slides.length > 1 && (/🚨|\b(top|beste[nr]?|die \d+)\b/i.test(first) || story.slides.some(([t]) => /^Platz \d/.test(t)))
  const slides = story.slides.map(([text, tags, size], i) => ({
    text,
    tags,
    style: i === 0 && headline ? { size: size === 'l' ? 'l' : 'h', y: 0.22, strict: true } : { size: size ?? 'm', y: 0.5, strict: true },
  }))
  const [ctaText, ctaTags] = story.cta
  slides.push({ text: ctaText, tags: ctaTags, style: { size: 'm', y: 0.5, strict: true }, cta: true })
  const [phrases, tags] = CAPTIONS[story.mood] ?? CAPTIONS.realtalk
  const caption = [pick(r, phrases), pick(r, ['#fy', '#fyp']), '#viral', ...shuffle(r, tags).slice(0, 2)].filter(Boolean).join(' ')
  return {
    key: story.id,
    story: story.id,
    src: story.src,
    mood: story.mood,
    soundMood: mood,
    audience: story.aud,
    kind: 'slideshow',
    hook: story.slides[0][0],
    slides,
    cta: ctaText,
    caption,
  }
}

export const STORY_COUNT = STORIES.length
