import { loadProject, saveProject } from '../backend/store';
import { ingestComment } from '../backend/scan';
import { computeLedger } from '../backend/ledger';

/**
 * Fires on every Jira comment created (avi:jira:created:comment).
 * Captures a decision the moment it is written, before anyone re-reads the thread.
 */
export async function handler(event) {
  const issueKey =
    (event && event.issue && event.issue.key) ||
    (event && event.comment && event.comment.issueKey) ||
    (event && event.issueKey) ||
    null;
  const comment = (event && event.comment) || null;
  if (!issueKey || !comment || !comment.body) {
    return { skipped: true };
  }
  const projectKey = String(issueKey).split('-')[0];
  const project = await loadProject(projectKey);
  const added = ingestComment(project, issueKey, comment);
  if (!added) return { added: 0 };
  project.decisions = computeLedger(project.decisions);
  project.meta = { ...project.meta, lastEventAt: Date.now() };
  await saveProject(project);
  return { added, projectKey };
}
