<div align="center">

# TerraFarmer

**Sow Cloud Infra. Harvest Production Terraform. — Visual Azure Designer, `for_each` Module Compiler & `terraform.tfvars` Studio**

[![Live](https://img.shields.io/badge/Live-terrafarmer.oneps.in-059669?style=flat-square)](https://terrafarmer.oneps.in/)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-09090B?style=flat-square&logo=nodedotjs&logoColor=10B981)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19%20%2B%20TypeScript-0284C7?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com/)
[![Terraform HCL2](https://img.shields.io/badge/HCL2-@cdktf%2Fhcl2json-7C3AED?style=flat-square&logo=terraform&logoColor=white)](https://www.terraform.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-09090B?style=flat-square)](./LICENSE)

![TerraFarmer Preview](./docs/terrafarmer-preview.png)

</div>

---

## What TerrAPS 2.0 Delivers

**TerrAPS 2.0** (*One Point Solutions for Terraform*) combines a **Visual Azure Infrastructure Engineering Platform** with the **Terraform Studio (1.x)** in one unified control plane — live at **[terraps.oneps.in](https://terraps.oneps.in/)**.

### 1. Visual Infrastructure Designer (`@xyflow/react`)
- **Drag-and-Drop Azure Catalog (14 Generation-Ready Services)**: Resource Group, Virtual Network, Subnet, Network Security Group, Public IP, Private Endpoint, Private DNS Zone, Linux VM, VM Scale Set, Storage Account, PostgreSQL Flexible Server, Azure SQL Database, Key Vault, and Log Analytics Workspace.
- **Box Selection, Pan, Undo/Redo & Quick Delete**: Click-and-drag marquee selection, node/edge deletion, duplication, and per-environment overrides (`dev`, `staging`, `prod`, or custom `+env`).
- **Schema-Driven Property Inspector**: Powered by `FieldRenderer` — supports `instances` scaling (`for_each`), inline type overrides, and safe logical renaming without breaking dependency edges.

### 2. `for_each` Child Modules & Deterministic Compiler
- **IR → Dependency Graph → Module Resolver → Compiler Pipeline**: Decoupled from canvas UI events; detects cycles and missing parent dependencies.
- **Reusable `for_each = var.configs` Modules**: Generates `modules/<mod>/{main,variables,outputs,versions}.tf` + `README.md`.
- **Flexible Folder Layouts**:
  - **Multi-Env**: `modules/` + `environments/{dev,staging,prod}/` (with isolated state & `terraform.tfvars` + `terraform.tfvars.example`).
  - **Single Root**: `modules/` + root `main.tf`, `variables.tf`, `terraform.tfvars`, `providers.tf`, `backend.tf`.
- **5 Editable Azure Architecture Patterns**: Three-Tier Architecture, Azure Landing Zone Foundation, Hub-and-Spoke Architecture, Secure Web Application, and Private PaaS Architecture.

### 3. VS Code-Style Explorer, Validation, ZIP & GitHub Publishing
- **Collapsible Folder Tree & Line-Numbered Editor**: Inspect all generated modules, environments, and docs before exporting.
- **Multi-Level Validation Engine**: IR schema, dependency graph, `@cdktf/hcl2json` parsing, and isolated `terraform fmt -check` / `validate`.
- **Delivery**: One-click **ZIP Download** (`jszip`) or **GitHub Publishing** with repo creation, branch selection, file diff preview, and explicit commit confirmation.
- **Live FinOps Cost Estimation**: Azure Retail Pricing API integration across all environments (`$ USD` ↔ `₹ INR`).

### 4. Preserved Terraform Studio (1.x)
- Scan **any existing local folder** (Windows/macOS/Linux via File System Access API with direct save-back) or **GitHub repository URL**.
- Parse `variables.tf`, infer untyped/`dynamic` schemas, edit `terraform.tfvars`, `backend.tf`, and `provider.tf`, and estimate live monthly Azure costs.

---

## Architecture & Docs

- [Architecture Overview](./docs/architecture.md)
- [Infrastructure IR v1.0](./docs/design-ir.md)
- [Azure Catalog Schema](./docs/catalog-schema.md)
- [Generated Project Standard](./docs/generated-project-standard.md)
- [Baseline Audit](./docs/terraps-2.0-baseline-audit.md) & [Progress Log](./docs/terraps-2.0-progress.md)

---

## Quick Start & Testing

```bash
git clone https://github.com/sanjiivsingh/terraps.git
cd terraps

npm install
npm --prefix client install

# Run unit & integration tests (Node.js 22 built-in test runner)
npm test

# Start API server (port 4000) + Vite client (port 5173)
npm run dev
```

### Container & Cloudflare Tunnel Hosting

```bash
docker compose up -d --build
# Serves TerrAPS on http://127.0.0.1:3020 -> proxied via cloudflared tunnel (oneps-local) to https://terraps.oneps.in
```

---

## API Reference

### TerrAPS 2.0 (`/api/v2`)
| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/v2/catalog` | `GET` | List generation-ready Azure catalog components |
| `/api/v2/patterns` | `GET` | List editable Azure architecture patterns |
| `/api/v2/projects` | `GET`, `POST` | List or create visual Terraform projects |
| `/api/v2/projects/:id/design` | `GET`, `PUT` | Load or save canonical IR v1.0 design |
| `/api/v2/projects/:id/validate` | `POST` | Run multi-level IR, graph, HCL, and Terraform CLI validation |
| `/api/v2/projects/:id/compile` | `POST` | Compile deterministic multi-env / flat-root Terraform project |
| `/api/v2/projects/:id/download` | `POST` | Package compiled project as a safe ZIP archive |
| `/api/v2/projects/:id/finops` | `POST` | Estimate monthly Azure infrastructure cost per environment |
| `/api/v2/projects/:id/github/preview` | `POST` | Preview created/updated files before GitHub commit |
| `/api/v2/projects/:id/github/publish` | `POST` | Commit generated project to GitHub (requires confirmation) |

### TerrAPS 1.x Studio (`/api`)
| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/source/scan` & `/api/source/upload-scan` | `POST` | Scan local folder, GitHub URL, or browser-uploaded folder |
| `/api/env/schema` | `GET` | Parse `variables.tf`, `*.tfvars`, `backend`, and `required_providers` |
| `/api/schema/parse-type` | `POST` | Parse custom HCL type expression for inline schema override |
| `/api/hcl/preview*` | `POST` | Serialize `terraform.tfvars`, `backend.tf`, and `provider.tf` |
| `/api/finops/estimate` | `POST` | Live Azure Retail Pricing cost estimate (`USD` / `INR`) |
| `/api/tfvars/save` | `POST` | Write generated HCL to target path |

---

## License

MIT License — see [LICENSE](./LICENSE).  
**Author:** **Sanjeev Singh** ([GitHub](https://github.com/sanjiivsingh))
