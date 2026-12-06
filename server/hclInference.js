import fs from 'node:fs/promises';
import path from 'node:path';
import { parse } from '@cdktf/hcl2json';
import { parseTypeExpr } from './hclSchema.js';

/**
 * Read all *.tf files in a directory and return combined raw text + parsed JSON blocks.
 */
async function readTfDirectory(dirPath) {
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return { rawText: '', parsedBlocks: [], varTypes: {} };
  }

  const tfFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith('.tf'))
    .map((e) => e.name)
    .sort();

  let rawText = '';
  const parsedBlocks = [];
  const varTypes = {};

  for (const fileName of tfFiles) {
    try {
      const content = await fs.readFile(path.join(dirPath, fileName), 'utf8');
      rawText += `\n# --- ${fileName} ---\n${content}`;
      const parsed = await parse(fileName, content);
      if (parsed && typeof parsed === 'object') {
        parsedBlocks.push({ fileName, parsed });
        if (parsed.variable && typeof parsed.variable === 'object') {
          for (const [vName, arr] of Object.entries(parsed.variable)) {
            const blk = Array.isArray(arr) ? arr[0] : arr;
            if (blk?.type) {
              varTypes[vName] = parseTypeExpr(blk.type);
            }
          }
        }
      }
    } catch {
      // Skip unparseable file
    }
  }

  return { rawText, parsedBlocks, varTypes };
}

/**
 * Extract `v.<attr>` or `each.value.<attr>` field names accessed inside a `for` or `for_each = var.<name>` block.
 */
function extractLoopItemFields(rawText, varName) {
  const fields = new Set();
  // 1. Match: for k, v in var.foo  OR  for v in var.foo
  const loopRe = new RegExp(
    `for\\s+(?:[A-Za-z_][A-Za-z0-9_]*\\s*,\\s*)?([A-Za-z_][A-Za-z0-9_]*)\\s+in\\s+var\\.${varName}\\b`,
    'g'
  );
  let m;
  while ((m = loopRe.exec(rawText)) !== null) {
    const iterVar = m[1];
    const windowText = rawText.slice(m.index, m.index + 1200);
    const attrRe = new RegExp(`\\b${iterVar}\\.([A-Za-z_][A-Za-z0-9_]*)\\b`, 'g');
    let am;
    while ((am = attrRe.exec(windowText)) !== null) {
      fields.add(am[1]);
    }
  }

  // 2. Match: for_each = var.foo  ->  each.value.<attr>
  const forEachRe = new RegExp(`for_each\\s*=\\s*var\\.${varName}\\b`, 'g');
  let fm;
  while ((fm = forEachRe.exec(rawText)) !== null) {
    const windowText = rawText.slice(fm.index, fm.index + 2000);
    const eachRe = /\beach\.value\.([A-Za-z_][A-Za-z0-9_]*)\b/g;
    let em;
    while ((em = eachRe.exec(windowText)) !== null) {
      fields.add(em[1]);
    }
  }

  return Array.from(fields);
}

/**
 * Detect `dynamic "<block>" { for_each = each.value.<field> ... content { ... <block>.value.<subField> } }`
 * inside a `for_each = var.<varName>` block, or `dynamic "<block>" { for_each = var.<varName> ... }`.
 */
