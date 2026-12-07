import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parse } from '@cdktf/hcl2json';
import { migrateIr, validateIrDesign } from '../designer/irSchema.js';
import { buildDependencyGraph } from '../designer/dependencyGraph.js';
import { compileProject } from '../compiler/projectCompiler.js';

const execFileAsync = promisify(execFile);

/**
 * Multi-level Validation Engine for TerrAPS 2.0:
 * 1. IR & Catalog Schema Validation
 * 2. Dependency Graph & Cycle Validation
 * 3. Compiler & HCL2JSON Parse Validation
 * 4. Isolated Workspace `terraform fmt -check` & `terraform validate` (when CLI is available)
 */
export async function validateDesignAndProject(rawDesign, options = {}) {
  const ir = migrateIr(rawDesign);
  const irResult = validateIrDesign(ir);
  const graphResult = buildDependencyGraph(ir);

  const levels = {
    schema: {
      passed: irResult.valid,
      errors: irResult.errors,
      warnings: irResult.warnings,
    },
    graph: {
      passed: graphResult.valid,
      errors: graphResult.errors,
      warnings: graphResult.warnings,
      topologicalOrder: graphResult.topologicalOrder,
    },
    hclParse: {
      passed: false,
      checkedFiles: 0,
      errors: [],
    },
    terraformCli: {
      available: false,
      fmtPassed: null,
      validatePassed: null,
      status: 'skipped',
      details: '',
    },
  };

  if (!irResult.valid || !graphResult.valid) {
    return {
      valid: false,
      levels,
      errors: [...irResult.errors, ...graphResult.errors],
      warnings: [...irResult.warnings, ...graphResult.warnings],
    };
  }

  const compiled = await compileProject({ design: ir });
  if (!compiled.success) {
    return {
      valid: false,
      levels,
      errors: compiled.validation.errors,
      warnings: compiled.validation.warnings,
    };
  }

  // Level 3: Parse every generated .tf file with @cdktf/hcl2json
  const tfEntries = Object.entries(compiled.files).filter(([p]) => p.endsWith('.tf'));
  const hclErrors = [];
  for (const [relPath, content] of tfEntries) {
    try {
      await parse(path.basename(relPath), content);
    } catch (err) {
      hclErrors.push({
        code: 'HCL_PARSE_ERROR',
        file: relPath,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
  levels.hclParse = {
    passed: hclErrors.length === 0,
    checkedFiles: tfEntries.length,
    errors: hclErrors,
  };

  // Level 4: Optional Terraform CLI fmt/validate in isolated temp directory
  if (options.runTerraformCli !== false && hclErrors.length === 0) {
    let tfBinaryAvailable = false;
    try {
      await execFileAsync('terraform', ['version'], { timeout: 4000 });
      tfBinaryAvailable = true;
    } catch {
      tfBinaryAvailable = false;
    }

    if (!tfBinaryAvailable) {
      levels.terraformCli = {
        available: false,
        fmtPassed: null,
        validatePassed: null,
        status: 'unavailable',
        details: 'Terraform CLI is not installed in this runtime; static IR, graph, and HCL parse checks passed.',
      };
    } else {
      const workDir = path.join(os.tmpdir(), `terraps-val-${crypto.randomUUID()}`);
      try {
        await fs.mkdir(workDir, { recursive: true });
        for (const [relPath, content] of Object.entries(compiled.files)) {
          const dest = path.join(workDir, relPath);
          await fs.mkdir(path.dirname(dest), { recursive: true });
          await fs.writeFile(dest, content, 'utf8');
        }

        let fmtPassed = true;
        let fmtMsg = 'terraform fmt -check passed';
        try {
          await execFileAsync('terraform', ['fmt', '-check', '-recursive'], {
            cwd: workDir,
            timeout: 10000,
          });
        } catch (err) {
          fmtPassed = false;
          fmtMsg = err.stderr || err.stdout || err.message;
        }

        // Validate dev environment if present (init -backend=false requires provider plugin download if not cached)
        let validatePassed = null;
        let validateMsg = '';
        const firstEnv = compiled.resolved?.environments?.[0] || 'dev';
        const envDir = path.join(workDir, 'environments', firstEnv);
        if (options.runTerraformInit) {
          try {
            await execFileAsync('terraform', ['init', '-backend=false', '-input=false'], {
              cwd: envDir,
              timeout: 45000,
            });
            await execFileAsync('terraform', ['validate'], {
              cwd: envDir,
              timeout: 15000,
            });
            validatePassed = true;
            validateMsg = `terraform validate passed for environments/${firstEnv}`;
          } catch (err) {
            validatePassed = false;
            validateMsg = err.stderr || err.stdout || err.message;
          }
        } else {
          validateMsg = 'Skipped terraform init/validate (network-free static validation mode).';
        }

        levels.terraformCli = {
          available: true,
          fmtPassed,
          validatePassed,
          status: fmtPassed && validatePassed !== false ? 'passed' : 'warning',
          details: [fmtMsg, validateMsg].filter(Boolean).join(' | '),
        };
      } finally {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  }

  const allErrors = [...irResult.errors, ...graphResult.errors, ...hclErrors];
  return {
    valid: allErrors.length === 0,
    levels,
    errors: allErrors,
    warnings: [...irResult.warnings, ...graphResult.warnings],
  };
}
