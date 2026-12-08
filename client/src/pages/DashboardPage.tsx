import React from 'react';
import {
  ArrowRight,
  Blocks,
  CheckCircle2,
  FolderGit2,
  Layers,
  Network,
  Plus,
  TerminalSquare,
  XCircle,
} from 'lucide-react';
import type { ArchitecturePattern, TerrapsProject } from '../types/v2';

interface DashboardPageProps {
  projects: TerrapsProject[];
  patterns: ArchitecturePattern[];
  onNavigate: (page: string) => void;
  onOpenProject: (project: TerrapsProject) => void;
  onUsePattern: (pattern: ArchitecturePattern) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  projects,
  patterns,
  onNavigate,
  onOpenProject,
  onUsePattern,
}) => {
  return (
    <div className="flex flex-col gap-6">
      {/* Welcome Banner */}
      <section className="animate-fade-in rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-8 shadow-[0_1px_3px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
            TerrAPS 2.0 · Azure Infrastructure Platform
          </div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-900 dark:text-white">
            Design Visually.{' '}
            <span className="text-brand-gradient">Compile Deterministic Terraform.</span>
          </h2>
          <p className="text-base text-zinc-500 dark:text-zinc-400 mt-2.5 leading-relaxed">
            Build multi-environment Azure architectures on a drag-and-drop canvas, validate dependencies, preview modules, download ZIPs, or publish directly to GitHub.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="btn-accent inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Azure Project
          </button>
          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-sm font-semibold cursor-pointer"
          >
            <TerminalSquare className="w-4 h-4 text-red-500" /> Generate tfvars
          </button>
        </div>
      </section>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-zinc-500">
            <span>Visual Projects</span>
            <FolderGit2 className="w-5 h-5 text-accent" />
          </div>
          <div className="text-3xl font-black mt-2">{projects.length}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-zinc-500">
            <span>Azure Patterns</span>
            <Network className="w-5 h-5 text-accent" />
          </div>
          <div className="text-3xl font-black mt-2">{patterns.length}</div>
        </div>
        <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-zinc-500">
            <span>Target Environments</span>
            <Layers className="w-5 h-5 text-accent" />
          </div>
          <div className="text-2xl font-black mt-2 font-mono">dev · staging · prod</div>
        </div>
      </div>

      {/* Recent Projects & Pattern Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Recent Visual Projects</h3>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-xs text-zinc-500">
              No visual projects yet. Create one or start from an Azure Architecture Pattern.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {projects.slice(0, 5).map((p) => {
                const envCount = Object.values(p.design?.environments || {}).filter((e) => e.enabled !== false).length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenProject(p)}
                    className="w-full text-left flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover-border-accent p-3.5 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{p.name}</div>
                      <div className="text-[11px] font-mono text-zinc-500">
                        {p.design?.components?.length || 0} components · {envCount} envs · {p.defaultLocation}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p.lastValidation ? (
                        p.lastValidation.valid ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                            <XCircle className="w-3 h-3" /> Issues
                          </span>
                        )
                      ) : null}
                      <ArrowRight className="w-4 h-4 text-zinc-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Architecture Pattern Shortcuts</h3>
            <button
              type="button"
              onClick={() => onNavigate('patterns')}
              className="text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              Browse all
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {patterns.slice(0, 4).map((pat) => (
              <button
                key={pat.id}
                type="button"
                onClick={() => onUsePattern(pat)}
                className="w-full text-left flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover-border-accent p-3 transition cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    <Blocks className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span className="truncate">{pat.name}</span>
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate mt-0.5">{pat.description}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
