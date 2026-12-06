<div align="center">

# TerraForge Studio

**Universal Terraform Variables (`terraform.tfvars`), Remote State (`backend.tf`) & Provider Versioning (`provider.tf`) Studio**

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Terraform HCL2](https://img.shields.io/badge/HCL2-@cdktf%2Fhcl2json-7B42BC?style=flat-square&logo=terraform&logoColor=white)](https://www.terraform.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](./LICENSE)

![TerraForge Studio Preview](./docs/terraforge-studio-preview.png)

</div>

---

## Overview

**TerraForge Studio** is a universal, self-service Terraform configuration portal that eliminates hand-editing HCL files. Point it at **any GitHub repository URL** or **local Terraform directory** (including via native **Browse** folder picker)—even projects where no `terraform.tfvars`, `backend.tf`, or `provider.tf` exists yet—and it automatically:

1. **Discovers all Terraform roots** (`environments/dev`, `environments/prod`, root `.`, or modules) containing `variable` blocks.
2. **Generates & Edits `terraform.tfvars`**:
   - Parses `variables.tf` (and any `*.tf` variable files) via `@cdktf/hcl2json`, supporting primitives, `bool` dropdowns, `list`, `map`, `object`, `optional(type, default)`, and nested `map(object({...}))` structures.
   - Sorts resources in **cloud provisioning dependency order** with cloud resource icons, smart sequential key auto-naming (`subnet1`, `subnet2` → `subnet3`), relational `*_key` dropdowns, focused single-variable editing, and live HCL preview.
3. **Configures Remote State (`backend.tf`)**:
   - Scans existing `terraform { backend "..." { ... } }` blocks for editing, or generates a brand-new `backend.tf` with templates for **`azurerm`**, **`s3`**, **`gcs`**, **`remote`**, and **`local`**.
4. **Manages Provider Versions (`provider.tf`)**:
   - Scans existing `required_version` and `required_providers` blocks so you can update versions, add official provider presets (`azurerm`, `aws`, `google`, `http`, `random`, `kubernetes`, `helm`), and save clean HCL anywhere.

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Tailwind v4 UI<br/>(tfvars, backend.tf, provider.tf Tabs)"]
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
git clone https://github.com/sanjiivsingh/tfvars-studio.git
cd tfvars-studio

# Install server and client dependencies
npm install
npm --prefix client install

# Start both API server (port 4000) and Vite UI (port 5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

### Production Build

```bash
npm run build
npm start
# Serves both API and built React UI on http://localhost:4000
```

---

## API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/system/pick-folder` | `GET` | Opens native macOS Finder folder picker and returns the selected absolute path. |
| `/api/source/scan` | `POST` | Scans a local directory or shallow-clones a GitHub URL and returns discovered Terraform roots. |
| `/api/env/schema` | `GET` | Parses `variables.tf`, `*.tfvars`, `backend`, and `required_providers` in the selected directory. |
| `/api/hcl/preview` | `POST` | Serializes `terraform.tfvars` HCL for live preview. |
| `/api/hcl/preview-backend` | `POST` | Serializes `terraform { backend "..." { ... } }` HCL. |
| `/api/hcl/preview-providers` | `POST` | Serializes `terraform { required_version, required_providers { ... } }` HCL. |
| `/api/tfvars/save` | `POST` | Writes generated HCL (`terraform.tfvars`, `backend.tf`, `provider.tf`) to any target path. |

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

---

## Author

**Sanjeev Singh** — Infrastructure & Platform Engineering ([GitHub](https://github.com/sanjiivsingh))
