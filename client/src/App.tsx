import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  FileCode2,
  FolderOpen,
  GitBranch,
  Layers,
  LayoutGrid,
  Moon,
  PackageCheck,
  Save,
  Search,
  Sun,
} from 'lucide-react';
import type { DiscoveredEnv, ProviderEntry, ScanResponse, SchemaResponse, TerraformVariable } from './types';
import { FieldRenderer } from './components/FieldRenderer';
import { ResourceIcon, StudioLogo } from './components/ResourceIcon';
import { BackendEditor } from './components/BackendEditor';
import { ProvidersEditor } from './components/ProvidersEditor';

type StudioTab = 'tfvars' | 'backend' | 'providers';

export default function App() {
  const [dark, setDark] = useState(true);
  const [sourceMode, setSourceMode] = useState<'local' | 'github'>('local');
  const [localPath, setLocalPath] = useState('/Users/sanjeevsingh/DevOps/Terraform/nextops/infra-nextops');
  const [githubUrl, setGithubUrl] = useState('https://github.com/sanjiivsingh/nextops-azure-paas-infra');
  const [branch, setBranch] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);

  const [selectedEnv, setSelectedEnv] = useState<DiscoveredEnv | null>(null);
  const [schemaData, setSchemaData] = useState<SchemaResponse | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('tfvars');

  // tfvars state
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [activeVarName, setActiveVarName] = useState<string>('');
  const [viewMode, setViewMode] = useState<'focused' | 'all'>('focused');
  const [previewMode, setPreviewMode] = useState<'focused' | 'full'>('focused');
  const [searchQuery, setSearchQuery] = useState('');
  const [fullHclPreview, setFullHclPreview] = useState('');
  const [focusedHclPreview, setFocusedHclPreview] = useState('');

  // backend.tf state
  const [backendType, setBackendType] = useState('azurerm');
  const [backendConfig, setBackendConfig] = useState<Record<string, unknown>>({});
  const [backendHcl, setBackendHcl] = useState('');

  // provider.tf state
  const [requiredVersion, setRequiredVersion] = useState('>= 1.5.0');
  const [requiredProviders, setRequiredProviders] = useState<ProviderEntry[]>([]);
  const [providersHcl, setProvidersHcl] = useState('');

  // save state
  const [savePath, setSavePath] = useState('');
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }, [dark]);

  // Update suggested save path whenever studioTab changes
  useEffect(() => {
    if (!schemaData) return;
    setSaveStatus('');
    if (studioTab === 'tfvars') setSavePath(schemaData.suggestedSavePath);
    else if (studioTab === 'backend') setSavePath(schemaData.infraBlocks.suggestedBackendPath);
    else setSavePath(schemaData.infraBlocks.suggestedProviderPath);
  }, [studioTab, schemaData]);

  // Live tfvars HCL preview
  useEffect(() => {
    if (!schemaData) return;
    const timer = setTimeout(async () => {
      try {
        const fullRes = await fetch('/api/hcl/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ variables: schemaData.variables, values }),
        });
        const fullData = await fullRes.json();
        if (fullData.hcl) setFullHclPreview(fullData.hcl);

        const activeVar = schemaData.variables.find((v) => v.name === activeVarName);
        if (activeVar) {
          const focusRes = await fetch('/api/hcl/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ variables: [activeVar], values }),
          });
          const focusData = await focusRes.json();
          if (focusData.hcl) setFocusedHclPreview(focusData.hcl);
        }
      } catch {
        // Ignore transient preview errors
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [schemaData, values, activeVarName]);

  // Live backend.tf HCL preview
  useEffect(() => {
    if (!schemaData) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/hcl/preview-backend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ backendType, config: backendConfig }),
        });
        const data = await res.json();
        if (data.hcl) setBackendHcl(data.hcl);
      } catch {
        // Ignore
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [schemaData, backendType, backendConfig]);

  // Live provider.tf HCL preview
  useEffect(() => {
    if (!schemaData) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/hcl/preview-providers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requiredVersion, requiredProviders }),
        });
        const data = await res.json();
        if (data.hcl) setProvidersHcl(data.hcl);
      } catch {
        // Ignore
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [schemaData, requiredVersion, requiredProviders]);

  const activeInput = sourceMode === 'local' ? localPath : githubUrl;

  const setActiveInput = (val: string) => {
    if (sourceMode === 'local') setLocalPath(val);
    else setGithubUrl(val);
  };

  const scanSource = async (mode: 'local' | 'github', target: string, targetBranch = branch) => {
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
        body: JSON.stringify({ mode, pathOrUrl: target, branch: targetBranch }),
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

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    await scanSource(sourceMode, activeInput, branch);
  };

  const handleBrowseFolder = async () => {
    setBrowsing(true);
    setScanError('');
    try {
      const res = await fetch('/api/system/pick-folder');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not open folder picker');
      if (!data.cancelled && data.path) {
        setSourceMode('local');
        setLocalPath(data.path);
        await scanSource('local', data.path, '');
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Folder browse failed');
    } finally {
      setBrowsing(false);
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
      setBackendType(data.infraBlocks.backend.type || 'azurerm');
      setBackendConfig(data.infraBlocks.backend.config || {});
      setRequiredVersion(data.infraBlocks.providers.requiredVersion || '>= 1.5.0');
      setRequiredProviders(data.infraBlocks.providers.requiredProviders || []);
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
        v.typeRaw.toLowerCase().includes(q) ||
        (v.tierLabel || '').toLowerCase().includes(q)
    );
  }, [schemaData, searchQuery]);

  const displayedVars = useMemo(() => {
    if (viewMode === 'all') return filteredVars;
    const found = filteredVars.find((v) => v.name === activeVarName);
    return found ? [found] : filteredVars.slice(0, 1);
  }, [filteredVars, viewMode, activeVarName]);

  const activeIndex = filteredVars.findIndex((v) => v.name === activeVarName);

  const activeSaveHcl =
    studioTab === 'backend' ? backendHcl : studioTab === 'providers' ? providersHcl : fullHclPreview;

  const displayedHcl =
    studioTab === 'backend'
      ? backendHcl
      : studioTab === 'providers'
      ? providersHcl
      : previewMode === 'focused' && viewMode === 'focused' && focusedHclPreview
      ? focusedHclPreview
      : fullHclPreview;

  const activeFileName =
    studioTab === 'backend' ? 'backend.tf' : studioTab === 'providers' ? 'provider.tf' : 'terraform.tfvars';

  const handleSaveToPath = async () => {
    setSaveStatus('');
    try {
      const res = await fetch('/api/tfvars/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPath: savePath, hcl: activeSaveHcl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setSaveStatus(`Saved ${data.bytes} bytes to ${data.savedPath}`);
    } catch (err) {
      setSaveStatus(`Error: ${err instanceof Error ? err.message : 'Save failed'}`);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeSaveHcl], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(displayedHcl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <StudioLogo className="w-10 h-10 shadow-md" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight bg-gradient-to-r from-indigo-600 to-cyan-500 dark:from-indigo-400 dark:to-cyan-300 bg-clip-text text-transparent">
                  TerraForge Studio
                </h1>
                <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70">
                  Enterprise IaC
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Universal Terraform Variables, Backend &amp; Provider Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://github.com/sanjiivsingh"
              target="_blank"
              rel="noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            >
              <span>Developed by</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Sanjeev Singh</span>
            </a>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-xs font-medium cursor-pointer"
            >
              {dark ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-slate-700" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Step 1: Source Scanner */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 shadow-sm">
          <form onSubmit={handleScan} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSourceMode('local')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    sourceMode === 'local'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <FolderOpen className="w-4 h-4" /> Local Folder
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('github')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    sourceMode === 'github'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <GitBranch className="w-4 h-4" /> GitHub Repo URL
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Quick try:</span>
                <button
                  type="button"
                  onClick={() => {
                    const p = '/Users/sanjeevsingh/DevOps/Terraform/nextops/infra-nextops';
                    setSourceMode('local');
                    setLocalPath(p);
                  }}
                  className="underline hover:text-indigo-500 cursor-pointer"
                >
                  infra-nextops (local)
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    const u = 'https://github.com/sanjiivsingh/nextops-azure-paas-infra';
                    setSourceMode('github');
                    setGithubUrl(u);
                  }}
                  className="underline hover:text-indigo-500 cursor-pointer"
                >
                  nextops (GitHub)
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 flex gap-2">
                <label htmlFor="source-input" className="sr-only">
                  {sourceMode === 'github' ? 'GitHub Repository URL' : 'Local Folder Path'}
                </label>
                <input
                  id="source-input"
                  type="text"
                  required
                  value={activeInput}
                  onChange={(e) => setActiveInput(e.target.value)}
                  placeholder={
                    sourceMode === 'github'
                      ? 'https://github.com/owner/terraform-repo'
                      : '/path/to/terraform/project'
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm font-mono"
                />
                {sourceMode === 'local' && (
                  <button
                    type="button"
                    onClick={handleBrowseFolder}
                    disabled={browsing}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4 text-indigo-500" />
                    {browsing ? 'Opening...' : 'Browse'}
                  </button>
                )}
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
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 shadow-xs'
                          : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                      }`}
                    >
                      <Layers className="w-4 h-4" />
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

        {/* Studio Mode Tabs */}
        {schemaData && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStudioTab('tfvars')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  studioTab === 'tfvars'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <FileCode2 className="w-4 h-4" />
                Variables (terraform.tfvars)
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('backend')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  studioTab === 'backend'
                    ? 'bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Database className="w-4 h-4" />
                Set Backend (backend.tf)
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('providers')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  studioTab === 'providers'
                    ? 'bg-white dark:bg-slate-800 text-violet-600 dark:text-violet-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <PackageCheck className="w-4 h-4" />
                Required Providers (provider.tf)
              </button>
            </div>
          </div>
        )}

        {/* No-tfvars Banner when creating fresh from variables.tf */}
        {schemaData && studioTab === 'tfvars' && !schemaData.hasTfvars && (
          <div className="rounded-2xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-900 dark:text-amber-200">
              <span className="font-bold">
                No <code className="font-mono">terraform.tfvars</code> found in <code className="font-mono">{schemaData.relPath}</code>.
              </span>{' '}
              Form initialized from <code className="font-mono">variables.tf</code> ({schemaData.variables.length} variables, defaults &amp; types pre-loaded). Review or customize values and click{' '}
              <span className="font-semibold">Create terraform.tfvars</span> to save it.
            </div>
            <button
              type="button"
              onClick={handleSaveToPath}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Create terraform.tfvars
            </button>
          </div>
        )}

        {/* Main Workspace */}
        {schemaData && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {studioTab === 'tfvars' ? (
              <>
                {/* Left Sidebar: Dependency-Ordered Resource Tabs */}
                <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 lg:sticky lg:top-20 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Dependency Order
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewMode((m) => (m === 'focused' ? 'all' : 'focused'))}
                      className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      {viewMode === 'focused' ? (
                        <>
                          <LayoutGrid className="w-3.5 h-3.5" /> Show All
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" /> Focus One
                        </>
                      )}
                    </button>
                  </div>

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

                  <nav aria-label="Variables" className="flex flex-col gap-1.5 max-h-[62vh] overflow-y-auto pr-1">
                    {filteredVars.map((v: TerraformVariable, idx) => {
                      const prevTier = idx > 0 ? filteredVars[idx - 1].tierLabel : null;
                      const showTierHeader = v.tierLabel && v.tierLabel !== prevTier;
                      const isActive = activeVarName === v.name && viewMode === 'focused';
                      return (
                        <React.Fragment key={v.name}>
                          {showTierHeader && (
                            <div className="mt-2.5 mb-1 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                              {v.tierLabel}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setActiveVarName(v.name);
                              setViewMode('focused');
                            }}
                            className={`w-full text-left flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition cursor-pointer ${
                              isActive
                                ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-200 font-semibold ring-1 ring-indigo-500/30'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0">
                                <ResourceIcon name={v.name} className="w-5 h-5" />
                              </span>
                              <span className="font-mono truncate">{v.name}</span>
                            </span>
                            <span className="text-[10px] text-slate-400 ml-2 shrink-0">
                              {v.typeNode.kind === 'primitive' ? v.typeNode.type : v.typeNode.kind}
                            </span>
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </nav>
                </aside>

                {/* Center: Focused / All Dynamic Form */}
                <section className="lg:col-span-5 flex flex-col gap-4">
                  {displayedVars.map((v) => (
                    <div
                      key={v.name}
                      id={`var-${v.name}`}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-xs">
                            <ResourceIcon name={v.name} className="w-8 h-8" />
                          </div>
                          <div>
                            <div className="text-base font-bold font-mono">{v.name}</div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {v.tierLabel} · {v.sourceFile} · {v.typeRaw}
                            </div>
                          </div>
                        </div>
                        {v.required ? (
                          <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300">
                            Required
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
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

                      {viewMode === 'focused' && filteredVars.length > 1 && (
                        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                          <button
                            type="button"
                            disabled={activeIndex <= 0}
                            onClick={() => setActiveVarName(filteredVars[activeIndex - 1].name)}
                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" /> Previous
                          </button>
                          <span className="text-[11px] text-slate-400">
                            {activeIndex + 1} / {filteredVars.length}
                          </span>
                          <button
                            type="button"
                            disabled={activeIndex >= filteredVars.length - 1}
                            onClick={() => setActiveVarName(filteredVars[activeIndex + 1].name)}
                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Next <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </section>
              </>
            ) : studioTab === 'backend' ? (
              <section className="lg:col-span-8">
                <BackendEditor
                  backendType={backendType}
                  config={backendConfig}
                  exists={schemaData.infraBlocks.backend.exists}
                  sourceFile={schemaData.infraBlocks.backend.sourceFile}
                  templates={schemaData.backendTemplates}
                  onChangeType={(nextType) => {
                    setBackendType(nextType);
                    setBackendConfig({});
                  }}
                  onChangeConfig={setBackendConfig}
                />
              </section>
            ) : (
              <section className="lg:col-span-8">
                <ProvidersEditor
                  requiredVersion={requiredVersion}
                  requiredProviders={requiredProviders}
                  exists={schemaData.infraBlocks.providers.exists}
                  sourceFile={schemaData.infraBlocks.providers.sourceFile}
                  presets={schemaData.providerPresets}
                  onChangeVersion={setRequiredVersion}
                  onChangeProviders={setRequiredProviders}
                />
              </section>
            )}

            {/* Right: Live HCL Preview & Save Anywhere */}
            <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 lg:sticky lg:top-20 flex flex-col gap-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-indigo-500" />
                  <h2 className="text-sm font-bold">
                    {studioTab === 'backend'
                      ? 'backend.tf Preview'
                      : studioTab === 'providers'
                      ? 'provider.tf Preview'
                      : previewMode === 'focused' && viewMode === 'focused'
                      ? `${activeVarName} Preview`
                      : 'Full terraform.tfvars'}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  {studioTab === 'tfvars' && viewMode === 'focused' && (
                    <button
                      type="button"
                      onClick={() => setPreviewMode((p) => (p === 'focused' ? 'full' : 'focused'))}
                      className="text-[11px] px-2 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 font-medium cursor-pointer"
                    >
                      {previewMode === 'focused' ? 'Show Full File' : 'Focus Selected'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> {copied ? 'Copied!' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                </div>
              </div>

              <pre className="rounded-xl bg-slate-950 text-emerald-300 p-4 text-xs font-mono overflow-auto max-h-[45vh] leading-relaxed border border-slate-800">
                {displayedHcl}
              </pre>

              {/* Save Anywhere Panel */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">
                <label htmlFor="save-path" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Save {activeFileName} Anywhere (Local Target Path)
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
                  <Save className="w-4 h-4" /> Save {activeFileName}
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

      {/* Footer Credit */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-4 px-4 sm:px-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Developed by{' '}
        <a
          href="https://github.com/sanjiivsingh"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Sanjeev Singh
        </a>{' '}
        · TerraForge Studio · MIT License
      </footer>
    </div>
  );
}
