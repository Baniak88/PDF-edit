// Usuwanie tekstu wprost ze strumieni treści PDF.
//
// Strumień jest tokenizowany z zachowaniem pozycji bajtów. Podmieniane są tylko
// operatory rysujące tekst, w których coś usuwamy; reszta zostaje bajt w bajt.
// Usunięty glif zastępuje przesunięcie w TJ, więc dalszy tekst się nie rusza.
import {
  PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, PDFStream, decodePDFRawStream,
} from '@cantoo/pdf-lib';
import { Font as StandardFont } from '@pdf-lib/standard-fonts';
import { apply, multiply } from './geometry.js';

const N = (s) => PDFName.of(s);
const IDENTITY = [1, 0, 0, 1, 0, 0];
const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([...'()<>[]{}/%'].map((c) => c.charCodeAt(0)));

// ---------------------------------------------------------------- tokenizer

/** Zwraca operacje { op, args, start, end }; napisy jako Uint8Array, nazwy jako {name}. */
export function parseOps(b) {
  const ops = [];
  let i = 0;
  let args = [];
  let start = -1;

  const skipWs = () => {
    while (i < b.length) {
      if (WS.has(b[i])) i++;
      else if (b[i] === 37) while (i < b.length && b[i] !== 10 && b[i] !== 13) i++;
      else break;
    }
  };
  const word = () => {
    let s = '';
    while (i < b.length && !WS.has(b[i]) && !DELIM.has(b[i])) s += String.fromCharCode(b[i++]);
    return s;
  };
  const literal = () => {
    const out = [];
    let depth = 1;
    i++;
    while (i < b.length) {
      const c = b[i++];
      if (c === 92) {
        const e = b[i++];
        const simple = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[e];
        if (simple !== undefined) out.push(simple);
        else if (e >= 48 && e <= 55) {
          let v = e - 48;
          for (let k = 0; k < 2 && b[i] >= 48 && b[i] <= 55; k++) v = v * 8 + b[i++] - 48;
          out.push(v & 255);
        } else if (e === 13) {
          if (b[i] === 10) i++;
        } else if (e !== 10) out.push(e);
      } else if (c === 40) {
        depth++;
        out.push(c);
      } else if (c === 41) {
        if (--depth === 0) break;
        out.push(c);
      } else out.push(c);
    }
    return Uint8Array.from(out);
  };
  const hex = () => {
    let s = '';
    i++;
    while (i < b.length && b[i] !== 62) {
      if (!WS.has(b[i])) s += String.fromCharCode(b[i]);
      i++;
    }
    i++;
    if (s.length % 2) s += '0';
    return Uint8Array.from(s.match(/../g) ?? [], (h) => parseInt(h, 16));
  };
  const value = () => {
    const c = b[i];
    if (c === 47) {
      i++;
      return { name: word().replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))) };
    }
    if (c === 40) return literal();
    if (c === 60 && b[i + 1] === 60) {
      i += 2;
      for (skipWs(); i < b.length && b[i] !== 62; skipWs()) value();
      i += 2;
      return { dict: true };
    }
    if (c === 60) return hex();
    if (c === 91) {
      const arr = [];
      i++;
      for (skipWs(); i < b.length && b[i] !== 93; skipWs()) arr.push(value());
      i++;
      return arr;
    }
    if (DELIM.has(c)) {
      i++;
      return null;
    }
    const w = word();
    const n = parseFloat(w);
    if (/^[+\-.\d]/.test(w)) return Number.isNaN(n) ? 0 : n;
    return { word: w };
  };
  const inlineImage = () => {
    // Słownik do ID, potem dane binarne aż do samodzielnego EI.
    for (skipWs(); i < b.length; skipWs()) if (value()?.word === 'ID') break;
    i++;
    for (; i < b.length; i++) {
      if (b[i] !== 69 || b[i + 1] !== 73 || !WS.has(b[i - 1])) continue;
      if (i + 2 < b.length && !WS.has(b[i + 2])) continue;
      // „EI” może trafić się w danych obrazu: dalej musi iść zwykły tekst.
      if (b.subarray(i + 2, i + 12).every((c) => WS.has(c) || (c >= 32 && c < 127))) break;
    }
    i += 2;
  };

  for (skipWs(); i < b.length; skipWs()) {
    if (start < 0) start = i;
    const v = value();
    if (!v?.word || ['true', 'false', 'null'].includes(v.word)) {
      args.push(v);
      continue;
    }
    if (v.word === 'BI') inlineImage();
    else ops.push({ op: v.word, args, start, end: i });
    args = [];
    start = -1;
  }
  return ops;
}

