# TerrAPS 2.0 Architecture

## Overview

TerrAPS 2.0 extends the existing TerrAPS 1.x Terraform Studio with a visual Azure-first Infrastructure Engineering Platform built around a strict compiler pipeline:

```text
Visual Designer (@xyflow/react)
        │
        ▼
  Design JSON (canvas positions + component IDs)
        │
        ▼
  IR Schema Validation & Migration (v1.0)
        │
        ▼
  Infrastructure Intermediate Representation (IR)
        │
        ▼
  Dependency Graph Engine (topological order, cycle & missing-ref checks)
        │
        ▼
  Module Resolver (catalog contracts -> reusable Terraform modules)
        │
        ▼
  Deterministic Terraform Compiler (modules + dev/staging/prod + docs)
        │
        ▼
  Validation Engine (static + HCL parse + isolated terraform fmt/validate)
        │
        ▼
  Delivery (File Preview, ZIP Packager, GitHub Publisher with diff confirmation)
```

## Key Architectural Principles

1. **Canvas Decoupling**: React Flow node/edge IDs are purely visual. Infrastructure identity is anchored on stable `component.id` and `component.name` values in the IR.
2. **Compiler Independence**: `server/compiler/` has zero dependency on Express or React and can be invoked directly in unit/integration tests.
3. **Deterministic Output**: No timestamps or random IDs in generated `.tf` files; modules, variables, and outputs are emitted in stable sorted order.
4. **No Automatic Provisioning**: TerrAPS never executes `terraform apply` or embeds secrets/credentials in generated code.
5. **1.x Backward Compatibility**: All existing `/api/*` endpoints and Terraform Studio workflows remain intact.
