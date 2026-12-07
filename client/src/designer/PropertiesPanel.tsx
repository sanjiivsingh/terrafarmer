import React from 'react';
import { Copy, Sliders, Trash2 } from 'lucide-react';
import type { CatalogComponent, IrComponent } from '../types/v2';
import { FieldRenderer } from '../components/FieldRenderer';
import { ResourceIcon } from '../components/ResourceIcon';

interface PropertiesPanelProps {
  component: IrComponent | null;
  catalogItem: CatalogComponent | null;
  activeEnv: string;
  envOverrides: Record<string, unknown>;
  onRenameComponent: (id: string, nextName: string) => void;
  onUpdateProperties: (id: string, nextProps: Record<string, unknown>) => void;
  onUpdateEnvOverrides: (id: string, env: string, nextOverrides: Record<string, unknown>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  component,
  catalogItem,
  activeEnv,
  envOverrides,
  onRenameComponent,
  onUpdateProperties,
  onUpdateEnvOverrides,
  onDuplicate,
  onDelete,
}) => {
  if (!component || !catalogItem) {
    return (
      <aside className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5 flex flex-col items-center justify-center text-center gap-2 h-full min-h-[320px] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <Sliders className="w-8 h-8 text-zinc-300 dark:text-zinc-700" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
          Property Inspector
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-[220px]">
          Select any Azure resource node on the canvas to configure its properties and environment overrides.
        </p>
      </aside>
    );
  }

  const effectiveProps = {
    ...(component.properties || {}),
    ...(envOverrides || {}),
  };

  return (
    <aside className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-4 flex flex-col gap-4 max-h-[76vh] overflow-y-auto shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center shrink-0">
            <ResourceIcon name={catalogItem.id} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">
              {catalogItem.displayName}
            </div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              {catalogItem.componentType} · id: {component.id}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicate(component.id)}
            title="Duplicate component"
            aria-label="Duplicate component"
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(component.id)}
            title="Delete component"
            aria-label="Delete component"
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Stable Resource Identifier (safe rename without breaking edges) */}
      <div className="flex flex-col gap-1">
        <label className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
          Terraform Logical Name
        </label>
        <input
          type="text"
          value={component.name}
          onChange={(e) => onRenameComponent(component.id, e.target.value)}
          className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs font-mono"
        />
        <span className="text-[10px] text-zinc-400">
          Renaming updates module labels safely; relationships stay anchored on stable ID <code className="font-mono">{component.id}</code>.
        </span>
      </div>

      {/* Environment Context Banner */}
      <div className="rounded-xl badge-accent px-3 py-2 flex items-center justify-between text-[11px]">
        <span>
          Editing: <strong className="font-mono uppercase">{activeEnv}</strong>
        </span>
        {Object.keys(envOverrides || {}).length > 0 && (
          <button
            type="button"
            onClick={() => onUpdateEnvOverrides(component.id, activeEnv, {})}
            className="underline text-[10px] cursor-pointer"
          >
            Reset {activeEnv} overrides
          </button>
        )}
      </div>

      {/* Schema-driven FieldRenderer */}
      <FieldRenderer
        name={component.name}
        typeNode={catalogItem.inputSchema}
        value={effectiveProps}
        allValues={effectiveProps}
        onChange={(nextVal) => {
          const obj = (nextVal && typeof nextVal === 'object' ? nextVal : {}) as Record<string, unknown>;
          if (activeEnv === 'dev') {
            onUpdateProperties(component.id, obj);
          } else {
            // Store diff relative to base properties as environment override
            const diff: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(obj)) {
              if (JSON.stringify(component.properties?.[k]) !== JSON.stringify(v)) {
                diff[k] = v;
              }
            }
            onUpdateEnvOverrides(component.id, activeEnv, diff);
          }
        }}
      />

      {/* Declared Outputs */}
      <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
          Module Outputs
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.keys(catalogItem.outputSchema || {}).map((outKey) => (
            <span
              key={outKey}
              className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
            >
              .{outKey}
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
};
