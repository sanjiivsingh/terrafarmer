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

export interface SchemaResponse {
  targetDir: string;
  relPath: string;
  sourceMode: 'local' | 'github';
  hasTfvars: boolean;
  tfvarsFile: string | null;
  suggestedSavePath: string;
  variables: TerraformVariable[];
  initialValues: Record<string, unknown>;
}
