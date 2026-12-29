import { describe, it, expect } from 'vitest';
import { substituteFamily } from '../js/editcore/substitute-fonts.js';

describe('stand-ins for characters missing from embedded fonts', () => {
  it.each([
    ['ArialMT', 'Arimo'],
    ['Liberation Sans', 'Arimo'],
    ['Open Sans', 'Arimo'],
    ['TimesNewRomanPSMT', 'Tinos'],
    ['Liberation Serif serif', 'Tinos'],
    ['Calibri-Bold', 'Carlito'],
    ['Cambria', 'Caladea'],
    ['CourierNewPSMT', 'Cousine'],
    ['', 'Arimo'],
  ])('%s -> %s', (family, expected) => {
    expect(substituteFamily(family)).toBe(expected);
  });
});