// -------------------------------------------------------------------- fonty

const CP1252 = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ';
const charOf = (code) =>
  (code >= 128 && code < 160 ? CP1252[code - 128] : String.fromCharCode(code)).codePointAt(0);

function standardMetrics(baseFont) {
  const n = baseFont.toLowerCase();
  const bold = /bold|black/.test(n);
  const italic = /italic|oblique/.test(n);
  const pick = (r, b, i, bi) => (bold && italic ? bi : bold ? b : italic ? i : r);
  if (/courier|mono/.test(n)) {
    return pick('Courier', 'Courier-Bold', 'Courier-Oblique', 'Courier-BoldOblique');
  }
  if (/times|serif|roman/.test(n)) {
    return pick('Times-Roman', 'Times-Bold', 'Times-Italic', 'Times-BoldItalic');
  }
  return pick('Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique');
}

const num = (o, d = 0) => (o instanceof PDFNumber ? o.asNumber() : d);

/** { bytes: długość kodu, width(kod) -> szerokość w jednostkach em } */
function readFont(font) {
  const subtype = font.lookup(N('Subtype'));
  if (subtype === N('Type0')) {
    const encoding = font.lookup(N('Encoding'));
    if (encoding instanceof PDFName && /V$/.test(encoding.asString())) return null; // pismo pionowe
    const cid = font.lookupMaybe(N('DescendantFonts'), PDFArray)?.lookupMaybe(0, PDFDict);
    if (!cid) return null;
    const dw = num(cid.lookup(N('DW')), 1000);
    const widths = new Map();
    const w = cid.lookup(N('W'));
    if (w instanceof PDFArray) {
      for (let i = 0; i < w.size(); ) {
        const first = num(w.lookup(i));
        const next = w.lookup(i + 1);
        if (next instanceof PDFArray) {
          for (let k = 0; k < next.size(); k++) widths.set(first + k, num(next.lookup(k)));
          i += 2;
        } else {
          for (let c = first; c <= num(next); c++) widths.set(c, num(w.lookup(i + 2)));
          i += 3;
        }
      }
    }
    return { bytes: 2, width: (c) => (widths.get(c) ?? dw) / 1000 };
  }

  const scale = subtype === N('Type3')
    ? Math.abs(num(font.lookupMaybe(N('FontMatrix'), PDFArray)?.lookup(0), 0.001))
    : 0.001;
  const widths = font.lookup(N('Widths'));
  if (widths instanceof PDFArray) {
    const first = num(font.lookup(N('FirstChar')));
    const missing = num(font.lookupMaybe(N('FontDescriptor'), PDFDict)?.lookup(N('MissingWidth')));
    return {
      bytes: 1,
      width: (c) => {
        const k = c - first;
        return (k >= 0 && k < widths.size() ? num(widths.lookup(k)) : missing) * scale;
      },
    };
  }
  const base = font.lookup(N('BaseFont'));
  const metrics = StandardFont.load(standardMetrics(base instanceof PDFName ? base.decodeText() : ''));
  const byCode = new Map(metrics.CharMetrics.map((m) => [m.N, m.WX]));
  return {
    bytes: 1,
    width: (c) => {
      const name = GLYPH_NAMES[charOf(c)] ?? String.fromCodePoint(charOf(c));
      return (byCode.get(name) ?? 556) / 1000;
    },
  };
}

