import { trText } from '../i18n/i18n.js';

const STALL_MS = 60_000;

/**
 * Watches `fetch` downloads under `prefix`, for libraries that fetch their own
 * files and report nothing. `stalled` rejects when downloads are under way but
 * no data has arrived for `stallMs`.
 */
export function trackDownloads(
  prefix: string,
  onBytes: (bytes: number) => void,
  stallMs = STALL_MS
) {
  const base = new URL(prefix, location.href).href;
  const original = window.fetch;
  let bytes = 0;
  let active = 0;
  let lastData = Date.now();

  const tracked: typeof window.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!new URL(url, location.href).href.startsWith(base))
      return original.call(window, input, init);

    if (active === 0) lastData = Date.now();
    active++;
    let open = true;
    const done = () => {
      if (open) active--;
      open = false;
    };
    try {
      const response = await original.call(window, input, init);
      if (!response.ok || !response.body) {
        done();
        return response;
      }
      const reader = response.body.getReader();
      const body = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const chunk = await reader.read();
            if (chunk.done) {
              done();
              controller.close();
              return;
            }
            bytes += chunk.value.byteLength;
            lastData = Date.now();
            onBytes(bytes);
            controller.enqueue(chunk.value);
          } catch (error) {
            done();
            controller.error(error);
          }
        },
        cancel(reason) {
          done();
          return reader.cancel(reason);
        },
      });
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    } catch (error) {
      done();
      throw error;
    }
  };
  window.fetch = tracked;

  let timer: ReturnType<typeof setInterval>;
  const stalled = new Promise<never>((_, reject) => {
    timer = setInterval(
      () => {
        if (active > 0 && Date.now() - lastData > stallMs)
          reject(
            new Error(
              trText('The download stopped. Check your connection and retry.')
            )
          );
      },
      Math.min(1000, stallMs)
    );
  });
  // Callers race this; without a race a rejection must not surface globally.
  stalled.catch(() => {});

  return {
    stalled,
    stop() {
      clearInterval(timer);
      if (window.fetch === tracked) window.fetch = original;
    },
  };
}
