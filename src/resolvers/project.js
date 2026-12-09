import Resolver from '@forge/resolver';
import { loadProject, saveProject, registerProject } from '../backend/store';
import { scanProject } from '../backend/scan';
import { buildOverview } from '../backend/view';
import { getProjectName, addIssueComment } from '../backend/jira';
import { computeLedger } from '../backend/ledger';

const resolver = new Resolver();

async function overviewFor(projectKey) {
  const project = await loadProject(projectKey);
  if (!project.name) {
    project.name = await getProjectName(projectKey).catch(() => projectKey);
  }
  return buildOverview(project);
}

resolver.define('getOverview', async (req) => {
  const { projectKey } = req.payload || {};
  if (!projectKey) return { error: 'No project in context' };
  try {
    await registerProject(projectKey);
    return await overviewFor(projectKey);
  } catch (err) {
    return { error: String(err.message || err) };
  }
});

resolver.define('scan', async (req) => {
  const { projectKey, maxIssues } = req.payload || {};
  if (!projectKey) return { error: 'No project in context' };
  try {
    const result = await scanProject(projectKey, { maxIssues: maxIssues || 40 });
    const overview = await overviewFor(projectKey);
    return { ...overview, scanResult: result };
  } catch (err) {
    return { error: String(err.message || err) };
  }
});

resolver.define('setStatus', async (req) => {
  const { projectKey, id, status } = req.payload || {};
  const project = await loadProject(projectKey);
  const target = project.decisions.find((d) => d.id === id);
  if (!target) return { error: 'Decision not found' };
  target.manualStatus = status || null;
  target.confirmations = target.confirmations || [];
  project.decisions = computeLedger(project.decisions);
  await saveProject(project);
  return overviewFor(projectKey);
});

resolver.define('confirm', async (req) => {
  const { projectKey, id } = req.payload || {};
  const context = req.context || {};
  const project = await loadProject(projectKey);
  const target = project.decisions.find((d) => d.id === id);
  if (!target) return { error: 'Decision not found' };
  target.confirmations = target.confirmations || [];
  target.confirmations.push({ at: Date.now(), by: context.accountId || 'unknown' });
  project.decisions = computeLedger(project.decisions);
  await saveProject(project);
  return overviewFor(projectKey);
});

resolver.define('getDetail', async (req) => {
  const { projectKey, id } = req.payload || {};
  const project = await loadProject(projectKey);
  const decisions = computeLedger(project.decisions);
  const target = decisions.find((d) => d.id === id);
  if (!target) return { error: 'Decision not found' };
  const related = decisions
    .filter((d) => {
      if (d.id === id) return false;
      if (d.issueKey === target.issueKey) return true;
      return computeOverlap(d.tokens, target.tokens) > 0.12;
    })
    .slice(0, 6)
    .map((d) => ({
      id: d.id,
      issueKey: d.issueKey,
      text: d.text,
      status: d.status,
      createdAt: d.createdAt,
      authorName: d.authorName
    }));
  return {
    decision: {
      ...target,
      confirmations: (target.confirmations || []).length,
      issueSummary: (project.issues[target.issueKey] || {}).summary || ''
    },
    related
  };
});

function computeOverlap(a, b) {
  const setB = new Set(b);
  let inter = 0;
  for (const t of a) if (setB.has(t)) inter += 1;
  return a.length + b.length - inter === 0 ? 0 : inter / (a.length + b.length - inter);
}

resolver.define('logToIssue', async (req) => {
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