// Nazwy glifów AFM dla znaków, które nie są literami A-Z/a-z.
const GLYPH_NAMES = Object.fromEntries(
  Object.entries({
    ' ': 'space', '!': 'exclam', '"': 'quotedbl', '#': 'numbersign', $: 'dollar', '%': 'percent',
    '&': 'ampersand', "'": 'quotesingle', '(': 'parenleft', ')': 'parenright', '*': 'asterisk',
    '+': 'plus', ',': 'comma', '-': 'hyphen', '.': 'period', '/': 'slash', 0: 'zero', 1: 'one',
    2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine',
    ':': 'colon', ';': 'semicolon', '<': 'less', '=': 'equal', '>': 'greater', '?': 'question',
    '@': 'at', '[': 'bracketleft', '\\': 'backslash', ']': 'bracketright', '^': 'asciicircum',
    _: 'underscore', '`': 'grave', '{': 'braceleft', '|': 'bar', '}': 'braceright',
    '~': 'asciitilde', '–': 'endash', '—': 'emdash', '•': 'bullet', '…': 'ellipsis',
    '’': 'quoteright', '‘': 'quoteleft', '“': 'quotedblleft', '”': 'quotedblright',
    '„': 'quotedblbase', '€': 'Euro', '©': 'copyright', '®': 'registered', '°': 'degree',
    ó: 'oacute', Ó: 'Oacute',
  }).map(([ch, name]) => [ch.codePointAt(0), name]),
);

// ---------------------------------------------------------------- usuwanie

export function decodeStream(stream) {
  if (stream instanceof PDFRawStream) return decodePDFRawStream(stream).decode();
  return stream.getUnencodedContents?.() ?? stream.getContents();
}

function pageBytes(page) {
  const contents = page.node.Contents();
  if (!contents) return new Uint8Array();
  const streams = contents instanceof PDFArray
    ? Array.from({ length: contents.size() }, (_, i) => contents.lookup(i, PDFStream))
    : [contents];
  const parts = streams.map(decodeStream);
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length + 1, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
    out[at++] = 10;
  }
  return out;
}

const fmt = (n) => String(+n.toFixed(4));
const toHex = (bytes) => `<${Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('')}>`;

/**
 * Usuwa glify, dla których hit(x, y) (współrzędne użytkownika PDF) zwraca indeks >= 0.
 * stats[i] = { removed, hidden } — hidden: glify niewidoczne (np. warstwa OCR na skanie).
 */
