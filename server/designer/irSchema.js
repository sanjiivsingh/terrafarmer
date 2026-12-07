import { getCatalogItem } from '../catalog/azure/index.js';

export const CURRENT_IR_SCHEMA_VERSION = '1.0';

const VALID_RELATIONSHIP_TYPES = new Set([
  'containment',
  'reference',
  'network',
  'security',
  'peering',
  'depends_on',
]);

const CIDR_REGEX = /^(?:\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/;
const TF_NAME_REGEX = /^[a-zA-Z_][a-zA-Z0-9_-]*$/;

export function sanitizeTfIdentifier(raw, fallback = 'res') {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return fallback;
  return /^[0-9]/.test(cleaned) ? `r_${cleaned}` : cleaned;
}

/**
 * Migrate and normalize any raw design payload into canonical IR v1.0.
 */
export function migrateIr(rawDesign = {}) {
  const schemaVersion = rawDesign.schemaVersion || CURRENT_IR_SCHEMA_VERSION;
  const project = rawDesign.project || {};

  const normalizedProject = {
    id: project.id || rawDesign.id || 'proj-default',
    name: project.name || 'azure-platform',
    description: project.description || 'Azure Terraform infrastructure designed in TerrAPS 2.0',
    provider: project.provider || 'azurerm',
    terraformVersion: project.terraformVersion || '>= 1.5.0',
    defaultLocation: project.defaultLocation || 'centralindia',
    backendStrategy: project.backendStrategy || 'azurerm',
    moduleStrategy: project.moduleStrategy || 'reusable',
    folderStructure: project.folderStructure === 'flat-root' ? 'flat-root' : 'multi-env',
    backendConfig: {
      resource_group_name: project.backendConfig?.resource_group_name || 'rg-terraform-state',
      storage_account_name: project.backendConfig?.storage_account_name || 'stterraformstate',
      container_name: project.backendConfig?.container_name || 'tfstate',
    },
  };

  const components = Array.isArray(rawDesign.components)
    ? rawDesign.components.map((comp, idx) => {
        const catalog = getCatalogItem(comp.catalogId);
        return {
          id: String(comp.id || `comp-${idx + 1}`),
          catalogId: String(comp.catalogId || ''),
          name: String(comp.name || `resource_${idx + 1}`),
          properties: {
            ...(catalog?.defaultProperties || {}),
            ...(comp.properties || {}),
          },
          moduleOverride: comp.moduleOverride || undefined,
          position: comp.position && typeof comp.position.x === 'number' && typeof comp.position.y === 'number'
            ? { x: comp.position.x, y: comp.position.y }
            : { x: 80 + (idx % 3) * 280, y: 80 + Math.floor(idx / 3) * 160 },
        };
      })
    : [];

  const relationships = Array.isArray(rawDesign.relationships)
    ? rawDesign.relationships.map((rel, idx) => ({
        id: String(rel.id || `rel-${idx + 1}`),
        source: String(rel.source || ''),
        target: String(rel.target || ''),
        type: VALID_RELATIONSHIP_TYPES.has(rel.type) ? rel.type : 'reference',
        metadata: rel.metadata || undefined,
      }))
    : [];

  const rawEnvs = rawDesign.environments || {};
  const defaultEnvs = ['dev', 'staging', 'prod'];
  const environments = {};
  for (const envName of new Set([...defaultEnvs, ...Object.keys(rawEnvs)])) {
    const envCfg = rawEnvs[envName] || {};
    environments[envName] = {
      enabled: envCfg.enabled !== false,
      location: envCfg.location || normalizedProject.defaultLocation,
      overrides: envCfg.overrides && typeof envCfg.overrides === 'object' ? envCfg.overrides : {},
      backend: envCfg.backend && typeof envCfg.backend === 'object' ? envCfg.backend : {},
    };
  }

  return {
    schemaVersion: schemaVersion === '1.0' ? '1.0' : CURRENT_IR_SCHEMA_VERSION,
    project: normalizedProject,
    components,
    relationships,
    environments,
    patternRefs: Array.isArray(rawDesign.patternRefs) ? rawDesign.patternRefs : [],
  };
}

/**
 * Validate a canonical IR v1.0 design document.
 */
export function validateIrDesign(ir) {
  const errors = [];
  const warnings = [];

  if (!ir || typeof ir !== 'object') {
    return { valid: false, errors: [{ code: 'IR_INVALID', message: 'Design payload must be an object.' }], warnings };
  }

  if (!ir.project?.name || !String(ir.project.name).trim()) {
    errors.push({ code: 'PROJECT_NAME_REQUIRED', message: 'Project name is required.' });
  }

  if (!Array.isArray(ir.components) || ir.components.length === 0) {
    warnings.push({ code: 'NO_COMPONENTS', message: 'Design has no infrastructure components yet.' });
  }

  const seenIds = new Set();
  const seenNames = new Set();

  for (const comp of ir.components || []) {
    if (!comp.id) {
      errors.push({ code: 'COMPONENT_ID_MISSING', message: 'Every component must have a stable id.' });
      continue;
    }
    if (seenIds.has(comp.id)) {
      errors.push({ code: 'DUPLICATE_COMPONENT_ID', componentId: comp.id, message: `Duplicate component id "${comp.id}".` });
    }
    seenIds.add(comp.id);

    if (!comp.name || !TF_NAME_REGEX.test(comp.name)) {
      errors.push({
        code: 'INVALID_COMPONENT_NAME',
        componentId: comp.id,
        message: `Component "${comp.id}" has invalid Terraform name "${comp.name}". Use letters, numbers, underscores, or hyphens.`,
      });
    }
    const nameKey = `${comp.catalogId}:${comp.name}`;
    if (seenNames.has(nameKey)) {
      errors.push({
        code: 'DUPLICATE_COMPONENT_NAME',
        componentId: comp.id,
        message: `Duplicate name "${comp.name}" for ${comp.catalogId}.`,
      });
    }
    seenNames.add(nameKey);

    const catalog = getCatalogItem(comp.catalogId);
    if (!catalog) {
      errors.push({
        code: 'UNKNOWN_CATALOG_ID',
        componentId: comp.id,
        message: `Unknown Azure catalog component "${comp.catalogId}".`,
      });
      continue;
    }

    if (!catalog.generationReady) {
      errors.push({
        code: 'COMPONENT_NOT_READY',
        componentId: comp.id,
        message: `Component "${catalog.displayName}" is not marked generation-ready.`,
      });
    }

    // Validate required fields & rules
    const props = comp.properties || {};
    for (const reqField of catalog.validationRules?.requiredFields || []) {
      const val = props[reqField];
      if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
        errors.push({
          code: 'MISSING_REQUIRED_PROPERTY',
          componentId: comp.id,
          field: reqField,
          message: `${catalog.displayName} (${comp.name}): "${reqField}" is required.`,
        });
      }
    }

    for (const cidrField of catalog.validationRules?.cidrFields || []) {
      const val = props[cidrField];
      const list = Array.isArray(val) ? val : val ? [val] : [];
      for (const cidr of list) {
        if (!CIDR_REGEX.test(String(cidr).trim())) {
          errors.push({
            code: 'INVALID_CIDR',
            componentId: comp.id,
            field: cidrField,
            message: `${catalog.displayName} (${comp.name}): "${cidr}" is not a valid IPv4 CIDR block.`,
          });
        }
      }
    }

    for (const [field, pattern] of Object.entries(catalog.validationRules?.regexFields || {})) {
      const val = props[field];
      if (val && !new RegExp(pattern).test(String(val))) {
        warnings.push({
          code: 'NAMING_CONVENTION_WARNING',
          componentId: comp.id,
          field,
          message: `${catalog.displayName} (${comp.name}): "${field}" value "${val}" may violate Azure naming rules (${pattern}).`,
        });
      }
    }
  }

  for (const rel of ir.relationships || []) {
    if (!VALID_RELATIONSHIP_TYPES.has(rel.type)) {
      errors.push({
        code: 'INVALID_RELATIONSHIP_TYPE',
        relationshipId: rel.id,
        message: `Unsupported relationship type "${rel.type}".`,
      });
    }
    if (!seenIds.has(rel.source) || !seenIds.has(rel.target)) {
      errors.push({
        code: 'DANGLING_RELATIONSHIP',
        relationshipId: rel.id,
        message: `Relationship "${rel.id}" references missing component (${rel.source} -> ${rel.target}).`,
      });
    }
    if (rel.source === rel.target) {
      errors.push({
        code: 'SELF_RELATIONSHIP',
        relationshipId: rel.id,
        message: `Component "${rel.source}" cannot connect to itself.`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
