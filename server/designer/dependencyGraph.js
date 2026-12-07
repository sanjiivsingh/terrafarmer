import { getCatalogItem } from '../catalog/azure/index.js';

/**
 * Dependency Graph Engine for TerrAPS 2.0.
 * - Validates relationship semantics
 * - Detects missing required parent dependencies
 * - Detects circular dependencies
 * - Produces deterministic topological generation order
 */
export function buildDependencyGraph(ir) {
  const componentsById = new Map((ir.components || []).map((c) => [c.id, c]));
  const adj = new Map();
  const inDegree = new Map();
  const incomingByTarget = new Map();
  const outgoingBySource = new Map();

  for (const comp of ir.components || []) {
    adj.set(comp.id, new Set());
    inDegree.set(comp.id, 0);
    incomingByTarget.set(comp.id, []);
    outgoingBySource.set(comp.id, []);
  }

  const errors = [];
  const warnings = [];

  for (const rel of ir.relationships || []) {
    if (!componentsById.has(rel.source) || !componentsById.has(rel.target)) {
      continue;
    }
    incomingByTarget.get(rel.target).push(rel);
    outgoingBySource.get(rel.source).push(rel);

    // Source is depended on by Target (e.g. RG -> VNet, VNet -> Subnet, Subnet -> VM)
    if (!adj.get(rel.source).has(rel.target)) {
      adj.get(rel.source).add(rel.target);
      inDegree.set(rel.target, inDegree.get(rel.target) + 1);
    }
  }

  // Check required parent dependencies from catalog metadata
  for (const comp of ir.components || []) {
    const catalog = getCatalogItem(comp.catalogId);
    if (!catalog) continue;
    const requiredParents = catalog.dependencyRules?.requiresParent || [];
    if (requiredParents.length === 0) continue;

    const incoming = incomingByTarget.get(comp.id) || [];
    const connectedParentCatalogs = new Set(
      incoming.map((r) => componentsById.get(r.source)?.catalogId).filter(Boolean)
    );

    // Also allow implicit fallback if a matching parent exists in the design
    const allCatalogIds = new Set((ir.components || []).map((c) => c.catalogId));

    for (const reqParent of requiredParents) {
      if (!connectedParentCatalogs.has(reqParent)) {
        if (allCatalogIds.has(reqParent)) {
          warnings.push({
            code: 'IMPLICIT_PARENT_BINDING',
            componentId: comp.id,
            message: `${catalog.displayName} (${comp.name}) is not explicitly connected to a ${reqParent}; TerrAPS will bind it to the default ${reqParent}.`,
          });
        } else {
          errors.push({
            code: 'MISSING_PARENT_COMPONENT',
            componentId: comp.id,
            message: `${catalog.displayName} (${comp.name}) requires a ${reqParent} in the architecture.`,
          });
        }
      }
    }
  }

  // Kahn's topological sort (deterministic tie-breaking by component id)
  const queue = Array.from(inDegree.entries())
    .filter(([, deg]) => deg === 0)
    .map(([id]) => id)
    .sort();

  const topologicalOrder = [];
  while (queue.length > 0) {
    const current = queue.shift();
    topologicalOrder.push(current);
    const neighbors = Array.from(adj.get(current) || []).sort();
    for (const next of neighbors) {
      const nextDeg = inDegree.get(next) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) {
        queue.push(next);
        queue.sort();
      }
    }
  }

  const hasCycle = topologicalOrder.length !== (ir.components || []).length;
  const cycleComponents = hasCycle
    ? (ir.components || [])
        .map((c) => c.id)
        .filter((id) => !topologicalOrder.includes(id))
    : [];

  if (hasCycle) {
    errors.push({
      code: 'CIRCULAR_DEPENDENCY',
      componentIds: cycleComponents,
      message: `Circular dependency detected involving: ${cycleComponents.join(', ')}.`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    topologicalOrder,
    hasCycle,
    cycleComponents,
    incomingByTarget,
    outgoingBySource,
    componentsById,
  };
}
