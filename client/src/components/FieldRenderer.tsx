import React, { useId, useState } from 'react';
import { Eye, EyeOff, Plus, Trash2, Info } from 'lucide-react';
import type { TypeNode } from '../types';
import { ResourceIcon } from './ResourceIcon';

interface FieldRendererProps {
  name: string;
  typeNode: TypeNode;
  value: unknown;
  onChange: (newVal: unknown) => void;
  onSchemaChange?: (path: string[], nextTypeNode: TypeNode, nextVal: unknown) => void;
  fieldPath?: string[];
  allValues: Record<string, unknown>;
  hint?: string;
  placeholder?: string;
  suggestions?: string[];
  relationSources?: string[];
  sensitive?: boolean;
  required?: boolean;
  description?: string;
  depth?: number;
}

export type QuickSchemaKind =
  | 'string'
  | 'number'
  | 'bool'
  | 'list_string'
  | 'map_string'
  | 'object'
  | 'map_object'
  | 'list_object';

function getQuickSchemaKind(node: TypeNode): QuickSchemaKind {
  if (node.kind === 'primitive') {
    if (node.type === 'number') return 'number';
    if (node.type === 'bool') return 'bool';
    return 'string';
  }
  if (node.kind === 'list') {
    return node.elem?.kind === 'object' ? 'list_object' : 'list_string';
  }
  if (node.kind === 'map') {
    return node.elem?.kind === 'object' ? 'map_object' : 'map_string';
  }
  return 'object';
}

function buildSchemaFromKind(kind: QuickSchemaKind, currentVal: unknown): { node: TypeNode; val: unknown } {
  switch (kind) {
    case 'number':
      return {
        node: { kind: 'primitive', type: 'number' },
        val: typeof currentVal === 'number' ? currentVal : Number(currentVal) || 0,
      };
    case 'bool':
      return {
        node: { kind: 'primitive', type: 'bool' },
        val: currentVal === true || currentVal === 'true',
      };
    case 'list_string':
      return {
        node: { kind: 'list', elem: { kind: 'primitive', type: 'string' } },
        val: Array.isArray(currentVal) ? currentVal : [],
      };
    case 'map_string':
      return {
        node: { kind: 'map', elem: { kind: 'primitive', type: 'string' } },
        val:
          currentVal && typeof currentVal === 'object' && !Array.isArray(currentVal)
            ? currentVal
            : { key1: '' },
      };
    case 'object':
      return {
        node: {
          kind: 'object',
          fields: [
            { name: 'name', required: true, hasDefault: false, typeNode: { kind: 'primitive', type: 'string' } },
          ],
        },
        val:
          currentVal && typeof currentVal === 'object' && !Array.isArray(currentVal)
            ? currentVal
            : { name: '' },
      };
    case 'map_object':
      return {
        node: {
          kind: 'map',
          elem: {
            kind: 'object',
            fields: [
              { name: 'name', required: true, hasDefault: false, typeNode: { kind: 'primitive', type: 'string' } },
            ],
          },
        },
        val:
          currentVal && typeof currentVal === 'object' && !Array.isArray(currentVal)
            ? currentVal
            : { item1: { name: '' } },
      };
    case 'list_object':
      return {
        node: {
          kind: 'list',
          elem: {
            kind: 'object',
            fields: [
              { name: 'name', required: true, hasDefault: false, typeNode: { kind: 'primitive', type: 'string' } },
            ],
          },
        },
        val: Array.isArray(currentVal) ? currentVal : [{ name: '' }],
      };
    default:
      return {
        node: { kind: 'primitive', type: 'string' },
        val: typeof currentVal === 'object' ? '' : String(currentVal ?? ''),
      };
  }
}

function buildEmptyFromNode(node: TypeNode): unknown {
  if (node.kind === 'primitive') {
    if (node.type === 'bool') return false;
    if (node.type === 'number') return 0;
    return '';
  }
  if (node.kind === 'list') return [];
  if (node.kind === 'map') return {};
  if (node.kind === 'object' && node.fields) {
    const obj: Record<string, unknown> = {};
    for (const f of node.fields) {
      obj[f.name] = f.hasDefault ? f.defaultValue : buildEmptyFromNode(f.typeNode);
    }
    return obj;
  }
  return '';
}

