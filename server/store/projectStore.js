import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { migrateIr } from '../designer/irSchema.js';

const DATA_DIR = process.env.TERRAPS_DATA_DIR || path.resolve('server/.data/projects');

function assertSafeId(id) {
  const clean = String(id || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(clean)) {
    throw new Error('Invalid project id.');
  }
  return clean;
}

async function ensureStoreDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

export async function listProjects() {
  await ensureStoreDir();
  const entries = await fs.readdir(DATA_DIR, { withFileTypes: true });
  const projects = [];
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    try {
      const raw = await fs.readFile(path.join(DATA_DIR, entry.name), 'utf8');
      const parsed = JSON.parse(raw);
      projects.push(parsed);
    } catch {
      // Ignore corrupt project entries
    }
  }
  return projects.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function getProject(id) {
  const safeId = assertSafeId(id);
  const filePath = path.join(DATA_DIR, `${safeId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export async function createProject(payload = {}) {
  await ensureStoreDir();
  const id = assertSafeId(payload.id || `proj-${crypto.randomUUID().slice(0, 8)}`);
  const now = new Date().toISOString();

  const initialDesign = migrateIr({
    ...(payload.design || {}),
    project: {
      id,
      name: payload.name || payload.design?.project?.name || 'azure-platform',
      description: payload.description || payload.design?.project?.description || '',
      provider: 'azurerm',
      terraformVersion: payload.terraformVersion || '>= 1.5.0',
      defaultLocation: payload.defaultLocation || 'centralindia',
      backendStrategy: payload.backendStrategy || 'azurerm',
      moduleStrategy: payload.moduleStrategy || 'reusable',
      folderStructure: payload.folderStructure || 'multi-env',
      backendConfig: payload.backendConfig || {},
    },
  });

  const record = {
    id,
    name: initialDesign.project.name,
    description: initialDesign.project.description,
    provider: 'azurerm',
    terraformVersion: initialDesign.project.terraformVersion,
    defaultLocation: initialDesign.project.defaultLocation,
    backendStrategy: initialDesign.project.backendStrategy,
    moduleStrategy: initialDesign.project.moduleStrategy,
    design: initialDesign,
    lastValidation: null,
    lastCompiledAt: null,
    createdAt: now,
    updatedAt: now,
  };

  await fs.writeFile(path.join(DATA_DIR, `${id}.json`), JSON.stringify(record, null, 2), 'utf8');
  return record;
}

export async function updateProject(id, patch = {}) {
  const existing = await getProject(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextDesign = patch.design ? migrateIr({ ...patch.design, project: { ...existing.design.project, ...(patch.design.project || {}), id: existing.id } }) : existing.design;

  const updated = {
    ...existing,
    ...patch,
    id: existing.id,
    name: patch.name || nextDesign.project.name || existing.name,
    description: patch.description ?? nextDesign.project.description ?? existing.description,
    design: nextDesign,
    updatedAt: now,
  };

  await fs.writeFile(path.join(DATA_DIR, `${existing.id}.json`), JSON.stringify(updated, null, 2), 'utf8');
  return updated;
}
