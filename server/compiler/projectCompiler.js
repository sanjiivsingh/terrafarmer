import { migrateIr, validateIrDesign } from '../designer/irSchema.js';
import { buildDependencyGraph } from '../designer/dependencyGraph.js';
import { resolveModules } from '../designer/moduleResolver.js';
import { generateModuleFiles } from './moduleGenerator.js';
import { generateEnvironmentFiles } from './environmentGenerator.js';
import { generateProjectDocs } from './readmeGenerator.js';

/**
 * Pure, deterministic Terraform Project Compiler (independent of Express & React).
 */
export async function compileProject({
  design,
  catalogVersion = '1.0.0',
  selectedEnvironments = null,
  options = {},
}) {
  const ir = migrateIr(design);
  const irValidation = validateIrDesign(ir);
  const graph = buildDependencyGraph(ir);

  if (!irValidation.valid || !graph.valid) {
    return {
      success: false,
      catalogVersion,
      ir,
      validation: {
        valid: false,
        errors: [...irValidation.errors, ...graph.errors],
        warnings: [...irValidation.warnings, ...graph.warnings],
      },
      files: {},
      fileList: [],
    };
  }

  const resolved = resolveModules(ir, graph);
  const files = {};

  // 1. Generate reusable modules
  for (const moduleId of resolved.usedModuleIds) {
    Object.assign(files, generateModuleFiles(moduleId, ir.project.terraformVersion));
  }

  // 2. Generate environment root modules (multi-env or flat-root)
  const isFlatRoot = ir.project.folderStructure === 'flat-root';
  const enabledEnvs = Object.entries(ir.environments || {})
    .filter(([envName, cfg]) => {
      if (Array.isArray(selectedEnvironments) && selectedEnvironments.length > 0) {
        return selectedEnvironments.includes(envName);
      }
      return cfg.enabled !== false;
    })
    .map(([envName]) => envName);

  const environments = enabledEnvs.length > 0 ? enabledEnvs : ['dev'];
  if (isFlatRoot) {
    Object.assign(files, generateEnvironmentFiles({ ir, resolved, envName: environments[0], flatRoot: true }));
  } else {
    for (const envName of environments) {
      Object.assign(files, generateEnvironmentFiles({ ir, resolved, envName, flatRoot: false }));
    }
  }

  // 3. Optional backend bootstrap Terraform deliverable (never auto-executed)
  if (options.includeBackendBootstrap) {
    const rg = ir.project.backendConfig?.resource_group_name || 'rg-terraform-state';
    const sa = ir.project.backendConfig?.storage_account_name || 'stterraformstate';
    const container = ir.project.backendConfig?.container_name || 'tfstate';
    files['bootstrap/state-backend/main.tf'] = `# Optional one-time Terraform state backend bootstrap
terraform {
  required_version = "${ir.project.terraformVersion}"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }
}

provider "azurerm" {
  features {}
}

resource "azurerm_resource_group" "tfstate" {
  name     = "${rg}"
  location = "${ir.project.defaultLocation}"
}

resource "azurerm_storage_account" "tfstate" {
  name                     = "${sa}"
  resource_group_name      = azurerm_resource_group.tfstate.name
  location                 = azurerm_resource_group.tfstate.location
  account_tier             = "Standard"
  account_replication_type = "GRS"
  min_tls_version          = "TLS1_2"
}

resource "azurerm_storage_container" "tfstate" {
  name                  = "${container}"
  storage_account_id    = azurerm_storage_account.tfstate.id
  container_access_type = "private"
}
`;
  }

  // 4. Generate documentation & .gitignore
  Object.assign(files, generateProjectDocs({ ir, resolved, environments }));

  // Sort keys deterministically
  const sortedFiles = {};
  for (const key of Object.keys(files).sort((a, b) => a.localeCompare(b))) {
    sortedFiles[key] = files[key];
  }

  return {
    success: true,
    catalogVersion,
    ir,
    resolved: {
      usedModuleIds: resolved.usedModuleIds,
      moduleCount: resolved.moduleInstances.length,
      environments,
    },
    validation: {
      valid: true,
      errors: [],
      warnings: [...irValidation.warnings, ...graph.warnings],
    },
    files: sortedFiles,
    fileList: Object.keys(sortedFiles),
  };
}
