/**
 * Prebuilt, editable Azure Architecture Patterns for TerrAPS 2.0.
 * Selecting a pattern expands it into standard editable IR components and relationships.
 */

export const ARCHITECTURE_PATTERNS = [
  {
    id: 'nextops-azure-paas',
    name: 'NextOps Azure PaaS Infrastructure (GitHub Template)',
    category: 'Enterprise PaaS',
    description: 'Modeled after sanjiivsingh/nextops-azure-paas-infra: Resource Group, VNet, App & DB Subnets, NSG, App Service, PostgreSQL, Key Vault, Private Endpoint & DNS, and Log Analytics.',
    tags: ['NextOps', 'App Service', 'PostgreSQL', 'Private Link', 'Key Vault'],
    components: [
      { id: 'rg-nextops', catalogId: 'azure.resource-group', name: 'nextops', properties: { name: 'rg-nextops', location: 'centralindia' }, position: { x: 40, y: 200 } },
      { id: 'vnet-nextops', catalogId: 'azure.virtual-network', name: 'nextops', properties: { name: 'vnet-nextops', location: 'centralindia', address_space: ['10.40.0.0/16'] }, position: { x: 300, y: 120 } },
      { id: 'snet-app', catalogId: 'azure.subnet', name: 'app', properties: { name: 'snet-app', address_prefixes: ['10.40.1.0/24'] }, position: { x: 580, y: 40 } },
      { id: 'snet-pe', catalogId: 'azure.subnet', name: 'pe', properties: { name: 'snet-pe', address_prefixes: ['10.40.2.0/24'] }, position: { x: 580, y: 180 } },
      { id: 'nsg-nextops', catalogId: 'azure.network-security-group', name: 'nextops', properties: { name: 'nsg-nextops', location: 'centralindia' }, position: { x: 300, y: 10 } },
      { id: 'app-nextops', catalogId: 'azure.app-service', name: 'webapp', properties: { name: 'app-nextops-web', location: 'centralindia', sku_name: 'B1' }, position: { x: 860, y: 40 } },
      { id: 'psql-nextops', catalogId: 'azure.postgresql-flexible', name: 'pg', properties: { name: 'psql-nextops', location: 'centralindia' }, position: { x: 860, y: 180 } },
      { id: 'kv-nextops', catalogId: 'azure.key-vault', name: 'kv', properties: { name: 'kv-nextops-001', location: 'centralindia' }, position: { x: 580, y: 320 } },
      { id: 'pe-kv', catalogId: 'azure.private-endpoint', name: 'kv_pe', properties: { name: 'pe-nextops-kv', location: 'centralindia', subresource_name: 'vault' }, position: { x: 860, y: 320 } },
      { id: 'pdns-kv', catalogId: 'azure.private-dns-zone', name: 'kv_dns', properties: { name: 'privatelink.vaultcore.azure.net' }, position: { x: 300, y: 320 } },
      { id: 'law-nextops', catalogId: 'azure.log-analytics', name: 'monitor', properties: { name: 'law-nextops', location: 'centralindia' }, position: { x: 40, y: 360 } },
    ],
    relationships: [
      { id: 'np1', source: 'rg-nextops', target: 'vnet-nextops', type: 'containment' },
      { id: 'np2', source: 'rg-nextops', target: 'nsg-nextops', type: 'containment' },
      { id: 'np3', source: 'rg-nextops', target: 'app-nextops', type: 'containment' },
      { id: 'np4', source: 'rg-nextops', target: 'psql-nextops', type: 'containment' },
      { id: 'np5', source: 'rg-nextops', target: 'kv-nextops', type: 'containment' },
      { id: 'np6', source: 'rg-nextops', target: 'pe-kv', type: 'containment' },
      { id: 'np7', source: 'rg-nextops', target: 'pdns-kv', type: 'containment' },
      { id: 'np8', source: 'rg-nextops', target: 'law-nextops', type: 'containment' },
      { id: 'np9', source: 'vnet-nextops', target: 'snet-app', type: 'containment' },
      { id: 'np10', source: 'vnet-nextops', target: 'snet-pe', type: 'containment' },
      { id: 'np11', source: 'nsg-nextops', target: 'snet-app', type: 'security' },
      { id: 'np12', source: 'snet-pe', target: 'pe-kv', type: 'network' },
      { id: 'np13', source: 'pe-kv', target: 'kv-nextops', type: 'reference' },
    ],
  },

  {
    id: 'three-tier',
    name: 'Three-Tier Architecture',
    category: 'Application',
    description: 'Segmented VNet with App & DB subnets, NSG, Linux VM compute, PostgreSQL Flexible Server, and Key Vault.',
    tags: ['VNet', 'NSG', 'VM', 'PostgreSQL', 'Key Vault'],
    components: [
      { id: 'rg-app', catalogId: 'azure.resource-group', name: 'app', properties: { name: 'rg-threetier', location: 'centralindia' }, position: { x: 60, y: 180 } },
      { id: 'vnet-app', catalogId: 'azure.virtual-network', name: 'core', properties: { name: 'vnet-threetier', location: 'centralindia', address_space: ['10.10.0.0/16'] }, position: { x: 320, y: 180 } },
      { id: 'snet-app', catalogId: 'azure.subnet', name: 'app', properties: { name: 'snet-app', address_prefixes: ['10.10.1.0/24'] }, position: { x: 590, y: 80 } },
      { id: 'snet-db', catalogId: 'azure.subnet', name: 'db', properties: { name: 'snet-db', address_prefixes: ['10.10.2.0/24'] }, position: { x: 590, y: 280 } },
      { id: 'nsg-app', catalogId: 'azure.network-security-group', name: 'app', properties: { name: 'nsg-app', location: 'centralindia', allow_https_inbound: true, allow_ssh_inbound: false }, position: { x: 320, y: 20 } },
      { id: 'vm-app', catalogId: 'azure.linux-vm', name: 'web', properties: { name: 'vm-web-01', location: 'centralindia', size: 'Standard_B2s' }, position: { x: 870, y: 80 } },
      { id: 'psql-db', catalogId: 'azure.postgresql-flexible', name: 'db', properties: { name: 'psql-threetier', location: 'centralindia', sku_name: 'B_Standard_B1ms' }, position: { x: 870, y: 280 } },
      { id: 'kv-sec', catalogId: 'azure.key-vault', name: 'secrets', properties: { name: 'kv-threetier-01', location: 'centralindia' }, position: { x: 320, y: 360 } },
    ],
    relationships: [
      { id: 'r1', source: 'rg-app', target: 'vnet-app', type: 'containment' },
      { id: 'r2', source: 'rg-app', target: 'nsg-app', type: 'containment' },
      { id: 'r3', source: 'rg-app', target: 'kv-sec', type: 'containment' },
      { id: 'r4', source: 'rg-app', target: 'vm-app', type: 'containment' },
      { id: 'r5', source: 'rg-app', target: 'psql-db', type: 'containment' },
      { id: 'r6', source: 'vnet-app', target: 'snet-app', type: 'containment' },
      { id: 'r7', source: 'vnet-app', target: 'snet-db', type: 'containment' },
      { id: 'r8', source: 'nsg-app', target: 'snet-app', type: 'security' },
      { id: 'r9', source: 'snet-app', target: 'vm-app', type: 'network' },
      { id: 'r10', source: 'snet-db', target: 'psql-db', type: 'network' },
    ],
  },

  {
    id: 'azure-landing-zone',
    name: 'Azure Landing Zone Foundation',
    category: 'Enterprise Foundation',
    description: 'Core platform foundation with Resource Group, VNet, Subnet, NSG, Key Vault, Storage, and Log Analytics.',
    tags: ['Governance', 'Networking', 'Security', 'Monitoring'],
    components: [
      { id: 'rg-core', catalogId: 'azure.resource-group', name: 'platform', properties: { name: 'rg-landing-zone', location: 'centralindia' }, position: { x: 60, y: 200 } },
      { id: 'vnet-core', catalogId: 'azure.virtual-network', name: 'platform', properties: { name: 'vnet-landing-zone', location: 'centralindia', address_space: ['10.0.0.0/16'] }, position: { x: 340, y: 120 } },
      { id: 'snet-shared', catalogId: 'azure.subnet', name: 'shared', properties: { name: 'snet-shared', address_prefixes: ['10.0.1.0/24'] }, position: { x: 620, y: 120 } },
      { id: 'nsg-shared', catalogId: 'azure.network-security-group', name: 'shared', properties: { name: 'nsg-shared', location: 'centralindia' }, position: { x: 620, y: 10 } },
      { id: 'kv-core', catalogId: 'azure.key-vault', name: 'platform', properties: { name: 'kv-lz-platform01', location: 'centralindia' }, position: { x: 340, y: 280 } },
      { id: 'st-diag', catalogId: 'azure.storage-account', name: 'diag', properties: { name: 'stlzdiag001', location: 'centralindia' }, position: { x: 620, y: 280 } },
      { id: 'law-core', catalogId: 'azure.log-analytics', name: 'central', properties: { name: 'law-lz-central', location: 'centralindia' }, position: { x: 340, y: 420 } },
    ],
    relationships: [
      { id: 'lz1', source: 'rg-core', target: 'vnet-core', type: 'containment' },
      { id: 'lz2', source: 'rg-core', target: 'nsg-shared', type: 'containment' },
      { id: 'lz3', source: 'rg-core', target: 'kv-core', type: 'containment' },
      { id: 'lz4', source: 'rg-core', target: 'st-diag', type: 'containment' },
      { id: 'lz5', source: 'rg-core', target: 'law-core', type: 'containment' },
      { id: 'lz6', source: 'vnet-core', target: 'snet-shared', type: 'containment' },
      { id: 'lz7', source: 'nsg-shared', target: 'snet-shared', type: 'security' },
    ],
  },

  {
    id: 'hub-and-spoke',
    name: 'Hub-and-Spoke Architecture',
    category: 'Networking',
    description: 'Central Hub VNet peered to workload Spoke VNet with isolated subnets, NSG, and central Log Analytics.',
    tags: ['Hub-Spoke', 'Peering', 'Security', 'Monitoring'],
    components: [
      { id: 'rg-net', catalogId: 'azure.resource-group', name: 'network', properties: { name: 'rg-hub-spoke', location: 'centralindia' }, position: { x: 60, y: 180 } },
      { id: 'vnet-hub', catalogId: 'azure.virtual-network', name: 'hub', properties: { name: 'vnet-hub', location: 'centralindia', address_space: ['10.0.0.0/16'] }, position: { x: 340, y: 80 } },
      { id: 'vnet-spoke', catalogId: 'azure.virtual-network', name: 'spoke1', properties: { name: 'vnet-spoke-app', location: 'centralindia', address_space: ['10.1.0.0/16'] }, position: { x: 340, y: 280 } },
      { id: 'snet-hub', catalogId: 'azure.subnet', name: 'hub_shared', properties: { name: 'snet-hub-shared', address_prefixes: ['10.0.1.0/24'] }, position: { x: 640, y: 80 } },
      { id: 'snet-spoke', catalogId: 'azure.subnet', name: 'spoke_app', properties: { name: 'snet-spoke-app', address_prefixes: ['10.1.1.0/24'] }, position: { x: 640, y: 280 } },
      { id: 'nsg-spoke', catalogId: 'azure.network-security-group', name: 'spoke', properties: { name: 'nsg-spoke-app', location: 'centralindia' }, position: { x: 900, y: 280 } },
      { id: 'law-hub', catalogId: 'azure.log-analytics', name: 'hub', properties: { name: 'law-hub-sec', location: 'centralindia' }, position: { x: 60, y: 360 } },
    ],
    relationships: [
      { id: 'hs1', source: 'rg-net', target: 'vnet-hub', type: 'containment' },
      { id: 'hs2', source: 'rg-net', target: 'vnet-spoke', type: 'containment' },
      { id: 'hs3', source: 'rg-net', target: 'nsg-spoke', type: 'containment' },
      { id: 'hs4', source: 'rg-net', target: 'law-hub', type: 'containment' },
      { id: 'hs5', source: 'vnet-hub', target: 'snet-hub', type: 'containment' },
      { id: 'hs6', source: 'vnet-spoke', target: 'snet-spoke', type: 'containment' },
      { id: 'hs7', source: 'vnet-hub', target: 'vnet-spoke', type: 'peering' },
      { id: 'hs8', source: 'nsg-spoke', target: 'snet-spoke', type: 'security' },
    ],
  },

  {
    id: 'secure-web-app',
    name: 'Secure Web Application',
    category: 'Compute & Web',
    description: 'Auto-scaling VM Scale Set behind Public IP & NSG, backed by Storage Account, Key Vault, and Log Analytics.',
    tags: ['VMSS', 'Public IP', 'Key Vault', 'Storage'],
    components: [
      { id: 'rg-web', catalogId: 'azure.resource-group', name: 'web', properties: { name: 'rg-secure-web', location: 'centralindia' }, position: { x: 60, y: 180 } },
      { id: 'vnet-web', catalogId: 'azure.virtual-network', name: 'web', properties: { name: 'vnet-web', location: 'centralindia', address_space: ['10.20.0.0/16'] }, position: { x: 320, y: 120 } },
      { id: 'snet-web', catalogId: 'azure.subnet', name: 'web', properties: { name: 'snet-web', address_prefixes: ['10.20.1.0/24'] }, position: { x: 590, y: 120 } },
      { id: 'pip-web', catalogId: 'azure.public-ip', name: 'web', properties: { name: 'pip-web', location: 'centralindia' }, position: { x: 590, y: 10 } },
      { id: 'vmss-web', catalogId: 'azure.vm-scale-set', name: 'web', properties: { name: 'vmss-web', location: 'centralindia', sku: 'Standard_B2s', instances: 2 }, position: { x: 860, y: 120 } },
      { id: 'kv-web', catalogId: 'azure.key-vault', name: 'web', properties: { name: 'kv-secureweb01', location: 'centralindia' }, position: { x: 320, y: 300 } },
      { id: 'st-web', catalogId: 'azure.storage-account', name: 'web', properties: { name: 'stsecureweb001', location: 'centralindia' }, position: { x: 590, y: 300 } },
    ],
    relationships: [
      { id: 'sw1', source: 'rg-web', target: 'vnet-web', type: 'containment' },
      { id: 'sw2', source: 'rg-web', target: 'pip-web', type: 'containment' },
      { id: 'sw3', source: 'rg-web', target: 'vmss-web', type: 'containment' },
      { id: 'sw4', source: 'rg-web', target: 'kv-web', type: 'containment' },
      { id: 'sw5', source: 'rg-web', target: 'st-web', type: 'containment' },
      { id: 'sw6', source: 'vnet-web', target: 'snet-web', type: 'containment' },
      { id: 'sw7', source: 'snet-web', target: 'vmss-web', type: 'network' },
    ],
  },

  {
    id: 'private-paas',
    name: 'Private PaaS Architecture',
    category: 'Security & Data',
    description: 'Zero-public-exposure PaaS design with Private Endpoint, Private DNS Zone, Key Vault, and PostgreSQL.',
    tags: ['Private Link', 'Private DNS', 'PostgreSQL', 'Key Vault'],
    components: [
      { id: 'rg-paas', catalogId: 'azure.resource-group', name: 'paas', properties: { name: 'rg-private-paas', location: 'centralindia' }, position: { x: 60, y: 180 } },
      { id: 'vnet-paas', catalogId: 'azure.virtual-network', name: 'paas', properties: { name: 'vnet-paas', location: 'centralindia', address_space: ['10.30.0.0/16'] }, position: { x: 320, y: 120 } },
      { id: 'snet-pe', catalogId: 'azure.subnet', name: 'pe', properties: { name: 'snet-private-endpoints', address_prefixes: ['10.30.2.0/24'], private_endpoint_network_policies_enabled: false }, position: { x: 590, y: 120 } },
      { id: 'kv-paas', catalogId: 'azure.key-vault', name: 'paas', properties: { name: 'kv-privpaas01', location: 'centralindia' }, position: { x: 870, y: 240 } },
      { id: 'pe-kv', catalogId: 'azure.private-endpoint', name: 'kv', properties: { name: 'pe-keyvault', location: 'centralindia', subresource_name: 'vault' }, position: { x: 870, y: 80 } },
      { id: 'pdns-kv', catalogId: 'azure.private-dns-zone', name: 'kv', properties: { name: 'privatelink.vaultcore.azure.net' }, position: { x: 590, y: 280 } },
      { id: 'psql-paas', catalogId: 'azure.postgresql-flexible', name: 'paas', properties: { name: 'psql-privpaas', location: 'centralindia' }, position: { x: 320, y: 320 } },
    ],
    relationships: [
      { id: 'pp1', source: 'rg-paas', target: 'vnet-paas', type: 'containment' },
      { id: 'pp2', source: 'rg-paas', target: 'kv-paas', type: 'containment' },
      { id: 'pp3', source: 'rg-paas', target: 'pe-kv', type: 'containment' },
      { id: 'pp4', source: 'rg-paas', target: 'pdns-kv', type: 'containment' },
      { id: 'pp5', source: 'rg-paas', target: 'psql-paas', type: 'containment' },
      { id: 'pp6', source: 'vnet-paas', target: 'snet-pe', type: 'containment' },
      { id: 'pp7', source: 'snet-pe', target: 'pe-kv', type: 'network' },
      { id: 'pp8', source: 'pe-kv', target: 'kv-paas', type: 'reference' },
    ],
  },
];

export function listPatterns() {
  return ARCHITECTURE_PATTERNS;
}

export function getPattern(id) {
  return ARCHITECTURE_PATTERNS.find((p) => p.id === id) || null;
}
