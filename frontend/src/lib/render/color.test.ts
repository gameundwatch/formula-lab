import { describe, expect, it } from 'vitest'
import { mix, oklchToHex, readableOn, withAlpha } from './color'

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

  it('converts OKLCH to sRGB hex', () => {
    expect(oklchToHex(1, 0, 0)).toBe('#ffffff')
    expect(oklchToHex(0, 0, 0)).toBe('#000000')
    // the default theme's Wave colour, as measured from its old hex value
    expect(oklchToHex(0.856, 0.17, 156.2)).toBe('#5cf0a0')
  })
})
