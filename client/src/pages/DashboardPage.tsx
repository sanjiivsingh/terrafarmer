import React from 'react';
import {
  ArrowRight,
  Code2,
  FolderGit2,
  MousePointerClick,
  Network,
  Plus,
  ShieldCheck,
  Sliders,
  TerminalSquare,
} from 'lucide-react';
import type { ArchitecturePattern } from '../types/v2';
import { ResourceIcon } from '../components/ResourceIcon';

interface DashboardPageProps {
  patterns: ArchitecturePattern[];
  onNavigate: (page: 'dashboard' | 'builder' | 'studio') => void;
  onCreateBlankProject: () => void;
  onUsePattern: (pattern: ArchitecturePattern) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  patterns,
  onNavigate,
  onCreateBlankProject,
  onUsePattern,
}) => {
  return (
    <div className="flex flex-col gap-8 animate-fade-in">
      {/* Visual Hero with Animated 3-Step Flow */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-8 sm:p-10 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl"
          style={{ backgroundColor: 'var(--accent-glow)' }}
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-3">
              TerraFarmer · Zero HCL Syntax Needed
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-900 dark:text-white leading-[1.12]">
              Sow Cloud Infra.{' '}
              <span className="text-brand-gradient block mt-1">Harvest Production Terraform.</span>
            </h2>
            <p className="text-base text-zinc-600 dark:text-zinc-300 mt-3 leading-relaxed">
              Drop Azure resources, toggle NIC / Public IP / Private DNS / Firewall bundles, and export clean <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">for_each</code> modules + <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">terraform.tfvars</code>.
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-6">
              <button
                type="button"
                onClick={onCreateBlankProject}
                className="btn-accent inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-bold shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Start Blank Canvas
              </button>
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-sm font-bold cursor-pointer"
              >
                <TerminalSquare className="w-4 h-4 text-red-500" /> Existing Repo (tfvars)
              </button>
            </div>
          </div>

          {/* Animated Visual 3-Step Flow (Minimal Text, Icons & Motion) */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 flex flex-col items-center text-center gap-3 hover-border-accent transition">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                <MousePointerClick className="w-6 h-6 text-red-500" />
              </div>
              <div className="flex items-center gap-1.5">
                <ResourceIcon name="azure.resource-group" className="w-5 h-5" />
                <ArrowRight className="w-3 h-3 text-zinc-400" />
                <ResourceIcon name="azure.virtual-network" className="w-5 h-5" />
                <ArrowRight className="w-3 h-3 text-zinc-400" />
                <ResourceIcon name="azure.linux-vm" className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-zinc-800 dark:text-zinc-100">
                  1. Drag &amp; Connect
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">4-sided nodes</div>
              </div>
            </div>

            <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 flex flex-col items-center text-center gap-3 hover-border-accent transition">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                <Sliders className="w-6 h-6 text-amber-500" />
              </div>
              <div className="flex flex-wrap justify-center gap-1">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">NIC</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">DNS</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-300">FW</span>
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-zinc-800 dark:text-zinc-100">
                  2. Toggle Bundles
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">Auto supporting infra</div>
              </div>
            </div>

            <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4 flex flex-col items-center text-center gap-3 hover-border-accent transition">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform">
                <Code2 className="w-6 h-6 text-emerald-500" />
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
                <FolderGit2 className="w-4 h-4 text-amber-500" />
                <span>for_each</span>
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-zinc-800 dark:text-zinc-100">
                  3. Export &amp; Ship
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">ZIP · GitHub · FinOps</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Starter Templates (No Saved Workspace Clutter) */}
      <section className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 flex flex-col gap-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold flex items-center gap-2">
            <Network className="w-5 h-5 text-accent" />
            <span>Starter Azure Templates</span>
          </h3>
          <span className="text-xs text-zinc-500">Click any template to open &amp; customize visually</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {patterns.map((pat) => {
            const uniqueIcons = Array.from(new Set(pat.components.map((c) => c.catalogId))).slice(0, 6);
            return (
              <button
                key={pat.id}
                type="button"
                onClick={() => onUsePattern(pat)}
                className="group text-left rounded-2xl border border-zinc-200/80 dark:border-zinc-800 hover-border-accent p-5 flex flex-col justify-between gap-4 transition cursor-pointer bg-zinc-50/50 dark:bg-zinc-950/40 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
                      {pat.category}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {pat.components.length} nodes
                    </span>
                  </div>

                  {/* Visual Resource Icon Strip */}
                  <div className="flex items-center gap-1.5 mb-3">
                    {uniqueIcons.map((catId) => (
                      <span
                        key={catId}
                        title={catId}
                        className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-center shadow-2xs"
                      >
                        <ResourceIcon name={catId} className="w-4 h-4" />
                      </span>
                    ))}
                  </div>

                  <div className="text-base font-bold text-zinc-900 dark:text-white">
                    {pat.name}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                    {pat.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-200/60 dark:border-zinc-800/60 text-xs font-bold text-accent">
                  <span>Open in Visual Builder</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
