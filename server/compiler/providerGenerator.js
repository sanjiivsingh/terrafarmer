/**
 * Deterministic provider.tf generator for TerrAPS 2.0 environments.
 */
export function generateProvidersTf(terraformVersion = '>= 1.5.0', providerVersion = '~> 4.0') {
  return `terraform {
  required_version = "${terraformVersion}"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "${providerVersion}"
    }
  }
}

provider "azurerm" {
  features {}
}
`;
}