const TAG_KEY_SUGGESTIONS = ['owner', 'environment', 'project', 'managedBy', 'costCenter'];

/**
 * Predict a relevant next map key based on existing keys or resource type.
 */
function suggestNextKey(fieldName: string, existingKeys: string[]): string {
  const existingSet = new Set(existingKeys);
  const n = fieldName.toLowerCase();

  if (/^(tags|labels|annotations)$/.test(n)) {
    for (const candidate of TAG_KEY_SUGGESTIONS) {
      if (!existingSet.has(candidate)) return candidate;
    }
  }

  if (existingKeys.length > 0) {
    const lastKey = existingKeys[existingKeys.length - 1];
    const match = lastKey.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      const numStr = match[2];
      let nextNum = parseInt(numStr, 10) + 1;
      let candidate = `${prefix}${String(nextNum).padStart(numStr.length, '0')}`;
      while (existingSet.has(candidate)) {
        nextNum++;
        candidate = `${prefix}${String(nextNum).padStart(numStr.length, '0')}`;
      }
      return candidate;
    }

    let suffix = 2;
    let candidate = `${lastKey}${suffix}`;
    while (existingSet.has(candidate)) {
      suffix++;
      candidate = `${lastKey}${suffix}`;
    }
    return candidate;
  }

  let base = 'entry';
  if (/resource_group|rg/.test(n)) base = 'rg';
  else if (/virtual_network|vnet|vpc/.test(n)) base = 'vnet';
  else if (/subnet/.test(n)) base = 'subnet';
  else if (/virtual_machine|vm/.test(n)) base = 'vm';
  else if (/nsg|rule/.test(n)) base = 'rule';
  else if (/dns/.test(n)) base = 'dns';
  else if (/postgres|psql|sql|database|db/.test(n)) base = 'db';
  else if (/webapp|app/.test(n)) base = 'webapp';

  let idx = 1;
  while (existingSet.has(`${base}${idx}`)) idx++;
  return `${base}${idx}`;
}

