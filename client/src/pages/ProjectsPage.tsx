import React, { useState } from 'react';
import { ArrowRight, FolderPlus, Info, Layers } from 'lucide-react';
import type { ArchitecturePattern, TerrapsProject } from '../types/v2';
import { BackendStrategyForm } from '../components/BackendStrategyForm';

interface ProjectsPageProps {
  projects: TerrapsProject[];
  patterns: ArchitecturePattern[];
  onCreateProject: (payload: {
    name: string;
    description: string;
    terraformVersion: string;
    defaultLocation: string;
    backendStrategy: string;
    backendConfig: Record<string, string>;
    folderStructure: 'multi-env' | 'flat-root';
    patternId?: string;
  }) => Promise<void>;
  onOpenProject: (project: TerrapsProject) => void;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  projects,
  patterns,
  onCreateProject,
  onOpenProject,
}) => {
  const [name, setName] = useState('azure-platform');
  const [description, setDescription] = useState('Production Azure Terraform infrastructure');
  const [terraformVersion, setTerraformVersion] = useState('>= 1.5.0');
  const [defaultLocation, setDefaultLocation] = useState('centralindia');
  const [backendStrategy, setBackendStrategy] = useState('azurerm');
  const [backendConfig, setBackendConfig] = useState<Record<string, string>>({
    resource_group_name: 'rg-terraform-state',
    storage_account_name: 'stterraformstate',
    container_name: 'tfstate',
    key: '{env}.terraform.tfstate',
    use_azuread_auth: 'true',
  });
  const [folderStructure, setFolderStructure] = useState<'multi-env' | 'flat-root'>('multi-env');
  const [patternId, setPatternId] = useState('nextops-azure-paas');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await onCreateProject({
        name,
        description,
        terraformVersion,
        defaultLocation,
        backendStrategy,
        backendConfig,
        folderStructure,
        patternId: patternId || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-6 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-2.5 mb-5">
          <FolderPlus className="w-6 h-6 text-accent" />
          <h2 className="text-xl font-extrabold tracking-tight">Create Azure Terraform Project</h2>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300 mb-1.5">
                Project Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300 mb-1.5">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300 mb-1.5">
                Azure Region
              </label>
              <select
                value={defaultLocation}
                onChange={(e) => setDefaultLocation(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm font-mono"
              >
                <option value="centralindia">centralindia</option>
                <option value="eastus">eastus</option>
                <option value="eastus2">eastus2</option>
                <option value="westus2">westus2</option>
                <option value="westeurope">westeurope</option>
                <option value="uksouth">uksouth</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300 mb-1.5">
                Terraform Version
              </label>
              <input
                type="text"
                value={terraformVersion}
                onChange={(e) => setTerraformVersion(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300 mb-1.5">
                Starting Template
              </label>
              <select
                value={patternId}
                onChange={(e) => setPatternId(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm"
              >
                <option value="">Blank Canvas (Drag &amp; Drop)</option>
                {patterns.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Folder Structure Control with Hint */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300 mb-1.5">
              Folder Structure
            </label>
            <select
              value={folderStructure}
              onChange={(e) => setFolderStructure(e.target.value as 'multi-env' | 'flat-root')}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm"
            >
              <option value="multi-env">Multi-Env (modules/ + environments/dev,staging,prod/)</option>
              <option value="flat-root">Single Root (modules/ + root main.tf &amp; terraform.tfvars)</option>
            </select>
            <p className="mt-1.5 text-xs text-zinc-500 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 text-accent" />
              {folderStructure === 'multi-env'
                ? 'Enterprise layout: isolated state & tfvars per environment, shared for_each child modules.'
                : 'Single-environment layout: root main.tf orchestrates for_each child modules directly.'}
            </p>
          </div>

          {/* User-Configurable Backend Strategy & Attributes */}
          <BackendStrategyForm
            strategy={backendStrategy}
            config={backendConfig}
            onChangeStrategy={(next) => {
              setBackendStrategy(next);
              if (next === 'local') {
                setBackendConfig({ path: 'terraform.tfstate', workspace_dir: '' });
              } else if (next === 'azurerm') {
                setBackendConfig({
                  resource_group_name: 'rg-terraform-state',
                  storage_account_name: 'stterraformstate',
                  container_name: 'tfstate',
                  key: '{env}.terraform.tfstate',
                  use_azuread_auth: 'true',
                });
              } else {
                setBackendConfig({});
              }
            }}
            onChangeConfig={setBackendConfig}
          />

          {error && <p className="text-sm text-rose-500 font-medium">{error}</p>}

          <button
            type="submit"
            disabled={creating}
            className="btn-accent mt-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-bold cursor-pointer"
          >
            {creating ? 'Creating...' : 'Create & Open Visual Designer'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </section>

      <section className="lg:col-span-6 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-col gap-3.5">
        <h2 className="text-xl font-extrabold tracking-tight">Saved Projects ({projects.length})</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-zinc-500 py-8 text-center">
            Create your first Azure Terraform project on the left.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-base font-bold flex items-center gap-2">
                    <Layers className="w-4 h-4 text-accent" />
                    <span>{proj.name}</span>
                  </div>
                  <div className="text-sm text-zinc-500 mt-0.5">{proj.description}</div>
                  <div className="text-xs font-mono text-zinc-400 mt-1">
                    {proj.design?.components?.length || 0} components · {proj.design?.project?.folderStructure || 'multi-env'} · backend: {proj.design?.project?.backendStrategy || proj.backendStrategy}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="btn-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold cursor-pointer"
                >
                  Open Designer <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
