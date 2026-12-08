import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Database,
  DollarSign,
  Network,
  Play,
  Plus,
  Redo2,
  Save,
  ShieldCheck,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import { BackendStrategyForm } from '../components/BackendStrategyForm';
import { CodePreviewPage } from './CodePreviewPage';
import type {
  ArchitectureFinops,
  ArchitecturePattern,
  CatalogComponent,
  CompileResult,
  IrComponent,
  IrDesign,
  TerrapsProject,
  ValidationResult,
} from '../types/v2';
import { ComponentCatalog } from '../designer/ComponentCatalog';
import { InfrastructureCanvas } from '../designer/InfrastructureCanvas';
import { PropertiesPanel } from '../designer/PropertiesPanel';

interface ProjectDesignerPageProps {
  project: TerrapsProject | null;
  projects: TerrapsProject[];
  patterns: ArchitecturePattern[];
  catalog: CatalogComponent[];
  dark?: boolean;
  compiled: CompileResult | null;
  onSelectProject: (proj: TerrapsProject) => void;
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
  onSaveDesign: (projectId: string, design: IrDesign) => Promise<void>;
  onValidate: (projectId: string, design: IrDesign) => Promise<ValidationResult>;
  onCompileAndPreview: (projectId: string, design: IrDesign) => Promise<CompileResult>;
  onEstimateFinops: (projectId: string, design: IrDesign) => Promise<ArchitectureFinops>;
  requireAuth: (reason: string, action: () => void | Promise<void>) => void;
}

