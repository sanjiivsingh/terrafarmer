import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from '@cdktf/hcl2json';
import { inferDirectoryVariableTypes } from './hclInference.js';

/**
 * Strip surrounding "${...}" wrapper that @cdktf/hcl2json emits for type expressions.
 */
function unwrapTypeString(raw) {
  if (typeof raw !== 'string') return 'any';
  const trimmed = raw.trim();
  if (trimmed.startsWith('${') && trimmed.endsWith('}')) {
    return trimmed.slice(2, -1).trim();
  }
  return trimmed;
}

/**
 * Split top-level comma-separated arguments respecting nested (), {}, [].
 */
function splitTopLevel(str, delimiter = ',') {
  const parts = [];
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let inQuote = false;
  let quoteChar = '';
  let current = '';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const prev = i > 0 ? str[i - 1] : '';

    if (inQuote) {
      current += ch;
      if (ch === quoteChar && prev !== '\\') {
        inQuote = false;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inQuote = true;
      quoteChar = ch;
      current += ch;
      continue;
    }

    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen--;
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace--;
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket--;

    if (
      ch === delimiter &&
      depthParen === 0 &&
      depthBrace === 0 &&
      depthBracket === 0
    ) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/**
 * Parse object({ ... }) body supporting both newline-separated and comma-separated attributes.
 */
function parseObjectFields(body) {
  const fields = [];
  // Normalize newlines into commas when at top level of the object body
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let inQuote = false;
  let quoteChar = '';
  let normalized = '';

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    const prev = i > 0 ? body[i - 1] : '';

    if (inQuote) {
      normalized += ch;
      if (ch === quoteChar && prev !== '\\') inQuote = false;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = true;
      quoteChar = ch;
      normalized += ch;
      continue;
    }
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen--;
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace--;
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket--;

    if (
      (ch === '\n' || ch === '\r') &&
      depthParen === 0 &&
      depthBrace === 0 &&
      depthBracket === 0
    ) {
      normalized += ',';
    } else {
      normalized += ch;
    }
  }

  const entries = splitTopLevel(normalized, ',');
  for (const entry of entries) {
    const eqIdx = entry.indexOf('=');
    if (eqIdx === -1) continue;
    const key = entry.slice(0, eqIdx).trim().replace(/^["']|["']$/g, '');
    const rhs = entry.slice(eqIdx + 1).trim();
    if (!key) continue;

    if (rhs.startsWith('optional(') && rhs.endsWith(')')) {
      const inner = rhs.slice('optional('.length, -1).trim();
      const args = splitTopLevel(inner, ',');
      const innerType = parseTypeExpr(args[0] || 'any');
      let defaultVal = undefined;
      let hasDefault = false;
      if (args.length > 1) {
        hasDefault = true;
        defaultVal = parseLiteralDefault(args.slice(1).join(',').trim());
      }
      fields.push({
        name: key,
        required: false,
        hasDefault,
        defaultValue: defaultVal,
        typeNode: innerType,
      });
    } else {
      fields.push({
        name: key,
        required: true,
        hasDefault: false,
        defaultValue: undefined,
        typeNode: parseTypeExpr(rhs),
      });
    }
  }
  return fields;
}

function parseLiteralDefault(raw) {
  if (raw === 'null') return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  if (raw.startsWith('"') && raw.endsWith('"')) {
    return raw.slice(1, -1);
  }
  if (raw === '[]') return [];
  if (raw === '{}') return {};
  return raw;
}

/**
 * Recursively parse a Terraform type expression into a structured AST node.
 */
export function parseTypeExpr(rawExpr) {
  const expr = unwrapTypeString(rawExpr);

  if (expr === 'string' || expr === 'number' || expr === 'bool' || expr === 'any') {
    return { kind: 'primitive', type: expr };
  }

  if (expr.startsWith('list(') && expr.endsWith(')')) {
    return {
      kind: 'list',
      elem: parseTypeExpr(expr.slice(5, -1)),
    };
  }

  if (expr.startsWith('set(') && expr.endsWith(')')) {
    return {
      kind: 'list',
      isSet: true,
      elem: parseTypeExpr(expr.slice(4, -1)),
    };
  }

  if (expr.startsWith('map(') && expr.endsWith(')')) {
    return {
      kind: 'map',
      elem: parseTypeExpr(expr.slice(4, -1)),
    };
  }

  if (expr.startsWith('object(') && expr.endsWith(')')) {
    const inner = expr.slice(7, -1).trim();
    const body =
      inner.startsWith('{') && inner.endsWith('}')
        ? inner.slice(1, -1)
        : inner;
    return {
      kind: 'object',
      fields: parseObjectFields(body),
    };
  }

  if (expr.startsWith('tuple(') && expr.endsWith(')')) {
    return { kind: 'list', elem: { kind: 'primitive', type: 'any' } };
  }

  return { kind: 'primitive', type: 'string' };
}

/**
 * Infer a default empty/starter value from a parsed type AST.
 */
export function createEmptyValue(typeNode) {
  if (!typeNode) return '';
  if (typeNode.kind === 'primitive') {
    if (typeNode.type === 'bool') return false;
    if (typeNode.type === 'number') return 0;
    return '';
  }
  if (typeNode.kind === 'list') return [];
  if (typeNode.kind === 'map') return {};
  if (typeNode.kind === 'object') {
    const obj = {};
    for (const f of typeNode.fields) {
      if (f.hasDefault) {
        obj[f.name] = f.defaultValue;
      } else {
        obj[f.name] = createEmptyValue(f.typeNode);
      }
    }
    return obj;
  }
  return '';
}

/**
 * Scan all *.tf files in a directory for variable blocks, and parse existing *.tfvars if present.
 */
export async function loadDirectorySchema(dirPath) {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const tfFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith('.tf'))
    .map((e) => e.name)
    .sort((a, b) => (a === 'variables.tf' ? -1 : b === 'variables.tf' ? 1 : a.localeCompare(b)));

  const variables = [];
  const seenNames = new Set();
  const inferenceEngine = await inferDirectoryVariableTypes(dirPath);

  for (const fileName of tfFiles) {
    const fullPath = path.join(dirPath, fileName);
    const content = await fs.readFile(fullPath, 'utf8');
    let parsed;
    try {
      parsed = await parse(fileName, content);
    } catch {
      continue;
    }

    const varBlocks = parsed?.variable;
    if (!varBlocks || typeof varBlocks !== 'object') continue;

    for (const [varName, blockArr] of Object.entries(varBlocks)) {
      if (seenNames.has(varName)) continue;
      seenNames.add(varName);
      const block = Array.isArray(blockArr) ? blockArr[0] : blockArr;
      const hasExplicitType = Boolean(block?.type);
      let rawType = hasExplicitType ? unwrapTypeString(block.type) : inferTypeFromDefault(block?.default);
      let typeNode = parseTypeExpr(rawType);
      let inferred = false;
      let inferredFrom = '';

      // If no explicit type (or `any` / `map(any)` / `list(any)`), infer from *.tf usage & child modules
      const isGenericAny =
        !hasExplicitType ||
        rawType === 'any' ||
        rawType === 'map(any)' ||
        rawType === 'list(any)';

      if (isGenericAny) {
        const inferredResult = inferenceEngine.inferVariable(varName);
        if (inferredResult) {
          typeNode = inferredResult.typeNode;
          rawType = inferredResult.typeRaw;
          inferred = true;
          inferredFrom = inferredResult.reason;
        }
      }

      const hasDefault = Object.prototype.hasOwnProperty.call(block || {}, 'default');

      variables.push({
        name: varName,
        sourceFile: fileName,
        description: block?.description || '',
        sensitive: Boolean(block?.sensitive),
        typeRaw: rawType,
        typeNode,
        inferred,
        inferredFrom,
        required: !hasDefault,
        hasDefault,
        defaultValue: hasDefault ? block.default : undefined,
      });
    }
  }

  // Check for existing terraform.tfvars or any *.tfvars
  const tfvarsCandidates = entries
    .filter((e) => e.isFile() && (e.name === 'terraform.tfvars' || e.name.endsWith('.tfvars')))
    .map((e) => e.name)
    .sort((a, b) => (a === 'terraform.tfvars' ? -1 : b === 'terraform.tfvars' ? 1 : a.localeCompare(b)));

  let existingValues = {};
  let tfvarsFile = null;

  if (tfvarsCandidates.length > 0) {
    tfvarsFile = tfvarsCandidates[0];
    try {
      const rawTfvars = await fs.readFile(path.join(dirPath, tfvarsFile), 'utf8');
      const parsedTfvars = await parse(tfvarsFile, rawTfvars);
      if (parsedTfvars && typeof parsedTfvars === 'object') {
        existingValues = parsedTfvars;
      }
    } catch {
      existingValues = {};
    }
  }

  // Build hydrated initial values and refine map(any)/any schemas from existing tfvars objects if present
  const initialValues = {};
  for (const v of variables) {
    if (Object.prototype.hasOwnProperty.call(existingValues, v.name)) {
      initialValues[v.name] = existingValues[v.name];
      const existing = existingValues[v.name];
      const isMapOfAny =
        v.typeNode.kind === 'map' &&
        v.typeNode.elem?.kind === 'primitive' &&
        v.typeNode.elem?.type === 'any';

      if (isMapOfAny && existing && typeof existing === 'object' && !Array.isArray(existing)) {
        const objectEntries = Object.values(existing).filter(
          (item) => item && typeof item === 'object' && !Array.isArray(item)
        );
        if (objectEntries.length > 0) {
          const fieldMap = new Map();
          for (const obj of objectEntries) {
            for (const [fk, fv] of Object.entries(obj)) {
              if (!fieldMap.has(fk)) {
                fieldMap.set(fk, inferTypeNodeFromValue(fv));
              }
            }
          }
          const fields = Array.from(fieldMap.entries()).map(([fname, fnode]) => ({
            name: fname,
            required: true,
            hasDefault: false,
            defaultValue: undefined,
            typeNode: fnode,
          }));
          v.typeNode = {
            kind: 'map',
            elem: { kind: 'object', fields },
          };
          v.typeRaw = `map(object({ ${fields.map((f) => f.name).join(', ')} }))`;
          v.inferred = true;
          v.inferredFrom = v.inferredFrom || `Refined from existing ${tfvarsFile} object keys`;
        }
      }
    } else if (v.hasDefault) {
      initialValues[v.name] = v.defaultValue;
    } else {
      initialValues[v.name] = createEmptyValue(v.typeNode);
    }
  }

  return {
    variables,
    initialValues,
    hasTfvars: Boolean(tfvarsFile),
    tfvarsFile,
  };
}

function inferTypeNodeFromValue(val) {
  if (typeof val === 'boolean') return { kind: 'primitive', type: 'bool' };
  if (typeof val === 'number') return { kind: 'primitive', type: 'number' };
  if (Array.isArray(val)) {
    const elemNode = val.length > 0 ? inferTypeNodeFromValue(val[0]) : { kind: 'primitive', type: 'string' };
    return { kind: 'list', elem: elemNode };
  }
  if (val && typeof val === 'object') {
    const fields = Object.entries(val).map(([k, v]) => ({
      name: k,
      required: true,
      hasDefault: false,
      defaultValue: undefined,
      typeNode: inferTypeNodeFromValue(v),
    }));
    return { kind: 'object', fields };
  }
  return { kind: 'primitive', type: 'string' };
}

function inferTypeFromDefault(def) {
  if (def === undefined || def === null) return 'string';
  if (typeof def === 'boolean') return 'bool';
  if (typeof def === 'number') return 'number';
  if (Array.isArray(def)) return 'list(string)';
  if (typeof def === 'object') return 'map(any)';
  return 'string';
}
