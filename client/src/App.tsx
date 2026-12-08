import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Blocks,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Code2,
  Copy,
  Database,
  DollarSign,
  Download,
  Eye,
  FileCode2,
  Folder,
  FolderGit2,
  FolderOpen,
  GitBranch,
  GitPullRequest,
  Home,
  LayoutDashboard,
  Layers,
  LayoutGrid,
  LogIn,
  Maximize2,
  Minimize2,
  Moon,
  Network,
  Package,
  PackageCheck,
  Palette,
  Save,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TerminalSquare,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GoogleAuthModal, UserSessionBadge, type AuthUser } from './components/GoogleAuthPanel';
import type { DiscoveredEnv, ProviderEntry, ScanResponse, SchemaResponse, TerraformVariable, TypeNode } from './types';
import { FieldRenderer } from './components/FieldRenderer';
import { ResourceIcon, StudioLogo } from './components/ResourceIcon';
import { BackendEditor } from './components/BackendEditor';
import { ProvidersEditor } from './components/ProvidersEditor';
import type {
  ArchitecturePattern,
  CatalogComponent,
  CompileResult,
  TerrapsProject,
  ValidationResult,
} from './types/v2';
import {
  compileProject as compileV2Project,
  createProject as createV2Project,
  estimateArchitectureFinops,
  fetchCatalog,
  fetchPatterns,
  fetchProjects,
  saveProjectDesign,
  validateProject as validateV2Project,
} from './services/v2Api';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDesignerPage } from './pages/ProjectDesignerPage';
import { ArchitectureLibraryPage } from './pages/ArchitectureLibraryPage';
import { ModulesCatalogPage } from './pages/ModulesCatalogPage';
import { CodePreviewPage } from './pages/CodePreviewPage';
import { SettingsPage } from './pages/SettingsPage';

type StudioTab = 'tfvars' | 'backend' | 'providers';
type ThemeId = 'emerald' | 'amber' | 'violet' | 'slate' | 'ocean';
type AppSection = 'studio' | 'dashboard' | 'projects' | 'designer' | 'patterns' | 'modules' | 'code' | 'settings';

const THEME_OPTIONS: Array<{ id: ThemeId; label: string; swatch: string }> = [
  { id: 'emerald', label: 'Emerald', swatch: '#059669' },
  { id: 'amber', label: 'Obsidian Gold', swatch: '#d97706' },
  { id: 'violet', label: 'Royal Violet', swatch: '#7c3aed' },
  { id: 'slate', label: 'Graphite', swatch: '#3f3f46' },
  { id: 'ocean', label: 'Ocean', swatch: '#0284c7' },
];

