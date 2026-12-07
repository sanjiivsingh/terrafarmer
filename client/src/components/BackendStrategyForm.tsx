import React from 'react';
import { Database, HardDrive, Info } from 'lucide-react';

interface BackendStrategyFormProps {
  strategy: string;
  config: Record<string, string>;
  onChangeStrategy: (next: string) => void;
  onChangeConfig: (next: Record<string, string>) => void;
}

const BACKEND_FIELDS: Record<
  string,
  Array<{ key: string; label: string; placeholder: string; hint: string }>
> = {
  azurerm: [
    { key: 'resource_group_name', label: 'Resource Group Name', placeholder: 'rg-terraform-state', hint: 'Resource group holding the state storage account' },
    { key: 'storage_account_name', label: 'Storage Account Name', placeholder: 'stterraformstate', hint: 'Globally unique Azure storage account name' },
    { key: 'container_name', label: 'Container Name', placeholder: 'tfstate', hint: 'Blob container for state files' },
    { key: 'key', label: 'State Key / File', placeholder: '{env}.terraform.tfstate', hint: 'Use {env} placeholder for per-environment state isolation' },
  ],
  local: [
    { key: 'path', label: 'Local State File Path', placeholder: 'terraform.tfstate', hint: 'Path to local .tfstate file (supports {env}.terraform.tfstate)' },
    { key: 'workspace_dir', label: 'Workspace Directory (optional)', placeholder: '.terraform.tfstate.d', hint: 'Optional directory for non-default workspaces' },
  ],
  s3: [
    { key: 'bucket', label: 'S3 Bucket Name', placeholder: 'my-terraform-state', hint: 'Target S3 bucket' },
    { key: 'key', label: 'State Key', placeholder: 'terraform.tfstate', hint: 'Object key inside bucket' },
    { key: 'region', label: 'AWS Region', placeholder: 'ap-south-1', hint: 'AWS region of the bucket' },
    { key: 'dynamodb_table', label: 'DynamoDB Lock Table (optional)', placeholder: 'terraform-locks', hint: 'Table for state locking' },
  ],
  gcs: [
    { key: 'bucket', label: 'GCS Bucket Name', placeholder: 'my-gcs-tfstate', hint: 'Google Cloud Storage bucket' },
    { key: 'prefix', label: 'Prefix', placeholder: 'terraform/state', hint: 'Folder prefix inside bucket' },
  ],
  remote: [
    { key: 'organization', label: 'HCP / TFE Organization', placeholder: 'my-org', hint: 'Terraform Cloud organization name' },
    { key: 'workspace', label: 'Workspace Name Prefix', placeholder: 'terraps-app', hint: 'Workspace name (appends -<env> in multi-env)' },
  ],
};

export const BackendStrategyForm: React.FC<BackendStrategyFormProps> = ({
  strategy,
  config,
  onChangeStrategy,
  onChangeConfig,
}) => {
  const fields = BACKEND_FIELDS[strategy] || BACKEND_FIELDS.azurerm;

  return (
    <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-zinc-800 dark:text-zinc-100">
          {strategy === 'local' ? (
            <HardDrive className="w-4 h-4 text-accent" />
          ) : (
            <Database className="w-4 h-4 text-accent" />
          )}
          <span>Backend State Strategy &amp; Inputs</span>
        </div>

        <select
          value={strategy}
          onChange={(e) => onChangeStrategy(e.target.value)}
          className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-sm font-mono font-semibold"
        >
          <option value="azurerm">azurerm (Azure Storage)</option>
          <option value="local">local (Local State File)</option>
          <option value="s3">s3 (AWS S3)</option>
          <option value="gcs">gcs (Google Cloud Storage)</option>
          <option value="remote">remote (Terraform Cloud)</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {fields.map((f) => (
          <div key={f.key}>
            <label
              title={f.hint}
              className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 mb-1 inline-flex items-center gap-1 cursor-help"
            >
              <span>{f.label}</span>
              <Info className="w-3 h-3 text-zinc-400" />
            </label>
            <input
              type="text"
              value={config[f.key] ?? ''}
              placeholder={f.placeholder}
              title={f.hint}
              onChange={(e) =>
                onChangeConfig({
                  ...config,
                  [f.key]: e.target.value,
                })
              }
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm font-mono"
            />
          </div>
        ))}
      </div>

      {strategy === 'azurerm' && (
        <label className="inline-flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={config.use_azuread_auth !== 'false'}
            onChange={(e) =>
              onChangeConfig({
                ...config,
                use_azuread_auth: e.target.checked ? 'true' : 'false',
              })
            }
          />
          <span>Use Azure AD / Entra ID authentication (`use_azuread_auth = true`, no storage keys)</span>
        </label>
      )}
    </div>
  );
};
