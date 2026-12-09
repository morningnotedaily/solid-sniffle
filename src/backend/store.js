import { kvs } from '@forge/kvs';

const PROJECTS_KEY = 'tl:projects';
const projKey = (projectKey) => `tl:proj:${projectKey}`;

export function emptyProject(projectKey) {
  return {
    projectKey,
    decisions: [],
    issues: {},
    meta: { lastScanAt: null, scannedIssues: 0, newDecisions: 0 },
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

export async function loadProject(projectKey) {
  const data = await kvs.get(projKey(projectKey));
  if (!data) return emptyProject(projectKey);
  return {
    ...emptyProject(projectKey),
    ...data,
    decisions: data.decisions || [],
    issues: data.issues || {},
    meta: data.meta || { lastScanAt: null, scannedIssues: 0 }
  };
}

export async function saveProject(project) {
  const next = { ...project, updatedAt: Date.now() };
  await kvs.set(projKey(project.projectKey), next);
  await registerProject(project.projectKey);
  return next;
}

export async function registerProject(projectKey) {
  const list = (await kvs.get(PROJECTS_KEY)) || [];
  if (!list.includes(projectKey)) {
    list.push(projectKey);
    await kvs.set(PROJECTS_KEY, list.slice(-50));
  }
}

export async function listProjects() {
  return (await kvs.get(PROJECTS_KEY)) || [];
}
