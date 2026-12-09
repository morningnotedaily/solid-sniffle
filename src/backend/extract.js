// Decision extraction: finds statements in comments that commit the team to something.
// Deliberately deterministic (no external model calls) so results are explainable and cheap.

import { splitSentences, tokenize, hash, truncate, jaccard } from './text';

const STRONG = [
  /\bwe\s+(have\s+)?decided\b/i,
  /\bdecision\s*(:|\bis\b|\bwas\b)/i,
  /\bwe(?:'ve|\s+have)?\s+agreed\b/i,
  /\bagreed\s+to\b/i,
  /\bfinal\s+(call|answer|decision)\b/i,
  /\b(?:we'll|we\s+will|we\s+are\s+going|let's|lets)\s+go\s+with\b/i,
  /\blocked\s+in\b/i,
  /\bsigned?\s+off\s+on\b/i,
  /\bwe(?:'re|\s+are)\s+(dropping|deferring|cutting|keeping|shipping)\b/i,
  /\bout\s+of\s+scope\b/i,
  /\b(?:will|won't|will\s+not)\s+(?:not\s+)?ship\b/i,
  /\b(?:decision|agreement)\s+(?:record|log)\b/i,
  /결정(?:했|됨|함|사항|입니다|했다|하였다)/,
  /확정(?:했|됨|함|입니다)/,
  /(?:하기|하지\s*않기|제외하기|보류하기|진행하기|적용하기|출시하기)로\s*(?:했|함|정했|결정|합의)/,
  /(?:로|으로)\s*확정/,
  /합의(?:했|됨|함|사항)/
];

const NEGATION = /\b(not|no\s+longer|never|instead|revert|reverse|drop(?:ped|ping)?|defer(?:red|ring)?|cut|kill(?:ed)?|scrap(?:ped)?|cancel(?:led|ed)?|out\s+of\s+scope|on\s+hold|hold\s+off)\b|취소|철회|보류|제외|하지\s*않기|안\s*하기/i;

const RATIONALE = /\b(because|since|so\s+that|the\s+reason|rationale|trade-?off|risk|cost)\b|이유|때문|근거/i;

const OWNER = /\b(owner|assign(?:ed)?\s+to|owned\s+by|@[a-z0-9._-]+)\b|담당/i;

const ISSUE_KEY = /\b([A-Z][A-Z0-9]{1,9}-\d{1,6})\b/g;

const QUESTION = /\?\s*$/;

export function matchConfidence(sentence) {
  let score = 0;
  let matched = 0;
  for (const re of STRONG) {
    if (re.test(sentence)) {
      matched += 1;
      score += 0.58;
      break;
    }
  }
  if (!matched) return 0;
  if (NEGATION.test(sentence)) score += 0.08;
  if (RATIONALE.test(sentence)) score += 0.06;
  if (OWNER.test(sentence)) score += 0.05;
  if (extractIssueKeys(sentence).length) score += 0.06;
  const len = sentence.length;
  if (len >= 40 && len <= 320) score += 0.08;
  if (len > 420) score -= 0.12;
  if (len < 25) score -= 0.2;
  return Math.max(0, Math.min(0.97, Number(score.toFixed(2))));
}

export function extractIssueKeys(text) {
  const found = new Set();
  const str = String(text || '');
  let m;
  const re = new RegExp(ISSUE_KEY.source, 'g');
  while ((m = re.exec(str)) !== null) found.add(m[1]);
  return [...found];
}

export function isNegation(text) {
  return NEGATION.test(String(text || ''));
}

/**
 * Extract decision candidates from one comment body.
 * Returns at most `limit` candidates, highest confidence first.
 */
export function extractDecisions(text, { limit = 2, minConfidence = 0.6 } = {}) {
  const plain = String(text || '').trim();
  if (!plain) return [];
  const sentences = splitSentences(plain);
  const candidates = [];
  for (const sentence of sentences) {
    if (sentence.length < 20) continue;
    if (QUESTION.test(sentence)) continue;
    const confidence = matchConfidence(sentence);
    if (confidence < minConfidence) continue;
    candidates.push({
      sentence: truncate(sentence, 400),
      confidence,
      negation: isNegation(sentence),
      tokens: tokenize(sentence),
      issueKeys: extractIssueKeys(sentence)
    });
  }
  candidates.sort((a, b) => b.confidence - a.confidence);
  const accepted = [];
  for (const c of candidates) {
    if (accepted.some((a) => jaccard(a.tokens, c.tokens) > 0.35)) continue;
    accepted.push(c);
    if (accepted.length >= limit) break;
  }
  return accepted;
}

export function buildDecisionId(issueKey, commentId, sentence) {
  return `d_${hash(`${issueKey}|${commentId}|${sentence}`)}`;
}
