# TerrAPS 2.0 Component Catalog Schema

Every component in `server/catalog/azure/` is defined by a declarative contract:

- `id`: Stable catalog identifier (e.g. `azure.virtual-network`)
- `displayName`: Human-readable name
- `provider`: `"azurerm"`
- `category`: `Resource Management` | `Networking` | `Compute` | `Storage` | `Databases` | `Security` | `Identity` | `Monitoring` | `Application Services`
- `componentType`: Terraform resource/module domain type
- `moduleId`: Target reusable module in `modules/<moduleId>/`
- `generationReady`: Boolean flag (`true` only when module template, contract, and tests exist)
- `version`: Catalog contract version
- `description`: Short summary
- `inputSchema`: `TypeNode` + field hints compatible with `FieldRenderer.tsx`
- `outputSchema`: Declared Terraform outputs (`id`, `name`, etc.)
- `defaultProperties`: Safe default values (no secrets)
- `dependencyRules`: Allowed/required parent or peer component types
- `validationRules`: Required fields, CIDR/naming/port constraints
- `providerRequirements`: Required Terraform provider version constraints
