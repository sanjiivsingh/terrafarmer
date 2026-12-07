import React from 'react';
import { Settings } from 'lucide-react';

interface SettingsPageProps {
  dark: boolean;
  theme: string;
  onToggleDark: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ dark, theme, onToggleDark }) => {
  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <div className="flex items-center gap-2">
        <Settings className="w-5 h-5 text-accent" />
        <h2 className="text-xl font-extrabold tracking-tight">Platform Settings</h2>
      </div>

      <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold">Appearance Mode</div>
            <div className="text-xs text-zinc-500">Current mode: {dark ? 'Dark' : 'Light'} · Accent: {theme}</div>
          </div>
          <button
            type="button"
            onClick={onToggleDark}
            className="btn-accent px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
          >
            Switch to {dark ? 'Light' : 'Dark'}
          </button>
        </div>

        <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 space-y-1.5">
          <div><strong>Execution Safety:</strong> TerrAPS generates Terraform code only and never executes <code className="font-mono">terraform apply</code>.</div>
          <div><strong>Secret Handling:</strong> Generated <code className="font-mono">terraform.tfvars.example</code> and <code className="font-mono">backend.tf</code> never embed passwords or storage keys.</div>
        </div>
      </div>
    </div>
  );
};