function processStream(bytes, resources, ctm, hit, stats, context, depth) {
  const edits = [];
  const newForms = [];
  const fonts = new Map();
  let gs = { ctm, font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, mode: 0 };
  const stack = [];
  let tm = IDENTITY;
  let tlm = IDENTITY;

  const getFont = (name) => {
    if (!fonts.has(name)) {
      const dict = resources?.lookupMaybe(N('Font'), PDFDict)?.lookupMaybe(N(name), PDFDict);
      fonts.set(name, dict ? readFont(dict) : null);
    }
    return fonts.get(name);
  };
  const moveLine = (x, y) => {
    tlm = multiply([1, 0, 0, 1, x, y], tlm);
    tm = tlm;
  };

  /** Przechodzi po glifach; zwraca nową tablicę TJ albo null, gdy nic nie usunięto. */
  const show = (items) => {
    const { font, size, tc, tw, th, rise, mode } = gs;
    if (!font || !size) return null;
    const out = [];
    let removed = false;
    for (const item of items) {
      if (typeof item === 'number') {
        tm = multiply([1, 0, 0, 1, (-item / 1000) * size * th, 0], tm);
        out.push(fmt(item));
        continue;
      }
      if (!(item instanceof Uint8Array)) continue;
      let keep = [];
      for (let i = 0; i + font.bytes <= item.length; i += font.bytes) {
        const code = font.bytes === 2 ? (item[i] << 8) | item[i + 1] : item[i];
        const w = font.width(code);
        const extra = tc + (font.bytes === 1 && code === 32 ? tw : 0);
        const toUser = multiply(tm, gs.ctm);
        const region = hit(...apply(toUser, (w * size * th) / 2, rise + size * 0.25));
        if (region >= 0) {
          removed = true;
          stats[region].removed++;
          if (mode === 3) stats[region].hidden++;
          if (keep.length) out.push(toHex(keep));
          keep = [];
          out.push(fmt(-1000 * (w + extra / size)));
        } else {
          for (let k = 0; k < font.bytes; k++) keep.push(item[i + k]);
        }
        tm = multiply([1, 0, 0, 1, (w * size + extra) * th, 0], tm);
      }
      if (keep.length) out.push(toHex(keep));
    }
    return removed ? `[${out.join(' ')}] TJ` : null;
  };

  for (const { op, args: a, start, end } of parseOps(bytes)) {
    const replace = (text) => text !== null && edits.push({ start, end, text });
    switch (op) {
      case 'q': stack.push({ ...gs }); break;
      case 'Q': if (stack.length) gs = stack.pop(); break;
      case 'cm': gs.ctm = multiply(a, gs.ctm); break;
      case 'BT': tm = tlm = IDENTITY; break;
      case 'Tf': gs.font = getFont(a[0]?.name); gs.size = a[1]; break;
      case 'Tc': gs.tc = a[0]; break;
      case 'Tw': gs.tw = a[0]; break;
      case 'Tz': gs.th = a[0] / 100; break;
      case 'TL': gs.tl = a[0]; break;
      case 'Ts': gs.rise = a[0]; break;
      case 'Tr': gs.mode = a[0]; break;
      case 'Td': moveLine(a[0], a[1]); break;
      case 'TD': gs.tl = -a[1]; moveLine(a[0], a[1]); break;
      case 'Tm': tm = tlm = a.slice(0, 6); break;
      case 'T*': moveLine(0, -gs.tl); break;
      case 'Tj': replace(show(a)); break;
      case 'TJ': replace(show(a[0] ?? [])); break;
      case "'": {
        moveLine(0, -gs.tl);
        const t = show(a);
        replace(t && `T* ${t}`);
        break;
      }
      case '"': {
        gs.tw = a[0];
        gs.tc = a[1];
        moveLine(0, -gs.tl);
        const t = show([a[2]]);
        replace(t && `${fmt(a[0])} Tw ${fmt(a[1])} Tc T* ${t}`);
        break;
      }
      case 'Do': {
        const form = resources?.lookupMaybe(N('XObject'), PDFDict)?.lookup(N(a[0]?.name ?? ''));
        if (!(form instanceof PDFStream) || form.dict.lookup(N('Subtype')) !== N('Form')) break;
        if (depth > 8) break;
        const m = form.dict.lookupMaybe(N('Matrix'), PDFArray)?.asArray().map((x) => num(x)) ?? IDENTITY;
        const res = form.dict.lookupMaybe(N('Resources'), PDFDict) ?? resources;
        const sub = processStream(
          decodeStream(form), res, multiply(m, gs.ctm), hit, stats, context, depth + 1,
        );
        if (!sub) break;
        // Formularz może być współdzielony z innymi stronami — podmieniamy kopię.
        const ref = context.nextRef();
        const name = `Ed${ref.objectNumber}`;
        const copy = context.flateStream(sub.bytes);
        for (const [k, v] of form.dict.entries()) {
          if (!['Filter', 'DecodeParms', 'Length'].includes(k.decodeText())) copy.dict.set(k, v);
        }
        copy.dict.set(N('Resources'), sub.resources ?? context.obj({}));
        context.assign(ref, copy);
        newForms.push([name, ref]);
        replace(`/${name} Do`);
        break;
      }
      default:
    }
  }
  if (!edits.length) return null;

  const enc = new TextEncoder();
  const parts = [];
  let at = 0;
  for (const e of edits) {
    parts.push(bytes.subarray(at, e.start), enc.encode(` ${e.text} `));
    at = e.end;
  }
  parts.push(bytes.subarray(at));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }

  let newResources = resources;
  if (newForms.length) {
    newResources = resources.clone(context);
    const xobjects = resources.lookup(N('XObject'), PDFDict).clone(context);
    for (const [name, ref] of newForms) xobjects.set(N(name), ref);
    newResources.set(N('XObject'), xobjects);
  }
  return { bytes: out, resources: newResources };
}

/**
 * Usuwa ze strony tekst leżący w podanych prostokątach.
 * @param rects prostokąty {x, y, w, h} w układzie ekranu (y w dół)
 * @param toDisplay macierz: współrzędne użytkownika PDF -> układ ekranu
 * @returns dla każdego prostokąta { removed, hidden }
 */
export function eraseText(page, rects, toDisplay) {
  const stats = rects.map(() => ({ removed: 0, hidden: 0 }));
  if (!rects.length) return stats;
  const hit = (ux, uy) => {
    const [x, y] = apply(toDisplay, ux, uy);
    return rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  };
  const { context } = page.doc;
  const result = processStream(
    pageBytes(page), page.node.Resources(), IDENTITY, hit, stats, context, 0,
  );
  if (result) {
    page.node.set(N('Contents'), context.register(context.flateStream(result.bytes)));
    if (result.resources) page.node.set(N('Resources'), result.resources);
  }
  return stats;
}
