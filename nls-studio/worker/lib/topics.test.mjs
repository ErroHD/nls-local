import { describe, expect, test } from 'vitest'
import { topicOf } from './topics.mjs'

describe('topicOf', () => {
  test('past', () => expect(topicOf('Früher war ich ganz normaler Azubi')).toBe('vergangenheit'))
  test('money with a number', () => expect(topicOf('Ich habe diesen Monat 5000 Euro gemacht')).toBe('geld'))
  test('money with the € sign and k', () => expect(topicOf('Das sind 10k im Monat')).toBe('geld'))
  test('work on the laptop', () => expect(topicOf('Ich arbeite einfach vom Laptop aus')).toBe('arbeit'))
  test('luxury', () => expect(topicOf('Mit dem neuen Auto nach Dubai')).toBe('luxus'))
  test('travel', () => expect(topicOf('Komplett ortsunabhängig, egal wo ich bin')).toBe('reisen'))
  test('mindset', () => expect(topicOf('Es geht um Disziplin und deine Ziele')).toBe('mindset'))
  test('neutral sentence has no topic', () => expect(topicOf('Und dann hat er mich angerufen')).toBeNull())
  test('money beats past when both appear', () => expect(topicOf('Früher hatte ich keine 1000 Euro auf dem Konto')).toBe('geld'))
})
