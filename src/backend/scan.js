import { loadProject, saveProject, emptyProject } from './store';
import { extractDecisions, buildDecisionId } from './extract';
import { computeLedger, stats } from './ledger';
import { toPlainText, jaccard, tokenize, truncate } from './text';
import { searchIssues, getIssueComments } from './jira';

function issueStatus(issue) {
  try {
    return issue.fields.status.name;
  } catch (e) {
    return '';
  }
}

function isDuplicate(decisions, candidate) {
  for (const d of decisions) {
    if (d.id === candidate.id) return true;
    if (d.commentId === candidate.commentId && jaccard(d.tokens, candidate.tokens) > 0.7) return true;
  }
  return false;
}

export function makeDecision({ projectKey, issueKey, sentence, tokens, negation, confidence, commentId, source, author, createdAt }) {
  return {
    id: buildDecisionId(issueKey, commentId || `m${createdAt}`, sentence),
    projectKey,
    issueKey,
    text: truncate(sentence, 400),
    tokens: tokens || tokenize(sentence),
    negation: Boolean(negation),
    confidence,
    source,
    commentId: commentId || null,
    authorId: author && author.accountId ? author.accountId : null,
    authorName: (author && (author.displayName || author.name)) || 'Unknown',
    createdAt,
    confirmations: [],
    manualStatus: null
  };
}

/**
 * Add the decisions found in one comment to a project document.
 * Returns the number of new decisions.
 */
export function ingestComment(project, issueKey, comment, { source = 'comment' } = {}) {
  const text = toPlainText(comment.body);
  const candidates = extractDecisions(text);
  let added = 0;
  for (const c of candidates) {
    const decision = makeDecision({
      projectKey: project.projectKey,
      issueKey,
      sentence: c.sentence,
      tokens: c.tokens,
      negation: c.negation,
      confidence: c.confidence,
      commentId: comment.id,
      source,
      author: comment.author,
      createdAt: comment.created ? Date.parse(comment.created) : Date.now()
    });
    if (isDuplicate(project.decisions, decision)) {
      // Repair rows captured from events that arrived without author details.
      const existing = project.decisions.find((d) => d.id === decision.id);
      if (existing && (!existing.authorName || existing.authorName === 'Unknown') && decision.authorName !== 'Unknown') {
        existing.authorName = decision.authorName;
        existing.authorId = decision.authorId;
      }
      continue;
    }
    project.decisions.push(decision);
    added += 1;
  }
  return added;
}

export async function scanProject(projectKey, { maxIssues = 40, jql } = {}) {
  const project = await loadProject(projectKey);
  const query = jql || `project = "${projectKey}" ORDER BY updated DESC`;
  const issues = await searchIssues(query, maxIssues);
  let added = 0;
  let commentCount = 0;

  for (const issue of issues) {
    const key = issue.key;
    project.issues[key] = {
      summary: (issue.fields && issue.fields.summary) || '',
      status: issueStatus(issue),
      updated: issue.fields && issue.fields.updated ? issue.fields.updated : null
    };
    const comments = await getIssueComments(key);
    commentCount += comments.length;
    for (const comment of comments) {
      added += ingestComment(project, key, comment);
    }
  }

  project.meta = {
    ...project.meta,
    lastScanAt: Date.now(),
    scannedIssues: issues.length,
    scannedComments: commentCount,
    newDecisions: added
  };
  project.decisions = computeLedger(project.decisions);
  await saveProject(project);
  return { added, issues: issues.length, comments: commentCount, total: project.decisions.length };
}

export async function ensureProject(projectKey) {
  const project = await loadProject(projectKey);
  if (!project.decisions.length && !project.meta.lastScanAt) {
    return { project, fresh: true };
  }
  return { project, fresh: false };
}

export function withLedger(project) {
  const decisions = computeLedger(project.decisions);
  return { project: { ...project, decisions }, stats: stats(decisions, project.meta) };
}

export { emptyProject };
