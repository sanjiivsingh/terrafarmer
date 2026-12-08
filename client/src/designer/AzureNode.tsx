import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { ResourceIcon } from '../components/ResourceIcon';

export interface AzureNodeData extends Record<string, unknown> {
  componentId: string;
  catalogId: string;
  displayName: string;
  name: string;
  resourceName: string;
  subtitle?: string;
  bundleBadges?: string[];
  hasError?: boolean;
  errorMsg?: string;
  envOverrideCount?: number;
  onDeleteNode?: (componentId: string) => void;
}

export const AzureNode: React.FC<NodeProps> = ({ data, selected }) => {
  const d = data as AzureNodeData;
  const badges = Array.isArray(d.bundleBadges) ? d.bundleBadges : [];

  return (
    <div
      className={`group relative min-w-[235px] max-w-[270px] rounded-2xl border bg-white dark:bg-zinc-900 px-3.5 py-3 shadow-[0_3px_12px_rgba(15,23,42,0.07)] transition-all ${
        d.hasError
          ? 'border-rose-500 ring-2 ring-rose-500/20'
          : selected
          ? 'border-accent ring-2 ring-[var(--accent-soft)] shadow-lg'
          : 'border-zinc-200/90 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600'
      }`}
    >
      {/* 4-sided connectors for vertical & horizontal architectures */}
      <Handle
        id="top"
        type="target"
        position={Position.Top}
        className="!w-2.5 !h-2.5 !bg-zinc-400 dark:!bg-zinc-500 !border-2 !border-white dark:!border-zinc-900"
      />
      <Handle
        id="left"
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-zinc-400 dark:!bg-zinc-500 !border-2 !border-white dark:!border-zinc-900"
      />

      {d.onDeleteNode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            d.onDeleteNode?.(d.componentId);
          }}
          title="Remove resource"
          aria-label={`Remove ${d.resourceName || d.name}`}
          className={`absolute -top-2 -right-2 w-6 h-6 rounded-full bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 shadow-sm flex items-center justify-center transition cursor-pointer ${
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          <Trash2 className="w-3 h-3" />
        </button>
      )}

      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-center shrink-0">
          <ResourceIcon name={d.catalogId} className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-xs font-extrabold font-mono text-zinc-900 dark:text-zinc-100 truncate">
              {d.resourceName || d.name}
            </span>
            {d.hasError ? (
              <span title={d.errorMsg || 'Validation issue'}>
                <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              </span>
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            )}
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
            {d.displayName}
          </div>
        </div>
      </div>

      {/* Supporting Resource Bundle Chips */}
      {badges.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {badges.map((b) => (
            <span
              key={b}
              className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
            >
              {b}
            </span>
          ))}
        </div>
      )}

      <div className="mt-2 pt-1.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-[10px]">
        <span className="font-mono text-zinc-400 truncate">{d.subtitle || d.name}</span>
        {Number(d.envOverrideCount || 0) > 0 && (
          <span className="badge-accent px-1.5 py-0.5 rounded text-[9px] font-semibold">
            {d.envOverrideCount} env overrides
          </span>
        )}
      </div>

      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-[var(--accent)] !border-2 !border-white dark:!border-zinc-900"
      />
      <Handle
        id="bottom"
        type="source"
        position={Position.Bottom}
        className="!w-2.5 !h-2.5 !bg-[var(--accent)] !border-2 !border-white dark:!border-zinc-900"
      />
    </div>
  );
};
