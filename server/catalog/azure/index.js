/**
 * Schema-driven Azure Infrastructure Catalog for TerrAPS 2.0.
 * Every component marked `generationReady: true` has a complete module contract,
 * input/output schema, dependency rules, and deterministic Terraform template.
 */

const strField = (name, opts = {}) => ({
  name,
  required: opts.required ?? false,
  hasDefault: opts.default !== undefined,
  defaultValue: opts.default,
  hint: opts.hint,
  placeholder: opts.placeholder,
  suggestions: opts.suggestions,
  typeNode: { kind: 'primitive', type: 'string' },
});

const numField = (name, opts = {}) => ({
  name,
  required: opts.required ?? false,
  hasDefault: opts.default !== undefined,
  defaultValue: opts.default,
  hint: opts.hint,
  placeholder: opts.placeholder,
  typeNode: { kind: 'primitive', type: 'number' },
});

const boolField = (name, opts = {}) => ({
  name,
  required: opts.required ?? false,
  hasDefault: opts.default !== undefined,
  defaultValue: opts.default,
  hint: opts.hint,
  typeNode: { kind: 'primitive', type: 'bool' },
});

const listStrField = (name, opts = {}) => ({
  name,
  required: opts.required ?? false,
  hasDefault: opts.default !== undefined,
  defaultValue: opts.default,
  hint: opts.hint,
  typeNode: { kind: 'list', elem: { kind: 'primitive', type: 'string' } },
});

const mapStrField = (name, opts = {}) => ({
  name,
  required: opts.required ?? false,
  hasDefault: opts.default !== undefined,
  defaultValue: opts.default,
  hint: opts.hint,
  typeNode: { kind: 'map', elem: { kind: 'primitive', type: 'string' } },
});

const AZURE_LOCATIONS = [
  'centralindia',
  'eastus',
  'eastus2',
  'westus2',
  'westeurope',
  'uksouth',
  'southeastasia',
];

