import { WasmProvider } from './wasm-provider.js';
import type {
  PyMuPDFInstance,
  PyMuPDFCompressOptions,
  PyMuPDFExtractTextOptions,
  PyMuPDFRasterizeOptions,
} from '@/types';

import { trText } from '../i18n/i18n.js';
import { updateLoaderProgress } from '../ui.js';
import { trackDownloads } from './download-progress.js';

// Unpacked size of everything the engine downloads.
const ENGINE_BYTES = 56_100_000;

let cachedPyMuPDF: PyMuPDFInstance | null = null;
let loadPromise: Promise<PyMuPDFInstance> | null = null;

export interface PyMuPDFInterface {
  load(): Promise<void>;
  compressPdf(
    file: Blob,
    options: PyMuPDFCompressOptions
  ): Promise<{ blob: Blob; compressedSize: number }>;
  convertToPdf(file: Blob, ext: string): Promise<Blob>;
  extractText(file: Blob, options?: PyMuPDFExtractTextOptions): Promise<string>;
  extractImages(file: Blob): Promise<Array<{ data: Uint8Array; ext: string }>>;
  extractTables(file: Blob): Promise<unknown[]>;
  toSvg(file: Blob, pageNum: number): Promise<string>;
  renderPageToImage(file: Blob, pageNum: number, scale: number): Promise<Blob>;
  getPageCount(file: Blob): Promise<number>;
  rasterizePdf(
    file: Blob | File,
    options: PyMuPDFRasterizeOptions
  ): Promise<Blob>;
}

export async function loadPyMuPDF(): Promise<PyMuPDFInstance> {
  if (cachedPyMuPDF) {
    return cachedPyMuPDF;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    if (!WasmProvider.isConfigured('pymupdf')) {
      throw new Error(
        trText(
          'PyMuPDF is not configured. Please configure it in Advanced Settings.'
        )
      );
    }
    if (!WasmProvider.isConfigured('ghostscript')) {
      throw new Error(
        trText(
          'Ghostscript is not configured. PyMuPDF requires Ghostscript for some operations. Please configure both in Advanced Settings.'
        )
      );
    }

    const pymupdfUrl = WasmProvider.getUrl('pymupdf')!;
    const normalizedPymupdf = pymupdfUrl.endsWith('/')
      ? pymupdfUrl
      : `${pymupdfUrl}/`;

    const downloads = trackDownloads(`${normalizedPymupdf}assets/`, (bytes) =>
      // The last few percent are left for starting the engine.
      updateLoaderProgress(Math.min(95, (bytes / ENGINE_BYTES) * 95))
    );
    try {
      const wrapperUrl = `${normalizedPymupdf}dist/index.js`;
      const module = await import(/* @vite-ignore */ wrapperUrl);

      if (typeof module.PyMuPDF !== 'function') {
        throw new Error(
          trText('PyMuPDF module did not export expected PyMuPDF class.')
        );
      }

      const engine: PyMuPDFInstance = new module.PyMuPDF({
        assetPath: `${normalizedPymupdf}assets/`,
      });

      await Promise.race([engine.load(), downloads.stalled]);
      cachedPyMuPDF = engine;

      console.log('[PyMuPDF Loader] Successfully loaded from CDN');
      return engine;
    } catch (error: unknown) {
      loadPromise = null;
      const msg = error instanceof Error ? error.message : String(error);
      throw new Error(
        trText('Failed to load PyMuPDF from CDN: {{msg}}', { msg }),
        {
          cause: error,
        }
      );
    } finally {
      downloads.stop();
      updateLoaderProgress(null);
    }
  })();

  return loadPromise;
}

export function isPyMuPDFAvailable(): boolean {
  return (
    WasmProvider.isConfigured('pymupdf') &&
    WasmProvider.isConfigured('ghostscript')
  );
}

export function clearPyMuPDFCache(): void {
  cachedPyMuPDF = null;
  loadPromise = null;
}
