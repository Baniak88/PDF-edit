import { describe, it, expect } from 'vitest';
import { canSplit, splitSegments } from '../js/editcore/split-paragraph.js';

const texts = (para: unknown) =>
  splitSegments(para).map((s: { runs: { text: string }[] }) =>
    s.runs.map((r) => r.text).join('')
  );

describe('splitting a paragraph', () => {
  const para = {
    editable: true,
    runs: [
      { text: 'Item \tDescription\n', bold: true },
      { text: 'Shop page: ', bold: false },
      { text: 'example.com', bold: false },
    ],
    lines: [{ off: 0 }, { off: 18 }],
  };

  it('separates lines and columns but not styles within a line', () => {
    expect(texts(para)).toEqual([
      'Item',
      'Description',
      'Shop page: example.com',
    ]);
    expect(canSplit(para)).toBe(true);
  });

  it('keeps the source run and position of each piece', () => {
    const [, column, line] = splitSegments(para);
    expect(column.at).toBe(6);
    expect(
      line.runs.map((r: { sourceIndex: number }) => r.sourceIndex)
    ).toEqual([1, 2]);
  });

  it('offers nothing for a plain single line or locked text', () => {
    const one = { ...para, runs: [{ text: 'One  line' }], lines: [{ off: 0 }] };
    expect(canSplit(one)).toBe(false);
    expect(canSplit({ ...para, editable: false })).toBe(false);
  });
});
