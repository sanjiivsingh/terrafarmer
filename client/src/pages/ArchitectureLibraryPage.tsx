import React from 'react';
import { ArrowRight, Blocks } from 'lucide-react';
import type { ArchitecturePattern } from '../types/v2';

interface ArchitectureLibraryPageProps {
  patterns: ArchitecturePattern[];
  onUsePattern: (pattern: ArchitecturePattern) => void;
}

export const ArchitectureLibraryPage: React.FC<ArchitectureLibraryPageProps> = ({
  patterns,
  onUsePattern,
}) => {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">Azure Architecture Patterns</h2>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
          Prebuilt, editable compositions that expand into standard Terraform modules and visual canvas nodes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {patterns.map((pat) => (
          <div
            key={pat.id}
            className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="badge-accent text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full">
                  {pat.category}
                </span>
                <span className="text-[11px] font-mono text-zinc-400">
                  {pat.components.length} resources
                </span>
              </div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <Blocks className="w-4 h-4 text-accent shrink-0" />
                <span>{pat.name}</span>
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5 leading-relaxed">
                {pat.description}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {pat.tags.map((t) => (
                  <span
                    key={t}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onUsePattern(pat)}
              className="btn-accent w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              Use Pattern in Designer <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