export default function App() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('terraps-dark') === 'true';
  });
  const [theme, setTheme] = useState<ThemeId>(() => {
    if (typeof window === 'undefined') return 'emerald';
    const saved = localStorage.getItem('terraps-theme') as ThemeId | null;
    return saved && THEME_OPTIONS.some((t) => t.id === saved) ? saved : 'emerald';
  });
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [appSection, setAppSection] = useState<AppSection>('studio');
  const [v2Catalog, setV2Catalog] = useState<CatalogComponent[]>([]);
  const [v2Patterns, setV2Patterns] = useState<ArchitecturePattern[]>([]);
  const [v2Projects, setV2Projects] = useState<TerrapsProject[]>([]);
  const [activeProject, setActiveProject] = useState<TerrapsProject | null>(null);
  const [compiledResult, setCompiledResult] = useState<CompileResult | null>(null);
  const [v2Validation, setV2Validation] = useState<ValidationResult | null>(null);
  const [compileStale, setCompileStale] = useState(true);
  const [authConfig, setAuthConfig] = useState<{ enabled: boolean; clientId: string }>({ enabled: false, clientId: '' });
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState('');
  const pendingAuthActionRef = useRef<(() => void | Promise<void>) | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/config').then((r) => r.json()).catch(() => ({ enabled: false, clientId: '' })),
      fetch('/api/auth/me').then((r) => r.json()).catch(() => ({ user: null })),
    ]).then(([cfg, me]) => {
      setAuthConfig({ enabled: Boolean(cfg.enabled), clientId: cfg.clientId || '' });
      setAuthUser(me.user || null);
    });
  }, []);

  useEffect(() => {
    Promise.all([fetchCatalog(), fetchPatterns(), fetchProjects()])
      .then(([cat, pats, projs]) => {
        setV2Catalog(cat);
        setV2Patterns(pats);
        setV2Projects(projs);
        if (projs.length > 0) {
          setActiveProject(projs[0]);
          setCompileStale(true);
        }
      })
      .catch(() => {});
  }, []);

  const requireAuth = (reason: string, action: () => void | Promise<void>) => {
    if (!authConfig.enabled || authUser) {
      void action();
      return;
    }
    pendingAuthActionRef.current = action;
    setAuthModalReason(reason);
    setAuthModalOpen(true);
  };

  // Keep tabs in sync: auto-compile when switching to Generated Code tab
  const navigateToSection = async (nextSection: AppSection) => {
    setAppSection(nextSection);
    if (nextSection === 'code' && activeProject && (compileStale || !compiledResult)) {
      try {
        const [comp, val] = await Promise.all([
          compileV2Project(activeProject.id, activeProject.design),
          validateV2Project(activeProject.id, activeProject.design),
        ]);
        setCompiledResult(comp);
        setV2Validation(val);
        setCompileStale(false);
      } catch {
        // Handled cleanly in CodePreviewPage
      }
    }
  };
  const [sourceMode, setSourceMode] = useState<'local' | 'github'>('local');
  const [localPath, setLocalPath] = useState('');
  const [githubUrl, setGithubUrl] = useState('https://github.com/sanjiivsingh/nextops-azure-paas-infra');
  const [branch, setBranch] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const [browsingSave, setBrowsingSave] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState<ScanResponse | null>(null);
  const scannerInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);

  // Expandable folder tree for discovered Terraform roots
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});

  const [selectedEnv, setSelectedEnv] = useState<DiscoveredEnv | null>(null);
  const [schemaData, setSchemaData] = useState<SchemaResponse | null>(null);
  const [studioTab, setStudioTab] = useState<StudioTab>('tfvars');

  // tfvars state
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [activeVarName, setActiveVarName] = useState<string>('');
  const [viewMode, setViewMode] = useState<'focused' | 'all'>('focused');
  const [previewMode, setPreviewMode] = useState<'focused' | 'full'>('focused');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTiers, setExpandedTiers] = useState<Record<string, boolean>>({});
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

  // Live FinOps Cost Estimate state
  const [costEstimate, setCostEstimate] = useState<{
    region: string;
    currency: string;
    usdToInr?: number;
    totalMonthly: number;
    breakdown: Array<{ resource: string; type: string; sku: string; monthly: number; source: string }>;
    tips: string[];
  } | null>(null);
  const [costExpanded, setCostExpanded] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState<'USD' | 'INR'>('USD');
  const [animatedTotal, setAnimatedTotal] = useState(0);
  const [priceFlash, setPriceFlash] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevTotalRef = useRef<number | null>(null);

  const playCoinSound = (kind: 'add' | 'remove' = 'add') => {
    if (!soundEnabled || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (kind === 'add') {
        // Classic retro video-game coin collect chime (B5 -> E6)
        osc.type = 'square';
        subOsc.type = 'triangle';
        osc.frequency.setValueAtTime(987.77, now);
        osc.frequency.setValueAtTime(1318.51, now + 0.075);
        subOsc.frequency.setValueAtTime(987.77 * 2, now);
        subOsc.frequency.setValueAtTime(1318.51 * 2, now + 0.075);

        gain.gain.setValueAtTime(0.07, now);
        gain.gain.setValueAtTime(0.085, now + 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

        osc.connect(gain);
        subOsc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        subOsc.start(now);
        osc.stop(now + 0.37);
        subOsc.stop(now + 0.37);
      } else {
        // Retro descending blip when removing a resource (E5 -> A4)
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.setValueAtTime(440.0, now + 0.08);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch {
      // Ignore autoplay restrictions before first user gesture
    }
  };

  // save state
  const [savePath, setSavePath] = useState('');
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Schema override state
  const [schemaEditorVar, setSchemaEditorVar] = useState<string | null>(null);
  const [customTypeExpr, setCustomTypeExpr] = useState<string>('');

  const updateTypeNodeAtPath = (node: TypeNode, path: string[], nextNode: TypeNode): TypeNode => {
    if (path.length === 0) return nextNode;
    const [head, ...rest] = path;
    if (head === '__elem' && (node.kind === 'map' || node.kind === 'list') && node.elem) {
      return { ...node, elem: updateTypeNodeAtPath(node.elem, rest, nextNode) };
    }
    if (node.kind === 'object' && node.fields) {
      return {
        ...node,
        fields: node.fields.map((f) =>
          f.name === head ? { ...f, typeNode: updateTypeNodeAtPath(f.typeNode, rest, nextNode) } : f
        ),
      };
    }
    return node;
  };

  const setNestedValueAtPath = (current: unknown, path: string[], nextLeafVal: unknown): unknown => {
    if (path.length === 0) return nextLeafVal;
    const [head, ...rest] = path;
    if (head === '__elem') {
      if (Array.isArray(current)) {
        return current.map((item) => setNestedValueAtPath(item, rest, nextLeafVal));
      }
      if (current && typeof current === 'object') {
        const updated: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(current as Record<string, unknown>)) {
          updated[k] = setNestedValueAtPath(v, rest, nextLeafVal);
        }
        return updated;
      }
      return current;
    }
    const obj = (current && typeof current === 'object' && !Array.isArray(current) ? current : {}) as Record<string, unknown>;
    return {
      ...obj,
      [head]: rest.length === 0 ? nextLeafVal : setNestedValueAtPath(obj[head], rest, nextLeafVal),
    };
  };

  const handleNestedSchemaChange = (varName: string, path: string[], nextTypeNode: TypeNode, nextLeafVal: unknown) => {
    setSchemaData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        variables: prev.variables.map((v) =>
          v.name === varName ? { ...v, typeNode: updateTypeNodeAtPath(v.typeNode, path, nextTypeNode) } : v
        ),
      };
    });
    setValues((prev) => ({
      ...prev,
      [varName]: setNestedValueAtPath(prev[varName], path, nextLeafVal),
    }));
  };

  const handleOverrideSchema = async (varName: string, typeExpr: string) => {
    if (!schemaData || !typeExpr.trim()) return;
    try {
      const res = await fetch('/api/schema/parse-type', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ typeExpr: typeExpr.trim(), currentValue: values[varName] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid type');

      setSchemaData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          variables: prev.variables.map((v) =>
            v.name === varName
              ? {
                  ...v,
                  typeRaw: data.typeRaw,
                  typeNode: data.typeNode,
                  inferred: false,
                  inferredFrom: 'Custom schema override',
                }
              : v
          ),
        };
      });
      setValues((prev) => ({
        ...prev,
        [varName]: data.nextValue,
      }));
      setSchemaEditorVar(null);
      setCustomTypeExpr('');
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Schema override failed');
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    localStorage.setItem('terraps-dark', String(dark));
  }, [dark]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('terraps-theme', theme);
  }, [theme]);

  const activeFileName =
    studioTab === 'backend' ? 'backend.tf' : studioTab === 'providers' ? 'provider.tf' : 'terraform.tfvars';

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

  // Live FinOps Azure Retail Pricing estimate as user types tfvars
  useEffect(() => {
    if (!schemaData || studioTab !== 'tfvars') return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/finops/estimate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ values }),
        });
        if (res.ok) {
          const data = await res.json();
          setCostEstimate(data);
        }
      } catch {
        // Ignore transient network errors
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [schemaData, studioTab, values]);

  // Animate price counter + play coin sound when totalMonthly changes
  useEffect(() => {
    if (!costEstimate) return;
    const target = costEstimate.totalMonthly;
    const prev = prevTotalRef.current;

    if (prev !== null && Math.abs(prev - target) > 0.01) {
      playCoinSound(target > prev ? 'add' : 'remove');
      setPriceFlash(true);
      const t = setTimeout(() => setPriceFlash(false), 500);
      const start = prev;
      const startTime = performance.now();
      const duration = 420;
      let rafId = 0;

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setAnimatedTotal(start + (target - start) * eased);
        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);
      prevTotalRef.current = target;
      return () => {
        clearTimeout(t);
        cancelAnimationFrame(rafId);
      };
    }

    setAnimatedTotal(target);
    prevTotalRef.current = target;
  }, [costEstimate?.totalMonthly]);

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
    dirHandleRef.current = null;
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
      const data: ScanResponse = await res.json();
      if (!res.ok) throw new Error((data as unknown as { error: string }).error || 'Scan failed');
      setScanResult(data);

      const groups = new Set(
        (data.environments || []).map((env) => {
          const parts = env.relPath.split('/');
          return parts.length > 1 ? parts[0] : '.';
        })
      );
      const initialExpanded: Record<string, boolean> = {};
      for (const g of groups) {
        initialExpanded[g] = g !== 'modules' || groups.size === 1;
      }
      setExpandedFolders(initialExpanded);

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

  const uploadFolderFiles = async (folderName: string, files: Array<{ relativePath: string; content: string }>) => {
    setScanning(true);
    setScanError('');
    setScanResult(null);
    setSchemaData(null);
    setSelectedEnv(null);
    setSaveStatus('');
    try {
      const res = await fetch('/api/source/upload-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderName, files }),
      });
      const data: ScanResponse = await res.json();
      if (!res.ok) throw new Error((data as unknown as { error: string }).error || 'Upload scan failed');
      setScanResult(data);

      const groups = new Set(
        (data.environments || []).map((env) => {
          const parts = env.relPath.split('/');
          return parts.length > 1 ? parts[0] : '.';
        })
      );
      const initialExpanded: Record<string, boolean> = {};
      for (const g of groups) {
        initialExpanded[g] = g !== 'modules' || groups.size === 1;
      }
      setExpandedFolders(initialExpanded);

      if (data.environments?.length > 0) {
        await handleSelectEnv(data.sourceId, data.environments[0]);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to scan selected folder');
    } finally {
      setScanning(false);
    }
  };

  const readDirectoryHandle = async (
    dirHandle: FileSystemDirectoryHandle,
    prefix = ''
  ): Promise<Array<{ relativePath: string; content: string }>> => {
    const collected: Array<{ relativePath: string; content: string }> = [];
    for await (const [name, handle] of (dirHandle as unknown as AsyncIterable<[string, FileSystemHandle]>)) {
      if (name === '.git' || name === '.terraform' || name === 'node_modules') continue;
      const rel = prefix ? `${prefix}/${name}` : name;
      if (handle.kind === 'directory') {
        const sub = await readDirectoryHandle(handle as FileSystemDirectoryHandle, rel);
        collected.push(...sub);
      } else if (handle.kind === 'file' && /\.(tf|tfvars)$/i.test(name)) {
        const file = await (handle as FileSystemFileHandle).getFile();
        collected.push({ relativePath: rel, content: await file.text() });
      }
    }
    return collected;
  };

  const handleBrowseFolder = async () => {
    setScanError('');
    // Cross-platform File System Access API (Chrome/Edge on Windows, macOS, Linux)
    if (typeof window !== 'undefined' && 'showDirectoryPicker' in window) {
      setBrowsing(true);
      try {
        const picker = (window as unknown as {
          showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
        }).showDirectoryPicker;
        let handle: FileSystemDirectoryHandle;
        try {
          handle = await picker({ mode: 'readwrite' });
        } catch {
          handle = await picker();
        }
        dirHandleRef.current = handle;
        setSourceMode('local');
        setLocalPath(handle.name);
        const files = await readDirectoryHandle(handle);
        if (files.length === 0) {
          throw new Error('No .tf or .tfvars files found in the selected folder.');
        }
        await uploadFolderFiles(handle.name, files);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setScanError(err instanceof Error ? err.message : 'Folder browse failed');
        }
      } finally {
        setBrowsing(false);
      }
      return;
    }

    // Fallback for Safari / Firefox on any OS: native <input webkitdirectory>
    dirHandleRef.current = null;
    folderInputRef.current?.click();
  };

  const handleFallbackFolderInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setBrowsing(true);
    try {
      const files: Array<{ relativePath: string; content: string }> = [];
      let rootName = 'local-folder';
      for (const file of Array.from(fileList)) {
        const rel = file.webkitRelativePath || file.name;
        if (rel.includes('/.git/') || rel.includes('/.terraform/') || rel.includes('/node_modules/')) {
          continue;
        }
        if (!/\.(tf|tfvars)$/i.test(file.name)) continue;
        const parts = rel.split('/');
        if (parts.length > 1) {
          rootName = parts[0];
          files.push({ relativePath: parts.slice(1).join('/'), content: await file.text() });
        } else {
          files.push({ relativePath: rel, content: await file.text() });
        }
      }
      setSourceMode('local');
      setLocalPath(rootName);
      if (files.length === 0) {
        throw new Error('No .tf or .tfvars files found in the selected folder.');
      }
      await uploadFolderFiles(rootName, files);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Folder browse failed');
    } finally {
      setBrowsing(false);
      e.target.value = '';
    }
  };

  const handleBrowseSaveFolder = async () => {
    setBrowsingSave(true);
    setSaveStatus('');
    try {
      // Cross-platform browser File System Access API (Chrome/Edge on Windows, macOS, Linux)
      if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
        const fileHandle = await (
          window as unknown as {
            showSaveFilePicker: (opts: { suggestedName: string }) => Promise<FileSystemFileHandle>;
          }
        ).showSaveFilePicker({ suggestedName: activeFileName });
        const writable = await fileHandle.createWritable();
        await writable.write(activeSaveHcl);
        await writable.close();
        setSaveStatus(`Saved ${activeFileName} directly to ${fileHandle.name}`);
        return;
      }

      // Fallback to server-side picker if running locally on macOS, else trigger browser download
      const res = await fetch('/api/system/pick-folder');
      const data = await res.json();
      if (res.ok && !data.cancelled && data.path) {
        const cleanDir = String(data.path).replace(/\/+$/, '');
        setSavePath(`${cleanDir}/${activeFileName}`);
      } else {
        handleDownload();
        setSaveStatus(`Downloaded ${activeFileName} to your browser Downloads folder.`);
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        handleDownload();
        setSaveStatus(`Downloaded ${activeFileName} to your browser Downloads folder.`);
      }
    } finally {
      setBrowsingSave(false);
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
      if (dirHandleRef.current) {
        const rel = data.relPath && data.relPath !== '.' ? `/${data.relPath}` : '';
        setSavePath(`${dirHandleRef.current.name}${rel}/${activeFileName}`);
      } else {
        setSavePath(data.suggestedSavePath);
      }

      const tierMap: Record<string, boolean> = {};
      for (const v of data.variables) {
        if (v.tierLabel) tierMap[v.tierLabel] = true;
      }
      setExpandedTiers(tierMap);

      if (data.variables.length > 0) {
        setActiveVarName(data.variables[0].name);
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Failed to load schema');
    }
  };

  const groupedRoots = useMemo(() => {
    if (!scanResult) return [];
    const map = new Map<string, DiscoveredEnv[]>();
    for (const env of scanResult.environments) {
      const parts = env.relPath.split('/');
      const group = parts.length > 1 ? parts[0] : 'root';
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(env);
    }
    return Array.from(map.entries());
  }, [scanResult]);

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

  const groupedVars = useMemo(() => {
    const map = new Map<string, TerraformVariable[]>();
    for (const v of filteredVars) {
      const label = v.tierLabel || 'Variables';
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(v);
    }
    return Array.from(map.entries());
  }, [filteredVars]);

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

  useEffect(() => {
    if (!savePath) return;
    setSavePath((prev) => {
      if (!prev) return prev;
      const slashIdx = Math.max(prev.lastIndexOf('/'), prev.lastIndexOf('\\'));
      if (slashIdx === -1) return activeFileName;
      return `${prev.slice(0, slashIdx + 1)}${activeFileName}`;
    });
  }, [activeFileName]);

  const handleSaveToPath = () => {
    requireAuth(`Sign in with Google to save ${activeFileName} directly to disk.`, async () => {
      setSaveStatus('');
      try {
        // If loaded via Browser Folder Picker, write directly back to the exact folder on disk
        if (dirHandleRef.current && schemaData) {
          const handleWithPerm = dirHandleRef.current as FileSystemDirectoryHandle & {
            queryPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
            requestPermission?: (opts: { mode: 'readwrite' }) => Promise<PermissionState>;
          };
          if (handleWithPerm.queryPermission && handleWithPerm.requestPermission) {
            const perm = await handleWithPerm.queryPermission({ mode: 'readwrite' });
            if (perm !== 'granted') {
              const req = await handleWithPerm.requestPermission({ mode: 'readwrite' });
              if (req !== 'granted') {
                throw new Error('Write permission denied for the selected folder.');
              }
            }
          }
          let targetDir = dirHandleRef.current;
          const segments = (schemaData.relPath || '.')
            .split('/')
            .filter((seg) => seg && seg !== '.');
          for (const seg of segments) {
            targetDir = await targetDir.getDirectoryHandle(seg, { create: true });
          }
          const fileHandle = await targetDir.getFileHandle(activeFileName, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(activeSaveHcl);
          await writable.close();
          const relDisplay = segments.length > 0 ? `${dirHandleRef.current.name}/${segments.join('/')}` : dirHandleRef.current.name;
          setSaveStatus(`Saved ${activeFileName} directly to ${relDisplay}/${activeFileName}`);
          return;
        }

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
    });
  };

  const handleDownload = () => {
    requireAuth(`Sign in with Google to download ${activeFileName}.`, () => {
      const blob = new Blob([activeSaveHcl], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = activeFileName;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(displayedHcl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const toggleAllTiers = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    for (const [label] of groupedVars) {
      next[label] = expand;
    }
    setExpandedTiers(next);
  };

  const resetToOverview = () => {
    setScanResult(null);
    setSchemaData(null);
    setSelectedEnv(null);
    setSaveStatus('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
      <GoogleAuthModal
        open={authModalOpen}
        clientId={authConfig.clientId}
        reason={authModalReason}
        onClose={() => {
          setAuthModalOpen(false);
          pendingAuthActionRef.current = null;
        }}
        onAuthenticated={(user) => {
          setAuthUser(user);
          setAuthModalOpen(false);
          const pending = pendingAuthActionRef.current;
          pendingAuthActionRef.current = null;
          if (pending) void pending();
        }}
      />
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={resetToOverview}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <StudioLogo className="w-10 h-10 shadow-sm" />
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white">
                    Terr<span className="text-accent">APS</span>
                  </h1>
                  <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400/90 text-zinc-950">
                    One Point Solutions
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Terraform Variables, Backend &amp; Provider Studio
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {scanResult && (
              <button
                type="button"
                onClick={resetToOverview}
                title="Back to Overview"
                aria-label="Overview"
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-semibold cursor-pointer shadow-2xs"
              >
                <Home className="w-4 h-4 text-accent" />
                <span className="hidden sm:inline">Overview</span>
              </button>
            )}

            <a
              href="https://github.com/sanjiivsingh"
              target="_blank"
              rel="noreferrer"
              className="hidden lg:inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition px-2"
            >
              <span>by</span>
              <span className="font-semibold text-zinc-900 dark:text-white">Sanjeev Singh</span>
            </a>

            {authUser ? (
              <UserSessionBadge
                user={authUser}
                onLogout={async () => {
                  await fetch('/api/auth/logout', { method: 'POST' });
                  setAuthUser(null);
                }}
              />
            ) : authConfig.enabled ? (
              <button
                type="button"
                onClick={() => {
                  setAuthModalReason('Sign in with Google to save or download generated Terraform packages.');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover-border-accent text-xs font-bold cursor-pointer shadow-2xs"
              >
                <LogIn className="w-3.5 h-3.5 text-red-500" />
                <span>Sign in</span>
              </button>
            ) : null}

            {/* Theme Palette Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((o) => !o)}
                title="Switch color theme"
                aria-label="Switch color theme"
                aria-expanded={themeMenuOpen}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium cursor-pointer shadow-2xs"
              >
                <Palette className="w-4 h-4 text-accent" />
                <span
                  className="w-2.5 h-2.5 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                  style={{ backgroundColor: THEME_OPTIONS.find((t) => t.id === theme)?.swatch }}
                />
              </button>

              {themeMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl p-1.5 z-40"
                  onMouseLeave={() => setThemeMenuOpen(false)}
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Accent Theme
                  </div>
                  {THEME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setTheme(opt.id);
                        setThemeMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                        theme === opt.id
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white font-semibold'
                          : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full ring-1 ring-black/10 dark:ring-white/20"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.label}
                      </span>
                      {theme === opt.id && <Check className="w-3.5 h-3.5 text-accent" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Light / Dark Mode Toggle (Icon-only) */}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              title={dark ? 'Switch to Light mode' : 'Switch to Dark mode'}
              aria-label={dark ? 'Switch to Light mode' : 'Switch to Dark mode'}
              className="inline-flex items-center justify-center p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer shadow-2xs"
            >
              {dark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-700" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* TerrAPS 2.0 Platform Navigation Strip (Bigger V1-style typography + icons) */}
      <nav aria-label="Platform sections" className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-sm">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-2 overflow-x-auto">
          {[
            { id: 'studio', label: 'Generate tfvars', icon: TerminalSquare },
            { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
            { id: 'projects', label: 'Projects', icon: FolderGit2 },
            { id: 'designer', label: 'Visual Designer', icon: Network },
            { id: 'patterns', label: 'Cloud Patterns', icon: Blocks },
            { id: 'modules', label: 'Child Modules', icon: Package },
            { id: 'code', label: 'Code & Export', icon: Code2 },
            { id: 'settings', label: 'Preferences', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToSection(item.id as AppSection)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                  appSection === item.id
                    ? 'btn-accent shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {appSection === 'dashboard' && (
          <DashboardPage
            projects={v2Projects}
            patterns={v2Patterns}
            onNavigate={(p) => navigateToSection(p as AppSection)}
            onOpenProject={(proj) => {
              setActiveProject(proj);
              setCompileStale(true);
              navigateToSection('designer');
            }}
            onUsePattern={async (pat) => {
              const created = await createV2Project({
                name: `${pat.id}-project`,
                description: pat.description,
                patternId: pat.id,
              });
              setV2Projects((prev) => [created, ...prev]);
              setActiveProject(created);
              setCompileStale(true);
              navigateToSection('designer');
            }}
          />
        )}

        {appSection === 'projects' && (
          <ProjectsPage
            projects={v2Projects}
            patterns={v2Patterns}
            onCreateProject={async (payload) => {
              const created = await createV2Project(payload);
              setV2Projects((prev) => [created, ...prev]);
              setActiveProject(created);
              setCompileStale(true);
              navigateToSection('designer');
            }}
            onOpenProject={(proj) => {
              setActiveProject(proj);
              setCompileStale(true);
              navigateToSection('designer');
            }}
          />
        )}

        {appSection === 'designer' && (
          <ProjectDesignerPage
            project={activeProject}
            catalog={v2Catalog}
            dark={dark}
            onNavigate={(p) => navigateToSection(p as AppSection)}
            onSaveDesign={async (projectId, design) => {
              const updated = await saveProjectDesign(projectId, design);
              setActiveProject(updated);
              setV2Projects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
              setCompileStale(true);
            }}
            onValidate={async (projectId, design) => {
              const res = await validateV2Project(projectId, design);
              setV2Validation(res);
              return res;
            }}
            onCompileAndPreview={async (projectId, design) => {
              const [comp, val] = await Promise.all([
                compileV2Project(projectId, design),
                validateV2Project(projectId, design),
              ]);
              setCompiledResult(comp);
              setV2Validation(val);
              setCompileStale(false);
              setAppSection('code');
            }}
            onEstimateFinops={(projectId, design) => estimateArchitectureFinops(projectId, design)}
          />
        )}

        {appSection === 'patterns' && (
          <ArchitectureLibraryPage
            patterns={v2Patterns}
            onUsePattern={async (pat) => {
              const created = await createV2Project({
                name: `${pat.id}-project`,
                description: pat.description,
                patternId: pat.id,
              });
              setV2Projects((prev) => [created, ...prev]);
              setActiveProject(created);
              setCompileStale(true);
              navigateToSection('designer');
            }}
          />
        )}

        {appSection === 'modules' && <ModulesCatalogPage catalog={v2Catalog} />}

        {appSection === 'code' && (
          <CodePreviewPage
            project={activeProject}
            compiled={compiledResult}
            validation={v2Validation}
            onNavigate={(p) => navigateToSection(p as AppSection)}
            requireAuth={requireAuth}
          />
        )}

        {appSection === 'settings' && (
          <SettingsPage dark={dark} theme={theme} onToggleDark={() => setDark((d) => !d)} />
        )}

        {appSection === 'studio' && (
          <>
        {/* Premium Theme-Aware Landing Hero (shown before first scan) */}
        {!scanResult && (
          <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-zinc-900/80 text-zinc-950 dark:text-white border border-zinc-200/80 dark:border-zinc-800 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 sm:p-12 transition-colors">
            {/* Subtle Theme Glow */}
            <div
              className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full blur-3xl"
              style={{ backgroundColor: 'var(--accent-glow)' }}
            />
            <div className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-amber-400/15 dark:bg-amber-400/10 blur-3xl" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-7 flex flex-col gap-6">
                <div className="flex items-center gap-3.5">
                  <StudioLogo className="w-16 h-16 shadow-lg shrink-0" />
                  <div className="badge-accent inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase">
                    <Sparkles className="w-3.5 h-3.5" />
                    One Point Solutions for Terraform
                  </div>
                </div>

                <h2 className="text-4xl sm:text-5xl font-black tracking-tight leading-[1.12]">
                  Stop Hand-Editing HCL.
                  <span className="block mt-1 text-brand-gradient">
                    Ship Production Terraform Faster.
                  </span>
                </h2>

                <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 leading-relaxed max-w-2xl">
                  <strong className="text-zinc-950 dark:text-white">TerrAPS</strong> is your unified control plane for any Terraform repository—whether{' '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-accent font-mono text-sm">terraform.tfvars</code>{' '}
                  already exists or you start fresh from{' '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-accent font-mono text-sm">variables.tf</code>.
                  Generate dependency-ordered variables, configure{' '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-accent font-mono text-sm">backend.tf</code>,
                  and manage{' '}
                  <code className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-accent font-mono text-sm">required_providers</code>{' '}
                  in seconds.
                </p>

                {/* Primary Action Links */}
                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('local');
                      scannerInputRef.current?.focus();
                    }}
                    className="btn-accent inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold shadow-md cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4" />
                    Scan Local Project
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSourceMode('github');
                      scannerInputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-sm font-bold shadow-md transition cursor-pointer"
                  >
                    <GitBranch className="w-4 h-4 text-accent" />
                    Import GitHub Repo
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const u = 'https://github.com/sanjiivsingh/nextops-azure-paas-infra';
                      setSourceMode('github');
                      setGithubUrl(u);
                      scanSource('github', u, '');
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-sm font-bold shadow-md transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    Launch Live Demo
                  </button>
                </div>
              </div>

              {/* 3 Visual Hover-Animated Deliverable Cards */}
              <div className="lg:col-span-5 grid grid-cols-1 gap-4">
                {/* Card 1: tfvars + Live FinOps */}
                <div className="group rounded-2xl bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-500/60 p-4 flex items-center gap-4 transition cursor-default">
                  <div className="w-24 h-16 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center gap-2 shrink-0 px-2">
                    <div className="anim-step-1 w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500 flex items-center justify-center text-indigo-400">
                      <FileCode2 className="w-4 h-4" />
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-yellow-400 transition" />
                    <div className="anim-step-2 px-1.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-500 text-[10px] font-mono font-bold text-emerald-300">
                      $/₹
                    </div>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">Smart terraform.tfvars</h3>
                    <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Dependency Forms · Live FinOps ($ / ₹)
                    </p>
                  </div>
                </div>

                {/* Card 2: Remote State Backend */}
                <div className="group rounded-2xl bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 hover:border-yellow-400/60 p-4 flex items-center gap-4 transition cursor-default">
                  <div className="w-24 h-16 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center gap-2 shrink-0 px-2">
                    <div className="anim-step-1 w-8 h-8 rounded-lg bg-yellow-400/20 border border-yellow-400 flex items-center justify-center text-yellow-300">
                      <Database className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="anim-step-2 block w-6 h-1.5 rounded-full bg-yellow-400" />
                      <span className="anim-step-3 block w-4 h-1.5 rounded-full bg-emerald-400" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">Remote State (backend.tf)</h3>
                    <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                      azurerm · s3 · gcs · remote
                    </p>
                  </div>
                </div>

                {/* Card 3: Provider Versioning */}
                <div className="group rounded-2xl bg-zinc-50 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-800 hover:border-white/50 p-4 flex items-center gap-4 transition cursor-default">
                  <div className="w-24 h-16 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center gap-2 shrink-0 px-2">
                    <div className="anim-step-1 w-8 h-8 rounded-lg bg-white/15 border border-white/60 flex items-center justify-center text-white">
                      <PackageCheck className="w-4 h-4" />
                    </div>
                    <span className="anim-step-2 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500 text-sky-300">
                      ~&gt;5.0
                    </span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-zinc-950 dark:text-white">Providers (provider.tf)</h3>
                    <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mt-0.5">
                      required_version · Cloud Presets
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Coming Soon Visual Motion Showcase (Hover to animate like a mini product demo) */}
        {!scanResult && (
          <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-accent">
                  Interactive Preview · Hover Cards to Animate
                </span>
                <h3 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white mt-0.5">
                  Coming Soon to TerrAPS
                </h3>
              </div>
              <span className="text-xs font-bold px-3.5 py-1.5 rounded-full bg-yellow-400/20 text-amber-700 dark:text-yellow-300 border border-yellow-400/40">
                Built for Enterprise Platform Teams
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* Card 1: 1-Click Modules (Animated multi-env blocks) */}
              <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-5 flex flex-col items-center text-center gap-4 hover:border-indigo-500/60 transition cursor-default">
                <div className="w-full h-28 rounded-xl bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 flex items-center justify-center gap-3 px-4">
                  <div className="anim-step-1 flex flex-col items-center gap-1">
                    <div className="w-10 h-10 rounded-lg bg-indigo-500/20 border border-indigo-500 flex items-center justify-center text-indigo-400">
                      <Blocks className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">dev</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-yellow-400 transition" />
                  <div className="anim-step-2 flex flex-col items-center gap-1">
                    <div className="w-10 h-10 rounded-lg bg-yellow-400/20 border border-yellow-400 flex items-center justify-center text-yellow-300">
                      <Blocks className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">uat</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition" />
                  <div className="anim-step-3 flex flex-col items-center gap-1">
                    <div className="w-10 h-10 rounded-lg bg-white/15 border border-white/60 flex items-center justify-center text-white">
                      <Blocks className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">prod</span>
                  </div>
                </div>
                <div>
                  <h4 className="text-base font-bold">1-Click Modules</h4>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">dev → uat → prod</span>
                </div>
              </div>

              {/* Card 2: Visual Topology Graph (Animated flowing SVG links) */}
              <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-5 flex flex-col items-center text-center gap-4 hover:border-yellow-400/60 transition cursor-default">
                <div className="w-full h-28 rounded-xl bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 flex items-center justify-center p-3">
                  <svg viewBox="0 0 220 80" className="w-full h-full">
                    <line x1="42" y1="40" x2="105" y2="20" stroke="#FACC15" strokeWidth="2" strokeDasharray="4 4" className="anim-dash-flow" />
                    <line x1="42" y1="40" x2="105" y2="60" stroke="#6366F1" strokeWidth="2" strokeDasharray="4 4" className="anim-dash-flow" />
                    <line x1="125" y1="20" x2="180" y2="40" stroke="#FFFFFF" strokeWidth="2" strokeDasharray="4 4" className="anim-dash-flow" />
                    <line x1="125" y1="60" x2="180" y2="40" stroke="#FACC15" strokeWidth="2" strokeDasharray="4 4" className="anim-dash-flow" />
                    <circle cx="34" cy="40" r="14" fill="#18181B" stroke="#6366F1" strokeWidth="2" />
                    <circle cx="112" cy="20" r="12" fill="#18181B" stroke="#FACC15" strokeWidth="2" />
                    <circle cx="112" cy="60" r="12" fill="#18181B" stroke="#FFFFFF" strokeWidth="2" />
                    <circle cx="188" cy="40" r="14" fill="#18181B" stroke="#22C55E" strokeWidth="2" />
                    <text x="34" y="43" textAnchor="middle" fill="#fff" fontSize="8" fontFamily="monospace">VNet</text>
                    <text x="112" y="23" textAnchor="middle" fill="#FACC15" fontSize="7" fontFamily="monospace">App</text>
                    <text x="112" y="63" textAnchor="middle" fill="#fff" fontSize="7" fontFamily="monospace">VM</text>
                    <text x="188" y="43" textAnchor="middle" fill="#4ADE80" fontSize="8" fontFamily="monospace">DB</text>
                  </svg>
                </div>
                <div>
                  <h4 className="text-base font-bold">Topology Graph</h4>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">Live Dependency Map</span>
                </div>
              </div>

              {/* Card 3: Direct Git PR & CI/CD (Animated pipeline flow) */}
              <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-5 flex flex-col items-center text-center gap-4 hover:border-white/50 transition cursor-default">
                <div className="w-full h-28 rounded-xl bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 flex items-center justify-center gap-3 px-4">
                  <div className="anim-step-1 w-10 h-10 rounded-full bg-zinc-800 border border-zinc-600 flex items-center justify-center text-white">
                    <Code2 className="w-5 h-5" />
                  </div>
                  <div className="h-0.5 w-6 bg-zinc-700 group-hover:bg-yellow-400 transition-colors" />
                  <div className="anim-step-2 w-10 h-10 rounded-full bg-indigo-500/20 border border-indigo-500 flex items-center justify-center text-indigo-400">
                    <GitPullRequest className="w-5 h-5" />
                  </div>
                  <div className="h-0.5 w-6 bg-zinc-700 group-hover:bg-emerald-400 transition-colors" />
                  <div className="anim-step-3 w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
                <div>
                  <h4 className="text-base font-bold">Direct Git PR &amp; CI</h4>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">GitHub · Azure DevOps</span>
                </div>
              </div>

              {/* Card 4: Plan & FinOps Estimator (Animated bars) */}
              <div className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-5 flex flex-col items-center text-center gap-4 hover:border-emerald-500/60 transition cursor-default">
                <div className="w-full h-28 rounded-xl bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 flex items-end justify-center gap-3 pb-5 px-6">
                  <div className="anim-bar-1 w-5 h-10 rounded-t bg-indigo-500" />
                  <div className="anim-bar-2 w-5 h-14 rounded-t bg-yellow-400" />
                  <div className="anim-bar-3 w-5 h-16 rounded-t bg-emerald-400" />
                  <div className="ml-2 flex flex-col items-start justify-center self-center">
                    <DollarSign className="w-6 h-6 text-emerald-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-mono text-zinc-400">$/mo</span>
                  </div>
                </div>
                <div>
                  <h4 className="text-base font-bold">Plan &amp; FinOps</h4>
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">Diff + Cost Preview</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Hidden cross-platform folder input fallback for Safari/Firefox */}
        <input
          ref={folderInputRef}
          type="file"
          className="hidden"
          onChange={handleFallbackFolderInput}
          {...({ webkitdirectory: '', directory: '', multiple: true } as Record<string, unknown>)}
        />

        {/* Step 1: Connect Your Terraform Repository */}
        <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 shadow-sm">
          <div className="mb-4">
            <h3 className="text-lg font-extrabold tracking-tight text-zinc-900 dark:text-white">
              1. Connect Your Terraform Repository
            </h3>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              Choose a local project folder on your computer or enter a GitHub repository URL to inspect variables, backends, and providers.
            </p>
          </div>
          <form onSubmit={handleScan} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSourceMode('local')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    sourceMode === 'local'
                      ? 'btn-accent shadow-xs'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <FolderOpen className="w-4 h-4" /> Local Folder
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('github')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    sourceMode === 'github'
                      ? 'btn-accent shadow-xs'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  <GitBranch className="w-4 h-4" /> GitHub Repo URL
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <span>Quick actions:</span>
                <button
                  type="button"
                  onClick={() => {
                    setSourceMode('local');
                    handleBrowseFolder();
                  }}
                  className="underline hover:text-indigo-500 cursor-pointer"
                >
                  Browse Local Folder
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
                  Sample GitHub Repo
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 flex gap-2">
                <label htmlFor="source-input" className="sr-only">
                  {sourceMode === 'github' ? 'GitHub Repository URL' : 'Local Folder Path'}
                </label>
                <input
                  ref={scannerInputRef}
                  id="source-input"
                  type="text"
                  required
                  value={activeInput}
                  onChange={(e) => setActiveInput(e.target.value)}
                  placeholder={
                    sourceMode === 'github'
                      ? 'https://github.com/owner/terraform-repo'
                      : 'Click Browse to select a Terraform folder (Windows / macOS / Linux)'
                  }
                  className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm font-mono"
                />
                {sourceMode === 'local' && (
                  <button
                    type="button"
                    onClick={handleBrowseFolder}
                    disabled={browsing}
                    title="Browse Local Folder"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4 text-accent" />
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
                  className="sm:w-44 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm font-mono"
                />
              )}
              <button
                type="submit"
                disabled={scanning}
                className="btn-accent px-6 py-2.5 rounded-xl disabled:opacity-60 text-sm font-bold shadow-sm cursor-pointer shrink-0"
              >
                {scanning ? 'Analyzing Project...' : 'Load & Analyze Project'}
              </button>
            </div>

            {sourceMode === 'local' && (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Using Windows, macOS, or Linux? Click <strong className="text-zinc-700 dark:text-zinc-200">Browse</strong> to select any local Terraform folder on your computer.
              </p>
            )}

            {scanError && (
              <div role="alert" className="text-xs text-red-500 font-medium">
                {scanError}
              </div>
            )}
          </form>

          {/* Discovered Environments: Folder-Wise Expandable Tree */}
          {scanResult && (
            <div className="mt-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 mb-3">
                2. Select Terraform Environment or Module ({scanResult.environments.length})
              </p>
              <div className="flex flex-col gap-2">
                {groupedRoots.map(([folderName, envs]) => {
                  const isExpanded = expandedFolders[folderName] ?? true;
                  return (
                    <div
                      key={folderName}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedFolders((prev) => ({
                            ...prev,
                            [folderName]: !isExpanded,
                          }))
                        }
                        className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900/70 transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-zinc-400" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-zinc-400" />
                          )}
                          <Folder className="w-4 h-4 text-yellow-500" />
                          <span className="font-mono">{folderName}/</span>
                        </span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {envs.length} {envs.length === 1 ? 'target' : 'targets'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="px-3.5 pb-3 pt-1 flex flex-wrap gap-2 border-t border-zinc-200/70 dark:border-zinc-800/70">
                          {envs.map((env) => {
                            const active = selectedEnv?.relPath === env.relPath;
                            const shortName = env.relPath.includes('/')
                              ? env.relPath.slice(folderName.length + 1)
                              : env.relPath;
                            return (
                              <button
                                key={env.relPath}
                                type="button"
                                onClick={() => handleSelectEnv(scanResult.sourceId, env)}
                                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                                  active
                                    ? 'btn-accent border-transparent shadow-sm'
                                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover-border-accent text-zinc-700 dark:text-zinc-200'
                                }`}
                              >
                                <Layers className="w-4 h-4" />
                                <span className="font-mono">{shortName}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                                    active
                                      ? 'bg-white/20 text-white'
                                      : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                                  }`}
                                >
                                  {env.variableCount} vars
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                                    env.hasTfvars
                                      ? active
                                        ? 'bg-emerald-400/25 text-emerald-100'
                                        : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                      : active
                                      ? 'bg-rose-500/30 text-rose-100'
                                      : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                                  }`}
                                >
                                  {env.hasTfvars ? 'tfvars loaded' : 'no tfvars yet'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Studio Mode Tabs */}
        {schemaData && (
          <div className="flex flex-wrap items-center gap-2.5 p-1.5 rounded-2xl bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setStudioTab('tfvars')}
              className={`flex-1 min-w-[200px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                studioTab === 'tfvars'
                  ? 'btn-accent shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-white/70 dark:hover:bg-zinc-800/80 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <FileCode2 className="w-4 h-4" />
              <span>Variables (terraform.tfvars)</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full ${
                  studioTab === 'tfvars' ? 'bg-white/20' : 'bg-zinc-300/70 dark:bg-white/10'
                }`}
              >
                {schemaData.variables.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStudioTab('backend')}
              className={`flex-1 min-w-[200px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                studioTab === 'backend'
                  ? 'btn-accent shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-white/70 dark:hover:bg-zinc-800/80 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <Database className="w-4 h-4" />
              <span>Backend (backend.tf)</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full ${
                  studioTab === 'backend' ? 'bg-white/20' : 'bg-zinc-300/70 dark:bg-white/10'
                }`}
              >
                {schemaData.infraBlocks.backend.exists ? schemaData.infraBlocks.backend.type : 'New'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStudioTab('providers')}
              className={`flex-1 min-w-[200px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                studioTab === 'providers'
                  ? 'btn-accent shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:bg-white/70 dark:hover:bg-zinc-800/80 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              <PackageCheck className="w-4 h-4" />
              <span>Providers (provider.tf)</span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full ${
                  studioTab === 'providers' ? 'bg-white/20' : 'bg-zinc-300/70 dark:bg-white/10'
                }`}
              >
                {schemaData.infraBlocks.providers.requiredProviders.length}
              </span>
            </button>
          </div>
        )}

        {/* No-tfvars Banner when creating fresh from variables.tf */}
        {schemaData && studioTab === 'tfvars' && !schemaData.hasTfvars && (
          <div className="rounded-2xl border border-yellow-400/60 bg-yellow-50/90 dark:bg-yellow-950/25 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-yellow-950 dark:text-yellow-200">
              <span className="font-bold">
                No <code className="font-mono">terraform.tfvars</code> found in <code className="font-mono">{schemaData.relPath}</code>.
              </span>{' '}
              Form initialized from <code className="font-mono">variables.tf</code> ({schemaData.variables.length} variables, defaults &amp; types pre-loaded). Review or customize values and click{' '}
              <span className="font-semibold">Create terraform.tfvars</span> to save it.
            </div>
            <button
              type="button"
              onClick={handleSaveToPath}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-zinc-950 text-xs font-bold shadow-xs cursor-pointer"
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
                {/* Left Sidebar: Terraform Variables Navigator */}
                <aside className="lg:col-span-3 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 p-4 lg:sticky lg:top-20 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                  <div className="flex items-start justify-between mb-3 gap-2">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-100">
                        Terraform Variables
                      </h2>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Select a variable to configure
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleAllTiers(true)}
                        title="Expand all groups"
                        aria-label="Expand all groups"
                        className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        <ChevronsUpDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAllTiers(false)}
                        title="Collapse all groups"
                        aria-label="Collapse all groups"
                        className="p-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        <ChevronsDownUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode((m) => (m === 'focused' ? 'all' : 'focused'))}
                        title={viewMode === 'focused' ? 'Show all variables in editor' : 'Focus on selected variable'}
                        aria-label={viewMode === 'focused' ? 'Show all variables' : 'Focus selected variable'}
                        className="badge-accent p-1.5 rounded-lg cursor-pointer"
                      >
                        {viewMode === 'focused' ? (
                          <LayoutGrid className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <search className="relative mb-3 block">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter variables..."
                      aria-label="Filter variables"
                      className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-3 py-1.5 text-xs"
                    />
                  </search>

                  <nav aria-label="Variables" className="flex flex-col gap-2 max-h-[62vh] overflow-y-auto pr-1">
                    {groupedVars.map(([tierLabel, tierVars]) => {
                      const isTierOpen = searchQuery.trim() ? true : (expandedTiers[tierLabel] ?? true);
                      return (
                        <div key={tierLabel} className="rounded-xl border border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-950/30">
                          <button
                            type="button"
                            aria-expanded={isTierOpen}
                            onClick={() =>
                              setExpandedTiers((prev) => ({
                                ...prev,
                                [tierLabel]: !isTierOpen,
                              }))
                            }
                            className="w-full flex items-center justify-between px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              {isTierOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">{tierLabel}</span>
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-[10px]">
                              {tierVars.length}
                            </span>
                          </button>

                          {isTierOpen && (
                            <div className="flex flex-col gap-1 px-1.5 pb-1.5">
                              {tierVars.map((v: TerraformVariable) => {
                                const isActive = activeVarName === v.name && viewMode === 'focused';
                                return (
                                  <button
                                    key={v.name}
                                    type="button"
                                    onClick={() => {
                                      setActiveVarName(v.name);
                                      setViewMode('focused');
                                    }}
                                    className={`w-full text-left flex items-center justify-between px-2 py-2 rounded-xl text-xs transition cursor-pointer ${
                                      isActive
                                        ? 'badge-accent font-semibold'
                                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/60 text-zinc-700 dark:text-zinc-300'
                                    }`}
                                  >
                                    <span className="flex items-center gap-2.5 min-w-0">
                                      <span className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800/90 border border-zinc-200/80 dark:border-zinc-700/80 flex items-center justify-center shrink-0">
                                        <ResourceIcon name={v.name} className="w-5 h-5" />
                                      </span>
                                      <span className="font-mono truncate">{v.name}</span>
                                    </span>
                                    <span className="text-[10px] text-zinc-400 ml-2 shrink-0">
                                      {v.typeNode.kind === 'primitive' ? v.typeNode.type : v.typeNode.kind}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </nav>
                </aside>

                {/* Center: Variable Value Editor */}
                <section className="lg:col-span-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between px-1">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-100">
                        Variable Value Editor
                      </h2>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {viewMode === 'focused'
                          ? 'Configure values, schema types, and nested arguments for the selected variable'
                          : `Editing all ${displayedVars.length} variables`}
                      </p>
                    </div>
                  </div>
                  {displayedVars.map((v) => (
                    <div
                      key={v.name}
                      id={`var-${v.name}`}
                      className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 p-6 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-3 mb-5 pb-4 border-b border-zinc-100 dark:border-zinc-800">
                        <div className="flex items-center gap-3.5">
                          <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center shrink-0 shadow-xs">
                            <ResourceIcon name={v.name} className="w-8 h-8" />
                          </div>
                          <div>
                            <div className="text-base font-bold font-mono">{v.name}</div>
                            <div className="text-[11px] font-mono text-zinc-400">
                              {v.tierLabel} · {v.sourceFile} · {v.typeRaw}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          {v.inferred && (
                            <span
                              title={v.inferredFrom || 'Inferred from HCL usage'}
                              className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-yellow-400/20 text-amber-700 dark:text-yellow-300 border border-yellow-400/40"
                            >
                              Inferred
                            </span>
                          )}
                          {v.required ? (
                            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
                              Required
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                              Optional
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (schemaEditorVar === v.name) {
                                setSchemaEditorVar(null);
                              } else {
                                setSchemaEditorVar(v.name);
                                setCustomTypeExpr(v.typeRaw || 'string');
                              }
                            }}
                            title="Override variable schema type"
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 hover-border-accent text-zinc-700 dark:text-zinc-200 cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5 text-accent" />
                            <span>Schema</span>
                          </button>
                        </div>
                      </div>

                      {v.inferred && v.inferredFrom && (
                        <p className="mb-3 text-[11px] text-amber-800 dark:text-yellow-300 bg-yellow-400/10 border border-yellow-400/25 rounded-lg px-3 py-1.5">
                          {v.inferredFrom}
                        </p>
                      )}

                      {schemaEditorVar === v.name && (
                        <div className="mb-4 rounded-xl border border-accent bg-zinc-50 dark:bg-zinc-950/80 p-3.5 flex flex-col gap-2.5">
                          <div className="text-xs font-bold text-zinc-800 dark:text-zinc-100">
                            Override Variable Schema (<code className="font-mono text-accent">{v.name}</code>)
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              'string',
                              'number',
                              'bool',
                              'list(string)',
                              'map(string)',
                              'object({ name = string, enabled = bool })',
                              'map(object({ name = string, enabled = bool }))',
                            ].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => handleOverrideSchema(v.name, preset)}
                                className="text-[11px] font-mono px-2 py-1 rounded-md border border-zinc-300 dark:border-zinc-700 hover-border-accent cursor-pointer"
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={customTypeExpr}
                              onChange={(e) => setCustomTypeExpr(e.target.value)}
                              placeholder="Custom HCL type, e.g. map(object({ cidr = string, port = number }))"
                              className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => handleOverrideSchema(v.name, customTypeExpr)}
                              className="btn-accent px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                            >
                              Apply
                            </button>
                          </div>
                        </div>
                      )}

                      <FieldRenderer
                        name={v.name}
                        typeNode={v.typeNode}
                        value={values[v.name]}
                        allValues={values}
                        onSchemaChange={(path, nextNode, nextLeafVal) =>
                          handleNestedSchemaChange(v.name, path, nextNode, nextLeafVal)
                        }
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
                        <div className="mt-6 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                          <button
                            type="button"
                            disabled={activeIndex <= 0}
                            onClick={() => setActiveVarName(filteredVars[activeIndex - 1].name)}
                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" /> Previous
                          </button>
                          <span className="text-[11px] text-zinc-400">
                            {activeIndex + 1} / {filteredVars.length}
                          </span>
                          <button
                            type="button"
                            disabled={activeIndex >= filteredVars.length - 1}
                            onClick={() => setActiveVarName(filteredVars[activeIndex + 1].name)}
                            className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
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

            {/* Right: Live HCL Preview, FinOps Cost & Export */}
            <aside className="lg:col-span-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/75 p-4 lg:sticky lg:top-20 flex flex-col gap-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-accent" />
                  <div>
                    <h2 className="text-sm font-bold">
                      {studioTab === 'backend'
                        ? 'backend.tf Output'
                        : studioTab === 'providers'
                        ? 'provider.tf Output'
                        : previewMode === 'focused' && viewMode === 'focused'
                        ? `${activeVarName} Output`
                        : 'Full terraform.tfvars Output'}
                    </h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Live HCL preview &amp; FinOps estimate
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {studioTab === 'tfvars' && viewMode === 'focused' && (
                    <button
                      type="button"
                      onClick={() => setPreviewMode((p) => (p === 'focused' ? 'full' : 'focused'))}
                      title={previewMode === 'focused' ? 'Show full file' : 'Focus selected variable'}
                      aria-label={previewMode === 'focused' ? 'Show full file' : 'Focus selected variable'}
                      className="badge-accent p-1.5 rounded-lg cursor-pointer"
                    >
                      {previewMode === 'focused' ? (
                        <Maximize2 className="w-3.5 h-3.5" />
                      ) : (
                        <Minimize2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopy}
                    title={copied ? 'Copied!' : 'Copy HCL'}
                    aria-label="Copy HCL"
                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    title={`Download ${activeFileName}`}
                    aria-label={`Download ${activeFileName}`}
                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Live FinOps Cost Strip on tfvars tab (Click price to toggle USD $ / INR ₹) */}
              {studioTab === 'tfvars' && costEstimate && (() => {
                const rate = costEstimate.usdToInr || 84.5;
                const isInr = displayCurrency === 'INR';
                const formatCost = (usdAmount: number) => {
                  if (isInr) {
                    return `₹${Math.round(usdAmount * rate).toLocaleString('en-IN')}`;
                  }
                  return `$${usdAmount.toFixed(2)}`;
                };

                return (
                  <div
                    className={`rounded-2xl border p-4 flex flex-col gap-2.5 transition-all ${
                      priceFlash
                        ? 'border-yellow-400 bg-yellow-400/15 shadow-md shadow-yellow-400/15'
                        : 'border-emerald-500/35 bg-emerald-500/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDisplayCurrency((c) => (c === 'USD' ? 'INR' : 'USD'));
                          playCoinSound();
                        }}
                        title="Click to switch between USD ($) and Indian Rupees (₹)"
                        className="text-left group cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>Live Azure Est. ({costEstimate.region})</span>
                        </div>
                        <div
                          className={`mt-1 text-2xl sm:text-3xl font-black tracking-tight tabular-nums text-zinc-950 dark:text-white ${
                            priceFlash ? 'price-pop-anim' : ''
                          }`}
                        >
                          {formatCost(animatedTotal)}
                          <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 ml-1">
                            / mo
                          </span>
                        </div>
                        <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-900/10 dark:bg-white/10 text-zinc-700 dark:text-yellow-300 group-hover:bg-yellow-400 group-hover:text-zinc-950 transition">
                          <span>{isInr ? '₹ INR' : '$ USD'}</span>
                          <span>· Click price for {isInr ? '$ USD' : '₹ INR'}</span>
                        </div>
                      </button>

                      <div className="flex flex-col items-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSoundEnabled((s) => !s)}
                          aria-label={soundEnabled ? 'Mute coin sound' : 'Enable coin sound'}
                          title={soundEnabled ? 'Coin sound ON' : 'Coin sound muted'}
                          className="p-1.5 rounded-lg border border-zinc-300/60 dark:border-zinc-700 hover:bg-zinc-200/50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                        >
                          {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-500" /> : <VolumeX className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCostExpanded((e) => !e)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                        >
                          {costEstimate.breakdown.length} items
                          {costExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {costExpanded && costEstimate.breakdown.length > 0 && (
                      <div className="pt-2.5 border-t border-emerald-500/20 flex flex-col gap-1.5 text-xs">
                        {costEstimate.breakdown.map((item) => (
                          <div key={item.resource} className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200 truncate block">
                                {item.resource}
                              </span>
                              <span className="text-[10px] text-zinc-500">{item.type} · {item.sku}</span>
                            </div>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">
                              {formatCost(item.monthly)}
                            </span>
                          </div>
                        ))}
                        {costEstimate.tips.map((tip, i) => (
                          <p key={i} className="mt-1 text-[11px] text-amber-800 dark:text-yellow-300 bg-yellow-400/15 rounded-lg p-2">
                            {tip}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              <pre className="rounded-xl bg-zinc-950 text-yellow-300 p-4 text-xs font-mono overflow-auto max-h-[45vh] leading-relaxed border border-zinc-800">
                {displayedHcl}
              </pre>

              {/* Save to Target Location */}
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col gap-2.5">
                <label htmlFor="save-path" className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Save {activeFileName} to Source Location
                </label>
                {schemaData.sourceMode === 'browser' && !dirHandleRef.current && (
                  <p className="text-[11px] text-amber-700 dark:text-yellow-300 bg-yellow-400/10 border border-yellow-400/30 rounded-lg px-2.5 py-1.5">
                    Loaded from browser fallback — click <strong>Browse</strong> to save directly to your PC.
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    id="save-path"
                    type="text"
                    value={savePath}
                    onChange={(e) => setSavePath(e.target.value)}
                    className="flex-1 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleBrowseSaveFolder}
                    disabled={browsingSave}
                    title="Choose another save location"
                    aria-label="Choose another save location"
                    className="inline-flex items-center justify-center px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="w-4 h-4 text-accent" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSaveToPath}
                  className="btn-accent w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-sm cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Save {activeFileName}
                </button>
                {saveStatus && (
                  <p
                    role="status"
                    className={`text-xs flex items-center gap-1.5 ${
                      saveStatus.startsWith('Error') ? 'text-red-500' : 'text-emerald-500'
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
          </>
        )}
      </main>

      {/* Footer Credit */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-4 px-4 sm:px-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
        Developed by{' '}
        <a
          href="https://github.com/sanjiivsingh"
          target="_blank"
          rel="noreferrer"
          className="font-bold text-accent hover:underline"
        >
          Sanjeev Singh
        </a>{' '}
        · <span className="font-semibold text-zinc-700 dark:text-zinc-200">TerrAPS</span> (One Point Solutions for Terraform) · MIT License
      </footer>
    </div>
  );
}
