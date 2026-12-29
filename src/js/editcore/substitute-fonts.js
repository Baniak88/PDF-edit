// Fonts embedded in a PDF usually hold only the characters the document already
// uses. Anything else typed into it needs a stand-in with the same metrics:
// Arimo = Arial, Tinos = Times New Roman, Cousine = Courier New,
// Carlito = Calibri, Caladea = Cambria.
import { localAssetUrl } from '../utils/local-assets';

const STYLES = {
  '00': '400Regular',
  '01': '400Regular_Italic',
  10: '700Bold',
  11: '700Bold_Italic',
};

const RULES = [
  [/calibri|carlito/, 'Carlito'],
  [/cambria|caladea/, 'Caladea'],
  [/courier|cousine|mono|consol|typewriter/, 'Cousine'],
  [/sans|arial|helvetica|verdana|tahoma|segoe/, 'Arimo'],
  [
    /times|tinos|serif|roman|georgia|garamond|palatino|bookman|century|minion|baskerville|didot|bodoni/,
    'Tinos',
  ],
];

export function substituteFamily(family) {
  const name = (family || '').toLowerCase();
  return RULES.find(([re]) => re.test(name))?.[1] ?? 'Arimo';
}

const loaded = new Map();
const loading = new Map();

export const substituteFontPath = (name, style) =>
  `fonts/${name}/${name}_${STYLES[style]}.ttf`;

function load(name) {
  let job = loading.get(name);
  if (!job) {
    job = Promise.all(
      Object.keys(STYLES).map(async (style) => {
        const url = localAssetUrl(substituteFontPath(name, style));
        if (!url) return;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes[0] !== 0 || bytes[1] !== 1)
          throw new Error(`${url}: not a TrueType font`);
        loaded.set(`${name}|${style}`, bytes);
      })
    ).then(
      () => true,
      (err) => {
        loading.delete(name);
        console.warn('Substitute font unavailable:', err);
        return false;
      }
    );
    loading.set(name, job);
  }
  return job;
}

/** Loads the stand-ins for these families; true when something new arrived. */
export async function loadSubstituteFonts(families) {
  const names = new Set(families.map(substituteFamily));
  const missing = [...names].filter((n) => !loaded.has(`${n}|11`));
  if (!missing.length) return false;
  return (await Promise.all(missing.map(load))).some(Boolean);
}

export const substituteFontBytes = (family, style) =>
  loaded.get(`${substituteFamily(family)}|${style}`) ??
  loaded.get(`Arimo|${style}`) ??
  null;
