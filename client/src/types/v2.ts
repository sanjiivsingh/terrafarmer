import type { TypeNode } from '../types';

export interface CatalogComponent {
  id: string;
  displayName: string;
  provider: string;
  category: string;
  componentType: string;
  moduleId: string;
  generationReady: boolean;
  version: string;
  icon: string;
  description: string;
  inputSchema: TypeNode;
  outputSchema: Record<string, { type: string; description: string }>;
  defaultProperties: Record<string, unknown>;
  dependencyRules: {
    requiresParent: string[];
    allowedTargets: string[];
  };
}

export interface IrComponent {
  id: string;
  catalogId: string;
  name: string;
  properties: Record<string, unknown>;
  moduleOverride?: string;
  position: { x: number; y: number };
}

export interface IrRelationship {
  id: string;
  source: string;
  target: string;
  type: 'containment' | 'reference' | 'network' | 'security' | 'peering' | 'depends_on';
}

export interface IrEnvironmentConfig {
  enabled: boolean;
  location: string;
  overrides: Record<string, Record<string, unknown>>;
  backend?: Record<string, string>;
}

export interface IrDesign {
  schemaVersion: string;
  project: {
    id: string;
    name: string;
    description: string;
    provider: string;
    terraformVersion: string;
    defaultLocation: string;
    backendStrategy: string;
    moduleStrategy: string;
    folderStructure?: 'multi-env' | 'flat-root';
    backendConfig?: Record<string, string>;
  };
  components: IrComponent[];
  relationships: IrRelationship[];
  environments: Record<string, IrEnvironmentConfig>;
  patternRefs?: string[];
}

export interface ValidationIssue {
  code: string;
  message: string;
  componentId?: string;
  field?: string;
  file?: string;
}

export interface ValidationResult {
  valid: boolean;
  levels: {
    schema: { passed: boolean; errors: ValidationIssue[]; warnings: ValidationIssue[] };
    graph: { passed: boolean; errors: ValidationIssue[]; warnings: ValidationIssue[]; topologicalOrder: string[] };
    hclParse: { passed: boolean; checkedFiles: number; errors: ValidationIssue[] };
    terraformCli: {
      available: boolean;
      fmtPassed: boolean | null;
      validatePassed: boolean | null;
      status: string;
      details: string;
    };
  };
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface TerrapsProject {
  id: string;
  name: string;
  description: string;
  provider: string;
  terraformVersion: string;
  defaultLocation: string;
  backendStrategy: string;
  moduleStrategy: string;
  design: IrDesign;
  lastValidation: ValidationResult | null;
  lastCompiledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArchitecturePattern {
  id: string;
  name: string;
  category: string;
  description: string;
  tags: string[];
  components: IrComponent[];
  relationships: IrRelationship[];
}

export interface CompileResult {
  success: boolean;
  catalogVersion: string;
  ir: IrDesign;
  resolved?: {
    usedModuleIds: string[];
    moduleCount: number;
    environments: string[];
  };
  validation: {
    valid: boolean;
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
  };
  files: Record<string, string>;
  fileList: string[];
}

export interface ArchitectureFinops {
  currency: string;
  usdToInr: number;
  totalAllEnvsMonthly: number;
  environments: Record<
    string,
    {
      region: string;
      totalMonthly: number;
      breakdown: Array<{ componentId: string; name: string; type: string; sku: string; monthly: number }>;
    }
  >;
  disclaimer: string;
}

export interface GitHubRepoSummary {
  fullName: string;
  owner: string;
  name: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
}

export interface GitHubDiffPreview {
  owner: string;
  repo: string;
  branch: string;
  branchExists: boolean;
  creates: string[];
  updates: string[];
  totalFiles: number;
}
