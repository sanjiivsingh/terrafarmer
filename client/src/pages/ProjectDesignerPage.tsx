import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Database,
  DollarSign,
  Play,
  Plus,
  Redo2,
  Save,
  ShieldCheck,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react';
import { BackendStrategyForm } from '../components/BackendStrategyForm';
import type {
  ArchitectureFinops,
  CatalogComponent,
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
  catalog: CatalogComponent[];
  dark?: boolean;
  onSaveDesign: (projectId: string, design: IrDesign) => Promise<void>;
  onValidate: (projectId: string, design: IrDesign) => Promise<ValidationResult>;
  onCompileAndPreview: (projectId: string, design: IrDesign) => Promise<void>;
  onEstimateFinops: (projectId: string, design: IrDesign) => Promise<ArchitectureFinops>;
  onNavigate: (page: string) => void;
}

export const ProjectDesignerPage: React.FC<ProjectDesignerPageProps> = ({
  project,
  catalog,
  dark = false,
  onSaveDesign,
  onValidate,
  onCompileAndPreview,
  onEstimateFinops,
  onNavigate,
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
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-10 text-center flex flex-col items-center gap-3">
        <p className="text-sm font-semibold">No project selected for Visual Designer.</p>
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="btn-accent px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
        >
          Create or Open a Project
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
        x: 140 + (design.components.length % 4) * 230,
        y: 100 + Math.floor(design.components.length / 4) * 140,
      },
    };
    updateDesign({
      ...design,
      components: [...design.components, newComp],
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
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <div className="text-sm font-bold">{project.name}</div>
            <div className="text-[11px] font-mono text-zinc-400">
              {design.components.length} components · {design.relationships.length} links
            </div>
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
              } catch (e) {
                setStatusMsg(`Error: ${e instanceof Error ? e.message : 'Compile failed'}`);
              } finally {
                setBusy(null);
              }
            }}
            className="btn-accent inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{busy === 'compile' ? 'Compiling...' : 'Generate Terraform'}</span>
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

      {/* 3-Panel Visual Designer */}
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
            onUpdateProperties={(id, nextProps) =>
              updateDesign({
                ...design,
                components: design.components.map((c) => (c.id === id ? { ...c, properties: nextProps } : c)),
              })
            }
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
    </div>
  );
};
