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
  onNavigate: (page: 'dashboard' | 'builder' | 'studio') => void;
  onCreateBlankProject: () => void;
  onOpenProject: (project: TerrapsProject) => void;
  onUsePattern: (pattern: ArchitecturePattern) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  projects,
  patterns,
  onNavigate,
  onCreateBlankProject,
  onOpenProject,
  onUsePattern,
}) => {
  return (
    <div className="flex flex-col gap-8 animate-fade-in">
      {/* Clean, High-Craft Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl"
          style={{ backgroundColor: 'var(--accent-glow)' }}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
              TerrAPS 2.0 · One Point Solutions for Terraform
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-900 dark:text-white leading-[1.12]">
              Design Cloud Infra.{' '}
              <span className="text-brand-gradient block sm:inline">Ship Clean Terraform.</span>
            </h2>
            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 mt-3 leading-relaxed">
              Draw Azure architectures visually with <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">for_each</code> child modules &amp; multi-env <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">terraform.tfvars</code>, or scan any existing repo in seconds.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onCreateBlankProject}
              className="btn-accent inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" /> New Visual Project
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-sm font-bold cursor-pointer"
            >
              <TerminalSquare className="w-4 h-4 text-red-500" /> Scan Existing Repo (tfvars)
            </button>
          </div>
        </div>
      </section>

      {/* Two Clear Workflows + Recent Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Projects */}
        <section className="lg:col-span-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 flex flex-col gap-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <FolderGit2 className="w-5 h-5 text-accent" />
              <span>Your Projects ({projects.length})</span>
            </h3>
            <button
              type="button"
              onClick={onCreateBlankProject}
              className="text-xs font-bold text-accent hover:underline cursor-pointer"
            >
              + New Project
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
              No projects yet. Pick a Cloud Pattern on the right or click <strong>New Visual Project</strong>.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {projects.slice(0, 6).map((p) => {
                const envCount = Object.values(p.design?.environments || {}).filter((e) => e.enabled !== false).length;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenProject(p)}
                    className="w-full text-left flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover-border-accent p-3.5 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate flex items-center gap-2">
                        <Layers className="w-4 h-4 text-accent shrink-0" />
                        <span>{p.name}</span>
                      </div>
                      <div className="text-xs font-mono text-zinc-500 mt-0.5">
                        {p.design?.components?.length || 0} resources · {envCount} envs · {p.design?.project?.backendStrategy || p.backendStrategy}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p.lastValidation ? (
                        p.lastValidation.valid ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-500" />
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

        {/* Cloud Patterns Gallery */}
        <section className="lg:col-span-7 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 flex flex-col gap-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Network className="w-5 h-5 text-accent" />
              <span>Start from an Azure Cloud Pattern</span>
            </h3>
            <span className="text-xs text-zinc-400">1-click editable canvas</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {patterns.map((pat) => (
              <button
                key={pat.id}
                type="button"
                onClick={() => onUsePattern(pat)}
                className="group text-left rounded-xl border border-zinc-200/80 dark:border-zinc-800 hover-border-accent p-4 flex flex-col justify-between gap-2.5 transition cursor-pointer bg-zinc-50/50 dark:bg-zinc-950/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      {pat.category}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {pat.components.length} nodes
                    </span>
                  </div>
                  <div className="text-sm font-bold flex items-center gap-1.5 text-zinc-900 dark:text-white">
                    <Blocks className="w-4 h-4 text-accent shrink-0" />
                    <span className="truncate">{pat.name}</span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                    {pat.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-1 text-xs font-semibold text-accent">
                  <span>Open in Visual Builder</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
