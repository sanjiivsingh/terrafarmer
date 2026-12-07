import { serializeValue } from '../hclSerializer.js';
import { generateBackendTf } from './backendGenerator.js';
import { generateProvidersTf } from './providerGenerator.js';

function applyEnvNaming(baseName, envName) {
  if (!baseName) return `${envName}-res`;
  if (baseName.endsWith(`-${envName}`)) return baseName;
  return `${baseName}-${envName}`;
}

function buildModuleInputs(mod, envName, envConfig, projectDefaultLocation) {
  const overrides = envConfig.overrides?.[mod.componentId] || {};
  const merged = { ...mod.properties, ...overrides };
  const location = merged.location || envConfig.location || projectDefaultLocation || 'centralindia';

  const args = [];
  const rootVars = {};
  const exampleTfvars = {};

  const pushLiteral = (k, val) => {
    args.push({ key: k, expr: serializeValue(val, 2) });
  };
  const pushExpr = (k, expr) => {
    args.push({ key: k, expr });
  };

  if (mod.catalogId === 'azure.virtual-network') pushLiteral('resource_kind', 'vnet');
  if (mod.catalogId === 'azure.subnet') pushLiteral('resource_kind', 'subnet');
  if (mod.catalogId === 'azure.public-ip') pushLiteral('resource_kind', 'public_ip');
  if (mod.catalogId === 'azure.private-endpoint') pushLiteral('resource_kind', 'private_endpoint');
  if (mod.catalogId === 'azure.private-dns-zone') pushLiteral('resource_kind', 'private_dns_zone');

  if (mod.catalogId === 'azure.sql-database') {
    pushLiteral('server_name', applyEnvNaming(merged.server_name || mod.name, envName));
    pushLiteral('database_name', merged.database_name || 'appdb');
  } else {
    pushLiteral('name', applyEnvNaming(merged.name || mod.name, envName));
  }

  if (mod.refs.resource_group_name) {
    pushExpr('resource_group_name', mod.refs.resource_group_name);
  } else if (mod.catalogId !== 'azure.resource-group') {
    pushLiteral('resource_group_name', `rg-${envName}`);
  }

  if (mod.catalogId !== 'azure.subnet' && mod.catalogId !== 'azure.private-dns-zone') {
    if (mod.refs.location) {
      pushExpr('location', mod.refs.location);
    } else {
      pushLiteral('location', location);
    }
  }

  // Component-specific inputs
  switch (mod.catalogId) {
    case 'azure.virtual-network':
      pushLiteral('address_space', merged.address_space || ['10.0.0.0/16']);
      if (Array.isArray(merged.dns_servers) && merged.dns_servers.length > 0) {
        pushLiteral('dns_servers', merged.dns_servers);
      }
      break;
    case 'azure.subnet':
      if (mod.refs.virtual_network_name) pushExpr('virtual_network_name', mod.refs.virtual_network_name);
      pushLiteral('address_prefixes', merged.address_prefixes || ['10.0.1.0/24']);
      if (mod.refs.network_security_group_id) {
        pushExpr('network_security_group_id', mod.refs.network_security_group_id);
      }
      break;
    case 'azure.network-security-group':
      pushLiteral('allow_https_inbound', merged.allow_https_inbound !== false);
      pushLiteral('allow_ssh_inbound', Boolean(merged.allow_ssh_inbound));
      pushLiteral('source_address_prefix', merged.source_address_prefix || '10.0.0.0/16');
      break;
    case 'azure.public-ip':
      pushLiteral('allocation_method', merged.allocation_method || 'Static');
      pushLiteral('sku', merged.sku || 'Standard');
      break;
    case 'azure.private-endpoint':
      if (mod.refs.subnet_id) pushExpr('subnet_id', mod.refs.subnet_id);
      if (mod.refs.private_connection_resource_id) {
        pushExpr('private_connection_resource_id', mod.refs.private_connection_resource_id);
      }
      pushLiteral('subresource_name', merged.subresource_name || 'vault');
      break;
    case 'azure.linux-vm':
      if (mod.refs.subnet_id) pushExpr('subnet_id', mod.refs.subnet_id);
      pushLiteral('size', merged.size || 'Standard_B2s');
      pushLiteral('admin_username', merged.admin_username || 'azureuser');
      pushLiteral('os_disk_type', merged.os_disk_type || 'Standard_LRS');
      pushExpr('ssh_public_key', 'var.vm_ssh_public_key');
      rootVars.vm_ssh_public_key = {
        type: 'string',
        sensitive: false,
        description: 'SSH public key for Linux VM authentication.',
      };
      exampleTfvars.vm_ssh_public_key = 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC_REPLACE_WITH_YOUR_PUBLIC_KEY';
      break;
    case 'azure.vm-scale-set':
      if (mod.refs.subnet_id) pushExpr('subnet_id', mod.refs.subnet_id);
      pushLiteral('sku', merged.sku || 'Standard_B2s');
      pushLiteral('instances', Number(merged.instances || 2));
      pushLiteral('admin_username', merged.admin_username || 'azureuser');
      pushExpr('ssh_public_key', 'var.vm_ssh_public_key');
      rootVars.vm_ssh_public_key = {
        type: 'string',
        sensitive: false,
        description: 'SSH public key for VM Scale Set authentication.',
      };
      exampleTfvars.vm_ssh_public_key = 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC_REPLACE_WITH_YOUR_PUBLIC_KEY';
      break;
    case 'azure.storage-account':
      pushLiteral('account_tier', merged.account_tier || 'Standard');
      pushLiteral('account_replication_type', merged.account_replication_type || 'LRS');
      pushLiteral('container_name', merged.container_name || 'assets');
      break;
    case 'azure.key-vault':
      pushLiteral('sku_name', merged.sku_name || 'standard');
      pushLiteral('enable_rbac_authorization', merged.enable_rbac_authorization !== false);
      pushLiteral('purge_protection_enabled', merged.purge_protection_enabled !== false);
      break;
    case 'azure.postgresql-flexible':
      pushLiteral('sku_name', merged.sku_name || 'B_Standard_B1ms');
      pushLiteral('storage_mb', Number(merged.storage_mb || 32768));
      pushLiteral('pg_version', String(merged.pg_version || '16'));
      pushLiteral('administrator_login', merged.administrator_login || 'psqladmin');
      pushExpr('administrator_password', 'var.postgresql_admin_password');
      rootVars.postgresql_admin_password = {
        type: 'string',
        sensitive: true,
        description: 'PostgreSQL administrator password (supply via TF_VAR_postgresql_admin_password or CI secret).',
      };
      exampleTfvars.postgresql_admin_password = 'CHANGE_ME_VIA_ENV_OR_SECRET_STORE';
      break;
    case 'azure.sql-database':
      pushLiteral('sku_name', merged.sku_name || 'Basic');
      pushLiteral('administrator_login', merged.administrator_login || 'sqladminuser');
      pushExpr('administrator_password', 'var.sql_admin_password');
      rootVars.sql_admin_password = {
        type: 'string',
        sensitive: true,
        description: 'Azure SQL administrator password (supply via TF_VAR_sql_admin_password or CI secret).',
      };
      exampleTfvars.sql_admin_password = 'CHANGE_ME_VIA_ENV_OR_SECRET_STORE';
      break;
    case 'azure.log-analytics':
      pushLiteral('sku', merged.sku || 'PerGB2018');
      pushLiteral('retention_in_days', Number(merged.retention_in_days || 30));
      break;
    default:
      break;
  }

  if (mod.catalogId !== 'azure.subnet') {
    pushExpr('tags', 'var.common_tags');
  }

  return { args, rootVars, exampleTfvars };
}

