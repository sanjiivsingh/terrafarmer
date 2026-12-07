import React, { useMemo } from 'react';
import { Package } from 'lucide-react';
import type { CatalogComponent } from '../types/v2';

interface ModulesCatalogPageProps {
  catalog: CatalogComponent[];
}

export const ModulesCatalogPage: React.FC<ModulesCatalogPageProps> = ({ catalog }) => {
  const modules = useMemo(() => {
    const map = new Map<string, { moduleId: string; components: CatalogComponent[] }>();
    for (const c of catalog) {
      if (!map.has(c.moduleId)) map.set(c.moduleId, { moduleId: c.moduleId, components: [] });
      map.get(c.moduleId)!.components.push(c);
    }
    return Array.from(map.values()).sort((a, b) => a.moduleId.localeCompare(b.moduleId));
  }, [catalog]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">Reusable Terraform Modules</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
          Every module generates <code className="font-mono">main.tf</code>, <code className="font-mono">variables.tf</code>, <code className="font-mono">outputs.tf</code>, <code className="font-mono">versions.tf</code>, and <code className="font-mono">README.md</code>.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {modules.map((mod) => (
          <div
            key={mod.moduleId}
            className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5 flex flex-col gap-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-sm font-bold">
                <Package className="w-4 h-4 text-accent" />
                <span>modules/{mod.moduleId}/</span>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                Ready
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {mod.components.map((c) => (
                <div key={c.id} className="text-xs text-zinc-600 dark:text-zinc-300 flex items-center justify-between">
                  <span>{c.displayName}</span>
                  <code className="text-[10px] font-mono text-zinc-400">{c.componentType}</code>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
