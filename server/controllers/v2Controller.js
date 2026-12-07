import { listCatalog, getCatalogItem } from '../catalog/azure/index.js';
import { listPatterns, getPattern } from '../patterns/index.js';
import { createProject, getProject, listProjects, updateProject } from '../store/projectStore.js';
import { compileProject } from '../compiler/projectCompiler.js';
import { packageProjectZip } from '../compiler/projectPackager.js';
import { validateDesignAndProject } from '../validation/validator.js';
import { estimateArchitectureCost } from '../finops/architectureFinops.js';
import {
  createRepository,
  listUserRepos,
  previewPublishDiff,
  publishProjectFiles,
} from '../services/githubPublisher.js';

export function getCatalogHandler(req, res) {
  const { category } = req.query;
  res.json({
    version: '1.0.0',
    provider: 'azurerm',
    items: listCatalog({ category: category ? String(category) : undefined }),
  });
}

export function getCatalogItemHandler(req, res) {
  const item = getCatalogItem(req.params.id);
  if (!item) return res.status(404).json({ error: 'Catalog component not found.' });
  res.json(item);
}

export function getPatternsHandler(_req, res) {
  res.json({ patterns: listPatterns() });
}

export async function listProjectsHandler(_req, res) {
  try {
    const projects = await listProjects();
    res.json({ projects });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function createProjectHandler(req, res) {
  try {
    const { patternId, ...rest } = req.body || {};
    let design = rest.design;
    if (patternId) {
      const pattern = getPattern(patternId);
      if (!pattern) return res.status(400).json({ error: `Unknown pattern "${patternId}".` });
      design = {
        ...(design || {}),
        components: pattern.components,
        relationships: pattern.relationships,
        patternRefs: [pattern.id],
      };
    }
    const created = await createProject({ ...rest, design });
    res.status(201).json({ project: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function getProjectHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function updateProjectHandler(req, res) {
  try {
    const updated = await updateProject(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project: updated });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function getDesignHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    res.json({ design: project.design });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function updateDesignHandler(req, res) {
  try {
    const updated = await updateProject(req.params.id, { design: req.body?.design || req.body });
    if (!updated) return res.status(404).json({ error: 'Project not found.' });
    res.json({ project: updated, design: updated.design });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function validateProjectHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const design = req.body?.design || project.design;
    const validation = await validateDesignAndProject(design, req.body?.options || {});
    await updateProject(project.id, { lastValidation: validation });
    res.json({ validation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function compileProjectHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const design = req.body?.design || project.design;
    const result = await compileProject({
      design,
      selectedEnvironments: req.body?.environments,
      options: req.body?.options || {},
    });
    if (!result.success) {
      return res.status(422).json(result);
    }
    await updateProject(project.id, {
      design: result.ir,
      lastCompiledAt: new Date().toISOString(),
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function getArtifactsHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const result = await compileProject({ design: project.design });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function downloadProjectZipHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const design = req.body?.design || project.design;
    const compiled = await compileProject({
      design,
      selectedEnvironments: req.body?.environments,
      options: req.body?.options || {},
    });
    if (!compiled.success) {
      return res.status(422).json({ error: 'Design validation failed before packaging.', validation: compiled.validation });
    }
    const zipBuffer = await packageProjectZip(project.name, compiled.files);
    const filename = `${project.name.replace(/[^a-zA-Z0-9_-]+/g, '-') || 'terraps-project'}.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(zipBuffer);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function finopsArchitectureHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const design = req.body?.design || project.design;
    const estimate = await estimateArchitectureCost(design);
    res.json(estimate);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

export async function githubReposHandler(req, res) {
  try {
    const token = req.body?.token || req.headers['x-github-token'];
    const data = await listUserRepos(token);
    res.json(data);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function githubCreateRepoHandler(req, res) {
  try {
    const token = req.body?.token || req.headers['x-github-token'];
    const created = await createRepository(token, req.body || {});
    res.status(201).json({ repo: created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function githubPreviewHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const token = req.body?.token || req.headers['x-github-token'];
    const { owner, repo, branch = 'main' } = req.body || {};
    const compiled = await compileProject({ design: req.body?.design || project.design });
    if (!compiled.success) return res.status(422).json(compiled);
    const diff = await previewPublishDiff(token, { owner, repo, branch, filesMap: compiled.files });
    res.json({ diff, validation: compiled.validation });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

export async function githubPublishHandler(req, res) {
  try {
    const project = await getProject(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    const token = req.body?.token || req.headers['x-github-token'];
    const { owner, repo, branch = 'main', commitMessage, confirmed } = req.body || {};
    const compiled = await compileProject({ design: req.body?.design || project.design });
    if (!compiled.success) return res.status(422).json(compiled);
    const result = await publishProjectFiles(token, {
      owner,
      repo,
      branch,
      commitMessage,
      filesMap: compiled.files,
      confirmed: Boolean(confirmed),
    });
    res.json({ published: result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}
