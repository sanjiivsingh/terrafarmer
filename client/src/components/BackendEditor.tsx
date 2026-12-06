import React, { useState } from 'react';
import { Database, Plus, Trash2 } from 'lucide-react';
import type { BackendTemplate } from '../types';

interface BackendEditorProps {
  backendType: string;
  config: Record<string, unknown>;
  exists: boolean;
  sourceFile: string;
  templates: Record<string, BackendTemplate>;
  onChangeType: (nextType: string) => void;
  onChangeConfig: (nextConfig: Record<string, unknown>) => void;
}

export const BackendEditor: React.FC<BackendEditorProps> = ({
  backendType,
  config,
  exists,
  sourceFile,
  templates,
  onChangeType,
  onChangeConfig,
}) => {
  const [customKey, setCustomKey] = useState('');
  const activeTemplate = templates[backendType];
  const templateFieldNames = new Set((activeTemplate?.fields || []).map((f) => f.name));
  const extraKeys = Object.keys(config).filter((k) => !templateFieldNames.has(k));

  const handleAddCustomAttr = () => {
    const k = customKey.trim();
    if (!k || Object.prototype.hasOwnProperty.call(config, k)) return;
    onChangeConfig({ ...config, [k]: '' });
    setCustomKey('');
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold">Remote State Backend Configuration</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {exists
                ? `Loaded existing backend "${backendType}" from ${sourceFile}`
                : `No backend block found — generating new backend.tf`}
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
          {exists ? 'Existing Backend' : 'New backend.tf'}
        </span>
      </div>

      {/* Backend Provider Selector */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="backend-type" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          Backend Provider Type
        </label>
        <select
          id="backend-type"
          value={backendType}
          onChange={(e) => onChangeType(e.target.value)}
          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm font-medium"
        >
          {Object.entries(templates).map(([key, tpl]) => (
            <option key={key} value={key}>
              {tpl.label}
            </option>
          ))}
        </select>
      </div>

      {/* Template Fields */}
      {activeTemplate && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeTemplate.fields.map((f) => {
            const val = config[f.name];
            if (f.type === 'bool') {
              return (
                <div key={f.name} className="flex flex-col gap-1.5">
                  <label htmlFor={`be-${f.name}`} className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    {f.name}
                  </label>
                  <select
                    id={`be-${f.name}`}
                    value={val === true ? 'true' : 'false'}
                    onChange={(e) =>
                      onChangeConfig({ ...config, [f.name]: e.target.value === 'true' })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{f.hint}</p>
                </div>
              );
            }

            return (
              <div key={f.name} className="flex flex-col gap-1.5">
                <label htmlFor={`be-${f.name}`} className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  {f.name}
                </label>
                <input
                  id={`be-${f.name}`}
                  type="text"
                  value={val === undefined || val === null ? '' : String(val)}
                  placeholder={f.placeholder}
                  onChange={(e) => onChangeConfig({ ...config, [f.name]: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">{f.hint}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Extra Custom Attributes */}
      {extraKeys.length > 0 && (
        <div className="flex flex-col gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Additional Backend Attributes
          </span>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {extraKeys.map((k) => (
              <div key={k} className="flex items-end gap-2">
                <div className="flex-1 flex flex-col gap-1">
                  <label className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">{k}</label>
                  <input
                    type="text"
                    value={String(config[k] ?? '')}
                    onChange={(e) => onChangeConfig({ ...config, [k]: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${k}`}
                  onClick={() => {
                    const next = { ...config };
                    delete next[k];
                    onChangeConfig(next);
                  }}
                  className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Custom Attribute */}
      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <input
          type="text"
          value={customKey}
          onChange={(e) => setCustomKey(e.target.value)}
          placeholder="Add custom backend attribute (e.g. subscription_id)"
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
        />
        <button
          type="button"
          onClick={handleAddCustomAttr}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Attribute
        </button>
      </div>
    </div>
  );
};
