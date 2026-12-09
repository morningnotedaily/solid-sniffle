// Ledger: derives the lifecycle state of every decision and the risk it carries.

import { jaccard, tokenize } from './text';

export const STALE_DAYS = 30;

// Language that says the speaker is replacing an earlier commitment.
const STRONG_CUE = /\b(revert(?:s|ed|ing)?|revers(?:e|es|ed|ing)|scratch\s+that|on\s+second\s+thought|walk(?:ing)?\s+(?:that|it)\s+back|changed?\s+(?:our|the)\s+mind)\b|번복|철회/i;
const WEAK_CUE = /\b(instead|defer(?:s|red|ring)?|postpon(?:e|ed|ing)|supersed(?:e|es|ed|ing))\b|다시\s*논의|연기/i;
const OVERTURN_CUE = WEAK_CUE;

function intersectionSize(a = [], b = []) {
  const setB = new Set(b);
  let n = 0;
  for (const t of a) if (setB.has(t)) n += 1;
  return n;
}

function fmtDate(ts) {
  try {
    return new Date(ts).toISOString().slice(0, 10);
  } catch (e) {
    return '';
  }
}

/**
 * Recompute status/risk for a list of decisions. Pure: returns a new list.
 * A later decision overtakes an earlier one when it is about the same subject
 * on the same issue, or when its wording closely overlaps across issues.
 */
export function computeLedger(decisions, now = Date.now()) {
  const list = decisions.map((d) => ({
    ...d,
    tokens: tokenize(d.text),
    status: d.manualStatus || 'active',
    supersededBy: null,
    risk: 'none',
    riskReason: null
  }));

  const sorted = [...list].sort((a, b) => a.createdAt - b.createdAt);
  const consumed = new Set();

  for (let j = 0; j < sorted.length; j += 1) {
    const newer = sorted[j];
    if (newer.status !== 'active') continue;
    const strong = STRONG_CUE.test(newer.text);
    const cue = strong || OVERTURN_CUE.test(newer.text);
    let best = null;
    let bestScore = 0;
    for (let i = 0; i < j; i += 1) {
      const older = sorted[i];
      if (older.status !== 'active' || consumed.has(older.id)) continue;
      const sim = jaccard(older.tokens, newer.tokens);
      const shared = intersectionSize(older.tokens, newer.tokens);
      const sameIssue = older.issueKey === newer.issueKey;
      let score = sim;
      if (sameIssue) score += 0.2;
      if (cue && sameIssue && shared >= 2) score += 0.35;
      if (strong && sameIssue && shared >= 1) score += 0.45;
      if (sameIssue && shared < 2 && !cue) score = 0;
      if (score > bestScore) {
        bestScore = score;
        best = { older, sim, shared, sameIssue };
      }
    }
    if (!best) continue;
    const qualifies =
      (best.sameIssue && best.shared >= 2 && (cue || newer.negation)) ||
      (strong && best.sameIssue && best.shared >= 1) ||
      (best.sameIssue && best.sim >= 0.3) ||
      best.sim >= 0.45;
    if (!qualifies) continue;

    const older = best.older;
    consumed.add(older.id);
    older.supersededBy = newer.id;
    if (newer.negation || cue) {
      older.status = 'reversed';
      older.risk = 'reversed';
      older.riskReason = `Overturned by a later decision on ${fmtDate(newer.createdAt)}`;
    } else {
      older.status = 'superseded';
    }
  }

  for (const d of list) {
    if (d.status !== 'active') continue;
    const confirmedAt = d.confirmations && d.confirmations.length
      ? Math.max(...d.confirmations.map((c) => c.at))
      : 0;
    const since = Math.max(d.createdAt, confirmedAt);
    const days = Math.floor((now - since) / 86400000);
    if (days >= STALE_DAYS) {
      d.risk = 'stale';
      d.riskReason = `Not reconfirmed in ${days} days — check it still holds`;
    }
  }

  return list;
}

export function stats(decisions, meta = {}) {
  const byStatus = { active: 0, superseded: 0, reversed: 0 };
  let atRisk = 0;
  for (const d of decisions) {
    if (byStatus[d.status] === undefined) byStatus[d.status] = 0;
    byStatus[d.status] += 1;
    if (d.risk && d.risk !== 'none') atRisk += 1;
  }
  return {
    total: decisions.length,
    ...byStatus,
    atRisk,
    scannedIssues: meta.scannedIssues || 0,
    lastScanAt: meta.lastScanAt || null
  };
}

export function topTopics(decisions, limit = 6) {
  const map = new Map();
  for (const d of decisions) {
    for (const token of (d.tokens || []).slice(0, 6)) {
      const entry = map.get(token) || { token, count: 0, atRisk: 0 };
      entry.count += 1;
      if (d.risk && d.risk !== 'none') entry.atRisk += 1;
      map.set(token, entry);
    }
  }
  return [...map.values()]
    .filter((t) => t.count >= 2)
    .sort((a, b) => b.count - a.count || b.atRisk - a.atRisk)
    .slice(0, limit);
}

export function buildBrief(projectKey, decisions) {
  const active = decisions.filter((d) => d.status === 'active');
  const risky = active.filter((d) => d.risk !== 'none');
  const lines = [];
  lines.push(`## Decision brief — ${projectKey}`);
  lines.push('');
  if (!active.length) {
    lines.push('No active decisions captured yet.');
    return lines.join('\n');
  }
  if (risky.length) {
    lines.push('### Needs reconfirmation');
    for (const d of risky) {
      lines.push(`- **${d.issueKey}** ${d.text} _(${d.riskReason})_`);
    }
    lines.push('');
  }
  lines.push('### Active decisions');
  for (const d of active) {
    lines.push(`- **${d.issueKey}** ${d.text} — ${d.authorName || 'unknown'}, ${fmtDate(d.createdAt)}`);
  }
  return lines.join('\n');
}
