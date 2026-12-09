import api, { route } from '@forge/api';

const FIELDS = ['summary', 'status', 'labels', 'updated', 'assignee', 'project', 'issuetype'];

export async function searchIssues(jql, maxResults = 40) {
  const res = await api.asApp().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jql, maxResults, fields: FIELDS })
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`JQL search failed (${res.status}): ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.issues || [];
}

export async function getIssue(issueKey) {
  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,status,labels,updated,assignee,project,issuetype`
  );
  if (!res.ok) return null;
  return res.json();
}

export async function getIssueComments(issueKey, maxResults = 100) {
  const res = await api.asApp().requestJira(
    route`/rest/api/3/issue/${issueKey}/comment?maxResults=${maxResults}&orderBy=created`
  );
  if (!res.ok) {
    return [];
  }
  const data = await res.json();
  return data.comments || [];
}

export async function addIssueComment(issueKey, text) {
  const body = {
    body: {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text }]
        }
      ]
    }
  };
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Comment failed (${res.status}): ${err.slice(0, 160)}`);
  }
  return res.json();
}

export async function getProjectName(projectKey) {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/project/${projectKey}`);
    if (!res.ok) return projectKey;
    const data = await res.json();
    return data.name || projectKey;
  } catch (e) {
    return projectKey;
  }
}
