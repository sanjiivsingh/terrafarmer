/**
 * Deterministic backend.tf generator for TerrAPS 2.0 environments.
 * Never embeds storage account keys, SAS tokens, or client secrets.
 */
export function generateBackendTf({ strategy = 'azurerm', envName = 'dev', backendConfig = {} }) {
  if (strategy === 'local') {
    return `terraform {
  backend "local" {
    path = "${envName}.terraform.tfstate"
  }
}
`;
  }

  const rg = backendConfig.resource_group_name || 'rg-terraform-state';
  const sa = backendConfig.storage_account_name || 'stterraformstate';
  const container = backendConfig.container_name || 'tfstate';
  const key = backendConfig.key || `${envName}.terraform.tfstate`;

  return `terraform {
  backend "azurerm" {
    resource_group_name  = "${rg}"
    storage_account_name = "${sa}"
    container_name       = "${container}"
    key                  = "${key}"
    use_azuread_auth     = true
  }
}
`;
}
