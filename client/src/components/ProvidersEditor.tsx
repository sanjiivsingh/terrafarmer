import React from 'react';
import { PackageCheck, Plus, Trash2 } from 'lucide-react';
import type { ProviderEntry, ProviderPreset } from '../types';

interface ProvidersEditorProps {
  requiredVersion: string;
  requiredProviders: ProviderEntry[];
  exists: boolean;
  sourceFile: string;
  presets: ProviderPreset[];
  onChangeVersion: (v: string) => void;
  onChangeProviders: (list: ProviderEntry[]) => void;
}

export const ProvidersEditor: React.FC<ProvidersEditorProps> = ({
  requiredVersion,
  requiredProviders,
  exists,
  sourceFile,
  presets,
  onChangeVersion,
  onChangeProviders,
}) => {
  const existingNames = new Set(requiredProviders.map((p) => p.name));

  const addProvider = (preset?: ProviderPreset) => {
    if (preset) {
      if (existingNames.has(preset.key)) return;
      onChangeProviders([
        ...requiredProviders,
        { name: preset.key, source: preset.source, version: preset.version },
      ]);
    } else {
      onChangeProviders([
        ...requiredProviders,
        { name: `provider_${requiredProviders.length + 1}`, source: 'hashicorp/null', version: '~> 3.0' },
      ]);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-500">
            <PackageCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold">Required Providers &amp; Terraform Version</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {exists
                ? `Loaded existing required_providers from ${sourceFile}`
                : `No required_providers block found — generating new provider.tf`}
            </p>
          </div>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
            exists
              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
              : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
          }`}
        >
          {exists ? 'Existing Providers' : 'New provider.tf'}
        </span>
      </div>

      {/* Terraform CLI Version */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="tf-req-version" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          Terraform Core Version Constraint (required_version)
        </label>
        <input
          id="tf-req-version"
          type="text"
          value={requiredVersion}
          placeholder=">= 1.5.0"
          onChange={(e) => onChangeVersion(e.target.value)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm font-mono"
        />
        <div className="flex flex-wrap gap-1.5">
          {['>= 1.5.0', '>= 1.8.0', '~> 1.9.0'].map((ver) => (
            <button
              key={ver}
              type="button"
              onClick={() => onChangeVersion(ver)}
              className={`text-[11px] px-2.5 py-0.5 rounded-full border cursor-pointer ${
                requiredVersion === ver
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-500'
              }`}
            >
              {ver}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Quick-Add Official Providers
        </span>
        <div className="flex flex-wrap gap-1.5">
          {presets.map((preset) => {
            const added = existingNames.has(preset.key);
            return (
              <button
                key={preset.key}
                type="button"
                disabled={added}
                onClick={() => addProvider(preset)}
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> {preset.key} ({preset.version})
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => addProvider()}
            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Custom Provider
          </button>
        </div>
      </div>

      {/* Provider Cards */}
      <div className="flex flex-col gap-3">
        {requiredProviders.map((prov, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
          >
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Alias / Name</label>
              <input
                type="text"
                value={prov.name}
                onChange={(e) => {
                  const next = [...requiredProviders];
                  next[idx] = { ...prov, name: e.target.value };
                  onChangeProviders(next);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-5 flex flex-col gap-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Source</label>
              <input
                type="text"
                value={prov.source}
                placeholder="hashicorp/azurerm"
                onChange={(e) => {
                  const next = [...requiredProviders];
                  next[idx] = { ...prov, source: e.target.value };
                  onChangeProviders(next);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label className="text-[11px] font-semibold uppercase text-slate-500">Version Constraint</label>
              <input
                type="text"
                value={prov.version}
                placeholder="~> 5.0"
                onChange={(e) => {
                  const next = [...requiredProviders];
                  next[idx] = { ...prov, version: e.target.value };
                  onChangeProviders(next);
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-1 flex justify-end">
              <button
                type="button"
                aria-label={`Remove ${prov.name}`}
                onClick={() => onChangeProviders(requiredProviders.filter((_, i) => i !== idx))}
                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
