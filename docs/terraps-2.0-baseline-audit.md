# TerrAPS 2.0 — Baseline Repository Audit

**Date:** 2026-12-08  
**Branch:** `feature/terraps-2.0` (branched from `main` at `39c9682`)  
**Baseline Version:** `1.1.0`

## 1. Repository & Stack Summary

- **Frontend (`client/`)**: React 19.0.0, TypeScript ~5.7.2, Tailwind CSS 4.0.0, Vite 6.1.0, `lucide-react` 0.475.0.
- **Backend (`server/`)**: Node.js 22 ES Modules, Express 4.21.2, `cors` 2.8.5, `@cdktf/hcl2json` 0.20.9.
- **Containerization**: Multi-stage `Dockerfile` (`node:22-alpine`), installs `git` in runtime stage, serves built `client/dist` on port `4000`.
- **Local CLI**: `Terraform v1.17.2` installed at `/opt/homebrew/bin/terraform` (optional in Docker runtime).

## 2. Existing Backend Modules

| File | Responsibility | Notes |
|---|---|---|
| `server/index.js` | Express server & all `/api/*` routes | Contains duplicated `/api/schema/parse-type` handler; all routes in single file |
| `server/hclSchema.js` | Variable schema parsing from `variables.tf` & `terraform.tfvars` | Supports primitives, lists, sets, maps, objects, nested objects, defaults, sensitive, unknown tfvars field preservation |
| `server/hclInference.js` | Usage-based type inference when explicit `type` is missing | Scans local `.tf` and child modules |
| `server/hclInfraBlocks.js` | `backend` & `required_providers` discovery and HCL serialization | Supports `azurerm`, `local`, `s3`, `gcs`, `remote` |
| `server/hclSerializer.js` | Deterministic `terraform.tfvars` serialization | Safe HCL formatting |
| `server/hints.js` | Dependency tiering & field hints/suggestions | Azure-aware field hints |
| `server/finops.js` | Live Azure Retail Pricing API estimator + fallbacks | Estimates monthly USD/INR across VMs, App Services, PostgreSQL/SQL, AppGW, LB, Bastion, Storage, KeyVault, DNS, RG, VNet/Subnets |

## 3. Existing Frontend Modules

| File | Responsibility |
|---|---|
| `client/src/App.tsx` | Landing hero, source scanner (local folder / GitHub / browser File System Access API), root selector, 3-tab studio (`Variables`, `Backend`, `Providers`), Live HCL & FinOps sidebar, direct folder save-back |
| `client/src/components/FieldRenderer.tsx` | Recursive dynamic HCL form renderer with inline type override, map key renaming, list management, suggestions |
| `client/src/components/BackendEditor.tsx` | Backend type & attribute editor |
| `client/src/components/ProvidersEditor.tsx` | Terraform `required_version` & `required_providers` editor |
| `client/src/components/ResourceIcon.tsx` | Animated TerrAPS logo & resource icons |
| `client/src/types.ts` | Shared TypeScript interfaces |
| `client/src/index.css` | Tailwind 4 + 5 CSS variable themes (`emerald`, `amber`, `violet`, `slate`, `ocean`) + Light/Dark mode |

## 4. Baseline Build & Test Status

- `npm run build` (`tsc -b && vite build`): **PASS** (724ms, 0 TypeScript errors).
- Automated test suite: **None existed** at baseline (`tests/` directory absent).

## 5. Architectural Gaps for TerrAPS 2.0

1. No `/api/v2` modular routes, controllers, or persistent project store.
2. No schema-driven Azure infrastructure catalog or editable architecture patterns.
3. No Formal Infrastructure Intermediate Representation (IR) or Dependency Graph Engine.
4. No multi-environment Terraform project compiler (`modules/`, `environments/{dev,staging,prod}/`, `docs/`).
5. No `@xyflow/react` visual infrastructure designer canvas.
6. No multi-level validation engine (`terraform fmt` / `validate` in isolated workspace + static IR/contract checks).
7. No ZIP packager or authenticated GitHub publishing workflow with diff preview.
