import { describe, expect, it } from 'vitest'
import * as utils from './careers'

describe('redondeo de puntajes', () => {
  it('redondea el medio hacia arriba como lo haría una persona', () => {
    expect(utils.formatScore(591.05)).toBe('591.1')
    expect(utils.formatScore(686.95)).toBe('687.0')
  })

  it('no se deja engañar por el error binario de una resta', () => {
    expect(utils.formatDecimal(591.05 - 589.1)).toBe('2.0')
    expect(utils.formatDecimal(589.1 - 591.05)).toBe('-2.0')
  })
})