export const AZURE_CATALOG = [
  {
    id: 'azure.resource-group',
    displayName: 'Resource Group',
    provider: 'azurerm',
    category: 'Resource Management',
    componentType: 'azurerm_resource_group',
    moduleId: 'resource-group',
    generationReady: true,
    version: '1.0.0',
    icon: 'resource_group',
    description: 'Logical container for Azure infrastructure resources.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'rg-platform-dev', hint: 'Azure Resource Group name' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS, hint: 'Azure region' }),
        numField('instances', { default: 1, hint: 'Number of Resource Group instances to generate via for_each' }),
        mapStrField('tags', { default: { managed_by: 'terraps' }, hint: 'Resource tags' }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Resource Group ID' },
      name: { type: 'string', description: 'Resource Group name' },
      location: { type: 'string', description: 'Resource Group location' },
    },
    defaultProperties: {
      name: 'rg-app',
      location: 'centralindia',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: [],
      allowedTargets: ['*'],
    },
    validationRules: {
      requiredFields: ['name', 'location'],
    },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'free', monthlyUsd: 0 },
  },

  {
    id: 'azure.virtual-network',
    displayName: 'Virtual Network',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_virtual_network',
    moduleId: 'networking',
    generationReady: true,
    version: '1.0.0',
    icon: 'vnet',
    description: 'Isolated Azure Virtual Network (VNet) with CIDR address space.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'vnet-core-dev', hint: 'Virtual network name' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        listStrField('address_space', { required: true, default: ['10.0.0.0/16'], hint: 'CIDR blocks (e.g. 10.0.0.0/16)' }),
        listStrField('dns_servers', { default: [], hint: 'Optional custom DNS servers' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Virtual Network ID' },
      name: { type: 'string', description: 'Virtual Network name' },
      address_space: { type: 'list(string)', description: 'CIDR address space' },
    },
    defaultProperties: {
      name: 'vnet-core',
      location: 'centralindia',
      address_space: ['10.0.0.0/16'],
      dns_servers: [],
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.subnet', 'azure.virtual-network'],
    },
    validationRules: {
      requiredFields: ['name', 'address_space'],
      cidrFields: ['address_space'],
    },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'free', monthlyUsd: 0 },
  },

  {
    id: 'azure.subnet',
    displayName: 'Subnet',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_subnet',
    moduleId: 'networking',
    generationReady: true,
    version: '1.0.0',
    icon: 'subnet',
    description: 'Network subnet inside an Azure Virtual Network.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'snet-app', hint: 'Subnet name' }),
        listStrField('address_prefixes', { required: true, default: ['10.0.1.0/24'], hint: 'Subnet CIDR prefix' }),
        boolField('private_endpoint_network_policies_enabled', { default: true, hint: 'Enable/disable private endpoint policies' }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Subnet ID' },
      name: { type: 'string', description: 'Subnet name' },
    },
    defaultProperties: {
      name: 'snet-app',
      address_prefixes: ['10.0.1.0/24'],
      private_endpoint_network_policies_enabled: true,
    },
    dependencyRules: {
      requiresParent: ['azure.virtual-network'],
      allowedTargets: ['azure.linux-vm', 'azure.vm-scale-set', 'azure.private-endpoint', 'azure.network-security-group'],
    },
    validationRules: {
      requiredFields: ['name', 'address_prefixes'],
      cidrFields: ['address_prefixes'],
    },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'free', monthlyUsd: 0 },
  },

  {
    id: 'azure.network-security-group',
    displayName: 'Network Security Group',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_network_security_group',
    moduleId: 'network-security',
    generationReady: true,
    version: '1.0.0',
    icon: 'nsg',
    description: 'Firewall rules controlling inbound and outbound subnet traffic.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'nsg-app' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        boolField('allow_https_inbound', { default: true, hint: 'Allow inbound TCP/443' }),
        boolField('allow_ssh_inbound', { default: false, hint: 'Allow inbound TCP/22 (restrict in prod)' }),
        strField('source_address_prefix', { default: '10.0.0.0/16', hint: 'Allowed source CIDR for inbound rules' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'NSG ID' },
      name: { type: 'string', description: 'NSG name' },
    },
    defaultProperties: {
      name: 'nsg-app',
      location: 'centralindia',
      allow_https_inbound: true,
      allow_ssh_inbound: false,
      source_address_prefix: '10.0.0.0/16',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.subnet'],
    },
    validationRules: {
      requiredFields: ['name', 'location'],
    },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'free', monthlyUsd: 0 },
  },

  {
    id: 'azure.public-ip',
    displayName: 'Public IP',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_public_ip',
    moduleId: 'networking',
    generationReady: true,
    version: '1.0.0',
    icon: 'public_ip',
    description: 'Static Standard Public IP address for ingress or NAT.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'pip-ingress' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku', { default: 'Standard', suggestions: ['Standard', 'Basic'] }),
        strField('allocation_method', { default: 'Static', suggestions: ['Static', 'Dynamic'] }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Public IP ID' },
      ip_address: { type: 'string', description: 'Allocated IP address' },
    },
    defaultProperties: {
      name: 'pip-ingress',
      location: 'centralindia',
      sku: 'Standard',
      allocation_method: 'Static',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.linux-vm'],
    },
    validationRules: { requiredFields: ['name', 'location'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'public_ip', monthlyUsd: 3.65 },
  },

  {
    id: 'azure.private-endpoint',
    displayName: 'Private Endpoint',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_private_endpoint',
    moduleId: 'private-endpoint',
    generationReady: true,
    version: '1.0.0',
    icon: 'private_endpoint',
    description: 'Private Link endpoint connecting PaaS services privately inside a VNet.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'pe-service' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('subresource_name', { required: true, default: 'vault', suggestions: ['vault', 'blob', 'postgresqlServer', 'sqlServer'] }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Private Endpoint ID' },
      private_ip_address: { type: 'string', description: 'Private IP address' },
    },
    defaultProperties: {
      name: 'pe-service',
      location: 'centralindia',
      subresource_name: 'vault',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.key-vault', 'azure.storage-account', 'azure.postgresql-flexible', 'azure.sql-database'],
    },
    validationRules: { requiredFields: ['name', 'location', 'subresource_name'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'private_endpoint', monthlyUsd: 7.3 },
  },

  {
    id: 'azure.private-dns-zone',
    displayName: 'Private DNS Zone',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_private_dns_zone',
    moduleId: 'private-endpoint',
    generationReady: true,
    version: '1.0.0',
    icon: 'dns',
    description: 'Private DNS Zone for internal Azure Private Link resolution.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, default: 'privatelink.vaultcore.azure.net', suggestions: ['privatelink.vaultcore.azure.net', 'privatelink.blob.core.windows.net', 'privatelink.postgres.database.azure.com'] }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Private DNS Zone ID' },
      name: { type: 'string', description: 'DNS zone name' },
    },
    defaultProperties: {
      name: 'privatelink.vaultcore.azure.net',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.virtual-network'],
    },
    validationRules: { requiredFields: ['name'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'dns_zone', monthlyUsd: 0.5 },
  },

  {
    id: 'azure.linux-vm',
    displayName: 'Linux Virtual Machine',
    provider: 'azurerm',
    category: 'Compute',
    componentType: 'azurerm_linux_virtual_machine',
    moduleId: 'virtual-machine',
    generationReady: true,
    version: '1.0.0',
    icon: 'vm',
    description: 'Ubuntu Linux VM with NIC, OS disk, and SSH key authentication (no hardcoded passwords).',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'vm-app-01' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('size', { required: true, default: 'Standard_B2s', suggestions: ['Standard_B1s', 'Standard_B2s', 'Standard_D2s_v3', 'Standard_D4s_v3'] }),
        strField('admin_username', { required: true, default: 'azureuser' }),
        strField('os_disk_type', { default: 'Standard_LRS', suggestions: ['Standard_LRS', 'StandardSSD_LRS', 'Premium_LRS'] }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'VM ID' },
      private_ip_address: { type: 'string', description: 'Private IP address' },
    },
    defaultProperties: {
      name: 'vm-app-01',
      location: 'centralindia',
      size: 'Standard_B2s',
      admin_username: 'azureuser',
      os_disk_type: 'Standard_LRS',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.subnet', 'azure.key-vault'],
    },
    validationRules: { requiredFields: ['name', 'location', 'size', 'admin_username'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'vm', skuField: 'size' },
  },

  {
    id: 'azure.vm-scale-set',
    displayName: 'VM Scale Set',
    provider: 'azurerm',
    category: 'Compute',
    componentType: 'azurerm_linux_virtual_machine_scale_set',
    moduleId: 'vm-scale-set',
    generationReady: true,
    version: '1.0.0',
    icon: 'vmss',
    description: 'Auto-scaling Linux Virtual Machine Scale Set.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'vmss-app' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku', { required: true, default: 'Standard_B2s', suggestions: ['Standard_B2s', 'Standard_D2s_v3', 'Standard_D4s_v3'] }),
        numField('instances', { required: true, default: 2, hint: 'Initial instance count' }),
        strField('admin_username', { required: true, default: 'azureuser' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'VMSS ID' },
    },
    defaultProperties: {
      name: 'vmss-app',
      location: 'centralindia',
      sku: 'Standard_B2s',
      instances: 2,
      admin_username: 'azureuser',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.subnet'],
    },
    validationRules: { requiredFields: ['name', 'location', 'sku', 'instances'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'vmss', skuField: 'sku', countField: 'instances' },
  },

  {
    id: 'azure.storage-account',
    displayName: 'Storage Account',
    provider: 'azurerm',
    category: 'Storage',
    componentType: 'azurerm_storage_account',
    moduleId: 'storage-account',
    generationReady: true,
    version: '1.0.0',
    icon: 'storage',
    description: 'Secure Azure Storage Account with TLS 1.2 and optional blob container.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'stplatform001', hint: '3-24 lowercase alphanumeric chars' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('account_tier', { default: 'Standard', suggestions: ['Standard', 'Premium'] }),
        strField('account_replication_type', { default: 'LRS', suggestions: ['LRS', 'ZRS', 'GRS', 'RAGRS'] }),
        strField('container_name', { default: 'assets', hint: 'Default private blob container name' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Storage Account ID' },
      name: { type: 'string', description: 'Storage Account name' },
      primary_blob_endpoint: { type: 'string', description: 'Blob endpoint URL' },
    },
    defaultProperties: {
      name: 'stplatform001',
      location: 'centralindia',
      account_tier: 'Standard',
      account_replication_type: 'LRS',
      container_name: 'assets',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.private-endpoint'],
    },
    validationRules: {
      requiredFields: ['name', 'location'],
      regexFields: { name: '^[a-z0-9]{3,24}$' },
    },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'storage', monthlyUsd: 2.0 },
  },

  {
    id: 'azure.postgresql-flexible',
    displayName: 'PostgreSQL Flexible Server',
    provider: 'azurerm',
    category: 'Databases',
    componentType: 'azurerm_postgresql_flexible_server',
    moduleId: 'postgresql',
    generationReady: true,
    version: '1.0.0',
    icon: 'postgresql',
    description: 'Managed Azure Database for PostgreSQL Flexible Server.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'psql-core-dev' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku_name', { required: true, default: 'B_Standard_B1ms', suggestions: ['B_Standard_B1ms', 'B_Standard_B2s', 'GP_Standard_D2s_v3'] }),
        numField('storage_mb', { default: 32768 }),
        strField('pg_version', { default: '16', suggestions: ['14', '15', '16'] }),
        strField('administrator_login', { required: true, default: 'psqladmin' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'PostgreSQL Server ID' },
      fqdn: { type: 'string', description: 'Server FQDN' },
    },
    defaultProperties: {
      name: 'psql-core',
      location: 'centralindia',
      sku_name: 'B_Standard_B1ms',
      storage_mb: 32768,
      pg_version: '16',
      administrator_login: 'psqladmin',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.private-endpoint', 'azure.subnet'],
    },
    validationRules: { requiredFields: ['name', 'location', 'sku_name', 'administrator_login'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'postgresql', skuField: 'sku_name' },
  },

  {
    id: 'azure.sql-database',
    displayName: 'Azure SQL Database',
    provider: 'azurerm',
    category: 'Databases',
    componentType: 'azurerm_mssql_database',
    moduleId: 'sql-database',
    generationReady: true,
    version: '1.0.0',
    icon: 'sql',
    description: 'Azure SQL Server + Managed SQL Database.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('server_name', { required: true, placeholder: 'sql-core-dev' }),
        strField('database_name', { required: true, default: 'appdb' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku_name', { default: 'Basic', suggestions: ['Basic', 'S0', 'S1', 'GP_Gen5_2'] }),
        strField('administrator_login', { required: true, default: 'sqladminuser' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'SQL Database ID' },
      server_fqdn: { type: 'string', description: 'SQL Server FQDN' },
    },
    defaultProperties: {
      server_name: 'sql-core',
      database_name: 'appdb',
      location: 'centralindia',
      sku_name: 'Basic',
      administrator_login: 'sqladminuser',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.private-endpoint'],
    },
    validationRules: { requiredFields: ['server_name', 'database_name', 'location'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'sql', monthlyUsd: 15.0 },
  },

  {
    id: 'azure.key-vault',
    displayName: 'Key Vault',
    provider: 'azurerm',
    category: 'Security',
    componentType: 'azurerm_key_vault',
    moduleId: 'key-vault',
    generationReady: true,
    version: '1.0.0',
    icon: 'key_vault',
    description: 'Azure Key Vault with RBAC authorization, soft-delete, and purge protection.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'kv-platform-001', hint: '3-24 alphanumeric/hyphen chars' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku_name', { default: 'standard', suggestions: ['standard', 'premium'] }),
        boolField('enable_rbac_authorization', { default: true }),
        boolField('purge_protection_enabled', { default: true }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Key Vault ID' },
      vault_uri: { type: 'string', description: 'Key Vault URI' },
    },
    defaultProperties: {
      name: 'kv-platform-001',
      location: 'centralindia',
      sku_name: 'standard',
      enable_rbac_authorization: true,
      purge_protection_enabled: true,
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.private-endpoint'],
    },
    validationRules: { requiredFields: ['name', 'location', 'sku_name'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'key_vault', monthlyUsd: 0.03 },
  },

  {
    id: 'azure.app-service',
    displayName: 'App Service (Web App)',
    provider: 'azurerm',
    category: 'Application Services',
    componentType: 'azurerm_linux_web_app',
    moduleId: 'app-service',
    generationReady: true,
    version: '1.0.0',
    icon: 'webapp',
    description: 'Managed Linux App Service Plan + Web App for web & APIs.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'app-nextops-dev', hint: 'Globally unique Web App name' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku_name', { required: true, default: 'B1', suggestions: ['F1', 'B1', 'B2', 'S1', 'P1v3'], hint: 'App Service Plan SKU' }),
        boolField('https_only', { default: true, hint: 'Enforce HTTPS-only traffic' }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Web App ID' },
      default_hostname: { type: 'string', description: 'Default *.azurewebsites.net hostname' },
    },
    defaultProperties: {
      name: 'app-nextops',
      location: 'centralindia',
      sku_name: 'B1',
      https_only: true,
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.private-endpoint', 'azure.postgresql-flexible'],
    },
    validationRules: { requiredFields: ['name', 'location', 'sku_name'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'app_service', monthlyUsd: 12.41 },
  },

  {
    id: 'azure.load-balancer',
    displayName: 'Load Balancer',
    provider: 'azurerm',
    category: 'Networking',
    componentType: 'azurerm_lb',
    moduleId: 'networking',
    generationReady: true,
    version: '1.0.0',
    icon: 'lb',
    description: 'Standard Azure Load Balancer for L4 traffic distribution.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'lb-core-dev', hint: 'Load Balancer name' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku', { default: 'Standard', suggestions: ['Standard', 'Basic'] }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Load Balancer ID' },
    },
    defaultProperties: {
      name: 'lb-core',
      location: 'centralindia',
      sku: 'Standard',
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: ['azure.linux-vm', 'azure.vm-scale-set'],
    },
    validationRules: { requiredFields: ['name', 'location'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'lb', monthlyUsd: 18.25 },
  },

  {
    id: 'azure.log-analytics',
    displayName: 'Log Analytics Workspace',
    provider: 'azurerm',
    category: 'Monitoring',
    componentType: 'azurerm_log_analytics_workspace',
    moduleId: 'monitoring',
    generationReady: true,
    version: '1.0.0',
    icon: 'monitor',
    description: 'Centralized Azure Monitor Log Analytics workspace.',
    inputSchema: {
      kind: 'object',
      fields: [
        strField('name', { required: true, placeholder: 'law-platform-dev' }),
        strField('location', { required: true, default: 'centralindia', suggestions: AZURE_LOCATIONS }),
        strField('sku', { default: 'PerGB2018', suggestions: ['PerGB2018', 'CapacityReservation'] }),
        numField('retention_in_days', { default: 30 }),
        mapStrField('tags', { default: { managed_by: 'terraps' } }),
      ],
    },
    outputSchema: {
      id: { type: 'string', description: 'Workspace ID' },
      workspace_id: { type: 'string', description: 'Workspace GUID' },
    },
    defaultProperties: {
      name: 'law-platform',
      location: 'centralindia',
      sku: 'PerGB2018',
      retention_in_days: 30,
      tags: { managed_by: 'terraps' },
    },
    dependencyRules: {
      requiresParent: ['azure.resource-group'],
      allowedTargets: [],
    },
    validationRules: { requiredFields: ['name', 'location'] },
    providerRequirements: { azurerm: '~> 4.0' },
    costProfile: { type: 'monitoring', monthlyUsd: 10.0 },
  },
];

export const AZURE_CATALOG_MAP = new Map(AZURE_CATALOG.map((item) => [item.id, item]));

export function getCatalogItem(id) {
  return AZURE_CATALOG_MAP.get(id) || null;
}

export function listCatalog({ category } = {}) {
  if (!category) return AZURE_CATALOG;
  return AZURE_CATALOG.filter((c) => c.category.toLowerCase() === category.toLowerCase());
}
