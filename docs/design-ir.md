# TerrAPS 2.0 Infrastructure Intermediate Representation (IR)

**Current Schema Version:** `1.0`

## Structure

```json
{
  "schemaVersion": "1.0",
  "project": {
    "id": "proj-1",
    "name": "azure-platform",
    "description": "Production Azure foundation",
    "provider": "azurerm",
    "terraformVersion": ">= 1.5.0",
    "defaultLocation": "centralindia",
    "backendStrategy": "azurerm",
    "moduleStrategy": "reusable"
  },
  "components": [
    {
      "id": "rg-main",
      "catalogId": "azure.resource-group",
      "name": "main",
      "properties": {
        "name": "rg-platform-dev",
        "location": "centralindia",
        "tags": { "managed_by": "terraps" }
      },
      "position": { "x": 80, "y": 80 }
    }
  ],
  "relationships": [
    {
      "id": "rel-1",
      "source": "rg-main",
      "target": "vnet-main",
      "type": "containment"
    }
  ],
  "environments": {
    "dev": { "enabled": true, "location": "centralindia", "overrides": {}, "backend": {} },
    "staging": { "enabled": true, "location": "centralindia", "overrides": {}, "backend": {} },
    "prod": { "enabled": true, "location": "centralindia", "overrides": {}, "backend": {} }
  },
  "patternRefs": []
}
```

## Relationship Types

- `containment`: Parent resource hosts/owns child resource (e.g., Resource Group -> VNet, VNet -> Subnet).
- `reference`: Input/output reference between modules.
- `network`: Network association (e.g., Subnet -> VM / Private Endpoint).
- `security`: Security association (e.g., NSG -> Subnet).
- `peering`: Bidirectional or unidirectional VNet peering.
- `depends_on`: Explicit Terraform `depends_on` (used only when implicit references are insufficient).
