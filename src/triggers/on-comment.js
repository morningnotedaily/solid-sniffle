import { loadProject, saveProject } from '../backend/store';
import { ingestComment } from '../backend/scan';
import { computeLedger } from '../backend/ledger';
import { getIssueComments } from '../backend/jira';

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
  console.log(
    'Threadline comment event',
    JSON.stringify({ issueKey, hasComment: Boolean(comment), keys: event ? Object.keys(event) : [] })
  );
  if (!issueKey || !comment || !comment.body) {
    return { skipped: true };
  }
  // The product event does not always carry the comment author; look it up when missing.
  if (!comment.author) {
    try {
      const comments = await getIssueComments(issueKey, 50);
      const match = comments.find((c) => String(c.id) === String(comment.id));
      if (match && match.author) comment.author = match.author;
    } catch (err) {
      console.log('Threadline author lookup failed', String(err && err.message ? err.message : err));
    }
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
