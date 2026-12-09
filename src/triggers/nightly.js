import { loadProject, saveProject, listProjects } from '../backend/store';
import { scanProject } from '../backend/scan';

export async function handler() {
  const projects = await listProjects();
  const results = [];
  for (const projectKey of projects) {
    try {
      const res = await scanProject(projectKey, { maxIssues: 25 });
      results.push({ projectKey, ...res });
    } catch (err) {
      results.push({ projectKey, error: String(err.message || err) });
    }
  }
  console.log('Threadline nightly refresh', JSON.stringify(results));
}
