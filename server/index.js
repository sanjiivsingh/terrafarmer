import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parse } from '@cdktf/hcl2json';
import { loadDirectorySchema, parseTypeExpr, createEmptyValue } from './hclSchema.js';
import { serializeTfvars } from './hclSerializer.js';
import { getDependencyTier, getFieldHint } from './hints.js';
import {
  BACKEND_TEMPLATES,
  PROVIDER_PRESETS,
  loadInfraBlocks,
  serializeBackendHcl,
  serializeProvidersHcl,
} from './hclInfraBlocks.js';
import { estimateTfvarsCost } from './finops.js';
import v2Router from './routes/v2.js';
import authRouter from './routes/auth.js';

const execFileAsync = promisify(execFile);
const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});
app.use(express.json({ limit: '5mb' }));

// In-memory registry of scanned sources (sourceId -> { rootPath, mode, repoUrl })
const sources = new Map();

function attachHintsToTypeNode(typeNode) {
  if (!typeNode) return typeNode;
  if (typeNode.kind === 'object') {
    return {
      ...typeNode,
      fields: typeNode.fields.map((f) => ({
        ...f,
        ...getFieldHint(f.name),
        typeNode: attachHintsToTypeNode(f.typeNode),
      })),
    };
  }
  if (typeNode.kind === 'map' || typeNode.kind === 'list') {
    return {
      ...typeNode,
      elem: attachHintsToTypeNode(typeNode.elem),
    };
  }
  return typeNode;
}

/**
 * Recursively find all directories containing *.tf files with variable blocks.
 */
async function discoverTerraformRoots(rootDir, currentDir = rootDir, results = []) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  const tfFiles = entries.filter((e) => e.isFile() && e.name.endsWith('.tf'));

  if (tfFiles.length > 0) {
    let variableCount = 0;
    for (const f of tfFiles) {
      try {
        const content = await fs.readFile(path.join(currentDir, f.name), 'utf8');
        const parsed = await parse(f.name, content);
        if (parsed?.variable && typeof parsed.variable === 'object') {
          variableCount += Object.keys(parsed.variable).length;
        }
      } catch {
        // Ignore unparseable files
      }
    }

    if (variableCount > 0) {
      const relPath = path.relative(rootDir, currentDir) || '.';
      const hasTfvars = entries.some(
        (e) => e.isFile() && (e.name === 'terraform.tfvars' || e.name.endsWith('.tfvars'))
      );
      const tfvarsFile =
        entries.find((e) => e.isFile() && e.name === 'terraform.tfvars')?.name ||
        entries.find((e) => e.isFile() && e.name.endsWith('.tfvars'))?.name ||
        null;

      results.push({
        relPath,
        absPath: currentDir,
        variableCount,
        hasTfvars,
        tfvarsFile,
      });
    }
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (
      entry.name === '.git' ||
      entry.name === '.terraform' ||
      entry.name === 'node_modules'
    ) {
      continue;
    }
    await discoverTerraformRoots(rootDir, path.join(currentDir, entry.name), results);
  }

  return results;
}

/**
 * GET /api/system/pick-folder
 * Opens native OS folder picker (macOS Finder) and returns selected absolute path.
 */
app.get('/api/system/pick-folder', async (_req, res) => {
  try {
    if (process.platform === 'darwin') {
      const { stdout } = await execFileAsync('osascript', [
        '-e',
        'POSIX path of (choose folder with prompt "Select Terraform Project Folder")',
      ]);
      const selected = stdout.trim().replace(/\/+$/, '') || '/';
      return res.json({ path: selected });
    }
    return res.status(400).json({ error: 'Native folder picker is supported on macOS; please paste the folder path.' });
  } catch (err) {
    // User cancelled dialog (-128)
    if (String(err?.message || '').includes('-128') || String(err?.stderr || '').includes('-128')) {
      return res.json({ cancelled: true, path: null });
    }
    return res.status(500).json({ error: err.message || 'Failed to open folder picker' });
  }
});

/**
 * POST /api/source/scan
 * Body: { mode: 'local' | 'github', pathOrUrl: string, branch?: string }
 */
