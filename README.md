<div align="center">

# tfvars Studio

**Universal Terraform Variable Scanner, Smart Form Generator & HCL `terraform.tfvars` Builder**

[![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19%20%2B%20TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Terraform HCL2](https://img.shields.io/badge/HCL2-@cdktf%2Fhcl2json-7B42BC?style=flat-square&logo=terraform&logoColor=white)](https://www.terraform.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=flat-square)](./LICENSE)

</div>

---

## Overview

**tfvars Studio** is a universal, self-service Terraform configuration portal that eliminates hand-editing `terraform.tfvars` files. Point it at **any GitHub repository URL** or **local Terraform directory**—even projects where no `terraform.tfvars` exists yet—and it automatically:

1. **Discovers all Terraform roots** (`environments/dev`, `environments/prod`, root `.`, or modules) containing `variable` blocks.
2. **Parses `variables.tf` (and any `*.tf` variable files)** using HashiCorp's HCL2 parser (`@cdktf/hcl2json`), supporting primitives, `bool` dropdowns, `list`, `map`, `object`, `optional(type, default)`, and deeply nested `map(object({...}))` structures.
3. **Hydrates existing `terraform.tfvars`** if present (so existing values load immediately and new entries can be added), or **initializes a clean form from defaults** when no `.tfvars` exists.
4. **Enriches fields with smart hints & relational dropdowns** (e.g., `rg_key`, `vnet_key`, `subnet_key` auto-populate from keys already defined in the form, alongside Azure/AWS/GCP SKU, region, runtime, and CIDR suggestions).
5. **Renders a live `terraform.tfvars` HCL preview** and lets you **save to any local path**, **download**, or **copy to clipboard**.

---

## Architecture

```mermaid
flowchart LR
  UI["React 19 + Tailwind UI<br/>(Form Builder & Live HCL Preview)"]
  API["Express API Server<br/>(/api/source/scan, /api/env/schema, /api/tfvars/save)"]
  SRC["Source Loader<br/>(Local Directory or Shallow Git Clone)"]
  AST["HCL2 Type & Schema Engine<br/>(server/hclSchema.js)"]
  HINT["Cloud & Relational Hint Engine<br/>(server/hints.js)"]
  SER["HCL Serializer<br/>(server/hclSerializer.js)"]

  UI <--> API
  API --> SRC --> AST --> HINT --> UI
  API --> SER --> UI
```

---

## Key Features

- **Dual Source Support**: Scan any **Local Folder Path** or **GitHub Repository URL** (with optional branch).
- **Zero-tfvars Ready**: Works on brand-new Terraform repos with no existing `.tfvars` file.
- **Full HCL2 Type Support**:
  - `bool` → `true` / `false` dropdown
  - `string` / `number` → typed inputs with `sensitive = true` masking toggle
  - `list(T)` → dynamic item list (`+ Add Item`)
  - `map(T)` & `map(object({...}))` → repeatable cards with custom key creation (`+ Add`) and nested sub-maps (e.g., `virtual_machines_config` → `nsg_rules`)
- **Relational Foreign-Key Auto-Suggestions**: Fields like `rg_key`, `vnet_key`, `subnet_key`, and `private_dns_zone_key` automatically suggest keys from your active `resource_groups`, `virtual_network_config`, `subnet_config`, and `private_dns_zone` maps.
- **Save Anywhere**: Write directly to `<env>/terraform.tfvars`, specify any custom local path/filename, download as a file, or copy to clipboard.
- **Dark & Light Mode**: Built with `color-scheme: light dark` and a manual theme toggle.

---

## Quick Start

### Prerequisites

- **Node.js** `>= 20` (tested on `v22.23.5`)
- **Git** (for scanning remote GitHub repositories)

### Installation & Run (Development)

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
| `/api/source/scan` | `POST` | Scans a local directory or shallow-clones a GitHub URL and returns discovered Terraform roots (`relPath`, `variableCount`, `hasTfvars`). |
| `/api/env/schema` | `GET` | Parses all `*.tf` `variable` blocks and optional `*.tfvars` in the selected directory, returning the enriched schema and hydrated `initialValues`. |
| `/api/hcl/preview` | `POST` | Serializes current form `values` against `variables` into formatted HCL `terraform.tfvars` output. |
| `/api/tfvars/save` | `POST` | Writes the generated HCL to any specified `targetPath` on disk (creating parent directories if needed). |

---

## Project Structure

```text
tfvars-studio/
├── package.json
├── LICENSE
├── README.md
├── server/
│   ├── index.js            # Express API, repo scanner, static production server
│   ├── hclSchema.js        # @cdktf/hcl2json variable & recursive type-expression parser
│   ├── hclSerializer.js    # Clean HCL terraform.tfvars formatter
│   └── hints.js            # Cloud pattern hints & relational *_key mapping
└── client/
    ├── index.html
    ├── vite.config.ts
    └── src/
        ├── App.tsx         # Source scanner, variable nav, form workspace, live preview & saver
        ├── types.ts        # Shared TypeScript interfaces
        └── components/
            └── FieldRenderer.tsx  # Recursive HCL form control renderer
```

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

---

## Author

**Sanjeev Singh** — Infrastructure & Platform Engineering ([GitHub](https://github.com/sanjiivsingh))