export const FieldRenderer: React.FC<FieldRendererProps> = ({
  name,
  typeNode,
  value,
  onChange,
  onSchemaChange,
  fieldPath = [],
  allValues,
  hint,
  placeholder,
  suggestions = [],
  relationSources = [],
  sensitive = false,
  required = false,
  description,
  depth = 0,
}) => {
  const fieldId = useId();
  const helpId = useId();
  const listId = useId();
  const [showSecret, setShowSecret] = useState(false);
  const [newKeyInput, setNewKeyInput] = useState('');
  const [newFieldInput, setNewFieldInput] = useState('');

  const relationalKeys: string[] = [];
  if (relationSources.length > 0) {
    for (const srcKey of relationSources) {
      const candidate = allValues[srcKey];
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        relationalKeys.push(...Object.keys(candidate as Record<string, unknown>));
      }
    }
  }
  const mergedSuggestions = Array.from(new Set([...relationalKeys, ...suggestions]));
  const helpText = description || hint || '';

  const renderTypeSelector = () => {
    if (!onSchemaChange || depth === 0) return null;
    const currentKind = getQuickSchemaKind(typeNode);
    return (
      <select
        aria-label={`Type for ${name}`}
        value={currentKind}
        onChange={(e) => {
          const nextKind = e.target.value as QuickSchemaKind;
          const { node, val } = buildSchemaFromKind(nextKind, value);
          onSchemaChange(fieldPath, node, val);
        }}
        className="text-[10px] font-mono rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-zinc-700 dark:text-zinc-200 cursor-pointer"
      >
        <option value="string">string</option>
        <option value="number">number</option>
        <option value="bool">bool</option>
        <option value="list_string">list(string)</option>
        <option value="map_string">map(string)</option>
        <option value="object">object</option>
        <option value="map_object">map(object)</option>
        <option value="list_object">list(object)</option>
      </select>
    );
  };

  // 1. PRIMITIVE TYPES
  if (typeNode.kind === 'primitive') {
    if (typeNode.type === 'bool') {
      const boolVal = value === true ? 'true' : value === false ? 'false' : 'false';
      return (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={fieldId}
              title={helpText || `Configure ${name}`}
              className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-help"
            >
              {name} {required && <span className="text-rose-500" aria-hidden="true">*</span>}
              {helpText && <Info className="w-3 h-3 text-slate-400" />}
            </label>
            {renderTypeSelector()}
          </div>
          <select
            id={fieldId}
            name={name}
            value={boolVal}
            aria-describedby={helpText ? helpId : undefined}
            onChange={(e) => onChange(e.target.value === 'true')}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
          {helpText && (
            <p id={helpId} className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Info className="w-3 h-3 shrink-0" /> {helpText}
            </p>
          )}
        </div>
      );
    }

    if (typeNode.type === 'number') {
      return (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={fieldId}
              title={helpText || `Configure ${name}`}
              className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-help"
            >
              {name} {required && <span className="text-rose-500" aria-hidden="true">*</span>}
              {helpText && <Info className="w-3 h-3 text-slate-400" />}
            </label>
            {renderTypeSelector()}
          </div>
          <input
            id={fieldId}
            name={name}
            type="number"
            value={value === null || value === undefined || typeof value === 'object' ? '' : String(value)}
            placeholder={placeholder || '0'}
            aria-describedby={helpText ? helpId : undefined}
            onChange={(e) => {
              const raw = e.target.value;
              onChange(raw === '' ? null : Number(raw));
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
          {helpText && (
            <p id={helpId} className="text-xs text-slate-500 dark:text-slate-400">
              {helpText}
            </p>
          )}
        </div>
      );
    }

    // String / any
    const strVal =
      value === null || value === undefined
        ? ''
        : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);

    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={fieldId}
            title={helpText || `Configure ${name}`}
            className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-help"
          >
            {name} {required && <span className="text-rose-500" aria-hidden="true">*</span>}
            {helpText && <Info className="w-3 h-3 text-slate-400" />}
          </label>
          {renderTypeSelector()}
        </div>
        <div className="relative flex items-center">
          <input
            id={fieldId}
            name={name}
            type={sensitive && !showSecret ? 'password' : 'text'}
            list={mergedSuggestions.length > 0 ? listId : undefined}
            value={strVal}
            title={helpText || `Enter value for ${name}`}
            placeholder={placeholder || (mergedSuggestions[0] ? `e.g. ${mergedSuggestions[0]}` : '')}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby={helpText ? helpId : undefined}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono"
          />
          {sensitive && (
            <button
              type="button"
              aria-pressed={showSecret}
              aria-label={showSecret ? 'Hide secret' : 'Show secret'}
              onClick={() => setShowSecret((s) => !s)}
              className="absolute right-2 p-1 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          )}
        </div>
        {mergedSuggestions.length > 0 && (
          <>
            <datalist id={listId}>
              {mergedSuggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <div className="flex flex-wrap gap-1 mt-0.5">
              {mergedSuggestions.slice(0, 6).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChange(s)}
                  className={`text-[11px] px-2 py-0.5 rounded-full border transition cursor-pointer ${
                    strVal === s
                      ? 'btn-accent border-transparent'
                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover-border-accent'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </>
        )}
        {helpText && (
          <p id={helpId} className="text-xs text-slate-500 dark:text-slate-400">
            {helpText}
          </p>
        )}
      </div>
    );
  }

  // 2. LIST TYPES
  if (typeNode.kind === 'list') {
    const arr = Array.isArray(value) ? value : [];
    const isPrimitiveList = !typeNode.elem || typeNode.elem.kind === 'primitive';

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              {name} ({arr.length})
            </span>
            {renderTypeSelector()}
          </div>
          <button
            type="button"
            onClick={() => onChange([...arr, isPrimitiveList ? '' : buildEmptyFromNode(typeNode.elem!)])}
            title="Add item"
            className="badge-accent inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </div>
        {helpText && <p className="text-xs text-slate-500 dark:text-slate-400">{helpText}</p>}
        <div className="flex flex-col gap-2">
          {arr.map((item, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <div className="flex-1">
                {isPrimitiveList ? (
                  <input
                    type="text"
                    value={String(item ?? '')}
                    placeholder={placeholder || `Item ${idx + 1}`}
                    onChange={(e) => {
                      const next = [...arr];
                      next[idx] = typeNode.elem?.type === 'number' ? Number(e.target.value) : e.target.value;
                      onChange(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                ) : (
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                    <FieldRenderer
                      name={`${name}[${idx}]`}
                      typeNode={typeNode.elem!}
                      value={item}
                      allValues={allValues}
                      onSchemaChange={onSchemaChange}
                      fieldPath={[...fieldPath, '__elem']}
                      onChange={(newItem) => {
                        const next = [...arr];
                        next[idx] = newItem;
                        onChange(next);
                      }}
                      depth={depth + 1}
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label={`Remove item ${idx + 1}`}
                onClick={() => onChange(arr.filter((_, i) => i !== idx))}
                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 3. OBJECT TYPES
  if (typeNode.kind === 'object' && typeNode.fields) {
    const objVal = (value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, unknown>;

    const handleAddObjectField = () => {
      const fname = newFieldInput.trim().replace(/\s+/g, '_');
      if (!fname || !onSchemaChange) return;
      if (typeNode.fields?.some((f) => f.name === fname)) return;
      const nextNode: TypeNode = {
        ...typeNode,
        fields: [
          ...(typeNode.fields || []),
          { name: fname, required: false, hasDefault: false, typeNode: { kind: 'primitive', type: 'string' } },
        ],
      };
      onSchemaChange(fieldPath, nextNode, { ...objVal, [fname]: '' });
      setNewFieldInput('');
    };

    return (
      <fieldset className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/40 dark:bg-slate-900/30">
        <legend className="px-2 text-xs font-semibold uppercase tracking-wide text-accent inline-flex items-center gap-2">
          <ResourceIcon name={name} className="w-4 h-4" />
          <span>{name}</span>
          {renderTypeSelector()}
        </legend>
        {helpText && <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{helpText}</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {typeNode.fields.map((field) => {
            const isComplex = field.typeNode.kind === 'object' || field.typeNode.kind === 'map' || field.typeNode.kind === 'list';
            return (
              <div key={field.name} className={isComplex ? 'md:col-span-2' : ''}>
                <FieldRenderer
                  name={field.name}
                  typeNode={field.typeNode}
                  value={objVal[field.name]}
                  allValues={allValues}
                  onSchemaChange={onSchemaChange}
                  fieldPath={[...fieldPath, field.name]}
                  hint={field.hint}
                  placeholder={field.placeholder}
                  suggestions={field.suggestions}
                  relationSources={field.relationSources}
                  required={field.required}
                  onChange={(newFieldVal) =>
                    onChange({
                      ...objVal,
                      [field.name]: newFieldVal,
                    })
                  }
                  depth={depth + 1}
                />
              </div>
            );
          })}
        </div>

        {onSchemaChange && (
          <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center gap-2">
            <input
              type="text"
              value={newFieldInput}
              onChange={(e) => setNewFieldInput(e.target.value)}
              placeholder="Add custom argument (e.g. sku_tier)"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-mono"
            />
            <button
              type="button"
              onClick={handleAddObjectField}
              className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover-border-accent cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Field
            </button>
          </div>
        )}
      </fieldset>
    );
  }

  // 4. MAP TYPES (map(any), map(string), map(object({...})))
  if (typeNode.kind === 'map') {
    const mapVal = (value && typeof value === 'object' && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
    const entries = Object.entries(mapVal);
    const existingKeys = entries.map(([k]) => k);
    const predictedNextKey = suggestNextKey(name, existingKeys);
    const isPrimitiveMap = !typeNode.elem || typeNode.elem.kind === 'primitive';

    const handleAddKey = () => {
      const cleanKey = newKeyInput.trim() || predictedNextKey;
      if (Object.prototype.hasOwnProperty.call(mapVal, cleanKey)) return;
      onChange({
        ...mapVal,
        [cleanKey]: typeNode.elem ? buildEmptyFromNode(typeNode.elem) : '',
      });
      setNewKeyInput('');
    };

    const handleRenameKey = (oldKey: string, nextKeyRaw: string) => {
      const nextKey = nextKeyRaw.trim();
      if (!nextKey || nextKey === oldKey || Object.prototype.hasOwnProperty.call(mapVal, nextKey)) return;
      const rebuilt: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(mapVal)) {
        rebuilt[k === oldKey ? nextKey : k] = v;
      }
      onChange(rebuilt);
    };

    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ResourceIcon name={name} className="w-5 h-5 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  {name} ({entries.length})
                </span>
                {renderTypeSelector()}
              </div>
              {helpText && <p className="text-xs text-slate-500 dark:text-slate-400">{helpText}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newKeyInput}
              onChange={(e) => setNewKeyInput(e.target.value)}
              placeholder={`Next: ${predictedNextKey}`}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleAddKey}
              className="btn-accent inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add {newKeyInput.trim() || predictedNextKey}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {entries.map(([entryKey, entryVal]) => (
            <div
              key={entryKey}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3.5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                <input
                  type="text"
                  defaultValue={entryKey}
                  aria-label={`Key name for ${entryKey}`}
                  onBlur={(e) => handleRenameKey(entryKey, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRenameKey(entryKey, (e.target as HTMLInputElement).value);
                    }
                  }}
                  className="badge-accent font-mono text-xs font-bold px-2 py-0.5 rounded w-44"
                />
                <button
                  type="button"
                  title={`Remove ${entryKey}`}
                  aria-label={`Remove ${entryKey}`}
                  onClick={() => {
                    const next = { ...mapVal };
                    delete next[entryKey];
                    onChange(next);
                  }}
                  className="p-1.5 text-rose-500 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {isPrimitiveMap && (typeof entryVal !== 'object' || entryVal === null) ? (
                <input
                  type="text"
                  value={String(entryVal ?? '')}
                  onChange={(e) =>
                    onChange({
                      ...mapVal,
                      [entryKey]: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              ) : isPrimitiveMap && entryVal && typeof entryVal === 'object' && !Array.isArray(entryVal) ? (
                <FieldRenderer
                  name={entryKey}
                  typeNode={{
                    kind: 'object',
                    fields: Object.entries(entryVal as Record<string, unknown>).map(([k, val]) => ({
                      name: k,
                      required: false,
                      hasDefault: false,
                      typeNode: {
                        kind: Array.isArray(val) ? 'list' : typeof val === 'object' && val !== null ? 'map' : 'primitive',
                        type: typeof val === 'boolean' ? 'bool' : typeof val === 'number' ? 'number' : 'string',
                        elem: { kind: 'primitive', type: 'string' },
                      },
                    })),
                  }}
                  value={entryVal}
                  allValues={allValues}
                  onSchemaChange={onSchemaChange}
                  fieldPath={[...fieldPath, '__elem']}
                  onChange={(newEntryVal) =>
                    onChange({
                      ...mapVal,
                      [entryKey]: newEntryVal,
                    })
                  }
                  depth={depth + 1}
                />
              ) : (
                <FieldRenderer
                  name={entryKey}
                  typeNode={typeNode.elem!}
                  value={entryVal}
                  allValues={allValues}
                  onSchemaChange={onSchemaChange}
                  fieldPath={[...fieldPath, '__elem']}
                  onChange={(newEntryVal) =>
                    onChange({
                      ...mapVal,
                      [entryKey]: newEntryVal,
                    })
                  }
                  depth={depth + 1}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};