function extractDynamicBlockFields(rawText, varName) {
  const dynamicNested = new Map(); // fieldName -> Set(subFields)
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Case A: dynamic "<blk>" { for_each = each.value.<field> ... content { <blk>.value.<subField> } }
  const forEachRe = new RegExp(`for_each\\s*=\\s*var\\.${escaped}\\b`, 'g');
  let fm;
  while ((fm = forEachRe.exec(rawText)) !== null) {
    const windowText = rawText.slice(fm.index, fm.index + 2500);
    const dynRe = /dynamic\s+"([A-Za-z_][A-Za-z0-9_]*)"\s*\{[\s\S]{0,400}?for_each\s*=\s*each\.value\.([A-Za-z_][A-Za-z0-9_]*)/g;
    let dm;
    while ((dm = dynRe.exec(windowText)) !== null) {
      const blockName = dm[1];
      const fieldName = dm[2];
      const dynWindow = windowText.slice(dm.index, dm.index + 1200);
      const valRe = new RegExp(`\\b${blockName}\\.value\\.([A-Za-z_][A-Za-z0-9_]*)\\b`, 'g');
      if (!dynamicNested.has(fieldName)) dynamicNested.set(fieldName, new Set());
      let vm;
      while ((vm = valRe.exec(dynWindow)) !== null) {
        dynamicNested.get(fieldName).add(vm[1]);
      }
    }
  }

  // Case B: direct dynamic "<blk>" { for_each = var.<varName> ... <blk>.value.<subField> }
  const directDynRe = new RegExp(
    `dynamic\\s+"([A-Za-z_][A-Za-z0-9_]*)"\\s*\\{[\\s\\S]{0,400}?for_each\\s*=\\s*var\\.${escaped}\\b`,
    'g'
  );
  const directSubFields = new Set();
  let ddm;
  while ((ddm = directDynRe.exec(rawText)) !== null) {
    const blockName = ddm[1];
    const dynWindow = rawText.slice(ddm.index, ddm.index + 1200);
    const valRe = new RegExp(`\\b${blockName}\\.value\\.([A-Za-z_][A-Za-z0-9_]*)\\b`, 'g');
    let vm;
    while ((vm = valRe.exec(dynWindow)) !== null) {
      directSubFields.add(vm[1]);
    }
  }

  return { dynamicNested, directSubFields: Array.from(directSubFields) };
}

/**
 * Infer a variable's TypeNode from raw HCL usage patterns.
 */
function inferFromRawUsage(varName, rawText) {
  const escaped = varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 1. toset(var.x) -> list(string)
  if (new RegExp(`toset\\(\\s*var\\.${escaped}\\b`).test(rawText)) {
    return {
      typeNode: { kind: 'list', isSet: true, elem: { kind: 'primitive', type: 'string' } },
      typeRaw: 'set(string)',
      reason: 'Inferred from toset(...) usage',
    };
  }

  // 2. for k, v in var.x or for_each = var.x -> map(object({...}))
  const { dynamicNested, directSubFields } = extractDynamicBlockFields(rawText, varName);
  if (directSubFields.length > 0) {
    return {
      typeNode: {
        kind: 'map',
        elem: {
          kind: 'object',
          fields: directSubFields.map((fname) => ({
            name: fname,
            required: true,
            hasDefault: false,
            defaultValue: undefined,
            typeNode: inferFieldTypeNode(fname),
          })),
        },
      },
      typeRaw: `map(object({ ${directSubFields.join(', ')} }))`,
      reason: `Inferred from dynamic block attributes (${directSubFields.slice(0, 4).join(', ')})`,
    };
  }

  const loopFields = extractLoopItemFields(rawText, escaped);
  if (loopFields.length > 0) {
    return {
      typeNode: {
        kind: 'map',
        elem: {
          kind: 'object',
          fields: loopFields.map((fname) => {
            if (dynamicNested.has(fname)) {
              const subFields = Array.from(dynamicNested.get(fname));
              return {
                name: fname,
                required: false,
                hasDefault: false,
                defaultValue: undefined,
                typeNode: {
                  kind: 'list',
                  elem: {
                    kind: 'object',
                    fields: subFields.map((sf) => ({
                      name: sf,
                      required: true,
                      hasDefault: false,
                      defaultValue: undefined,
                      typeNode: inferFieldTypeNode(sf),
                    })),
                  },
                },
              };
            }
            return {
              name: fname,
              required: true,
              hasDefault: false,
              defaultValue: undefined,
              typeNode: inferFieldTypeNode(fname),
            };
          }),
        },
      },
      typeRaw: `map(object({ ${loopFields.join(', ')} }))`,
      reason: `Inferred from for-expression attributes (${loopFields.slice(0, 4).join(', ')})`,
    };
  }

  // 3. for_each = var.x -> map(any)
  if (new RegExp(`for_each\\s*=\\s*var\\.${escaped}\\b`).test(rawText)) {
    return {
      typeNode: { kind: 'map', elem: { kind: 'primitive', type: 'string' } },
      typeRaw: 'map(string)',
      reason: 'Inferred from for_each usage',
    };
  }

  // 4. Direct attribute access: var.x.foo -> object({...})
  const dotAttrRe = new RegExp(`\\bvar\\.${escaped}\\.([A-Za-z_][A-Za-z0-9_]*)\\b`, 'g');
  const objFields = new Set();
  let dm;
  while ((dm = dotAttrRe.exec(rawText)) !== null) {
    objFields.add(dm[1]);
  }
  if (objFields.size > 0) {
    const fieldList = Array.from(objFields);
    return {
      typeNode: {
        kind: 'object',
        fields: fieldList.map((fname) => ({
          name: fname,
          required: true,
          hasDefault: false,
          defaultValue: undefined,
          typeNode: inferFieldTypeNode(fname),
        })),
      },
      typeRaw: `object({ ${fieldList.join(', ')} })`,
      reason: `Inferred from attribute access (var.${varName}.${fieldList[0]})`,
    };
  }

  // 5. merge(var.x, ...) or lookup(var.x, ...) -> map(string)
  if (new RegExp(`(merge|lookup|keys|values)\\(\\s*var\\.${escaped}\\b`).test(rawText)) {
    return {
      typeNode: { kind: 'map', elem: { kind: 'primitive', type: 'string' } },
      typeRaw: 'map(string)',
      reason: 'Inferred from map function usage (merge/lookup)',
    };
  }

  // 6. length(var.x) or var.x[count.index] or var.x[0] -> list(string)
  if (
    new RegExp(`length\\(\\s*var\\.${escaped}\\b`).test(rawText) ||
    new RegExp(`\\bvar\\.${escaped}\\[\\s*(count\\.index|\\d+)\\s*\\]`).test(rawText)
  ) {
    return {
      typeNode: { kind: 'list', elem: { kind: 'primitive', type: 'string' } },
      typeRaw: 'list(string)',
      reason: 'Inferred from list/index usage',
    };
  }

  // 7. Ternary condition: var.x ? ... : ... or count = var.x ? 1 : 0 -> bool
  if (new RegExp(`\\bvar\\.${escaped}\\s*\\?`).test(rawText)) {
    return {
      typeNode: { kind: 'primitive', type: 'bool' },
      typeRaw: 'bool',
      reason: 'Inferred from conditional ternary usage',
    };
  }

  return null;
}

function inferFieldTypeNode(fieldName) {
  const n = fieldName.toLowerCase();
  if (/^(tags|labels|annotations|app_settings|env_vars|metadata|secrets)$/.test(n)) {
    return { kind: 'map', elem: { kind: 'primitive', type: 'string' } };
  }
  if (/^(address_space|address_prefixes|cidr_blocks|dns_servers|zones|availability_zones)$/.test(n)) {
    return { kind: 'list', elem: { kind: 'primitive', type: 'string' } };
  }
  if (/^(enabled|.*_enabled|public_network_access|disable_.*)$/.test(n)) {
    return { kind: 'primitive', type: 'bool' };
  }
  if (/^(port|priority|count|size_gb|storage_mb|subnet_num|subnet_prefix|max_bid_price)$/.test(n)) {
    return { kind: 'primitive', type: 'number' };
  }
  return { kind: 'primitive', type: 'string' };
}

/**
 * Trace child module calls (`module "..." { source = "..." }`) and propagate child variable schemas
 * back up to untyped root variables.
 */
async function inferFromChildModules(rootDir, parsedBlocks, rawText) {
  const moduleInferred = {};

  for (const { parsed } of parsedBlocks) {
    const modBlocks = parsed?.module;
    if (!modBlocks || typeof modBlocks !== 'object') continue;

    for (const [modName, modArr] of Object.entries(modBlocks)) {
      const mod = Array.isArray(modArr) ? modArr[0] : modArr;
      const source = mod?.source;
      if (typeof source !== 'string' || (!source.startsWith('./') && !source.startsWith('../'))) {
        continue;
      }

      const childDir = path.resolve(rootDir, source);
      const childData = await readTfDirectory(childDir);

      // Check if module uses for_each = var.X or for_each = local.Y (mapped to var.X)
      const forEachExpr = typeof mod.for_each === 'string' ? mod.for_each : '';
      const forEachVarMatch = forEachExpr.match(/\bvar\.([A-Za-z_][A-Za-z0-9_]*)\b/);

      for (const [argName, argVal] of Object.entries(mod)) {
        if (argName === 'source' || argName === 'version' || argName === 'for_each' || argName === 'count' || argName === 'depends_on') {
          continue;
        }
        const argStr = typeof argVal === 'string' ? argVal : '';

        // Direct pass-through: child_arg = var.root_var
        const directMatch = argStr.match(/\bvar\.([A-Za-z_][A-Za-z0-9_]*)\b/);
        if (directMatch) {
          const rootVar = directMatch[1];
          const explicitChildType = childData.varTypes[argName];
          const isChildAny =
            !explicitChildType ||
            (explicitChildType.kind === 'primitive' && explicitChildType.type === 'any') ||
            (explicitChildType.kind === 'map' && explicitChildType.elem?.kind === 'primitive' && explicitChildType.elem?.type === 'any');

          if (!isChildAny && explicitChildType) {
            moduleInferred[rootVar] = {
              typeNode: explicitChildType,
              typeRaw: `inferred from module.${modName}.${argName}`,
              reason: `Inferred from child module "${modName}" (${argName})`,
            };
            continue;
          }

          // If child variable itself is untyped or map(any), infer from child module's raw usage (e.g. each.value.*)
          const childUsage = inferFromRawUsage(argName, childData.rawText);
          if (childUsage) {
            moduleInferred[rootVar] = {
              typeNode: childUsage.typeNode,
              typeRaw: childUsage.typeRaw,
              reason: `Inferred from child module "${modName}" usage (${argName})`,
            };
            continue;
          }
        }

        // for_each = var.root_var + child_arg = each.value
        if (forEachVarMatch && /\beach\.value\b/.test(argStr) && childData.varTypes[argName]) {
          const rootVar = forEachVarMatch[1];
          moduleInferred[rootVar] = {
            typeNode: { kind: 'map', elem: childData.varTypes[argName] },
            typeRaw: `map(object from module.${modName})`,
            reason: `Inferred from for_each + child module "${modName}" (${argName})`,
          };
        }
      }
    }
  }

  // Also trace one-hop locals: local.<name> -> var.<root_var>
  const localToVar = {};
  const localLoopRe = /([A-Za-z_][A-Za-z0-9_]*)\s*=\s*\{[^}]*?\bfor\s+(?:[A-Za-z_][A-Za-z0-9_]*\s*,\s*)?[A-Za-z_][A-Za-z0-9_]*\s+in\s+var\.([A-Za-z_][A-Za-z0-9_]*)/gs;
  let lm;
  while ((lm = localLoopRe.exec(rawText)) !== null) {
    localToVar[lm[1]] = lm[2];
  }

  for (const { parsed } of parsedBlocks) {
    const modBlocks = parsed?.module;
    if (!modBlocks || typeof modBlocks !== 'object') continue;
    for (const [modName, modArr] of Object.entries(modBlocks)) {
      const mod = Array.isArray(modArr) ? modArr[0] : modArr;
      const forEachExpr = typeof mod?.for_each === 'string' ? mod.for_each : '';
      const localMatch = forEachExpr.match(/\blocal\.([A-Za-z_][A-Za-z0-9_]*)\b/);
      if (localMatch && localToVar[localMatch[1]]) {
        const rootVar = localToVar[localMatch[1]];
        if (!moduleInferred[rootVar]) {
          const loopFields = extractLoopItemFields(rawText, rootVar);
          if (loopFields.length > 0) {
            moduleInferred[rootVar] = {
              typeNode: {
                kind: 'map',
                elem: {
                  kind: 'object',
                  fields: loopFields.map((f) => ({
                    name: f,
                    required: true,
                    hasDefault: false,
                    defaultValue: undefined,
                    typeNode: inferFieldTypeNode(f),
                  })),
                },
              },
              typeRaw: `map(object({ ${loopFields.join(', ')} }))`,
              reason: `Inferred via local.${localMatch[1]} → module.${modName}`,
            };
          }
        }
      }
    }
  }

  return moduleInferred;
}

/**
 * Run full static + child-module inference for any untyped (or `any`) variables in `dirPath`.
 */
export async function inferDirectoryVariableTypes(dirPath) {
  const { rawText, parsedBlocks } = await readTfDirectory(dirPath);
  const moduleInferred = await inferFromChildModules(dirPath, parsedBlocks, rawText);

  return {
    inferVariable(varName) {
      if (moduleInferred[varName]) {
        return moduleInferred[varName];
      }
      return inferFromRawUsage(varName, rawText);
    },
  };
}