export function generateEnvironmentFiles({ ir, resolved, envName }) {
  const envConfig = ir.environments?.[envName] || { enabled: true, location: ir.project.defaultLocation, overrides: {} };
  const moduleBlocks = [];
  const rootVars = {
    environment: {
      type: 'string',
      default: envName,
      description: 'Deployment environment name.',
    },
    common_tags: {
      type: 'map(string)',
      default: {
        environment: envName,
        managed_by: 'terraps',
        project: ir.project.name,
      },
      description: 'Common tags applied across resources.',
    },
  };
  const exampleTfvars = {
    environment: envName,
    common_tags: {
      environment: envName,
      managed_by: 'terraps',
      project: ir.project.name,
    },
  };
  const outputBlocks = [];

  for (const mod of resolved.moduleInstances) {
    const { args, rootVars: modVars, exampleTfvars: modTfvars } = buildModuleInputs(
      mod,
      envName,
      envConfig,
      ir.project.defaultLocation
    );

    Object.assign(rootVars, modVars);
    Object.assign(exampleTfvars, modTfvars);

    const maxKeyLen = Math.max(...args.map((a) => a.key.length), 6);
    const argLines = args.map((a) => `  ${a.key.padEnd(maxKeyLen, ' ')} = ${a.expr}`);
    if (mod.explicitDependsOn.length > 0) {
      argLines.push(`  depends_on = [${mod.explicitDependsOn.join(', ')}]`);
    }

    moduleBlocks.push(`module "${mod.moduleKey}" {
  source = "../../modules/${mod.moduleId}"

${argLines.join('\n')}
}`);

    if (mod.outputs && mod.outputs.id) {
      outputBlocks.push(`output "${mod.moduleKey}_id" {
  value       = module.${mod.moduleKey}.id
  description = "ID of ${mod.name} (${mod.catalogId})."
}`);
    }
  }

  const mainTf = `# Environment: ${envName}
# Generated by TerrAPS 2.0

${moduleBlocks.join('\n\n')}
`;

  const varBlocks = Object.entries(rootVars)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, cfg]) => {
      const lines = [`variable "${name}" {`, `  type        = ${cfg.type}`];
      if (cfg.default !== undefined) lines.push(`  default     = ${serializeValue(cfg.default, 2)}`);
      if (cfg.sensitive) lines.push('  sensitive   = true');
      lines.push(`  description = "${cfg.description}"`);
      lines.push('}');
      return lines.join('\n');
    });

  const variablesTf = `${varBlocks.join('\n\n')}\n`;

  const tfvarsLines = Object.entries(exampleTfvars)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k} = ${serializeValue(v, 0)}`);

  const tfvarsExample = `# Example variables for ${envName}
# Copy to terraform.tfvars and replace placeholder values before running Terraform.
# Never commit real secrets or passwords.

${tfvarsLines.join('\n')}
`;

  const outputsTf = outputBlocks.length > 0 ? `${outputBlocks.join('\n\n')}\n` : '# No module outputs\n';
  const providersTf = generateProvidersTf(ir.project.terraformVersion);
  const backendTf = generateBackendTf({
    strategy: ir.project.backendStrategy,
    envName,
    backendConfig: {
      ...(ir.project.backendConfig || {}),
      ...(envConfig.backend || {}),
    },
  });

  const prefix = `environments/${envName}`;
  return {
    [`${prefix}/main.tf`]: mainTf,
    [`${prefix}/variables.tf`]: variablesTf,
    [`${prefix}/terraform.tfvars.example`]: tfvarsExample,
    [`${prefix}/outputs.tf`]: outputsTf,
    [`${prefix}/providers.tf`]: providersTf,
    [`${prefix}/backend.tf`]: backendTf,
  };
}
