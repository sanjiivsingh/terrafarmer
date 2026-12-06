export interface TypeNode {
  kind: 'primitive' | 'list' | 'map' | 'object';
  type?: 'string' | 'number' | 'bool' | 'any';
  isSet?: boolean;
  elem?: TypeNode;
  fields?: ObjectField[];
}

export interface ObjectField {
  name: string;
  required: boolean;
  hasDefault: boolean;
  defaultValue?: unknown;
  typeNode: TypeNode;
  suggestions?: string[];
  relationSources?: string[];
  hint?: string;
  placeholder?: string;
}

export interface TerraformVariable {
  name: string;
  sourceFile: string;
  description: string;
  sensitive: boolean;
  typeRaw: string;
  typeNode: TypeNode;
  required: boolean;
  hasDefault: boolean;
  defaultValue?: unknown;
  inferred?: boolean;
  inferredFrom?: string;
  tier?: number;
  tierLabel?: string;
  suggestions?: string[];
  relationSources?: string[];
  hint?: string;
  placeholder?: string;
}

export interface DiscoveredEnv {
  relPath: string;
  absPath: string;
  variableCount: number;
  hasTfvars: boolean;
  tfvarsFile: string | null;
}

export interface ScanResponse {
  sourceId: string;
  rootPath: string;
  environments: DiscoveredEnv[];
}

export interface BackendFieldTemplate {
  name: string;
  placeholder: string;
  hint: string;
  type?: 'bool' | 'string';
  default?: unknown;
}

export interface BackendTemplate {
  label: string;
  fields: BackendFieldTemplate[];
}

export interface ProviderEntry {
  name: string;
  source: string;
  version: string;
}

export interface ProviderPreset {
  key: string;
  source: string;
  version: string;
}

export interface InfraBlocks {
  backend: {
    exists: boolean;
    sourceFile: string;
    type: string;
    config: Record<string, unknown>;
  };
  providers: {
    exists: boolean;
    sourceFile: string;
    requiredVersion: string;
    requiredProviders: ProviderEntry[];
  };
  suggestedBackendPath: string;
  suggestedProviderPath: string;
}

export interface SchemaResponse {
  targetDir: string;
  relPath: string;
  sourceMode: 'local' | 'github' | 'browser';
  hasTfvars: boolean;
  tfvarsFile: string | null;
  suggestedSavePath: string;
  variables: TerraformVariable[];
  initialValues: Record<string, unknown>;
  infraBlocks: InfraBlocks;
  backendTemplates: Record<string, BackendTemplate>;
  providerPresets: ProviderPreset[];
}
