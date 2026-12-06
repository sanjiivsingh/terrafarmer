import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from '@cdktf/hcl2json';

export const BACKEND_TEMPLATES = {
  azurerm: {
    label: 'Azure Blob Storage (azurerm)',
    fields: [
      { name: 'resource_group_name', placeholder: 'rgforstate', hint: 'Resource group containing the state storage account' },
      { name: 'storage_account_name', placeholder: 'astorageforstate', hint: 'Globally unique Azure Storage Account name' },
      { name: 'container_name', placeholder: 'acontainerforstate', hint: 'Blob container name for tfstate' },
      { name: 'key', placeholder: 'dev.terraform.tfstate', hint: 'State blob filename (e.g., dev.nextops.terraform.tfstate)' },
      { name: 'use_azuread_auth', type: 'bool', default: false, hint: 'Authenticate with Entra ID instead of storage access keys' },
    ],
  },
  s3: {
    label: 'AWS S3 (s3)',
    fields: [
      { name: 'bucket', placeholder: 'my-terraform-state-bucket', hint: 'S3 bucket name' },
      { name: 'key', placeholder: 'env/dev/terraform.tfstate', hint: 'Path to state file inside S3 bucket' },
      { name: 'region', placeholder: 'us-east-1', hint: 'AWS region of the S3 bucket' },
      { name: 'dynamodb_table', placeholder: 'terraform-state-locks', hint: 'Optional DynamoDB table for state locking' },
      { name: 'encrypt', type: 'bool', default: true, hint: 'Enable server-side encryption at rest' },
    ],
  },
  gcs: {
    label: 'Google Cloud Storage (gcs)',
    fields: [
      { name: 'bucket', placeholder: 'my-gcp-tfstate-bucket', hint: 'GCS bucket name' },
      { name: 'prefix', placeholder: 'terraform/state', hint: 'GCS prefix inside the bucket' },
    ],
  },
  remote: {
    label: 'Terraform Cloud / Enterprise (remote)',
    fields: [
      { name: 'hostname', placeholder: 'app.terraform.io', hint: 'Terraform Cloud or Enterprise hostname' },
      { name: 'organization', placeholder: 'my-org', hint: 'Organization name' },
    ],
  },
  local: {
    label: 'Local Disk (local)',
    fields: [
      { name: 'path', placeholder: 'terraform.tfstate', hint: 'Relative or absolute path to local state file' },
    ],
  },
};

export const PROVIDER_PRESETS = [
  { key: 'azurerm', source: 'hashicorp/azurerm', version: '~> 5.0' },
  { key: 'aws', source: 'hashicorp/aws', version: '~> 5.0' },
  { key: 'google', source: 'hashicorp/google', version: '~> 6.0' },
  { key: 'http', source: 'hashicorp/http', version: '~> 3.4' },
  { key: 'random', source: 'hashicorp/random', version: '~> 3.6' },
  { key: 'kubernetes', source: 'hashicorp/kubernetes', version: '~> 2.33' },
  { key: 'helm', source: 'hashicorp/helm', version: '~> 2.16' },
  { key: 'null', source: 'hashicorp/null', version: '~> 3.2' },
];

/**
 * Scan all *.tf files in a directory for `terraform { backend ... }` and `terraform { required_providers ... }`.
 */
export async function loadInfraBlocks(dirPath) {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const tfFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith('.tf'))
    .map((e) => e.name)
    .sort();

  let backend = {
    exists: false,
    sourceFile: 'backend.tf',
    type: 'azurerm',
    config: {},
  };

  let providers = {
    exists: false,
    sourceFile: 'provider.tf',
    requiredVersion: '>= 1.5.0',
    requiredProviders: [],
  };

  for (const fileName of tfFiles) {
    const fullPath = path.join(dirPath, fileName);
    let parsed;
    try {
      const content = await fs.readFile(fullPath, 'utf8');
      parsed = await parse(fileName, content);
    } catch {
      continue;
    }

    const tfBlocks = parsed?.terraform;
    if (!Array.isArray(tfBlocks)) continue;

    for (const tfBlock of tfBlocks) {
      // Backend block
      if (tfBlock?.backend && typeof tfBlock.backend === 'object') {
        for (const [bType, bArr] of Object.entries(tfBlock.backend)) {
          const bCfg = Array.isArray(bArr) ? bArr[0] || {} : bArr || {};
          backend = {
            exists: true,
            sourceFile: fileName,
            type: bType,
            config: bCfg,
          };
        }
      }

      // required_version
      if (tfBlock?.required_version) {
        providers.requiredVersion = String(tfBlock.required_version);
      }

      // required_providers
      if (Array.isArray(tfBlock?.required_providers) && tfBlock.required_providers.length > 0) {
        providers.exists = true;
        providers.sourceFile = fileName;
        const rpMap = tfBlock.required_providers[0] || {};
        for (const [pName, pVal] of Object.entries(rpMap)) {
          if (typeof pVal === 'string') {
            providers.requiredProviders.push({
              name: pName,
              source: `hashicorp/${pName}`,
              version: pVal,
            });
          } else if (pVal && typeof pVal === 'object') {
            providers.requiredProviders.push({
              name: pName,
              source: pVal.source || `hashicorp/${pName}`,
              version: pVal.version || '',
            });
          }
        }
      }
    }
  }

  return {
    backend,
    providers,
    suggestedBackendPath: path.join(dirPath, backend.sourceFile),
    suggestedProviderPath: path.join(dirPath, providers.sourceFile),
  };
}

/**
 * Serialize terraform { backend "..." { ... } } into clean HCL.
 */
export function serializeBackendHcl(backendType, config = {}) {
  const entries = Object.entries(config).filter(
    ([, v]) => v !== undefined && v !== null && v !== ''
  );

  const lines = [
    '# Generated by TerrAPS (One Point Solutions for Terraform)',
    'terraform {',
    `  backend "${backendType}" {`,
  ];

  if (entries.length > 0) {
    const maxLen = Math.max(...entries.map(([k]) => k.length));
    for (const [k, v] of entries) {
      const valStr =
        typeof v === 'boolean' || typeof v === 'number'
          ? String(v)
          : `"${String(v).replace(/"/g, '\\"')}"`;
      lines.push(`    ${k.padEnd(maxLen, ' ')} = ${valStr}`);
    }
  }

  lines.push('  }', '}', '');
  return lines.join('\n');
}

/**
 * Serialize terraform { required_version, required_providers { ... } } into clean HCL.
 */
export function serializeProvidersHcl(requiredVersion, requiredProviders = []) {
  const lines = ['# Generated by TerrAPS (One Point Solutions for Terraform)', 'terraform {'];

  if (requiredVersion && requiredVersion.trim()) {
    lines.push(`  required_version = "${requiredVersion.trim()}"`);
    lines.push('');
  }

  lines.push('  required_providers {');
  for (const p of requiredProviders) {
    if (!p.name || !p.name.trim()) continue;
    lines.push(`    ${p.name.trim()} = {`);
    if (p.source) lines.push(`      source  = "${p.source.trim()}"`);
    if (p.version) lines.push(`      version = "${p.version.trim()}"`);
    lines.push('    }');
  }
  lines.push('  }', '}', '');
  return lines.join('\n');
}
