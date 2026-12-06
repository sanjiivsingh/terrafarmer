import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Copy,
  Download,
  FolderOpen,
  GitBranch,
  Layers,
  Moon,
  Save,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { DiscoveredEnv, ScanResponse, SchemaResponse, TerraformVariable } from './types';
import { FieldRenderer } from './components/FieldRenderer';

export default function App() {
  const [dark, setDark] = useState(true);
  const [sourceMode, setSourceMode] = useState<'local' | 'github'>('local');
  const [pathOrUrl, setPathOrUrl] = useState('/Users/sanjeevsingh/DevOps/Terraform/nextops/infra-nextops');
  const [branch, setBranch] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);

  const [selectedEnv, setSelectedEnv] = useState<DiscoveredEnv | null>(null);
  const [schemaData, setSchemaData] = useState<SchemaResponse | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [activeVarName, setActiveVarName] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  const [hclPreview, setHclPreview] = useState('');
  const [savePath, setSavePath] = useState('');
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);

  // Live HCL preview whenever values or schema change
  useEffect(() => {
    if (!schemaData) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/hcl/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variables: schemaData.variables, values }),
        });
        const data = await res.json();
        if (data.hcl) setHclPreview(data.hcl);
      } catch {
        // Ignore transient preview errors
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [schemaData, values]);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setScanning(true);
    setScanError('');
    setScanResult(null);
    setSchemaData(null);
    setSelectedEnv(null);
    setSaveStatus('');

    try {
      const res = await fetch('/api/source/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: sourceMode, pathOrUrl, branch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Scan failed');
      setScanResult(data);
      if (data.environments?.length > 0) {
        await handleSelectEnv(data.sourceId, data.environments[0]);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to scan repository');
    } finally {
      setScanning(false);
    }
  };

  const handleSelectEnv = async (sourceId: string, env: DiscoveredEnv) => {
    setSelectedEnv(env);
    setSaveStatus('');
    try {
      const res = await fetch(
        `/api/env/schema?sourceId=${encodeURIComponent(sourceId)}&relPath=${encodeURIComponent(env.relPath)}`
      );
      const data: SchemaResponse = await res.json();
      if (!res.ok) throw new Error((data as unknown as { error: string }).error || 'Schema load failed');
      setSchemaData(data);
      setValues(data.initialValues || {});
      setSavePath(data.suggestedSavePath);
      if (data.variables.length > 0) {
        setActiveVarName(data.variables[0].name);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to load schema');
    }
  };

  const filteredVars = useMemo(() => {
    if (!schemaData) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return schemaData.variables;
    return schemaData.variables.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.typeRaw.toLowerCase().includes(q)
    );
  }, [schemaData, searchQuery]);

  const handleSaveToPath = async () => {
    setSaveStatus('');
    try {
      const res = await fetch('/api/tfvars/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPath: savePath, hcl: hclPreview }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setSaveStatus(`Saved ${data.bytes} bytes to ${data.savedPath}`);
    } catch (err) {
      setSaveStatus(`Error: ${err instanceof Error ? err.message : 'Save failed'}`);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([hclPreview], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'terraform.tfvars';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(hclPreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight">tfvars Studio</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Universal Terraform Variable Scanner &amp; HCL Generator
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            aria-label="Toggle color theme"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900"
          >
            {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
          </button>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Step 1: Source Scanner */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-xs">
          <form onSubmit={handleScan} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSourceMode('local')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    sourceMode === 'local'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5" /> Local Folder
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('github');
                    if (!pathOrUrl.startsWith('http')) {
                      setPathOrUrl('https://github.com/sanjiivsingh/nextops-azure-paas-infra');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    sourceMode === 'github'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" /> GitHub Repo URL
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Quick try:</span>
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('local');
                    setPathOrUrl('/Users/sanjeevsingh/DevOps/Terraform/nextops/infra-nextops');
                  }}
                  className="underline hover:text-indigo-500"
                >
                  infra-nextops (local)
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('github');
                    setPathOrUrl('https://github.com/sanjiivsingh/nextops-azure-paas-infra');
                  }}
                  className="underline hover:text-indigo-500"
                >
                  nextops (GitHub)
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label htmlFor="source-input" className="sr-only">
                  {sourceMode === 'github' ? 'GitHub Repository URL' : 'Local Folder Path'}
                </label>
                <input
                  id="source-input"
                  type="text"
                  required
                  value={pathOrUrl}
                  onChange={(e) => setPathOrUrl(e.target.value)}
                  placeholder={
                    sourceMode === 'github'
                      ? 'https://github.com/owner/terraform-repo'
                      : '/path/to/terraform/project'
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm font-mono"
                />
              </div>
              {sourceMode === 'github' && (
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="Branch (optional)"
                  aria-label="Git branch"
                  className="sm:w-44 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm font-mono"
                />
              )}
              <button
                type="submit"
                disabled={scanning}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
              >
                {scanning ? 'Scanning...' : 'Scan Terraform'}
              </button>
            </div>

            {scanError && (
              <div role="alert" className="text-xs text-rose-500 font-medium">
                {scanError}
              </div>
            )}
          </form>

          {/* Discovered Environments */}
          {scanResult && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5">
                Discovered Terraform Roots ({scanResult.environments.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {scanResult.environments.map((env) => {
                  const active = selectedEnv?.relPath === env.relPath;
                  return (
                    <button
                      key={env.relPath}
                      type="button"
                      onClick={() => handleSelectEnv(scanResult.sourceId, env)}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span className="font-mono">{env.relPath}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[10px]">
                        {env.variableCount} vars
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          env.hasTfvars
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {env.hasTfvars ? 'tfvars loaded' : 'no tfvars yet'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Main Workspace: Sidebar + Form + Live HCL Preview */}
        {schemaData && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar: Variables Index */}
            <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 lg:sticky lg:top-20">
              <search className="relative mb-3 block">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter variables..."
                  aria-label="Filter variables"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 text-xs"
                />
              </search>
              <nav aria-label="Variables" className="flex flex-col gap-1 max-h-[65vh] overflow-y-auto">
                {filteredVars.map((v: TerraformVariable) => (
                  <a
                    key={v.name}
                    href={`#var-${v.name}`}
                    onClick={() => setActiveVarName(v.name)}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition ${
                      activeVarName === v.name
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className="font-mono truncate">{v.name}</span>
                    <span className="text-[10px] text-slate-400 ml-2 shrink-0">
                      {v.typeNode.kind === 'primitive' ? v.typeNode.type : v.typeNode.kind}
                    </span>
                  </a>
                ))}
              </nav>
            </aside>

            {/* Center: Dynamic Form */}
            <section className="lg:col-span-5 flex flex-col gap-4">
              {filteredVars.map((v) => (
                <div
                  key={v.name}
                  id={`var-${v.name}`}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-xs scroll-mt-20"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-mono text-slate-400">
                      {v.sourceFile} · {v.typeRaw}
                    </span>
                    {v.required ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300">
                        Required
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                        Optional
                      </span>
                    )}
                  </div>
                  <FieldRenderer
                    name={v.name}
                    typeNode={v.typeNode}
                    value={values[v.name]}
                    allValues={values}
                    hint={v.hint}
                    placeholder={v.placeholder}
                    suggestions={v.suggestions}
                    relationSources={v.relationSources}
                    sensitive={v.sensitive}
                    required={v.required}
                    description={v.description}
                    onChange={(newVal) =>
                      setValues((prev) => ({
                        ...prev,
                        [v.name]: newVal,
                      }))
                    }
                  />
                </div>
              ))}
            </section>

            {/* Right: Live HCL Preview & Save Anywhere */}
            <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 lg:sticky lg:top-20 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-indigo-500" />
                  <h2 className="text-sm font-bold">terraform.tfvars Preview</h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                </div>
              </div>

              <pre className="rounded-xl bg-slate-950 text-emerald-300 p-4 text-xs font-mono overflow-auto max-h-[45vh] leading-relaxed border border-slate-800">
                {hclPreview}
              </pre>

              {/* Save Anywhere Panel */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">
                <label htmlFor="save-path" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Save Anywhere (Local Target Path)
                </label>
                <input
                  id="save-path"
                  type="text"
                  value={savePath}
                  onChange={(e) => setSavePath(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleSaveToPath}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Save terraform.tfvars
                </button>
                {saveStatus && (
                  <p
                    role="status"
                    className={`text-xs flex items-center gap-1.5 ${
                      saveStatus.startsWith('Error') ? 'text-rose-500' : 'text-emerald-500'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-all">{saveStatus}</span>
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
