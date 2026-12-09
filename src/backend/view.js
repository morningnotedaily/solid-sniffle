import { computeLedger, stats, topTopics, buildBrief } from './ledger';

export function shapeDecision(d) {
  return {
    id: d.id,
    issueKey: d.issueKey,
    text: d.text,
    status: d.status,
    risk: d.risk,
    riskReason: d.riskReason,
    authorName: d.authorName,
    createdAt: d.createdAt,
    confidence: d.confidence,
    source: d.source,
    supersededBy: d.supersededBy,
    confirmations: (d.confirmations || []).length
  };
}

export function buildOverview(project) {
  const decisions = computeLedger(project.decisions);
  const shaped = decisions
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(shapeDecision);
  return {
    projectKey: project.projectKey,
    projectName: project.name || project.projectKey,
    decisions: shaped,
    stats: stats(decisions, project.meta),
    topics: topTopics(decisions),
    issues: project.issues || {},
    meta: project.meta || {},
    brief: buildBrief(project.projectKey, decisions)
  };
}
