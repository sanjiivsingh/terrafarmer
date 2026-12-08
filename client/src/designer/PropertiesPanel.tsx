import React from 'react';
import { Copy, Layers, Sliders, Trash2 } from 'lucide-react';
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

const BUNDLE_FIELDS = new Set([
  'attach_public_ip',
  'enable_system_identity',
  'enable_boot_diagnostics',
  'install_vm_extension',
  'extension_command',
  'public_network_access_enabled',
  'create_private_dns_zone',
  'allowed_firewall_ips',
  'create_private_endpoint',
  'allow_https_inbound',
  'allow_ssh_inbound',
  'source_address_prefix',
]);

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
      <aside className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 flex flex-col items-center justify-center text-center gap-3 h-full min-h-[360px] shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <Sliders className="w-9 h-9 text-zinc-300 dark:text-zinc-700" />
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
          Resource Inspector
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-[230px] leading-relaxed">
          Click any Azure node on the canvas to configure essentials, toggle supporting resource bundles (NIC, Public IP, Private DNS, Firewall), or set per-environment overrides.
        </p>
      </aside>
    );
  }

  const effectiveProps: Record<string, unknown> = {
    ...(component.properties || {}),
    ...(envOverrides || {}),
  };

  const applyProps = (nextObj: Record<string, unknown>) => {
    if (activeEnv === 'dev') {
      onUpdateProperties(component.id, nextObj);
    } else {
      const diff: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(nextObj)) {
        if (JSON.stringify(component.properties?.[k]) !== JSON.stringify(v)) {
          diff[k] = v;
        }
      }
      onUpdateEnvOverrides(component.id, activeEnv, diff);
    }
  };

  const allFields = catalogItem.inputSchema?.fields || [];
  const essentialFields = allFields.filter((f) => !BUNDLE_FIELDS.has(f.name) && f.name !== 'tags');
  const bundleFields = allFields.filter((f) => BUNDLE_FIELDS.has(f.name));
  const tagField = allFields.find((f) => f.name === 'tags');

  return (
    <aside className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-4 flex flex-col gap-4 max-h-[76vh] overflow-y-auto shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center shrink-0">
            <ResourceIcon name={catalogItem.id} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-zinc-900 dark:text-white truncate">
              {catalogItem.displayName}
            </div>
            <div className="text-[11px] font-mono text-zinc-400 truncate">
              {catalogItem.componentType}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onDuplicate(component.id)}
            title="Duplicate resource"
            aria-label="Duplicate resource"
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(component.id)}
            title="Delete resource"
            aria-label="Delete resource"
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Environment Context Banner */}
      <div className="rounded-xl badge-accent px-3 py-2 flex items-center justify-between text-xs">
        <span>
          Environment: <strong className="font-mono uppercase">{activeEnv}</strong>
        </span>
        {Object.keys(envOverrides || {}).length > 0 && (
          <button
            type="button"
            onClick={() => onUpdateEnvOverrides(component.id, activeEnv, {})}
            className="underline text-[11px] cursor-pointer"
          >
            Reset overrides
          </button>
        )}
      </div>

      {/* Essentials */}
      <div className="flex flex-col gap-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          Essentials
        </div>
        {essentialFields.map((field) => (
          <FieldRenderer
            key={field.name}
            name={field.name}
            typeNode={field.typeNode}
            value={effectiveProps[field.name]}
            allValues={effectiveProps}
            hint={field.hint}
            placeholder={field.placeholder}
            suggestions={field.suggestions}
            required={field.required}
            onChange={(val) => applyProps({ ...effectiveProps, [field.name]: val })}
          />
        ))}
      </div>

      {/* Supporting Resource Bundle */}
      {bundleFields.length > 0 && (
        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-col gap-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            <span>Supporting Resource Bundle</span>
          </div>
          {bundleFields.map((field) => (
            <FieldRenderer
              key={field.name}
              name={field.name}
              typeNode={field.typeNode}
              value={effectiveProps[field.name]}
              allValues={effectiveProps}
              hint={field.hint}
              placeholder={field.placeholder}
              suggestions={field.suggestions}
              required={field.required}
              onChange={(val) => applyProps({ ...effectiveProps, [field.name]: val })}
            />
          ))}
        </div>
      )}

      {/* Advanced: Logical Key & Tags */}
      <details className="pt-3 border-t border-zinc-100 dark:border-zinc-800 group">
        <summary className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 cursor-pointer select-none">
          Advanced &amp; Tags
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <div>
            <label className="text-xs font-semibold text-zinc-500 block mb-1">
              Terraform Map Key (for_each key)
            </label>
            <input
              type="text"
              value={component.name}
              onChange={(e) => onRenameComponent(component.id, e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs font-mono"
            />
          </div>
          {tagField && (
            <FieldRenderer
              name={tagField.name}
              typeNode={tagField.typeNode}
              value={effectiveProps[tagField.name]}
              allValues={effectiveProps}
              hint={tagField.hint}
              onChange={(val) => applyProps({ ...effectiveProps, [tagField.name]: val })}
            />
          )}
        </div>
      </details>
    </aside>
  );
};
