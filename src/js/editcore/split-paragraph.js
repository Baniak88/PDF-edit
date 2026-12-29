// Columns laid out with tabs or a run of spaces inside a single line.
const COLUMN_GAP = /[ \u00a0]*\t[\t \u00a0]*|[ \u00a0]{3,}[\t \u00a0]*/g;

function sliceRuns(runs, start, end) {
  const out = [];
  let at = 0;
  runs.forEach((run, i) => {
    const text = run.text.slice(Math.max(0, start - at), Math.max(0, end - at));
    if (text) out.push({ ...run, text, sourceIndex: i });
    at += run.text.length;
  });
  return out;
}

/**
 * Cuts a paragraph into its visual lines, and each line into columns.
 * `at` is the segment's first character counted from the start of its line.
 */
export function splitSegments(para) {
  const text = para.runs.map((r) => r.text).join('');
  const segments = [];
  (para.lines || []).forEach((line, i) => {
    const stop = para.lines[i + 1]?.off ?? text.length;
    let end = stop;
    while (end > line.off && /\s/.test(text[end - 1])) end--;
    let start = line.off;
    while (start < end && /\s/.test(text[start])) start++;
    if (start >= end) return;
    const cuts = [];
    let from = start;
    for (const gap of text.slice(start, end).matchAll(COLUMN_GAP)) {
      cuts.push([from, start + gap.index]);
      from = start + gap.index + gap[0].length;
    }
    cuts.push([from, end]);
    cuts.forEach(([a, b]) =>
      segments.push({
        line,
        index: i,
        at: a - line.off,
        runs: sliceRuns(para.runs, a, b),
      })
    );
  });
  return segments;
}

/** Whether the paragraph can be split at all. */
export function canSplit(para) {
  if (!para?.editable || para.rotation || para.vertical || para.invisible)
    return false;
  if (para.runs.some((r) => r.atomic)) return false;
  return splitSegments(para).length > 1;
}
