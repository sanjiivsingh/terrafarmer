<div align="center">

# TerrAPS

**One Point Solutions for Terraform — Universal `terraform.tfvars`, `backend.tf` & `provider.tf` Studio**

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-09090B?style=flat-square&logo=nodedotjs&logoColor=FACC15)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19%20%2B%20TypeScript-EF4444?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-FACC15?style=flat-square&logo=tailwindcss&logoColor=black)](https://tailwindcss.com/)
[![Terraform HCL2](https://img.shields.io/badge/HCL2-@cdktf%2Fhcl2json-DC2626?style=flat-square&logo=terraform&logoColor=white)](https://www.terraform.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-09090B?style=flat-square)](./LICENSE)

![TerrAPS Preview](./docs/terraps-preview.png)

</div>

---

## What TerrAPS Delivers

**TerrAPS** (*One Point Solutions for Terraform*) is a universal, self-service Infrastructure-as-Code studio that eliminates hand-editing HCL files. Point it at **any GitHub repository URL** or **local Terraform directory** (including via native **Browse** folder picker)—even projects where no `terraform.tfvars`, `backend.tf`, or `provider.tf` exists yet—and it delivers:

1. **Universal Terraform Root Discovery**: Recursively scans repositories and presents discovered roots in an expandable folder-wise tree (`environments/`, `modules/`, or `.`).
2. **Smart `terraform.tfvars` Studio**:
   - Parses `variables.tf` (and any `*.tf` variable files) via `@cdktf/hcl2json`, supporting primitives, `bool` dropdowns, `list`, `map`, `object`, `optional(type, default)`, and nested `map(object({...}))` structures.
   - **4-Signal HCL & `dynamic` Block Type Inference**: Automatically infers schemas for untyped (`variable "x" {}`) or `map(any)` variables from `for_each`, `each.value.*`, `dynamic "..."` blocks, `locals`, and child module calls—including nested `map(string)` (`tags`, `labels`, `app_settings`) and `list(string)` (`address_space`, `address_prefixes`) fields.
   - **Per-Argument Inline Schema Control & Key Renaming**: Switch the type (`string`, `number`, `bool`, `list(string)`, `map(string)`, `object`, `map(object)`, `list(object)`) of **any individual argument at any depth**, add custom fields, and rename map keys inline.
   - Sorts resources in **cloud provisioning dependency order** inside expandable tiers with cloud resource icons, smart sequential key auto-naming (`subnet1`, `subnet2` → `subnet3`), relational `*_key` dropdowns, focused single-variable editing, and live **Azure FinOps Cost Estimation** (`$ USD` ↔ `₹ INR` with retro coin sound).
3. **Remote State Configurator (`backend.tf`)**:
   - Scans existing `terraform { backend "..." { ... } }` blocks for editing, or generates a brand-new `backend.tf` with templates for **`azurerm`**, **`s3`**, **`gcs`**, **`remote`**, and **`local`**.
4. **Provider & Version Manager (`provider.tf`)**:
   - Scans existing `required_version` and `required_providers` blocks so you can update versions, add official provider presets (`azurerm`, `aws`, `google`, `http`, `random`, `kubernetes`, `helm`), and save clean HCL anywhere.

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Tailwind v4 UI<br/>(TerrAPS Landing + tfvars / backend.tf / provider.tf Tabs)"]
  API["Express API Server<br/>(/api/source/scan, /api/env/schema, /api/tfvars/save)"]
  SRC["Source Loader<br/>(Native Folder Picker / Local Path / Git Clone)"]
  AST["HCL2 Parsers<br/>(hclSchema.js + hclInfraBlocks.js)"]
  HINT["Cloud & Relational Hint Engine<br/>(hints.js)"]
  SER["HCL Serializers<br/>(tfvars / backend.tf / provider.tf)"]

  UI <--> API
  API --> SRC --> AST --> HINT --> UI
  API --> SER --> UI
```

---

## Quick Start

```bash
git clone https://github.com/sanjiivsingh/terraps.git
cd terraps

# Install server and client dependencies
npm install
npm --prefix client install

# Start both API server (port 4000) and Vite UI (port 5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

### Docker Deployment (Lightweight v1.1.0)

```bash
docker compose up -d --build
# Runs TerrAPS (sanjiivsingh/terraps:1.1.0) on http://127.0.0.1:3020
```

## Cross-Platform Folder Browsing & Coming Soon

- **Works on Windows, macOS & Linux**: The **Browse** button uses the browser **File System Access API** (`showDirectoryPicker` / `showSaveFilePicker`) with automatic `<input webkitdirectory>` fallback, uploading only `.tf` / `.tfvars` files to `POST /api/source/upload-scan` so remote users on any OS can scan and save directly to their local machine.
- **Coming Soon**:
  - 1-Click Reusable Module & Multi-Environment Scaffolding (`dev/uat/prod`)
  - Interactive Cloud Architecture & Dependency Graph
  - Direct GitHub / Azure DevOps Pull Request & CI/CD Export
  - Live `terraform plan` Diff & FinOps Cost Estimator

---

## API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/source/upload-scan` | `POST` | Cross-platform browser folder scan accepting uploaded `.tf` / `.tfvars` files from any OS. |
| `/api/system/pick-folder` | `GET` | Opens native macOS Finder folder picker and returns the selected absolute path. |
| `/api/source/scan` | `POST` | Scans a local directory or shallow-clones a GitHub URL and returns discovered Terraform roots. |
| `/api/env/schema` | `GET` | Parses `variables.tf`, `*.tfvars`, `backend`, and `required_providers` in the selected directory. |
| `/api/schema/parse-type` | `POST` | Parses a custom HCL type expression to override any variable's schema on the fly. |
| `/api/hcl/preview` | `POST` | Serializes `terraform.tfvars` HCL for live preview. |
| `/api/hcl/preview-backend` | `POST` | Serializes `terraform { backend "..." { ... } }` HCL. |
| `/api/hcl/preview-providers` | `POST` | Serializes `terraform { required_version, required_providers { ... } }` HCL. |
| `/api/finops/estimate` | `POST` | Estimates live monthly Azure cost via the public Azure Retail Prices API with live `USD` / `INR` conversion as you type `tfvars`. |
| `/api/tfvars/save` | `POST` | Writes generated HCL (`terraform.tfvars`, `backend.tf`, `provider.tf`) to any target path. |

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

---

## Author

**Sanjeev Singh** — Infrastructure & Platform Engineering ([GitHub](https://github.com/sanjiivsingh))
