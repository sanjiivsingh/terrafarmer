/**
 * Pattern-based hint & suggestion engine for any Terraform repository.
 * Works across Azure, AWS, GCP, and generic Terraform variables.
 */
const FIELD_RULES = [
  {
    match: /^(location|region|azure_region|aws_region)$/i,
    suggestions: [
      'centralindia',
      'eastus',
      'eastus2',
      'westus2',
      'uksouth',
      'westeurope',
      'southeastasia',
      'us-east-1',
      'ap-south-1',
    ],
    hint: 'Cloud region identifier (e.g., centralindia, eastus, us-east-1)',
    placeholder: 'centralindia',
  },
  {
    match: /^(environment|env|stage)$/i,
    suggestions: ['dev', 'staging', 'uat', 'prod'],
    hint: 'Target deployment environment',
    placeholder: 'dev',
  },
  {
    match: /^(vm_size|instance_type|node_size)$/i,
    suggestions: [
      'Standard_D2s_v5',
      'Standard_B2s',
      'Standard_D4s_v5',
      'Standard_B1ms',
      't3.micro',
      't3.medium',
    ],
    hint: 'Compute VM SKU / instance size',
    placeholder: 'Standard_D2s_v5',
  },
  {
    match: /^(sku|sku_name|tier)$/i,
    suggestions: ['B1', 'B2', 'S1', 'P1v3', 'F1', 'Standard', 'Premium'],
    hint: 'Service tier or SKU name',
    placeholder: 'B1',
  },
  {
    match: /^(vm_os|os_type)$/i,
    suggestions: ['Linux', 'Windows'],
    hint: 'Operating system family',
    placeholder: 'Linux',
  },
  {
    match: /^(authentication_method|auth_method)$/i,
    suggestions: ['password', 'ssh_key'],
    hint: 'VM authentication mechanism',
    placeholder: 'ssh_key',
  },
  {
    match: /^priority$/i,
    suggestions: ['Regular', 'Spot'],
    hint: 'VM allocation priority (or numeric NSG priority 100–4096)',
    placeholder: 'Regular',
  },
  {
    match: /^app_type$/i,
    suggestions: ['node', 'python', 'dotnet', 'java'],
    hint: 'Application runtime stack',
    placeholder: 'python',
  },
  {
    match: /^runtime_version$/i,
    suggestions: ['3.12', '3.11', '24-lts', '20-lts'],
    hint: 'Language runtime version (e.g., 3.12 for Python, 24-lts for Node)',
    placeholder: '3.12',
  },
  {
    match: /^delegation_service$/i,
    suggestions: [
      'Microsoft.Web/serverFarms',
      'Microsoft.DBforPostgreSQL/flexibleServers',
      'Microsoft.ContainerInstance/containerGroups',
      'Microsoft.Network/dnsResolvers',
    ],
    hint: 'Azure subnet delegation service name',
    placeholder: 'Microsoft.Web/serverFarms',
  },
  {
    match: /^direction$/i,
    suggestions: ['Inbound', 'Outbound'],
    hint: 'Traffic direction for security rule',
    placeholder: 'Inbound',
  },
  {
    match: /^access$/i,
    suggestions: ['Allow', 'Deny'],
    hint: 'Firewall / NSG rule action',
    placeholder: 'Allow',
  },
  {
    match: /^protocol$/i,
    suggestions: ['Tcp', 'Udp', '*'],
    hint: 'Network transport protocol',
    placeholder: 'Tcp',
  },
  {
    match: /^login_thru_this_pc$/i,
    suggestions: ['no', 'yes'],
    hint: 'Whether to add your current public IP to the DB firewall',
    placeholder: 'no',
  },
  {
    match: /^private_endpoint_network_policies$/i,
    suggestions: ['Disabled', 'Enabled', 'NetworkSecurityGroupEnabled', 'RouteTableEnabled'],
    hint: 'Subnet private endpoint network policy enforcement',
    placeholder: 'Disabled',
  },
  {
    match: /address_space|cidr/i,
    suggestions: [],
    hint: 'CIDR block(s), e.g., ["10.125.0.0/16"]',
    placeholder: '10.125.0.0/16',
  },
  {
    match: /startup_command/i,
    suggestions: [
      'python -m uvicorn main:app --host 0.0.0.0 --port 8000',
      'pm2 serve /home/site/wwwroot --no-daemon --spa',
      'gunicorn -w 4 -k uvicorn.workers.UvicornWorker main:app',
    ],
    hint: 'Container / App Service startup command',
    placeholder: 'python -m uvicorn main:app --host 0.0.0.0 --port 8000',
  },
];

const RELATION_MAP = [
  { match: /^rg_key$/i, sourceCandidates: ['resource_groups', 'resource_group_config'], label: 'Resource Group key' },
  { match: /^(vnet_key|remote_vnet_key)$/i, sourceCandidates: ['virtual_network_config', 'virtual_networks'], label: 'Virtual Network key' },
  { match: /^(subnet_key|delegated_subnet_key)$/i, sourceCandidates: ['subnet_config', 'subnets'], label: 'Subnet key' },
  { match: /^private_dns_zone_key$/i, sourceCandidates: ['private_dns_zone', 'private_dns_zones'], label: 'Private DNS Zone key' },
];

export function getFieldHint(fieldName) {
  for (const rule of FIELD_RULES) {
    if (rule.match.test(fieldName)) {
      return {
        suggestions: rule.suggestions,
        hint: rule.hint,
        placeholder: rule.placeholder,
      };
    }
  }
  for (const rel of RELATION_MAP) {
    if (rel.match.test(fieldName)) {
      return {
        suggestions: [],
        relationSources: rel.sourceCandidates,
        hint: `References a key from ${rel.label}`,
        placeholder: `Select or type ${rel.label}`,
      };
    }
  }
  return { suggestions: [], hint: '', placeholder: '' };
}

/**
 * Cloud-agnostic dependency tier ordering for Terraform variables.
 * Ensures foundational resources appear before dependent workloads.
 */
export function getDependencyTier(varName) {
  const n = varName.toLowerCase();
  if (/^(project|environment|env|location|region|tags|database_name|key_vault)/.test(n)) {
    return { tier: 1, tierLabel: '1 · Foundation & Metadata' };
  }
  if (/resource_group|rg_/.test(n)) {
    return { tier: 2, tierLabel: '2 · Resource Groups' };
  }
  if (/virtual_network|vnet|vpc/.test(n)) {
    return { tier: 3, tierLabel: '3 · Virtual Networks' };
  }
  if (/subnet|nsg|security_group|route|firewall/.test(n)) {
    return { tier: 4, tierLabel: '4 · Subnets & Security' };
  }
  if (/dns|private_endpoint/.test(n)) {
    return { tier: 5, tierLabel: '5 · DNS & Endpoints' };
  }
  if (/postgres|psql|sql|database|db_|storage|redis|cosmos|s3/.test(n)) {
    return { tier: 6, tierLabel: '6 · Databases & Storage' };
  }
  if (/virtual_machine|vm_|ec2|aks|eks|gke/.test(n)) {
    return { tier: 7, tierLabel: '7 · Compute & VMs' };
  }
  if (/webapp|app_service|function|gateway|lb|load_balancer/.test(n)) {
    return { tier: 8, tierLabel: '8 · Apps & PaaS' };
  }
  return { tier: 9, tierLabel: '9 · Additional Config' };
}
