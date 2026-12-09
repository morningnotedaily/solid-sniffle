// Text utilities: Atlassian Document Format flattening, sentence splitting, tokenisation.

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  let out = '';
  if (node.type === 'text' && typeof node.text === 'string') out += node.text;
  if (node.type === 'hardBreak') out += '\n';
  if (node.type === 'paragraph' || node.type === 'heading') out += '\n';
  if (node.type === 'listItem') out += '\n';
  if (node.content) out += adfToText(node.content);
  if (node.type === 'paragraph' || node.type === 'heading') out += '\n';
  return out;
}

export function toPlainText(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  const text = adfToText(value);
  return text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

const BULLET = /^\s*(?:[-*\u2022\u25aa]|\d+[.)])\s+/;

export function splitSentences(text) {
  const lines = String(text).split(/\n+/);
  const out = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(BULLET, '').trim();
    if (!line) continue;
    // A bullet line is treated as one statement even without punctuation.
    const parts = line.split(/(?<=[.!?\u3002])\s+(?=[A-Z0-9\u00C0-\u024F\uAC00-\uD7A3"])/);
    for (const part of parts) {
      const s = part.trim();
      if (s) out.push(s);
    }
  }
  return out;
}

const STOPWORDS = new Set(
  (
    'the a an and or but if then than that this these those there here we our us you your they their ' +
    'it its is are was were be been being to of in on at for from with without by as not no yes ' +
    'will would should could can may might must have has had do does did doing done so because ' +
    'about into over under again more most less very just also only own same such other some any ' +
    'all each both few many much one two three first last next after before while when where who ' +
    'what why how which i me my he she him her them his hers theirs let lets get got make makes made ' +
    'need needs want wants think thought know knew see seen go going come came take taken put ' +
    'decision decided decide agree agreed agreement team teams okay ok sure thing things now today ' +
    'tomorrow yesterday week sprint release plan planned going per any each plus yet still also ' +
    'keep keeps kept show shows look looks want wants maybe probably really quite rather enough'
  ).split(/\s+/)
);

export function tokenize(text) {
  const cleaned = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\uAC00-\uD7A3]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ');
  const seen = new Set();
  const out = [];
  for (const w of words) {
    if (w.length < 3 || STOPWORDS.has(w)) continue;
    if (seen.has(w)) continue;
    seen.add(w);
    out.push(w);
  }
  return out.slice(0, 14);
}

export function jaccard(a = [], b = []) {
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  let inter = 0;
  for (const t of a) if (setB.has(t)) inter += 1;
  return inter / (a.length + b.length - inter);
}

export function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i += 1) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

export function truncate(s, n = 320) {
  const str = String(s || '');
  return str.length > n ? `${str.slice(0, n - 1)}\u2026` : str;
}
