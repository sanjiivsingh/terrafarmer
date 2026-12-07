# TerrAPS 2.0 Generated Project Standard

Every compiled Terraform project follows a deterministic multi-environment layout:

```text
<project-name>/
├── README.md
├── .gitignore
├── modules/
│   └── <module-name>/
│       ├── main.tf
│       ├── variables.tf
│       ├── outputs.tf
│       ├── versions.tf
│       └── README.md
├── environments/
│   ├── dev/
│   │   ├── main.tf
│   │   ├── variables.tf
│   │   ├── terraform.tfvars.example
│   │   ├── outputs.tf
│   │   ├── providers.tf
│   │   └── backend.tf
│   ├── staging/
│   └── prod/
└── docs/
    ├── architecture.md
    └── deployment.md
```

## Rules
- Every environment is an independent Terraform root module with isolated state (`key = "<env>.terraform.tfstate"`).
- No secrets, storage keys, or passwords are ever written into `.tf` or `.tfvars.example` files.
- `terraform.tfvars` is excluded via `.gitignore`; `terraform.tfvars.example` documents required inputs.
