import { describe, it, expect } from 'vitest';
import { embeddableFamily } from '../js/editcore/core.js';

describe('embeddableFamily', () => {
  it.each([
    ['Helvetica', 'Liberation Sans'],
    ['Helvetica-Bold', 'Liberation Sans'],
    ['Arial', 'Liberation Sans'],
    ['Times New Roman', 'Liberation Serif'],
    ['Courier', 'Liberation Mono'],
    ['Arial Narrow', 'Arial Narrow'],
    ['Calibri', 'Calibri'],
  ])('%s with Polish text -> %s', (family, expected) => {
    expect(embeddableFamily(family, 'zażółć')).toBe(expected);
  });

  it('keeps built-in fonts for plain text', () => {
    expect(embeddableFamily('Helvetica', 'plain')).toBe('Helvetica');
  });
});
