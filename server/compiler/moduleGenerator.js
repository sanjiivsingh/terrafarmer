/**
 * Deterministic reusable Terraform module generator for TerrAPS 2.0.
 * Every module emits: main.tf, variables.tf, outputs.tf, versions.tf, README.md.
 */

function versionsTf(tfVersion = '>= 1.5.0') {
  return `terraform {
  required_version = "${tfVersion}"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }
}
`;
}

const MODULE_TEMPLATES = {
  'resource-group': {
    title: 'Azure Resource Group Module',
    description: 'Creates an Azure Resource Group with standardized tagging.',
    main: `resource "azurerm_resource_group" "this" {
  name     = var.name
  location = var.location
  tags     = var.tags
}
`,
    variables: `variable "name" {
  type        = string
  description = "Name of the Azure Resource Group."
}

variable "location" {
  type        = string
  description = "Azure region for the Resource Group."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Tags applied to the Resource Group."
}
`,
    outputs: `output "id" {
  value       = azurerm_resource_group.this.id
  description = "Resource Group ID."
}

output "name" {
  value       = azurerm_resource_group.this.name
  description = "Resource Group name."
}

output "location" {
  value       = azurerm_resource_group.this.location
  description = "Resource Group location."
}
`,
  },

  networking: {
    title: 'Azure Networking Module (VNet, Subnet, Public IP)',
    description: 'Reusable Azure networking building block supporting VNet, Subnet, and Public IP.',
    main: `resource "azurerm_virtual_network" "this" {
  count               = var.resource_kind == "vnet" ? 1 : 0
  name                = var.name
  resource_group_name = var.resource_group_name
  location            = var.location
  address_space       = var.address_space
  dns_servers         = length(var.dns_servers) > 0 ? var.dns_servers : null
  tags                = var.tags
}

resource "azurerm_subnet" "this" {
  count                = var.resource_kind == "subnet" ? 1 : 0
  name                 = var.name
  resource_group_name  = var.resource_group_name
  virtual_network_name = var.virtual_network_name
  address_prefixes     = var.address_prefixes
}

resource "azurerm_subnet_network_security_group_association" "this" {
  count                     = var.resource_kind == "subnet" && var.network_security_group_id != null ? 1 : 0
  subnet_id                 = azurerm_subnet.this[0].id
  network_security_group_id = var.network_security_group_id
}

resource "azurerm_public_ip" "this" {
  count               = var.resource_kind == "public_ip" ? 1 : 0
  name                = var.name
  resource_group_name = var.resource_group_name
  location            = var.location
  allocation_method   = var.allocation_method
  sku                 = var.sku
  tags                = var.tags
}
`,
    variables: `variable "resource_kind" {
  type        = string
  default     = "vnet"
  description = "Kind of networking resource: vnet, subnet, or public_ip."
}

variable "name" {
  type        = string
  description = "Resource name."
}

variable "resource_group_name" {
  type        = string
  description = "Target Resource Group name."
}

variable "location" {
  type        = string
  default     = "centralindia"
  description = "Azure region."
}

variable "address_space" {
  type        = list(string)
  default     = ["10.0.0.0/16"]
  description = "VNet CIDR address space."
}

variable "dns_servers" {
  type        = list(string)
  default     = []
  description = "Custom DNS servers."
}

variable "virtual_network_name" {
  type        = string
  default     = ""
  description = "Parent VNet name (for subnets)."
}

variable "address_prefixes" {
  type        = list(string)
  default     = ["10.0.1.0/24"]
  description = "Subnet address prefixes."
}

variable "network_security_group_id" {
  type        = string
  default     = null
  description = "Optional NSG ID to associate with the subnet."
}

variable "allocation_method" {
  type        = string
  default     = "Static"
  description = "Public IP allocation method."
}

variable "sku" {
  type        = string
  default     = "Standard"
  description = "Public IP SKU."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value = coalesce(
    try(azurerm_virtual_network.this[0].id, null),
    try(azurerm_subnet.this[0].id, null),
    try(azurerm_public_ip.this[0].id, null),
    ""
  )
  description = "Networking resource ID."
}

output "name" {
  value       = var.name
  description = "Networking resource name."
}

output "ip_address" {
  value       = try(azurerm_public_ip.this[0].ip_address, null)
  description = "Public IP address when resource_kind is public_ip."
}
`,
  },

  'network-security': {
    title: 'Azure Network Security Group Module',
    description: 'Creates an Azure NSG with baseline HTTPS/SSH rules.',
    main: `resource "azurerm_network_security_group" "this" {
  name                = var.name
  location            = var.location
  resource_group_name = var.resource_group_name
  tags                = var.tags

  dynamic "security_rule" {
    for_each = var.allow_https_inbound ? [1] : []
    content {
      name                       = "AllowHTTPSInbound"
      priority                   = 100
      direction                  = "Inbound"
      access                     = "Allow"
      protocol                   = "Tcp"
      source_port_range          = "*"
      destination_port_range     = "443"
      source_address_prefix      = var.source_address_prefix
      destination_address_prefix = "*"
    }
  }

  dynamic "security_rule" {
    for_each = var.allow_ssh_inbound ? [1] : []
    content {
      name                       = "AllowSSHInbound"
      priority                   = 110
      direction                  = "Inbound"
      access                     = "Allow"
      protocol                   = "Tcp"
      source_port_range          = "*"
      destination_port_range     = "22"
      source_address_prefix      = var.source_address_prefix
      destination_address_prefix = "*"
    }
  }
}
`,
    variables: `variable "name" {
  type        = string
  description = "NSG name."
}

variable "resource_group_name" {
  type        = string
  description = "Target Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "allow_https_inbound" {
  type        = bool
  default     = true
  description = "Allow inbound TCP/443."
}

variable "allow_ssh_inbound" {
  type        = bool
  default     = false
  description = "Allow inbound TCP/22."
}

variable "source_address_prefix" {
  type        = string
  default     = "10.0.0.0/16"
  description = "Allowed source CIDR prefix."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_network_security_group.this.id
  description = "NSG ID."
}

output "name" {
  value       = azurerm_network_security_group.this.name
  description = "NSG name."
}
`,
  },

  'virtual-machine': {
    title: 'Azure Linux Virtual Machine Module',
    description: 'Creates a Linux VM with NIC and SSH key authentication (no hardcoded credentials).',
    main: `resource "azurerm_network_interface" "this" {
  name                = "\${var.name}-nic"
  location            = var.location
  resource_group_name = var.resource_group_name
  tags                = var.tags

  ip_configuration {
    name                          = "internal"
    subnet_id                     = var.subnet_id
    private_ip_address_allocation = "Dynamic"
  }
}

resource "azurerm_linux_virtual_machine" "this" {
  name                = var.name
  resource_group_name = var.resource_group_name
  location            = var.location
  size                = var.size
  admin_username      = var.admin_username
  network_interface_ids = [
    azurerm_network_interface.this.id,
  ]

  admin_ssh_key {
    username   = var.admin_username
    public_key = var.ssh_public_key
  }

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = var.os_disk_type
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "0001-com-ubuntu-server-jammy"
    sku       = "22_04-lts-gen2"
    version   = "latest"
  }

  tags = var.tags
}
`,
    variables: `variable "name" {
  type        = string
  description = "Virtual machine name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "subnet_id" {
  type        = string
  description = "Target Subnet ID."
}

variable "size" {
  type        = string
  default     = "Standard_B2s"
  description = "Azure VM size SKU."
}

variable "admin_username" {
  type        = string
  default     = "azureuser"
  description = "Linux admin username."
}

variable "ssh_public_key" {
  type        = string
  description = "SSH public key for VM access (provide via tfvars or CI secret)."
}

variable "os_disk_type" {
  type        = string
  default     = "Standard_LRS"
  description = "Managed OS disk SKU."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_linux_virtual_machine.this.id
  description = "Linux VM ID."
}

output "private_ip_address" {
  value       = azurerm_network_interface.this.private_ip_address
  description = "Private IP address of the VM NIC."
}
`,
  },

  'vm-scale-set': {
    title: 'Azure Linux VM Scale Set Module',
    description: 'Creates an Azure Linux Virtual Machine Scale Set.',
    main: `resource "azurerm_linux_virtual_machine_scale_set" "this" {
  name                = var.name
  resource_group_name = var.resource_group_name
  location            = var.location
  sku                 = var.sku
  instances           = var.instances
  admin_username      = var.admin_username

  admin_ssh_key {
    username   = var.admin_username
    public_key = var.ssh_public_key
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "0001-com-ubuntu-server-jammy"
    sku       = "22_04-lts-gen2"
    version   = "latest"
  }

  os_disk {
    storage_account_type = "Standard_LRS"
    caching              = "ReadWrite"
  }

  network_interface {
    name    = "nic"
    primary = true

    ip_configuration {
      name      = "internal"
      primary   = true
      subnet_id = var.subnet_id
    }
  }

  tags = var.tags
}
`,
    variables: `variable "name" {
  type        = string
  description = "VMSS name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "subnet_id" {
  type        = string
  description = "Target Subnet ID."
}

variable "sku" {
  type        = string
  default     = "Standard_B2s"
  description = "VMSS SKU."
}

variable "instances" {
  type        = number
  default     = 2
  description = "Instance count."
}

variable "admin_username" {
  type        = string
  default     = "azureuser"
  description = "Admin username."
}

variable "ssh_public_key" {
  type        = string
  description = "SSH public key."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_linux_virtual_machine_scale_set.this.id
  description = "VMSS ID."
}
`,
  },

  'key-vault': {
    title: 'Azure Key Vault Module',
    description: 'Creates an Azure Key Vault with RBAC authorization and purge protection.',
    main: `data "azurerm_client_config" "current" {}

resource "azurerm_key_vault" "this" {
  name                       = var.name
  location                   = var.location
  resource_group_name        = var.resource_group_name
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = var.sku_name
  enable_rbac_authorization  = var.enable_rbac_authorization
  purge_protection_enabled   = var.purge_protection_enabled
  soft_delete_retention_days = 7
  tags                       = var.tags
}
`,
    variables: `variable "name" {
  type        = string
  description = "Globally unique Key Vault name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "sku_name" {
  type        = string
  default     = "standard"
  description = "Key Vault SKU."
}

variable "enable_rbac_authorization" {
  type        = bool
  default     = true
  description = "Use Azure RBAC for Key Vault data plane."
}

variable "purge_protection_enabled" {
  type        = bool
  default     = true
  description = "Enable purge protection."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_key_vault.this.id
  description = "Key Vault ID."
}

output "vault_uri" {
  value       = azurerm_key_vault.this.vault_uri
  description = "Key Vault URI."
}
`,
  },

  'storage-account': {
    title: 'Azure Storage Account Module',
    description: 'Creates an Azure Storage Account and private Blob Container.',
    main: `resource "azurerm_storage_account" "this" {
  name                     = var.name
  resource_group_name      = var.resource_group_name
  location                 = var.location
  account_tier             = var.account_tier
  account_replication_type = var.account_replication_type
  min_tls_version          = "TLS1_2"
  tags                     = var.tags
}

resource "azurerm_storage_container" "this" {
  count                 = var.container_name != "" ? 1 : 0
  name                  = var.container_name
  storage_account_id    = azurerm_storage_account.this.id
  container_access_type = "private"
}
`,
    variables: `variable "name" {
  type        = string
  description = "Globally unique storage account name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "account_tier" {
  type        = string
  default     = "Standard"
  description = "Storage account tier."
}

variable "account_replication_type" {
  type        = string
  default     = "LRS"
  description = "Replication type."
}

variable "container_name" {
  type        = string
  default     = "assets"
  description = "Default blob container name."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_storage_account.this.id
  description = "Storage Account ID."
}

output "name" {
  value       = azurerm_storage_account.this.name
  description = "Storage Account name."
}

output "primary_blob_endpoint" {
  value       = azurerm_storage_account.this.primary_blob_endpoint
  description = "Primary Blob endpoint."
}
`,
  },

  postgresql: {
    title: 'Azure PostgreSQL Flexible Server Module',
    description: 'Creates an Azure Database for PostgreSQL Flexible Server.',
    main: `resource "azurerm_postgresql_flexible_server" "this" {
  name                   = var.name
  resource_group_name    = var.resource_group_name
  location               = var.location
  version                = var.pg_version
  administrator_login    = var.administrator_login
  administrator_password = var.administrator_password
  storage_mb             = var.storage_mb
  sku_name               = var.sku_name
  tags                   = var.tags
}
`,
    variables: `variable "name" {
  type        = string
  description = "PostgreSQL server name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "sku_name" {
  type        = string
  default     = "B_Standard_B1ms"
  description = "PostgreSQL SKU."
}

variable "storage_mb" {
  type        = number
  default     = 32768
  description = "Storage size in MB."
}

variable "pg_version" {
  type        = string
  default     = "16"
  description = "PostgreSQL major version."
}

variable "administrator_login" {
  type        = string
  default     = "psqladmin"
  description = "Admin login."
}

variable "administrator_password" {
  type        = string
  sensitive   = true
  description = "Admin password (provide securely via environment variable or Key Vault)."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_postgresql_flexible_server.this.id
  description = "PostgreSQL Flexible Server ID."
}

output "fqdn" {
  value       = azurerm_postgresql_flexible_server.this.fqdn
  description = "PostgreSQL FQDN."
}
`,
  },

  'sql-database': {
    title: 'Azure SQL Database Module',
    description: 'Creates an Azure SQL Server and Managed SQL Database.',
    main: `resource "azurerm_mssql_server" "this" {
  name                         = var.server_name
  resource_group_name          = var.resource_group_name
  location                     = var.location
  version                      = "12.0"
  administrator_login          = var.administrator_login
  administrator_login_password = var.administrator_password
  minimum_tls_version          = "1.2"
  tags                         = var.tags
}

resource "azurerm_mssql_database" "this" {
  name      = var.database_name
  server_id = azurerm_mssql_server.this.id
  sku_name  = var.sku_name
  tags      = var.tags
}
`,
    variables: `variable "server_name" {
  type        = string
  description = "SQL Server name."
}

variable "database_name" {
  type        = string
  default     = "appdb"
  description = "SQL Database name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "sku_name" {
  type        = string
  default     = "Basic"
  description = "Database SKU."
}

variable "administrator_login" {
  type        = string
  default     = "sqladminuser"
  description = "SQL admin login."
}

variable "administrator_password" {
  type        = string
  sensitive   = true
  description = "SQL admin password (provide securely)."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_mssql_database.this.id
  description = "SQL Database ID."
}

output "server_fqdn" {
  value       = azurerm_mssql_server.this.fully_qualified_domain_name
  description = "SQL Server FQDN."
}
`,
  },

  'private-endpoint': {
    title: 'Azure Private Endpoint & Private DNS Module',
    description: 'Creates Private Link Endpoints and Private DNS Zones.',
    main: `resource "azurerm_private_endpoint" "this" {
  count               = var.resource_kind == "private_endpoint" ? 1 : 0
  name                = var.name
  location            = var.location
  resource_group_name = var.resource_group_name
  subnet_id           = var.subnet_id

  private_service_connection {
    name                           = "\${var.name}-psc"
    private_connection_resource_id = var.private_connection_resource_id
    subresource_names              = [var.subresource_name]
    is_manual_connection           = false
  }

  tags = var.tags
}

resource "azurerm_private_dns_zone" "this" {
  count               = var.resource_kind == "private_dns_zone" ? 1 : 0
  name                = var.name
  resource_group_name = var.resource_group_name
  tags                = var.tags
}
`,
    variables: `variable "resource_kind" {
  type        = string
  default     = "private_endpoint"
  description = "private_endpoint or private_dns_zone."
}

variable "name" {
  type        = string
  description = "Resource name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  default     = "centralindia"
  description = "Azure region."
}

variable "subnet_id" {
  type        = string
  default     = ""
  description = "Subnet ID for private endpoint."
}

variable "private_connection_resource_id" {
  type        = string
  default     = ""
  description = "Target PaaS resource ID."
}

variable "subresource_name" {
  type        = string
  default     = "vault"
  description = "Private Link subresource name."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value = coalesce(
    try(azurerm_private_endpoint.this[0].id, null),
    try(azurerm_private_dns_zone.this[0].id, null),
    ""
  )
  description = "Private Link resource ID."
}

output "name" {
  value       = var.name
  description = "Resource name."
}

output "private_ip_address" {
  value       = try(azurerm_private_endpoint.this[0].private_service_connection[0].private_ip_address, null)
  description = "Private IP address."
}
`,
  },

  monitoring: {
    title: 'Azure Log Analytics Workspace Module',
    description: 'Creates an Azure Monitor Log Analytics Workspace.',
    main: `resource "azurerm_log_analytics_workspace" "this" {
  name                = var.name
  location            = var.location
  resource_group_name = var.resource_group_name
  sku                 = var.sku
  retention_in_days   = var.retention_in_days
  tags                = var.tags
}
`,
    variables: `variable "name" {
  type        = string
  description = "Workspace name."
}

variable "resource_group_name" {
  type        = string
  description = "Resource Group name."
}

variable "location" {
  type        = string
  description = "Azure region."
}

variable "sku" {
  type        = string
  default     = "PerGB2018"
  description = "Workspace SKU."
}

variable "retention_in_days" {
  type        = number
  default     = 30
  description = "Log retention in days."
}

variable "tags" {
  type        = map(string)
  default     = {}
  description = "Resource tags."
}
`,
    outputs: `output "id" {
  value       = azurerm_log_analytics_workspace.this.id
  description = "Log Analytics Workspace ID."
}

output "workspace_id" {
  value       = azurerm_log_analytics_workspace.this.workspace_id
  description = "Log Analytics Workspace GUID."
}
`,
  },
};

export function generateModuleFiles(moduleId, terraformVersion = '>= 1.5.0') {
  const tpl = MODULE_TEMPLATES[moduleId];
  if (!tpl) {
    throw new Error(`No Terraform module template registered for "${moduleId}".`);
  }

  const readme = `# ${tpl.title}

${tpl.description}

> Generated by TerrAPS 2.0 (One Point Solutions).
`;

  return {
    [`modules/${moduleId}/main.tf`]: tpl.main,
    [`modules/${moduleId}/variables.tf`]: tpl.variables,
    [`modules/${moduleId}/outputs.tf`]: tpl.outputs,
    [`modules/${moduleId}/versions.tf`]: versionsTf(terraformVersion),
    [`modules/${moduleId}/README.md`]: readme,
  };
}
