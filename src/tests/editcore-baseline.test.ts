// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  createEngine,
  modelOf,
  paragraphText,
  runsFrom,
  type Engine,
} from './helpers/editcore-harness';

const pdf = () =>
  new Uint8Array(
    readFileSync(
      new URL('./fixtures/embedded-font-paragraph.pdf', import.meta.url)
    )
  );

type WithBaseline = { firstBaseline: number };

describe('editing keeps text on its original baseline', () => {
  let engine: Engine;
  beforeAll(async () => {
    engine = await createEngine();
  });
  afterAll(() => {
    engine.close();
  });

  // Text keeps its embedded font (0) or falls back to a substitute (-1).
  it.each([0, -1])('over repeated edits, source run %i', (sourceIndex) => {
    let [para] = modelOf(engine, pdf());
    const original = (para as unknown as WithBaseline).firstBaseline;
    for (let i = 0; i < 4; i++) {
      const runs = runsFrom(para, paragraphText(para) + 'x').map((run) => ({
        ...run,
        sourceIndex,
      }));
      engine.commitParagraph(para.id, runs, para.format);
      [para] = engine.buildModel();
      expect((para as unknown as WithBaseline).firstBaseline).toBeCloseTo(
        original,
        1
      );
    }
    expect(paragraphText(para)).toMatch(/xxxx$/);
  });
});
