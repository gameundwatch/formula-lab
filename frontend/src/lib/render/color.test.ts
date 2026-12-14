import { describe, expect, it } from 'vitest'
import { mix, readableOn, withAlpha } from './color'

describe('color', () => {
  it('mixes in sRGB', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mix('#ff0000', '#0000ff', 0)).toBe('#ff0000')
    expect(mix('#ff0000', '#0000ff', 1)).toBe('#0000ff')
  })

  it('adds an alpha byte', () => {
    expect(withAlpha('#7c5cff', 0.2)).toBe('#7c5cff33')
  })

  it('picks black or white text', () => {
    expect(readableOn('#ffde59')).toBe('#000000')
    expect(readableOn('#2c4a8a')).toBe('#ffffff')
  })
})