export const ProjectDesignerPage: React.FC<ProjectDesignerPageProps> = ({
  project,
  projects,
  patterns,
  catalog,
  dark = false,
  compiled,
  onSelectProject,
  onCreateProject,
  onSaveDesign,
  onValidate,
  onCompileAndPreview,
  onEstimateFinops,
  requireAuth,
}) => {
  const [design, setDesign] = useState<IrDesign | null>(project?.design || null);
  const [history, setHistory] = useState<IrDesign[]>([]);
  const [redoStack, setRedoStack] = useState<IrDesign[]>([]);
  const [activeEnv, setActiveEnv] = useState('dev');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(project?.lastValidation || null);
  const [finops, setFinops] = useState<ArchitectureFinops | null>(null);
  const [busy, setBusy] = useState<'save' | 'validate' | 'compile' | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [newEnvInput, setNewEnvInput] = useState('');
  const [showBackendPanel, setShowBackendPanel] = useState(false);
  const [builderView, setBuilderView] = useState<'canvas' | 'code'>('canvas');
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('azure-platform');
  const [newProjLoc, setNewProjLoc] = useState('centralindia');
  const [newProjLayout, setNewProjLayout] = useState<'multi-env' | 'flat-root'>('multi-env');
  const [newProjBackend, setNewProjBackend] = useState('azurerm');
  const [newProjPattern, setNewProjPattern] = useState('');

  useEffect(() => {
    setDesign(project?.design || null);
    setValidation(project?.lastValidation || null);
    setHistory([]);
    setRedoStack([]);
    setSelectedId(null);
  }, [project?.id]);

  useEffect(() => {
    if (!project || !design) return;
    const t = setTimeout(() => {
      onEstimateFinops(project.id, design)
        .then(setFinops)
        .catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [project?.id, design]);

  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);

  if (!project || !design) {
    return (
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center flex flex-col items-center gap-4">
        <Network className="w-10 h-10 text-accent" />
        <p className="text-base font-bold">No Visual Project Selected</p>
        <button
          type="button"
          onClick={() =>
            onCreateProject({
              name: 'azure-platform',
              description: 'Azure Terraform infrastructure',
              terraformVersion: '>= 1.5.0',
              defaultLocation: 'centralindia',
              backendStrategy: 'azurerm',
              backendConfig: {
                resource_group_name: 'rg-terraform-state',
                storage_account_name: 'stterraformstate',
                container_name: 'tfstate',
                key: '{env}.terraform.tfstate',
                use_azuread_auth: 'true',
              },
              folderStructure: 'multi-env',
            })
          }
          className="btn-accent px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
        >
          + Create New Azure Project
        </button>
      </div>
    );
  }

  const updateDesign = (next: IrDesign, recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => [...prev.slice(-24), design]);
      setRedoStack([]);
    }
    setDesign(next);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, design]);
    setHistory((h) => h.slice(0, -1));
    setDesign(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, design]);
    setRedoStack((r) => r.slice(0, -1));
    setDesign(next);
  };

  const addCatalogItem = (item: CatalogComponent, position?: { x: number; y: number }) => {
    const existingOfType = design.components.filter((c) => c.catalogId === item.id);
    const count = existingOfType.length + 1;
    const short = item.id.replace('azure.', '').replace(/-/g, '_');
    const pad2 = String(count).padStart(2, '0');
    const nextProps: Record<string, unknown> = { ...(item.defaultProperties || {}) };

    if (typeof nextProps.name === 'string' && nextProps.name) {
      const base = nextProps.name.replace(/[-_]?\d+$/, '');
      if (item.id === 'azure.storage-account') {
        nextProps.name = `${base}${String(count).padStart(3, '0')}`;
      } else {
        nextProps.name = `${base}-${pad2}`;
      }
    }
    if (typeof nextProps.server_name === 'string' && nextProps.server_name) {
      const base = nextProps.server_name.replace(/[-_]?\d+$/, '');
      nextProps.server_name = `${base}-${pad2}`;
    }

    const newComp: IrComponent = {
      id: `${short}-${Date.now().toString(36)}`,
      catalogId: item.id,
      name: `${short}_${count}`,
      properties: nextProps,
      position: position || {
        x: 140 + (design.components.length % 4) * 260,
        y: 100 + Math.floor(design.components.length / 4) * 160,
      },
    };

    // Smart auto-connect to existing parent Resource Group / VNet / Subnet so beginners never hit missing-parent errors
    const autoRels = [...design.relationships];
    const rg = design.components.find((c) => c.catalogId === 'azure.resource-group');
    const vnet = design.components.find((c) => c.catalogId === 'azure.virtual-network');
    const subnet = design.components.find((c) => c.catalogId === 'azure.subnet');

    if (item.id !== 'azure.resource-group' && rg) {
      autoRels.push({
        id: `rel-rg-${newComp.id}`,
        source: rg.id,
        target: newComp.id,
        type: 'containment',
      });
    }
    if (item.id === 'azure.subnet' && vnet) {
      autoRels.push({
        id: `rel-vnet-${newComp.id}`,
        source: vnet.id,
        target: newComp.id,
        type: 'containment',
      });
    }
    if ((item.id === 'azure.linux-vm' || item.id === 'azure.vm-scale-set' || item.id === 'azure.private-endpoint') && subnet) {
      autoRels.push({
        id: `rel-snet-${newComp.id}`,
        source: subnet.id,
        target: newComp.id,
        type: 'network',
      });
    }

    updateDesign({
      ...design,
      components: [...design.components, newComp],
      relationships: autoRels,
    });
    setSelectedId(newComp.id);
  };

  const selectedComp = design.components.find((c) => c.id === selectedId) || null;
  const selectedCatalog = selectedComp ? catalogMap.get(selectedComp.catalogId) || null : null;
  const envKeys = Object.keys(design.environments || { dev: {}, staging: {}, prod: {} });
  const activeEnvCost = finops?.environments?.[activeEnv]?.totalMonthly;

  return (
    <div className="flex flex-col gap-4">
      {/* Designer Toolbar */}
      <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Project Switcher + New */}
          <select
            value={project.id}
            onChange={(e) => {
              const found = projects.find((p) => p.id === e.target.value);
              if (found) onSelectProject(found);
            }}
            aria-label="Active Project"
            className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-sm font-bold"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setNewModalOpen(true)}
            title="Create new project"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-accent" /> New
          </button>

          {/* Canvas <-> Code & Export Mode Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setBuilderView('canvas')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                builderView === 'canvas' ? 'btn-accent shadow-2xs' : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Network className="w-3.5 h-3.5" /> Canvas
            </button>
            <button
              type="button"
              onClick={async () => {
                setBuilderView('code');
                setBusy('compile');
                try {
                  await onSaveDesign(project.id, design);
                  await onCompileAndPreview(project.id, design);
                } finally {
                  setBusy(null);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                builderView === 'code' ? 'btn-accent shadow-2xs' : 'text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" /> Code &amp; Export
            </button>
          </div>

          {/* Environment Tabs + Add Custom Env */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
            {envKeys.map((env) => (
              <button
                key={env}
                type="button"
                onClick={() => setActiveEnv(env)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition cursor-pointer ${
                  activeEnv === env
                    ? 'btn-accent shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {env}
              </button>
            ))}
            <div className="flex items-center gap-1 pl-1 border-l border-zinc-200 dark:border-zinc-800">
              <input
                type="text"
                value={newEnvInput}
                onChange={(e) => setNewEnvInput(e.target.value)}
                placeholder="+env"
                title="Add custom environment (e.g. uat, qa)"
                className="w-12 bg-transparent text-[11px] font-mono px-1 focus:outline-none"
              />
              {newEnvInput.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    const clean = newEnvInput.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
                    if (!clean || design.environments?.[clean]) return;
                    updateDesign({
                      ...design,
                      environments: {
                        ...design.environments,
                        [clean]: { enabled: true, location: design.project.defaultLocation, overrides: {} },
                      },
                    });
                    setActiveEnv(clean);
                    setNewEnvInput('');
                  }}
                  className="p-1 rounded btn-accent cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Folder Structure Toggle */}
          <select
            value={design.project.folderStructure || 'multi-env'}
            onChange={(e) =>
              updateDesign({
                ...design,
                project: {
                  ...design.project,
                  folderStructure: e.target.value as 'multi-env' | 'flat-root',
                },
              })
            }
            title="Choose generated folder structure: Multi-Env (environments/dev,prod) or Flat Root"
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
          >
            <option value="multi-env">Layout: Multi-Env</option>
            <option value="flat-root">Layout: Single Root</option>
          </select>

          {/* FinOps Strip */}
          {typeof activeEnvCost === 'number' && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 text-xs font-bold text-emerald-700 dark:text-emerald-300">
              <DollarSign className="w-3.5 h-3.5" />
              <span>Est. {activeEnv}: ${activeEnvCost.toFixed(2)}/mo</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBackendPanel((b) => !b)}
            title="Configure Terraform backend strategy and state inputs"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
              showBackendPanel
                ? 'btn-accent border-transparent'
                : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Backend: {design.project.backendStrategy || 'azurerm'}</span>
          </button>

          {design.components.length > 0 && (
            <button
              type="button"
              onClick={() => {
                updateDesign({ ...design, components: [], relationships: [] });
                setSelectedId(null);
              }}
              title="Clear all nodes from canvas"
              className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo"
            aria-label="Undo"
            className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo"
            aria-label="Redo"
            className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={async () => {
              setBusy('save');
              setStatusMsg('');
              try {
                await onSaveDesign(project.id, design);
                setStatusMsg('Design saved.');
              } catch (e) {
                setStatusMsg(`Error: ${e instanceof Error ? e.message : 'Save failed'}`);
              } finally {
                setBusy(null);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-accent" />
            <span>{busy === 'save' ? 'Saving...' : 'Save'}</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={async () => {
              setBusy('validate');
              setStatusMsg('');
              try {
                const res = await onValidate(project.id, design);
                setValidation(res);
                setStatusMsg(res.valid ? 'Validation passed!' : `Validation found ${res.errors.length} error(s).`);
              } catch (e) {
                setStatusMsg(`Error: ${e instanceof Error ? e.message : 'Validation failed'}`);
              } finally {
                setBusy(null);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-accent" />
            <span>{busy === 'validate' ? 'Validating...' : 'Validate'}</span>
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={async () => {
              setBusy('compile');
              setStatusMsg('');
              try {
                await onSaveDesign(project.id, design);
                await onCompileAndPreview(project.id, design);
                setBuilderView('code');
              } catch (e) {
                setStatusMsg(`Error: ${e instanceof Error ? e.message : 'Compile failed'}`);
              } finally {
                setBusy(null);
              }
            }}
            className="btn-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{busy === 'compile' ? 'Compiling...' : 'Generate & View Code'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Backend Strategy & User Input Editor */}
      {showBackendPanel && (
        <div className="rounded-2xl border border-accent bg-white dark:bg-zinc-900 p-4 shadow-sm">
          <BackendStrategyForm
            strategy={design.project.backendStrategy || 'azurerm'}
            config={design.project.backendConfig || {}}
            onChangeStrategy={(nextStrategy) => {
              const defaults: Record<string, string> =
                nextStrategy === 'local'
                  ? { path: 'terraform.tfstate', workspace_dir: '' }
                  : nextStrategy === 'azurerm'
                  ? {
                      resource_group_name: 'rg-terraform-state',
                      storage_account_name: 'stterraformstate',
                      container_name: 'tfstate',
                      key: '{env}.terraform.tfstate',
                      use_azuread_auth: 'true',
                    }
                  : {};
              updateDesign({
                ...design,
                project: {
                  ...design.project,
                  backendStrategy: nextStrategy,
                  backendConfig: defaults,
                },
              });
            }}
            onChangeConfig={(nextCfg) =>
              updateDesign({
                ...design,
                project: {
                  ...design.project,
                  backendConfig: nextCfg,
                },
              })
            }
          />
        </div>
      )}

      {/* Status / Validation Strip */}
      {(statusMsg || (validation && !validation.valid)) && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border ${
            statusMsg.startsWith('Error') || (validation && !validation.valid)
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {validation && !validation.valid ? <XCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{statusMsg || validation?.errors?.[0]?.message}</span>
          </div>
          {validation?.valid && (
            <button
              type="button"
              onClick={() => onCompileAndPreview(project.id, design)}
              className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" /> View Generated Code
            </button>
          )}
        </div>
      )}

      {newModalOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="max-w-md w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">New Azure Project</h3>
              <button type="button" onClick={() => setNewModalOpen(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              placeholder="Project name"
              className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={newProjLoc}
                onChange={(e) => setNewProjLoc(e.target.value)}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono"
              >
                <option value="centralindia">centralindia</option>
                <option value="eastus">eastus</option>
                <option value="westeurope">westeurope</option>
              </select>
              <select
                value={newProjLayout}
                onChange={(e) => setNewProjLayout(e.target.value as 'multi-env' | 'flat-root')}
                className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm"
              >
                <option value="multi-env">Multi-Env</option>
                <option value="flat-root">Single Root</option>
              </select>
            </div>
            <select
              value={newProjBackend}
              onChange={(e) => setNewProjBackend(e.target.value)}
              className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono"
            >
              <option value="azurerm">Backend: azurerm</option>
              <option value="local">Backend: local</option>
            </select>
            <select
              value={newProjPattern}
              onChange={(e) => setNewProjPattern(e.target.value)}
              className="rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">Blank Canvas</option>
              {patterns.map((p) => (
                <option key={p.id} value={p.id}>
                  Pattern: {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={async () => {
                await onCreateProject({
                  name: newProjName || 'azure-platform',
                  description: 'Azure Terraform project',
                  terraformVersion: '>= 1.5.0',
                  defaultLocation: newProjLoc,
                  backendStrategy: newProjBackend,
                  backendConfig:
                    newProjBackend === 'local'
                      ? { path: 'terraform.tfstate' }
                      : {
                          resource_group_name: 'rg-terraform-state',
                          storage_account_name: 'stterraformstate',
                          container_name: 'tfstate',
                          key: '{env}.terraform.tfstate',
                          use_azuread_auth: 'true',
                        },
                  folderStructure: newProjLayout,
                  patternId: newProjPattern || undefined,
                });
                setNewModalOpen(false);
                setBuilderView('canvas');
              }}
              className="btn-accent py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              Create Project
            </button>
          </div>
        </div>
      )}

      {builderView === 'code' ? (
        <CodePreviewPage
          project={project}
          compiled={compiled}
          validation={validation}
          onNavigate={() => setBuilderView('canvas')}
          requireAuth={requireAuth}
        />
      ) : (
      /* 3-Panel Visual Designer */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-3">
          <ComponentCatalog catalog={catalog} onAddComponent={(item) => addCatalogItem(item)} />
        </div>

        <div className="lg:col-span-6">
          <InfrastructureCanvas
            design={design}
            catalog={catalog}
            activeEnv={activeEnv}
            dark={dark}
            selectedComponentId={selectedId}
            validationErrors={validation?.errors || []}
            onSelectComponent={setSelectedId}
            onChangeDesign={updateDesign}
            onDropCatalogItem={(catId, pos) => {
              const item = catalogMap.get(catId);
              if (item) addCatalogItem(item, pos);
            }}
          />
        </div>

        <div className="lg:col-span-3">
          <PropertiesPanel
            component={selectedComp}
            catalogItem={selectedCatalog}
            activeEnv={activeEnv}
            envOverrides={selectedComp ? design.environments?.[activeEnv]?.overrides?.[selectedComp.id] || {} : {}}
            onRenameComponent={(id, nextName) =>
              updateDesign({
                ...design,
                components: design.components.map((c) => (c.id === id ? { ...c, name: nextName } : c)),
              })
            }
            onUpdateProperties={(id, nextProps) => {
              const target = design.components.find((c) => c.id === id);
              const requestedInstances =
                target && target.catalogId !== 'azure.vm-scale-set' && Number(nextProps.instances) > 1
                  ? Math.min(10, Math.floor(Number(nextProps.instances)))
                  : 1;

              if (target && requestedInstances > 1) {
                // Spawn separate actual diagram nodes on the canvas for each instance!
                const baseName = String(nextProps.name || target.name).replace(/[-_]?\d+$/, '');
                const baseLogical = target.name.replace(/[_-]?\d+$/, '');
                const updatedFirst: IrComponent = {
                  ...target,
                  properties: { ...nextProps, instances: 1, name: `${baseName}-01` },
                };
                const extraNodes: IrComponent[] = [];
                const extraRels = [];
                const incomingRels = design.relationships.filter((r) => r.target === id);

                for (let idx = 2; idx <= requestedInstances; idx++) {
                  const pad = String(idx).padStart(2, '0');
                  const newId = `${target.id}-${idx}-${Date.now().toString(36).slice(-3)}`;
                  extraNodes.push({
                    id: newId,
                    catalogId: target.catalogId,
                    name: `${baseLogical}_${idx}`,
                    properties: { ...nextProps, instances: 1, name: `${baseName}-${pad}` },
                    position: {
                      x: (target.position?.x || 100) + (idx - 1) * 40,
                      y: (target.position?.y || 100) + (idx - 1) * 130,
                    },
                  });
                  for (const rel of incomingRels) {
                    extraRels.push({
                      id: `rel-${newId}-${rel.source}`,
                      source: rel.source,
                      target: newId,
                      type: rel.type,
                    });
                  }
                }

                updateDesign({
                  ...design,
                  components: [
                    ...design.components.map((c) => (c.id === id ? updatedFirst : c)),
                    ...extraNodes,
                  ],
                  relationships: [...design.relationships, ...extraRels],
                });
                return;
              }

              updateDesign({
                ...design,
                components: design.components.map((c) => (c.id === id ? { ...c, properties: nextProps } : c)),
              });
            }}
            onUpdateEnvOverrides={(id, env, nextOverrides) => {
              const envCfg = design.environments?.[env] || { enabled: true, location: design.project.defaultLocation, overrides: {} };
              updateDesign({
                ...design,
                environments: {
                  ...design.environments,
                  [env]: {
                    ...envCfg,
                    overrides: {
                      ...envCfg.overrides,
                      [id]: nextOverrides,
                    },
                  },
                },
              });
            }}
            onDuplicate={(id) => {
              const orig = design.components.find((c) => c.id === id);
              if (!orig) return;
              const copy: IrComponent = {
                ...orig,
                id: `${orig.id}_copy_${Date.now().toString(36)}`,
                name: `${orig.name}_copy`,
                position: { x: orig.position.x + 40, y: orig.position.y + 40 },
              };
              updateDesign({ ...design, components: [...design.components, copy] });
              setSelectedId(copy.id);
            }}
            onDelete={(id) => {
              updateDesign({
                ...design,
                components: design.components.filter((c) => c.id !== id),
                relationships: design.relationships.filter((r) => r.source !== id && r.target !== id),
              });
              setSelectedId(null);
            }}
          />
        </div>
      </div>
      )}
    </div>
  );
};
