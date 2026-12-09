import Resolver from '@forge/resolver';
import { loadProject, saveProject, registerProject } from '../backend/store';
import { computeLedger } from '../backend/ledger';
import { makeDecision } from '../backend/scan';
import { extractIssueKeys } from '../backend/extract';
import { addIssueComment } from '../backend/jira';
import { shapeDecision } from '../backend/view';
import { tokenize } from '../backend/text';

const resolver = new Resolver();

resolver.define('getIssueContext', async (req) => {
  const { issueKey, projectKey } = req.payload || {};
  if (!issueKey) return { error: 'No issue in context' };
  const key = projectKey || issueKey.split('-')[0];
  try {
    const project = await loadProject(key);
    await registerProject(key);
    const decisions = computeLedger(project.decisions);
    const onIssue = decisions.filter((d) => d.issueKey === issueKey);
    const mentions = decisions.filter(
      (d) => d.issueKey !== issueKey && extractIssueKeys(d.text).includes(issueKey)
    );
    const related = [...onIssue, ...mentions]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 6)
      .map(shapeDecision);
    return {
      issueKey,
      projectKey: key,
      decisions: related,
      atRisk: related.filter((d) => d.risk && d.risk !== 'none').length,
      total: onIssue.length,
      scanned: Boolean(project.meta && project.meta.lastScanAt),
      issueSummary: (project.issues[issueKey] || {}).summary || ''
    };
  } catch (err) {
    return { error: String(err.message || err) };
  }
});

resolver.define('recordDecision', async (req) => {
  const { issueKey, projectKey, text } = req.payload || {};
  const context = req.context || {};
  const key = projectKey || issueKey.split('-')[0];
  if (!text || text.trim().length < 12) {
    return { error: 'Write at least a sentence describing the decision.' };
  }
  const project = await loadProject(key);
  const decision = makeDecision({
    projectKey: key,
    issueKey,
    sentence: text.trim(),
    tokens: tokenize(text),
    negation: /not|no longer|instead|defer|drop|보류|제외|하지 않/i.test(text),
    confidence: 0.95,
    commentId: null,
    source: 'manual',
    author: { accountId: context.accountId, displayName: 'You' },
    createdAt: Date.now()
  });
  project.decisions.push(decision);
  project.decisions = computeLedger(project.decisions);
  await saveProject(project);
  return {
    ok: true,
    decision: shapeDecision(project.decisions.find((d) => d.id === decision.id))
  };
});

resolver.define('logDecision', async (req) => {
  const { issueKey, text } = req.payload || {};
  if (!issueKey || !text) return { error: 'Missing issue or text' };
  try {
    const comment = await addIssueComment(issueKey, text);
    return { ok: true, commentId: comment.id };
  } catch (err) {
    return { error: String(err.message || err) };
  }
});

export const handler = resolver.getDefinitions();
