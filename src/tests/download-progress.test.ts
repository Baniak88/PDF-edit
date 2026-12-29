import { describe, it, expect, vi, afterEach } from 'vitest';
import { trackDownloads } from '../js/utils/download-progress';

const original = window.fetch;
afterEach(() => {
  window.fetch = original;
});

const BASE = 'https://example.test/engine/';

describe('trackDownloads', () => {
  it('counts bytes under the prefix and passes the data through', async () => {
    const fake = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    window.fetch = fake;
    const seen: number[] = [];
    const t = trackDownloads(BASE, (n) => seen.push(n));
    const data = await (await window.fetch(`${BASE}a.whl`)).arrayBuffer();
    await (await window.fetch('https://example.test/other')).arrayBuffer();
    expect(new Uint8Array(data)).toEqual(new Uint8Array([1, 2, 3]));
    expect(seen.at(-1)).toBe(3);
    t.stop();
    expect(window.fetch).toBe(fake);
  });

  it('rejects when a download goes quiet', async () => {
    window.fetch = () => new Promise<Response>(() => {});
    const t = trackDownloads(BASE, () => {}, 30);
    void window.fetch(`${BASE}a.whl`);
    await expect(t.stalled).rejects.toThrow();
    t.stop();
  });
});
