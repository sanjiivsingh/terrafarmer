/**
 * Deterministic reusable Terraform module generator for TerrAPS 2.0.
 * Every child module uses `for_each = var.configs` so multiple instances
 * are orchestrated cleanly from environment `terraform.tfvars`.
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
    title: 'Azure Resource Group Module (for_each)',
    description: 'Creates one or more Azure Resource Groups using `for_each = var.configs`.',
    main: `resource "azurerm_resource_group" "this" {
  for_each = var.configs

  name     = each.value.name
  location = each.value.location
  tags     = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Resource Group configurations."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Fallback tags applied to all Resource Groups."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_resource_group.this : k => v.id }
  description = "Map of Resource Group IDs."
}

output "names" {
  value       = { for k, v in azurerm_resource_group.this : k => v.name }
  description = "Map of Resource Group names."
}

output "locations" {
  value       = { for k, v in azurerm_resource_group.this : k => v.location }
  description = "Map of Resource Group locations."
}
`,
  },

  networking: {
    title: 'Azure Networking Module (for_each VNet, Subnet, Public IP)',
    description: 'Creates VNets, Subnets, and Public IPs using `for_each` over `var.configs`.',
    main: `resource "azurerm_virtual_network" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.resource_kind, "vnet") == "vnet" }

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  address_space       = each.value.address_space
  dns_servers         = length(try(each.value.dns_servers, [])) > 0 ? each.value.dns_servers : null
  tags                = try(each.value.tags, var.common_tags)
}

resource "azurerm_subnet" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.resource_kind, "") == "subnet" }

  name                 = each.value.name
  resource_group_name  = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  virtual_network_name = try(azurerm_virtual_network.this[each.value.vnet_key].name, each.value.virtual_network_name)
  address_prefixes     = each.value.address_prefixes
}

resource "azurerm_subnet_network_security_group_association" "this" {
  for_each = {
    for k, v in var.configs : k => v
    if try(v.resource_kind, "") == "subnet" && try(v.nsg_key, null) != null && contains(keys(var.nsg_ids), try(v.nsg_key, ""))
  }

  subnet_id                 = azurerm_subnet.this[each.key].id
  network_security_group_id = var.nsg_ids[each.value.nsg_key]
}

resource "azurerm_public_ip" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.resource_kind, "") == "public_ip" }

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  allocation_method   = try(each.value.allocation_method, "Static")
  sku                 = try(each.value.sku, "Standard")
  tags                = try(each.value.tags, var.common_tags)
}

resource "azurerm_lb" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.resource_kind, "") == "load_balancer" }

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  sku                 = try(each.value.sku, "Standard")
  tags                = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of networking configurations (vnet, subnet, public_ip)."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => Resource Group name."
}

variable "nsg_ids" {
  type        = map(string)
  default     = {}
  description = "Map of NSG key => NSG ID."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "vnet_ids" {
  value       = { for k, v in azurerm_virtual_network.this : k => v.id }
  description = "Map of VNet IDs."
}

output "subnet_ids" {
  value       = { for k, v in azurerm_subnet.this : k => v.id }
  description = "Map of Subnet IDs."
}

output "public_ip_ids" {
  value       = { for k, v in azurerm_public_ip.this : k => v.id }
  description = "Map of Public IP IDs."
}
`,
  },

  'network-security': {
    title: 'Azure Network Security Group Module (for_each)',
    description: 'Creates one or more Azure NSGs using `for_each = var.configs`.',
    main: `resource "azurerm_network_security_group" "this" {
  for_each = var.configs

  name                = each.value.name
  location            = try(each.value.location, var.default_location)
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  tags                = try(each.value.tags, var.common_tags)

  dynamic "security_rule" {
    for_each = try(each.value.allow_https_inbound, true) ? [1] : []
    content {
      name                       = "AllowHTTPSInbound"
      priority                   = 100
      direction                  = "Inbound"
      access                     = "Allow"
      protocol                   = "Tcp"
      source_port_range          = "*"
      destination_port_range     = "443"
      source_address_prefix      = try(each.value.source_address_prefix, "10.0.0.0/16")
      destination_address_prefix = "*"
    }
  }

  dynamic "security_rule" {
    for_each = try(each.value.allow_ssh_inbound, false) ? [1] : []
    content {
      name                       = "AllowSSHInbound"
      priority                   = 110
      direction                  = "Inbound"
      access                     = "Allow"
      protocol                   = "Tcp"
      source_port_range          = "*"
      destination_port_range     = "22"
      source_address_prefix      = try(each.value.source_address_prefix, "10.0.0.0/16")
      destination_address_prefix = "*"
    }
  }
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of NSG configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_network_security_group.this : k => v.id }
  description = "Map of NSG IDs."
}

output "names" {
  value       = { for k, v in azurerm_network_security_group.this : k => v.name }
  description = "Map of NSG names."
}
`,
  },

  'virtual-machine': {
    title: 'Azure Linux Virtual Machine Bundle Module (for_each)',
    description: 'Creates Linux VMs, NICs, optional Public IPs, Managed Identity, Boot Diagnostics, and CustomScript VM Extensions.',
    main: `resource "azurerm_public_ip" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.attach_public_ip, false) }

  name                = "\${each.value.name}-pip"
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  allocation_method   = "Static"
  sku                 = "Standard"
  tags                = try(each.value.tags, var.common_tags)
}

resource "azurerm_network_interface" "this" {
  for_each = var.configs

  name                = "\${each.value.name}-nic"
  location            = try(each.value.location, var.default_location)
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  tags                = try(each.value.tags, var.common_tags)

  ip_configuration {
    name                          = "internal"
    subnet_id                     = try(var.subnet_ids[each.value.subnet_key], each.value.subnet_id)
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = try(azurerm_public_ip.this[each.key].id, null)
  }
}

resource "azurerm_linux_virtual_machine" "this" {
  for_each = var.configs

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  size                = try(each.value.size, "Standard_B2s")
  admin_username      = try(each.value.admin_username, "azureuser")
  network_interface_ids = [
    azurerm_network_interface.this[each.key].id,
  ]

  admin_ssh_key {
    username   = try(each.value.admin_username, "azureuser")
    public_key = var.ssh_public_key
  }

  os_disk {
    caching              = "ReadWrite"
    storage_account_type = try(each.value.os_disk_type, "Standard_LRS")
  }

  source_image_reference {
    publisher = "Canonical"
    offer     = "0001-com-ubuntu-server-jammy"
    sku       = "22_04-lts-gen2"
    version   = "latest"
  }

  dynamic "identity" {
    for_each = try(each.value.enable_system_identity, true) ? [1] : []
    content {
      type = "SystemAssigned"
    }
  }

  dynamic "boot_diagnostics" {
    for_each = try(each.value.enable_boot_diagnostics, true) ? [1] : []
    content {}
  }

  tags = try(each.value.tags, var.common_tags)
}

resource "azurerm_virtual_machine_extension" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.install_vm_extension, false) }

  name                 = "\${each.value.name}-ext"
  virtual_machine_id   = azurerm_linux_virtual_machine.this[each.key].id
  publisher            = "Microsoft.Azure.Extensions"
  type                 = "CustomScript"
  type_handler_version = "2.1"

  settings = jsonencode({
    commandToExecute = try(each.value.extension_command, "echo Bootstrapped by TerrAPS")
  })

  tags = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Linux VM configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "subnet_ids" {
  type        = map(string)
  default     = {}
  description = "Map of Subnet key => Subnet ID."
}

variable "ssh_public_key" {
  type        = string
  description = "SSH public key for VM authentication."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_linux_virtual_machine.this : k => v.id }
  description = "Map of Linux VM IDs."
}

output "private_ips" {
  value       = { for k, v in azurerm_network_interface.this : k => v.private_ip_address }
  description = "Map of VM private IP addresses."
}
`,
  },

  'vm-scale-set': {
    title: 'Azure Linux VM Scale Set Module (for_each)',
    description: 'Creates one or more Linux VM Scale Sets using `for_each = var.configs`.',
    main: `resource "azurerm_linux_virtual_machine_scale_set" "this" {
  for_each = var.configs

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  sku                 = try(each.value.sku, "Standard_B2s")
  instances           = try(each.value.instances, 2)
  admin_username      = try(each.value.admin_username, "azureuser")

  admin_ssh_key {
    username   = try(each.value.admin_username, "azureuser")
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
      subnet_id = try(var.subnet_ids[each.value.subnet_key], each.value.subnet_id)
    }
  }

  tags = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of VMSS configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "subnet_ids" {
  type        = map(string)
  default     = {}
  description = "Map of Subnet key => Subnet ID."
}

variable "ssh_public_key" {
  type        = string
  description = "SSH public key."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_linux_virtual_machine_scale_set.this : k => v.id }
  description = "Map of VMSS IDs."
}
`,
  },

  'key-vault': {
    title: 'Azure Key Vault Module (for_each)',
    description: 'Creates one or more Azure Key Vaults using `for_each = var.configs`.',
    main: `data "azurerm_client_config" "current" {}

resource "azurerm_key_vault" "this" {
  for_each = var.configs

  name                       = each.value.name
  location                   = try(each.value.location, var.default_location)
  resource_group_name        = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = try(each.value.sku_name, "standard")
  enable_rbac_authorization  = try(each.value.enable_rbac_authorization, true)
  purge_protection_enabled   = try(each.value.purge_protection_enabled, true)
  soft_delete_retention_days = 7
  tags                       = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Key Vault configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_key_vault.this : k => v.id }
  description = "Map of Key Vault IDs."
}

output "vault_uris" {
  value       = { for k, v in azurerm_key_vault.this : k => v.vault_uri }
  description = "Map of Key Vault URIs."
}
`,
  },

  'storage-account': {
    title: 'Azure Storage Account Module (for_each)',
    description: 'Creates one or more Storage Accounts and private Blob Containers using `for_each`.',
    main: `resource "azurerm_storage_account" "this" {
  for_each = var.configs

  name                     = each.value.name
  resource_group_name      = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location                 = try(each.value.location, var.default_location)
  account_tier             = try(each.value.account_tier, "Standard")
  account_replication_type = try(each.value.account_replication_type, "LRS")
  min_tls_version          = "TLS1_2"
  tags                     = try(each.value.tags, var.common_tags)
}

resource "azurerm_storage_container" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.container_name, "") != "" }

  name                  = each.value.container_name
  storage_account_id    = azurerm_storage_account.this[each.key].id
  container_access_type = "private"
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Storage Account configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_storage_account.this : k => v.id }
  description = "Map of Storage Account IDs."
}

output "names" {
  value       = { for k, v in azurerm_storage_account.this : k => v.name }
  description = "Map of Storage Account names."
}
`,
  },

  postgresql: {
    title: 'Azure PostgreSQL Flexible Server Bundle Module (for_each)',
    description: 'Creates PostgreSQL Flexible Servers with automatic Private DNS Zone + VNet Link (when private) or Firewall Rules (when public).',
    main: `locals {
  pg_firewall_entries = flatten([
    for k, v in var.configs : [
      for idx, ip in try(v.allowed_firewall_ips, []) : {
        key        = "\${k}_fw_\${idx}"
        server_key = k
        ip         = ip
      }
    ] if try(v.public_network_access_enabled, false)
  ])
}

resource "azurerm_private_dns_zone" "pg" {
  for_each = {
    for k, v in var.configs : k => v
    if !try(v.public_network_access_enabled, false) && try(v.create_private_dns_zone, true)
  }

  name                = "\${each.value.name}.private.postgres.database.azure.com"
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  tags                = try(each.value.tags, var.common_tags)
}

resource "azurerm_private_dns_zone_virtual_network_link" "pg" {
  for_each = {
    for k, v in var.configs : k => v
    if !try(v.public_network_access_enabled, false) && try(v.create_private_dns_zone, true) && length(var.vnet_ids) > 0
  }

  name                  = "\${each.value.name}-vnet-link"
  resource_group_name   = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  private_dns_zone_name = azurerm_private_dns_zone.pg[each.key].name
  virtual_network_id    = values(var.vnet_ids)[0]
  tags                  = try(each.value.tags, var.common_tags)
}

resource "azurerm_postgresql_flexible_server" "this" {
  for_each = var.configs

  name                          = each.value.name
  resource_group_name           = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location                      = try(each.value.location, var.default_location)
  version                       = try(each.value.pg_version, "16")
  administrator_login           = try(each.value.administrator_login, "psqladmin")
  administrator_password        = var.administrator_password
  storage_mb                    = try(each.value.storage_mb, 32768)
  sku_name                      = try(each.value.sku_name, "B_Standard_B1ms")
  backup_retention_days         = try(each.value.backup_retention_days, 7)
  public_network_access_enabled = try(each.value.public_network_access_enabled, false)
  private_dns_zone_id           = try(azurerm_private_dns_zone.pg[each.key].id, null)
  tags                          = try(each.value.tags, var.common_tags)

  depends_on = [azurerm_private_dns_zone_virtual_network_link.pg]
}

resource "azurerm_postgresql_flexible_server_firewall_rule" "this" {
  for_each = { for item in local.pg_firewall_entries : item.key => item }

  name             = "allow-\${replace(each.value.ip, ".", "-")}"
  server_id        = azurerm_postgresql_flexible_server.this[each.value.server_key].id
  start_ip_address = each.value.ip
  end_ip_address   = each.value.ip
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of PostgreSQL Flexible Server configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "vnet_ids" {
  type        = map(string)
  default     = {}
  description = "Map of VNet IDs for Private DNS Zone links."
}

variable "administrator_password" {
  type        = string
  sensitive   = true
  description = "Admin password (provide securely via TF_VAR or Key Vault)."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_postgresql_flexible_server.this : k => v.id }
  description = "Map of PostgreSQL Server IDs."
}

output "fqdns" {
  value       = { for k, v in azurerm_postgresql_flexible_server.this : k => v.fqdn }
  description = "Map of PostgreSQL FQDNs."
}
`,
  },

  'sql-database': {
    title: 'Azure SQL Database Module (for_each)',
    description: 'Creates one or more Azure SQL Servers and Databases using `for_each = var.configs`.',
    main: `resource "azurerm_mssql_server" "this" {
  for_each = var.configs

  name                         = each.value.server_name
  resource_group_name          = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location                     = try(each.value.location, var.default_location)
  version                      = "12.0"
  administrator_login          = try(each.value.administrator_login, "sqladminuser")
  administrator_login_password = var.administrator_password
  minimum_tls_version          = "1.2"
  tags                         = try(each.value.tags, var.common_tags)
}

resource "azurerm_mssql_database" "this" {
  for_each = var.configs

  name      = try(each.value.database_name, "appdb")
  server_id = azurerm_mssql_server.this[each.key].id
  sku_name  = try(each.value.sku_name, "Basic")
  tags      = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Azure SQL configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "administrator_password" {
  type        = string
  sensitive   = true
  description = "SQL admin password."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_mssql_database.this : k => v.id }
  description = "Map of SQL Database IDs."
}
`,
  },

  'private-endpoint': {
    title: 'Azure Private Endpoint & Private DNS Module (for_each)',
    description: 'Creates Private Endpoints and Private DNS Zones using `for_each`.',
    main: `resource "azurerm_private_endpoint" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.resource_kind, "private_endpoint") == "private_endpoint" }

  name                = each.value.name
  location            = try(each.value.location, var.default_location)
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  subnet_id           = try(var.subnet_ids[each.value.subnet_key], each.value.subnet_id)

  private_service_connection {
    name                           = "\${each.value.name}-psc"
    private_connection_resource_id = try(var.target_ids[each.value.target_key], each.value.private_connection_resource_id)
    subresource_names              = [try(each.value.subresource_name, "vault")]
    is_manual_connection           = false
  }

  tags = try(each.value.tags, var.common_tags)
}

resource "azurerm_private_dns_zone" "this" {
  for_each = { for k, v in var.configs : k => v if try(v.resource_kind, "") == "private_dns_zone" }

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  tags                = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Private Endpoint / Private DNS Zone configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "subnet_ids" {
  type        = map(string)
  default     = {}
  description = "Map of Subnet key => ID."
}

variable "target_ids" {
  type        = map(string)
  default     = {}
  description = "Map of target PaaS resource key => ID."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "endpoint_ids" {
  value       = { for k, v in azurerm_private_endpoint.this : k => v.id }
  description = "Map of Private Endpoint IDs."
}

output "dns_zone_ids" {
  value       = { for k, v in azurerm_private_dns_zone.this : k => v.id }
  description = "Map of Private DNS Zone IDs."
}
`,
  },

  'app-service': {
    title: 'Azure App Service Module (for_each)',
    description: 'Creates App Service Plans and Linux Web Apps using `for_each = var.configs`.',
    main: `resource "azurerm_service_plan" "this" {
  for_each = var.configs

  name                = "\${each.value.name}-asp"
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  os_type             = "Linux"
  sku_name            = try(each.value.sku_name, "B1")
  tags                = try(each.value.tags, var.common_tags)
}

resource "azurerm_linux_web_app" "this" {
  for_each = var.configs

  name                = each.value.name
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  location            = try(each.value.location, var.default_location)
  service_plan_id     = azurerm_service_plan.this[each.key].id
  https_only          = try(each.value.https_only, true)

  site_config {}

  tags = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of App Service configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_linux_web_app.this : k => v.id }
  description = "Map of Web App IDs."
}

output "default_hostnames" {
  value       = { for k, v in azurerm_linux_web_app.this : k => v.default_hostname }
  description = "Map of default Web App hostnames."
}
`,
  },

  monitoring: {
    title: 'Azure Log Analytics Workspace Module (for_each)',
    description: 'Creates one or more Log Analytics Workspaces using `for_each = var.configs`.',
    main: `resource "azurerm_log_analytics_workspace" "this" {
  for_each = var.configs

  name                = each.value.name
  location            = try(each.value.location, var.default_location)
  resource_group_name = try(var.resource_groups[each.value.resource_group_key], each.value.resource_group_name)
  sku                 = try(each.value.sku, "PerGB2018")
  retention_in_days   = try(each.value.retention_in_days, 30)
  tags                = try(each.value.tags, var.common_tags)
}
`,
    variables: `variable "configs" {
  type        = map(any)
  default     = {}
  description = "Map of Log Analytics Workspace configurations."
}

variable "resource_groups" {
  type        = map(string)
  default     = {}
  description = "Map of Resource Group key => name."
}

variable "default_location" {
  type        = string
  default     = "centralindia"
  description = "Default Azure region."
}

variable "common_tags" {
  type        = map(string)
  default     = {}
  description = "Common tags."
}
`,
    outputs: `output "ids" {
  value       = { for k, v in azurerm_log_analytics_workspace.this : k => v.id }
  description = "Map of Log Analytics Workspace IDs."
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
