import { getCatalogItem } from '../catalog/azure/index.js';
import { sanitizeTfIdentifier } from './irSchema.js';

/**
 * Resolve IR components and Dependency Graph edges into reusable Terraform module instances.
 * Uses catalog contracts and component IDs (never fragile display-name matching).
 */
export function resolveModules(ir, graph) {
  const moduleInstances = [];
  const moduleKeyByComponentId = new Map();

  // Assign stable Terraform module block names
  for (const compId of graph.topologicalOrder) {
    const comp = graph.componentsById.get(compId);
    if (!comp) continue;
    const base = sanitizeTfIdentifier(comp.name, comp.id);
    const shortType = sanitizeTfIdentifier(comp.catalogId.replace(/^azure\./, ''), 'mod');
    const moduleKey = `${shortType}_${base}`;
    moduleKeyByComponentId.set(comp.id, moduleKey);
  }

  const findFirstByCatalog = (catalogId) =>
    (ir.components || []).find((c) => c.catalogId === catalogId) || null;

  for (const compId of graph.topologicalOrder) {
    const comp = graph.componentsById.get(compId);
    const catalog = comp ? getCatalogItem(comp.catalogId) : null;
    if (!comp || !catalog) continue;

    const moduleKey = moduleKeyByComponentId.get(comp.id);
    const incoming = graph.incomingByTarget.get(comp.id) || [];
    const outgoing = graph.outgoingBySource.get(comp.id) || [];

    const findConnected = (catalogIds, relTypes = null) => {
      for (const rel of incoming) {
        const src = graph.componentsById.get(rel.source);
        if (src && catalogIds.includes(src.catalogId) && (!relTypes || relTypes.includes(rel.type))) {
          return src;
        }
      }
      for (const rel of outgoing) {
        const tgt = graph.componentsById.get(rel.target);
        if (tgt && catalogIds.includes(tgt.catalogId) && (!relTypes || relTypes.includes(rel.type))) {
          return tgt;
        }
      }
      return null;
    };

    const rgComp = findConnected(['azure.resource-group']) || findFirstByCatalog('azure.resource-group');
    const vnetComp = findConnected(['azure.virtual-network']) || findFirstByCatalog('azure.virtual-network');
    const subnetComp = findConnected(['azure.subnet']) || findFirstByCatalog('azure.subnet');
    const nsgComp = findConnected(['azure.network-security-group']);

    const refs = {};
    const explicitDependsOn = [];

    if (comp.catalogId !== 'azure.resource-group' && rgComp) {
      const rgMod = moduleKeyByComponentId.get(rgComp.id);
      if (rgMod) {
        refs.resource_group_name = `module.${rgMod}.name`;
        refs.location = `module.${rgMod}.location`;
      }
    }

    if (comp.catalogId === 'azure.subnet' && vnetComp) {
      const vnetMod = moduleKeyByComponentId.get(vnetComp.id);
      if (vnetMod) {
        refs.virtual_network_name = `module.${vnetMod}.name`;
      }
      if (nsgComp) {
        const nsgMod = moduleKeyByComponentId.get(nsgComp.id);
        if (nsgMod) refs.network_security_group_id = `module.${nsgMod}.id`;
      }
    }

    if ((comp.catalogId === 'azure.linux-vm' || comp.catalogId === 'azure.vm-scale-set') && subnetComp) {
      const subnetMod = moduleKeyByComponentId.get(subnetComp.id);
      if (subnetMod) {
        refs.subnet_id = `module.${subnetMod}.id`;
      }
    }

    if (comp.catalogId === 'azure.private-endpoint') {
      if (subnetComp) {
        const subnetMod = moduleKeyByComponentId.get(subnetComp.id);
        if (subnetMod) refs.subnet_id = `module.${subnetMod}.id`;
      }
      const targetPaaS = findConnected([
        'azure.key-vault',
        'azure.storage-account',
        'azure.postgresql-flexible',
        'azure.sql-database',
      ]);
      if (targetPaaS) {
        const targetMod = moduleKeyByComponentId.get(targetPaaS.id);
        if (targetMod) refs.private_connection_resource_id = `module.${targetMod}.id`;
      }
    }

    // Explicit depends_on ONLY when relationship type is explicitly `depends_on`
    for (const rel of incoming) {
      if (rel.type === 'depends_on') {
        const srcMod = moduleKeyByComponentId.get(rel.source);
        if (srcMod) explicitDependsOn.push(`module.${srcMod}`);
      }
    }

    moduleInstances.push({
      componentId: comp.id,
      catalogId: comp.catalogId,
      moduleId: comp.moduleOverride || catalog.moduleId,
      moduleKey,
      name: comp.name,
      properties: comp.properties || {},
      refs,
      explicitDependsOn,
      outputs: catalog.outputSchema || {},
    });
  }

  return {
    moduleInstances,
    usedModuleIds: Array.from(new Set(moduleInstances.map((m) => m.moduleId))).sort(),
    moduleKeyByComponentId,
  };
}