app.post('/api/source/scan', async (req, res) => {
  try {
    const { mode, pathOrUrl, branch } = req.body || {};
    if (!pathOrUrl || typeof pathOrUrl !== 'string') {
      return res.status(400).json({ error: 'pathOrUrl is required' });
    }

    let rootPath;
    const trimmed = pathOrUrl.trim();

    if (mode === 'github' || /^https?:\/\/|^git@/i.test(trimmed)) {
      const repoHash = crypto.createHash('sha1').update(`${trimmed}@${branch || 'default'}`).digest('hex').slice(0, 12);
      const cloneDir = path.join(os.tmpdir(), 'tfvars-studio-repos', repoHash);
      await fs.rm(cloneDir, { recursive: true, force: true });
      await fs.mkdir(path.dirname(cloneDir), { recursive: true });

      const args = ['clone', '--depth', '1'];
      if (branch && branch.trim()) {
        args.push('--branch', branch.trim());
      }
      args.push(trimmed, cloneDir);

      try {
        await execFileAsync('git', args, { timeout: 60000 });
      } catch (cloneErr) {
        if (String(cloneErr?.message || '').includes('Could not resolve host')) {
          await new Promise((r) => setTimeout(r, 800));
          await fs.rm(cloneDir, { recursive: true, force: true });
          await execFileAsync('git', args, { timeout: 60000 });
        } else {
          throw cloneErr;
        }
      }
      rootPath = cloneDir;
    } else {
      let resolved = path.resolve(trimmed);
      let exists = false;
      try {
        const stat = await fs.stat(resolved);
        exists = stat.isDirectory();
      } catch {
        exists = false;
      }

      // Translate host Mac path to container /workspace mount when running in Docker
      if (!exists && trimmed.startsWith('/Users/sanjeevsingh/DevOps/Terraform')) {
        const relFromHost = trimmed.slice('/Users/sanjeevsingh/DevOps/Terraform'.length).replace(/^\/+/, '');
        const mapped = path.resolve('/workspace', relFromHost);
        try {
          const stat = await fs.stat(mapped);
          if (stat.isDirectory()) {
            resolved = mapped;
            exists = true;
          }
        } catch {
          exists = false;
        }
      }

      if (!exists) {
        return res.status(400).json({
          error:
            'Folder not accessible directly on server. If you are on Windows or macOS, click "Browse" to select and scan your local folder.',
        });
      }
      rootPath = resolved;
    }

    const environments = await discoverTerraformRoots(rootPath);
    environments.sort((a, b) => {
      // Prioritize environments/* over modules/*
      const aIsMod = a.relPath.startsWith('modules');
      const bIsMod = b.relPath.startsWith('modules');
      if (aIsMod !== bIsMod) return aIsMod ? 1 : -1;
      return a.relPath.localeCompare(b.relPath);
    });

    const sourceId = crypto.randomUUID();
    sources.set(sourceId, {
      rootPath,
      mode: mode || (/^https?:\/\/|^git@/i.test(trimmed) ? 'github' : 'local'),
      pathOrUrl: trimmed,
    });

    res.json({
      sourceId,
      rootPath,
      environments,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to scan repository' });
  }
});

/**
 * POST /api/source/upload-scan
 * Cross-platform browser folder scan: accepts { folderName, files: [{ relativePath, content }] }
 * Works from any OS (Windows, macOS, Linux) even when TerrAPS runs inside Docker.
 */
app.post('/api/source/upload-scan', async (req, res) => {
  try {
    const { folderName, files } = req.body || {};
    if (!Array.isArray(files) || files.length === 0) {
      return res.status(400).json({ error: 'No Terraform files found in selected folder' });
    }

    const sessionHash = crypto.randomUUID().slice(0, 12);
    const rootPath = path.join(os.tmpdir(), 'terraps-uploads', sessionHash);
    await fs.mkdir(rootPath, { recursive: true });

    for (const file of files) {
      if (!file?.relativePath || typeof file.content !== 'string') continue;
      // Only persist safe .tf and .tfvars files
      if (!/\.(tf|tfvars)$/i.test(file.relativePath)) continue;
      const safeRel = file.relativePath.replace(/^(\.\.(\/|\\|$))+/, '');
      const dest = path.resolve(rootPath, safeRel);
      if (!dest.startsWith(rootPath)) continue;
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, file.content, 'utf8');
    }

    const environments = await discoverTerraformRoots(rootPath);
    environments.sort((a, b) => {
      const aIsMod = a.relPath.startsWith('modules');
      const bIsMod = b.relPath.startsWith('modules');
      if (aIsMod !== bIsMod) return aIsMod ? 1 : -1;
      return a.relPath.localeCompare(b.relPath);
    });

    const sourceId = crypto.randomUUID();
    sources.set(sourceId, {
      rootPath,
      mode: 'browser',
      pathOrUrl: folderName || 'local-folder',
    });

    res.json({
      sourceId,
      rootPath,
      environments,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to scan uploaded folder' });
  }
});

/**
 * GET /api/env/schema?sourceId=...&relPath=...
 */
app.get('/api/env/schema', async (req, res) => {
  try {
    const { sourceId, relPath } = req.query;
    const src = sources.get(sourceId);
    if (!src) {
      return res.status(404).json({ error: 'Source session not found. Please scan again.' });
    }

    const targetDir = path.resolve(src.rootPath, String(relPath || '.'));
    if (!targetDir.startsWith(src.rootPath)) {
      return res.status(400).json({ error: 'Invalid relative path' });
    }

    const schemaData = await loadDirectorySchema(targetDir);
    const enrichedVars = schemaData.variables
      .map((v) => ({
        ...v,
        ...getFieldHint(v.name),
        ...getDependencyTier(v.name),
        typeNode: attachHintsToTypeNode(v.typeNode),
      }))
      .sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));

    const infraBlocks = await loadInfraBlocks(targetDir);

    res.json({
      targetDir,
      relPath: String(relPath || '.'),
      sourceMode: src.mode,
      hasTfvars: schemaData.hasTfvars,
      tfvarsFile: schemaData.tfvarsFile,
      suggestedSavePath: path.join(targetDir, schemaData.tfvarsFile || 'terraform.tfvars'),
      variables: enrichedVars,
      initialValues: schemaData.initialValues,
      infraBlocks,
      backendTemplates: BACKEND_TEMPLATES,
      providerPresets: PROVIDER_PRESETS,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to parse Terraform schema' });
  }
});

/**
 * POST /api/schema/parse-type
 * Allows the user to override any variable's schema in the UI using any HCL type expression.
 */
app.post('/api/schema/parse-type', (req, res) => {
  try {
    const { typeExpr, currentValue } = req.body || {};
    if (!typeExpr || typeof typeExpr !== 'string') {
      return res.status(400).json({ error: 'typeExpr is required' });
    }
    const parsedNode = parseTypeExpr(typeExpr);
    const typeNode = attachHintsToTypeNode(parsedNode);
    const emptyVal = createEmptyValue(typeNode);
    // Preserve compatible existing values where possible
    let nextValue = emptyVal;
    if (typeNode.kind === 'primitive' && typeof currentValue !== 'object') {
      if (typeNode.type === 'bool') nextValue = currentValue === true || currentValue === 'true';
      else if (typeNode.type === 'number') nextValue = Number(currentValue) || 0;
      else nextValue = currentValue == null ? '' : String(currentValue);
    } else if (typeNode.kind === 'list' && Array.isArray(currentValue)) {
      nextValue = currentValue;
    } else if ((typeNode.kind === 'map' || typeNode.kind === 'object') && currentValue && typeof currentValue === 'object' && !Array.isArray(currentValue)) {
      nextValue = currentValue;
    }
    res.json({ typeRaw: typeExpr.trim(), typeNode, nextValue });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to parse type expression' });
  }
});

/**
 * POST /api/hcl/preview-backend
 */
app.post('/api/hcl/preview-backend', (req, res) => {
  try {
    const { backendType, config } = req.body || {};
    const hcl = serializeBackendHcl(backendType || 'azurerm', config || {});
    res.json({ hcl });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to serialize backend HCL' });
  }
});

/**
 * POST /api/schema/parse-type
 * Allows the user to override any variable's schema in the UI using any HCL type expression.
 */
app.post('/api/schema/parse-type', (req, res) => {
  try {
    const { typeExpr, currentValue } = req.body || {};
    if (!typeExpr || typeof typeExpr !== 'string') {
      return res.status(400).json({ error: 'typeExpr is required' });
    }
    const parsedNode = parseTypeExpr(typeExpr);
    const typeNode = attachHintsToTypeNode(parsedNode);
    const emptyVal = createEmptyValue(typeNode);
    // Preserve compatible existing values where possible
    let nextValue = emptyVal;
    if (typeNode.kind === 'primitive' && typeof currentValue !== 'object') {
      if (typeNode.type === 'bool') nextValue = currentValue === true || currentValue === 'true';
      else if (typeNode.type === 'number') nextValue = Number(currentValue) || 0;
      else nextValue = currentValue == null ? '' : String(currentValue);
    } else if (typeNode.kind === 'list' && Array.isArray(currentValue)) {
      nextValue = currentValue;
    } else if ((typeNode.kind === 'map' || typeNode.kind === 'object') && currentValue && typeof currentValue === 'object' && !Array.isArray(currentValue)) {
      nextValue = currentValue;
    }
    res.json({ typeRaw: typeExpr.trim(), typeNode, nextValue });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to parse type expression' });
  }
});

/**
 * POST /api/hcl/preview-providers
 */
app.post('/api/hcl/preview-providers', (req, res) => {
  try {
    const { requiredVersion, requiredProviders } = req.body || {};
    const hcl = serializeProvidersHcl(requiredVersion || '', requiredProviders || []);
    res.json({ hcl });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to serialize providers HCL' });
  }
});

/**
 * POST /api/schema/parse-type
 * Allows the user to override any variable's schema in the UI using any HCL type expression.
 */
app.post('/api/schema/parse-type', (req, res) => {
  try {
    const { typeExpr, currentValue } = req.body || {};
    if (!typeExpr || typeof typeExpr !== 'string') {
      return res.status(400).json({ error: 'typeExpr is required' });
    }
    const parsedNode = parseTypeExpr(typeExpr);
    const typeNode = attachHintsToTypeNode(parsedNode);
    const emptyVal = createEmptyValue(typeNode);
    // Preserve compatible existing values where possible
    let nextValue = emptyVal;
    if (typeNode.kind === 'primitive' && typeof currentValue !== 'object') {
      if (typeNode.type === 'bool') nextValue = currentValue === true || currentValue === 'true';
      else if (typeNode.type === 'number') nextValue = Number(currentValue) || 0;
      else nextValue = currentValue == null ? '' : String(currentValue);
    } else if (typeNode.kind === 'list' && Array.isArray(currentValue)) {
      nextValue = currentValue;
    } else if ((typeNode.kind === 'map' || typeNode.kind === 'object') && currentValue && typeof currentValue === 'object' && !Array.isArray(currentValue)) {
      nextValue = currentValue;
    }
    res.json({ typeRaw: typeExpr.trim(), typeNode, nextValue });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to parse type expression' });
  }
});

/**
 * POST /api/hcl/preview
 */
app.post('/api/hcl/preview', (req, res) => {
  try {
    const { variables, values } = req.body || {};
    const hcl = serializeTfvars(variables || [], values || {});
    res.json({ hcl });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to serialize HCL' });
  }
});

/**
 * POST /api/finops/estimate
 * Live Azure Retail Prices API cost estimation from current tfvars values.
 */
app.post('/api/finops/estimate', async (req, res) => {
  try {
    const { values } = req.body || {};
    const estimate = await estimateTfvarsCost(values || {});
    res.json(estimate);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to estimate cost' });
  }
});

/**
 * POST /api/tfvars/save
 * Body: { targetPath: string, hcl: string }
 */
app.post('/api/tfvars/save', async (req, res) => {
  try {
    const { targetPath, hcl } = req.body || {};
    if (!targetPath || typeof targetPath !== 'string') {
      return res.status(400).json({ error: 'targetPath is required' });
    }
    const resolved = path.resolve(targetPath.trim());
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    await fs.writeFile(resolved, hcl || '', 'utf8');
    res.json({
      savedPath: resolved,
      bytes: Buffer.byteLength(hcl || '', 'utf8'),
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to write terraform.tfvars' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/v2', v2Router);

// Serve built client in production
const clientDist = path.resolve('client/dist');
app.use(express.static(clientDist));
app.get('*', async (_req, res, next) => {
  try {
    await fs.access(path.join(clientDist, 'index.html'));
    res.sendFile(path.join(clientDist, 'index.html'));
  } catch {
    next();
  }
});

app.listen(PORT, () => {
  console.log(`tfvars-studio API running on http://localhost:${PORT}`);
});
