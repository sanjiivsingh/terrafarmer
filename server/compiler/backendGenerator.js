/**
 * Deterministic backend.tf generator for TerrAPS 2.0 environments.
 * Supports local, azurerm, s3, gcs, and remote using user-provided inputs.
 * Never embeds storage account keys, SAS tokens, or client secrets.
 */
export function generateBackendTf({ strategy = 'azurerm', envName = 'dev', backendConfig = {}, flatRoot = false }) {
  const cfg = backendConfig || {};

  if (strategy === 'local') {
    const rawPath = cfg.path ? String(cfg.path).trim() : '';
    const statePath = rawPath
      ? flatRoot
        ? rawPath
        : rawPath.includes('{env}')
        ? rawPath.replace(/\{env\}/g, envName)
        : rawPath.startsWith(`${envName}.`)
        ? rawPath
        : `${envName}.${rawPath}`
      : flatRoot
      ? 'terraform.tfstate'
      : `${envName}.terraform.tfstate`;

    const lines = ['terraform {', '  backend "local" {', `    path = "${statePath}"`];
    if (cfg.workspace_dir && String(cfg.workspace_dir).trim()) {
      lines.push(`    workspace_dir = "${String(cfg.workspace_dir).trim()}"`);
    }
    lines.push('  }', '}', '');
    return lines.join('\n');
  }

  if (strategy === 's3') {
    const bucket = cfg.bucket || 'my-terraform-state-bucket';
    const baseKey = cfg.key || 'terraform.tfstate';
    const key = flatRoot ? baseKey : `${envName}/${baseKey}`;
    const region = cfg.region || 'ap-south-1';
    const lines = [
      'terraform {',
      '  backend "s3" {',
      `    bucket  = "${bucket}"`,
      `    key     = "${key}"`,
      `    region  = "${region}"`,
      `    encrypt = ${cfg.encrypt !== false ? 'true' : 'false'}`,
    ];
    if (cfg.dynamodb_table) {
      lines.push(`    dynamodb_table = "${cfg.dynamodb_table}"`);
    }
    lines.push('  }', '}', '');
    return lines.join('\n');
  }

  if (strategy === 'gcs') {
    const bucket = cfg.bucket || 'my-terraform-gcs-state';
    const prefix = cfg.prefix ? `${cfg.prefix}/${envName}` : `terraform/state/${envName}`;
    return `terraform {
  backend "gcs" {
    bucket = "${bucket}"
    prefix = "${prefix}"
  }
}
`;
  }

  if (strategy === 'remote') {
    const org = cfg.organization || 'my-org';
    const wsBase = cfg.workspace || 'terraps-workspace';
    const wsName = flatRoot ? wsBase : `${wsBase}-${envName}`;
    return `terraform {
  backend "remote" {
    organization = "${org}"

    workspaces {
      name = "${wsName}"
    }
  }
}
`;
  }

  // Default: azurerm
  const rg = cfg.resource_group_name || 'rg-terraform-state';
  const sa = cfg.storage_account_name || 'stterraformstate';
  const container = cfg.container_name || 'tfstate';
  const baseKey = cfg.key || 'terraform.tfstate';
  const key = flatRoot
    ? baseKey
    : baseKey.includes('{env}')
    ? baseKey.replace(/\{env\}/g, envName)
    : baseKey.startsWith(`${envName}.`)
    ? baseKey
    : `${envName}.${baseKey}`;
  const useAzureAd = cfg.use_azuread_auth !== false;

  return `terraform {
  backend "azurerm" {
    resource_group_name  = "${rg}"
    storage_account_name = "${sa}"
    container_name       = "${container}"
    key                  = "${key}"
    use_azuread_auth     = ${useAzureAd ? 'true' : 'false'}
  }
}
`;
}
