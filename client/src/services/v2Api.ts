import type {
  ArchitectureFinops,
  ArchitecturePattern,
  CatalogComponent,
  CompileResult,
  GitHubDiffPreview,
  GitHubRepoSummary,
  IrDesign,
  TerrapsProject,
  ValidationResult,
} from '../types/v2';

async function jsonFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options?.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchCatalog(): Promise<CatalogComponent[]> {
  const data = await jsonFetch<{ items: CatalogComponent[] }>('/api/v2/catalog');
  return data.items;
}

export async function fetchPatterns(): Promise<ArchitecturePattern[]> {
  const data = await jsonFetch<{ patterns: ArchitecturePattern[] }>('/api/v2/patterns');
  return data.patterns;
}

export async function fetchProjects(): Promise<TerrapsProject[]> {
  const data = await jsonFetch<{ projects: TerrapsProject[] }>('/api/v2/projects');
  return data.projects;
}

export async function createProject(payload: {
  name: string;
  description?: string;
  terraformVersion?: string;
  defaultLocation?: string;
  backendStrategy?: string;
  backendConfig?: Record<string, string>;
  folderStructure?: 'multi-env' | 'flat-root';
  moduleStrategy?: string;
  patternId?: string;
}): Promise<TerrapsProject> {
  const data = await jsonFetch<{ project: TerrapsProject }>('/api/v2/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.project;
}

export async function saveProjectDesign(projectId: string, design: IrDesign): Promise<TerrapsProject> {
  const data = await jsonFetch<{ project: TerrapsProject }>(`/api/v2/projects/${encodeURIComponent(projectId)}/design`, {
    method: 'PUT',
    body: JSON.stringify({ design }),
  });
  return data.project;
}

export async function validateProject(projectId: string, design?: IrDesign): Promise<ValidationResult> {
  const data = await jsonFetch<{ validation: ValidationResult }>(
    `/api/v2/projects/${encodeURIComponent(projectId)}/validate`,
    {
      method: 'POST',
      body: JSON.stringify({ design }),
    }
  );
  return data.validation;
}

export async function compileProject(
  projectId: string,
  design?: IrDesign,
  options?: { includeBackendBootstrap?: boolean }
): Promise<CompileResult> {
  const res = await fetch(`/api/v2/projects/${encodeURIComponent(projectId)}/compile`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ design, options }),
  });
  const data = await res.json();
  if (!res.ok && !data.validation) {
    throw new Error(data.error || 'Compilation failed');
  }
  return data as CompileResult;
}

export async function downloadProjectZip(projectId: string, projectName: string, design?: IrDesign): Promise<void> {
  const res = await fetch(`/api/v2/projects/${encodeURIComponent(projectId)}/download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ design }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'ZIP download failed' }));
    throw new Error(err.error || 'ZIP download failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${projectName.replace(/[^a-zA-Z0-9_-]+/g, '-') || 'terraps-project'}.zip`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function estimateArchitectureFinops(
  projectId: string,
  design?: IrDesign
): Promise<ArchitectureFinops> {
  return jsonFetch<ArchitectureFinops>(`/api/v2/projects/${encodeURIComponent(projectId)}/finops`, {
    method: 'POST',
    body: JSON.stringify({ design }),
  });
}

export async function listGitHubRepos(token: string): Promise<{ login: string; repos: GitHubRepoSummary[] }> {
  return jsonFetch('/api/v2/github/repos', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export async function createGitHubRepo(
  token: string,
  payload: { name: string; description?: string; isPrivate?: boolean }
): Promise<GitHubRepoSummary> {
  const data = await jsonFetch<{ repo: GitHubRepoSummary }>('/api/v2/github/repos/create', {
    method: 'POST',
    body: JSON.stringify({ token, ...payload }),
  });
  return data.repo;
}

export async function previewGitHubPublish(
  projectId: string,
  payload: { token: string; owner: string; repo: string; branch: string; design?: IrDesign }
): Promise<{ diff: GitHubDiffPreview }> {
  return jsonFetch(`/api/v2/projects/${encodeURIComponent(projectId)}/github/preview`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function publishToGitHub(
  projectId: string,
  payload: {
    token: string;
    owner: string;
    repo: string;
    branch: string;
    commitMessage: string;
    confirmed: boolean;
    design?: IrDesign;
  }
): Promise<{ published: { commitSha: string; commitUrl: string; repoUrl: string; filesCommitted: number } }> {
  return jsonFetch(`/api/v2/projects/${encodeURIComponent(projectId)}/github/publish`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
