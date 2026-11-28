import { describe, expect, test } from 'vitest'
import { categoriesOf } from './catalog.mjs'

const catalog = { 'IMG_5181.mov': ['luxus'], 'Geld.mp4': ['geld'] }

describe('categoriesOf', () => {
  test('known clip returns its categories', () => expect(categoriesOf('IMG_5181.mov', catalog)).toEqual(['luxus']))
  test('an "Alter Clip" title is always vergangenheit, even if not in the catalog', () => {
    expect(categoriesOf('Alter Clip von mir 7.mov', catalog)).toEqual(['vergangenheit'])
  })
  test('a new Drive clip without tags is used as alltag, never ignored', () => {
    expect(categoriesOf('NEU_neues_material.mp4', catalog)).toEqual(['alltag'])
  })
  test('matching ignores case and the trailing underscore of local copies', () => {
    expect(categoriesOf('geld.MP4_', catalog)).toEqual(['geld'])
  })
})
