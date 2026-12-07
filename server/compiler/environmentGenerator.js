import { serializeValue } from '../hclSerializer.js';
import { sanitizeTfIdentifier } from '../designer/irSchema.js';
import { generateBackendTf } from './backendGenerator.js';
import { generateProvidersTf } from './providerGenerator.js';

function applyEnvNaming(baseName, envName) {
  if (!baseName) return `${envName}-res`;
  if (baseName.endsWith(`-${envName}`)) return baseName;
  return `${baseName}-${envName}`;
}

function modVarName(moduleId) {
  return `${sanitizeTfIdentifier(moduleId, 'mod')}_configs`;
}

function modBlockName(moduleId) {
  return sanitizeTfIdentifier(moduleId, 'mod');
}

function extractKeyFromRef(expr) {
  if (!expr) return null;
  const m = String(expr).match(/^module\.([a-zA-Z0-9_]+)\./);
  return m ? m[1] : null;
}

export function generateEnvironmentFiles({ ir, resolved, envName, flatRoot = false }) {
  const envConfig = ir.environments?.[envName] || {
    enabled: true,
    location: ir.project.defaultLocation,
    overrides: {},
  };
  const moduleSourcePrefix = flatRoot ? './modules' : '../../modules';

  // Build map of componentId -> config key in its module's `configs` map
  const configKeyByCompId = new Map();
  for (const mod of resolved.moduleInstances) {
    configKeyByCompId.set(mod.componentId, sanitizeTfIdentifier(mod.name, mod.componentId));
  }

  // Group instances by moduleId and expand `instances > 1`
  const grouped = new Map();
  for (const mod of resolved.moduleInstances) {
    if (!grouped.has(mod.moduleId)) grouped.set(mod.moduleId, []);
    const overrides = envConfig.overrides?.[mod.componentId] || {};
    const merged = { ...mod.properties, ...overrides };
    const count =
      mod.catalogId !== 'azure.vm-scale-set' && Number(merged.instances) > 1
        ? Math.min(20, Math.floor(Number(merged.instances)))
        : 1;

    for (let i = 1; i <= count; i++) {
      const suffix = count > 1 ? `_${i}` : '';
      const nameSuffix = count > 1 ? `-${i}` : '';
      const baseKey = sanitizeTfIdentifier(mod.name, mod.componentId);
      const entryKey = `${baseKey}${suffix}`;
      const location = merged.location || envConfig.location || ir.project.defaultLocation || 'centralindia';

      const cfg = {};
      if (mod.catalogId === 'azure.virtual-network') cfg.resource_kind = 'vnet';
      if (mod.catalogId === 'azure.subnet') cfg.resource_kind = 'subnet';
      if (mod.catalogId === 'azure.public-ip') cfg.resource_kind = 'public_ip';
      if (mod.catalogId === 'azure.private-endpoint') cfg.resource_kind = 'private_endpoint';
      if (mod.catalogId === 'azure.private-dns-zone') cfg.resource_kind = 'private_dns_zone';

      if (mod.catalogId === 'azure.sql-database') {
        cfg.server_name = `${applyEnvNaming(merged.server_name || mod.name, envName)}${nameSuffix}`;
        cfg.database_name = merged.database_name || 'appdb';
      } else {
        cfg.name = `${applyEnvNaming(merged.name || mod.name, envName)}${nameSuffix}`;
      }

      if (mod.catalogId !== 'azure.subnet' && mod.catalogId !== 'azure.private-dns-zone') {
        cfg.location = location;
      }

      // Link parent Resource Group key if RG module exists in design
      if (mod.catalogId !== 'azure.resource-group') {
        const rgComp = (ir.components || []).find((c) => c.catalogId === 'azure.resource-group');
        const refRg = extractKeyFromRef(mod.refs.resource_group_name);
        if (rgComp) {
          cfg.resource_group_key = refRg
            ? sanitizeTfIdentifier(
                resolved.moduleInstances.find((m) => m.moduleKey === refRg)?.name || rgComp.name,
                rgComp.id
              )
            : sanitizeTfIdentifier(rgComp.name, rgComp.id);
        } else {
          cfg.resource_group_name = `rg-${envName}`;
        }
      }

      switch (mod.catalogId) {
        case 'azure.virtual-network':
          cfg.address_space = merged.address_space || ['10.0.0.0/16'];
          if (Array.isArray(merged.dns_servers) && merged.dns_servers.length > 0) {
            cfg.dns_servers = merged.dns_servers;
          }
          break;
        case 'azure.subnet': {
          const vnetMod = resolved.moduleInstances.find((m) => m.catalogId === 'azure.virtual-network');
          if (vnetMod) cfg.vnet_key = sanitizeTfIdentifier(vnetMod.name, vnetMod.componentId);
          cfg.address_prefixes = merged.address_prefixes || ['10.0.1.0/24'];
          if (mod.refs.network_security_group_id) {
            const nsgKey = extractKeyFromRef(mod.refs.network_security_group_id);
            const nsgMod = resolved.moduleInstances.find((m) => m.moduleKey === nsgKey);
            if (nsgMod) cfg.nsg_key = sanitizeTfIdentifier(nsgMod.name, nsgMod.componentId);
          }
          break;
        }
        case 'azure.network-security-group':
          cfg.allow_https_inbound = merged.allow_https_inbound !== false;
          cfg.allow_ssh_inbound = Boolean(merged.allow_ssh_inbound);
          cfg.source_address_prefix = merged.source_address_prefix || '10.0.0.0/16';
          break;
        case 'azure.public-ip':
          cfg.allocation_method = merged.allocation_method || 'Static';
          cfg.sku = merged.sku || 'Standard';
          break;
        case 'azure.private-endpoint': {
          const snetMod = resolved.moduleInstances.find((m) => m.catalogId === 'azure.subnet');
          if (snetMod) cfg.subnet_key = sanitizeTfIdentifier(snetMod.name, snetMod.componentId);
          cfg.subresource_name = merged.subresource_name || 'vault';
          break;
        }
        case 'azure.linux-vm': {
          const snetMod = resolved.moduleInstances.find((m) => m.catalogId === 'azure.subnet');
          if (snetMod) cfg.subnet_key = sanitizeTfIdentifier(snetMod.name, snetMod.componentId);
          cfg.size = merged.size || 'Standard_B2s';
          cfg.admin_username = merged.admin_username || 'azureuser';
          cfg.os_disk_type = merged.os_disk_type || 'Standard_LRS';
          break;
        }
        case 'azure.vm-scale-set': {
          const snetMod = resolved.moduleInstances.find((m) => m.catalogId === 'azure.subnet');
          if (snetMod) cfg.subnet_key = sanitizeTfIdentifier(snetMod.name, snetMod.componentId);
          cfg.sku = merged.sku || 'Standard_B2s';
          cfg.instances = Number(merged.instances || 2);
          cfg.admin_username = merged.admin_username || 'azureuser';
          break;
        }
        case 'azure.storage-account':
          cfg.account_tier = merged.account_tier || 'Standard';
          cfg.account_replication_type = merged.account_replication_type || 'LRS';
          cfg.container_name = merged.container_name || 'assets';
          break;
        case 'azure.key-vault':
          cfg.sku_name = merged.sku_name || 'standard';
          cfg.enable_rbac_authorization = merged.enable_rbac_authorization !== false;
          cfg.purge_protection_enabled = merged.purge_protection_enabled !== false;
          break;
        case 'azure.postgresql-flexible':
          cfg.sku_name = merged.sku_name || 'B_Standard_B1ms';
          cfg.storage_mb = Number(merged.storage_mb || 32768);
          cfg.pg_version = String(merged.pg_version || '16');
          cfg.administrator_login = merged.administrator_login || 'psqladmin';
          break;
        case 'azure.sql-database':
          cfg.sku_name = merged.sku_name || 'Basic';
          cfg.administrator_login = merged.administrator_login || 'sqladminuser';
          break;
        case 'azure.log-analytics':
          cfg.sku = merged.sku || 'PerGB2018';
          cfg.retention_in_days = Number(merged.retention_in_days || 30);
          break;
        default:
          break;
      }

      grouped.get(mod.moduleId).push({ entryKey, cfg, mod });
    }
  }

  const hasRg = grouped.has('resource-group');
  const hasNetworking = grouped.has('networking');
  const hasNsg = grouped.has('network-security');

  const moduleBlocks = [];
  const rootVars = {
    environment: {
      type: 'string',
      default: envName,
      description: 'Deployment environment name.',
    },
    default_location: {
      type: 'string',
      default: envConfig.location || ir.project.defaultLocation || 'centralindia',
      description: 'Default Azure region.',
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
  const tfvarsMap = {
    environment: envName,
    default_location: envConfig.location || ir.project.defaultLocation || 'centralindia',
    common_tags: {
      environment: envName,
      managed_by: 'terraps',
      project: ir.project.name,
    },
  };
  const outputBlocks = [];

  for (const moduleId of Array.from(grouped.keys()).sort()) {
    const items = grouped.get(moduleId);
    const blockName = modBlockName(moduleId);
    const varName = modVarName(moduleId);

    const configMap = {};
    for (const item of items) {
      configMap[item.entryKey] = item.cfg;
    }

    rootVars[varName] = {
      type: 'map(any)',
      default: {},
      description: `Configuration map for ${moduleId} resources (orchestrated via for_each).`,
    };
    tfvarsMap[varName] = configMap;

    const args = [`  configs     = var.${varName}`, '  common_tags = var.common_tags'];
    if (moduleId !== 'resource-group') {
      args.push('  default_location = var.default_location');
      if (hasRg) args.push(`  resource_groups  = module.${modBlockName('resource-group')}.names`);
    }
    if (moduleId === 'networking' && hasNsg) {
      args.push(`  nsg_ids          = module.${modBlockName('network-security')}.ids`);
    }
    if ((moduleId === 'virtual-machine' || moduleId === 'vm-scale-set' || moduleId === 'private-endpoint') && hasNetworking) {
      args.push(`  subnet_ids       = module.${modBlockName('networking')}.subnet_ids`);
    }
    if (moduleId === 'virtual-machine' || moduleId === 'vm-scale-set') {
      args.push('  ssh_public_key   = var.vm_ssh_public_key');
      rootVars.vm_ssh_public_key = {
        type: 'string',
        description: 'SSH public key for Linux VM / VMSS authentication.',
      };
      tfvarsMap.vm_ssh_public_key = 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABgQC_REPLACE_WITH_YOUR_PUBLIC_KEY';
    }
    if (moduleId === 'postgresql') {
      args.push('  administrator_password = var.postgresql_admin_password');
      rootVars.postgresql_admin_password = {
        type: 'string',
        sensitive: true,
        description: 'PostgreSQL administrator password (supply via TF_VAR_postgresql_admin_password).',
      };
      tfvarsMap.postgresql_admin_password = 'CHANGE_ME_VIA_ENV_OR_SECRET_STORE';
    }
    if (moduleId === 'sql-database') {
      args.push('  administrator_password = var.sql_admin_password');
      rootVars.sql_admin_password = {
        type: 'string',
        sensitive: true,
        description: 'Azure SQL administrator password (supply via TF_VAR_sql_admin_password).',
      };
      tfvarsMap.sql_admin_password = 'CHANGE_ME_VIA_ENV_OR_SECRET_STORE';
    }

    moduleBlocks.push(`module "${blockName}" {
  source = "${moduleSourcePrefix}/${moduleId}"

${args.join('\n')}
}`);

    if (moduleId === 'networking') {
      outputBlocks.push(`output "networking_vnet_ids" {
  value       = module.${blockName}.vnet_ids
  description = "Map of Virtual Network IDs."
}`);
    } else if (moduleId === 'private-endpoint') {
      outputBlocks.push(`output "private_endpoint_ids" {
  value       = module.${blockName}.endpoint_ids
  description = "Map of Private Endpoint IDs."
}`);
    } else {
      outputBlocks.push(`output "${blockName}_ids" {
  value       = module.${blockName}.ids
  description = "Map of ${moduleId} resource IDs."
}`);
    }
  }

  const mainTf = `# Environment: ${envName}
# Orchestrated via for_each child modules (Generated by TerrAPS 2.0)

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

  const tfvarsLines = Object.entries(tfvarsMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k} = ${serializeValue(v, 0)}`);

  const tfvarsBody = `# Environment variables for ${envName}
# Orchestrated by TerrAPS 2.0 (One Point Solutions)

${tfvarsLines.join('\n\n')}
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

  const prefix = flatRoot ? '' : `environments/${envName}/`;
  return {
    [`${prefix}main.tf`]: mainTf,
    [`${prefix}variables.tf`]: variablesTf,
    [`${prefix}terraform.tfvars`]: tfvarsBody,
    [`${prefix}terraform.tfvars.example`]: tfvarsBody,
    [`${prefix}outputs.tf`]: outputsTf,
    [`${prefix}providers.tf`]: providersTf,
    [`${prefix}backend.tf`]: backendTf,
  };
}
