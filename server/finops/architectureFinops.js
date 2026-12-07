import { getCatalogItem } from '../catalog/azure/index.js';
import { getUsdToInrRate, lookupVmMonthlyPrice, lookupPostgresMonthlyPrice } from '../finops.js';
import { migrateIr } from '../designer/irSchema.js';

/**
 * Estimate monthly Azure infrastructure cost for a TerrAPS 2.0 IR design
 * across all enabled environments.
 */
export async function estimateArchitectureCost(rawDesign) {
  const ir = migrateIr(rawDesign);
  const usdToInr = await getUsdToInrRate().catch(() => 84.5);
  const enabledEnvs = Object.entries(ir.environments || {})
    .filter(([, cfg]) => cfg.enabled !== false)
    .map(([name, cfg]) => ({ name, cfg }));

  const environments = {};
  let totalAllEnvsMonthly = 0;

  for (const { name: envName, cfg } of enabledEnvs) {
    const region = cfg.location || ir.project.defaultLocation || 'centralindia';
    const breakdown = [];

    for (const comp of ir.components || []) {
      const catalog = getCatalogItem(comp.catalogId);
      if (!catalog) continue;
      const overrides = cfg.overrides?.[comp.id] || {};
      const props = { ...(comp.properties || {}), ...overrides };
      const profile = catalog.costProfile || { type: 'free', monthlyUsd: 0 };

      let monthly = 0;
      let sku = '-';

      if (profile.type === 'vm') {
        sku = props[profile.skuField] || 'Standard_B2s';
        const price = await lookupVmMonthlyPrice(props.location || region, sku);
        monthly = price.monthly;
      } else if (profile.type === 'vmss') {
        sku = props[profile.skuField] || 'Standard_B2s';
        const count = Number(props[profile.countField] || 2);
        const price = await lookupVmMonthlyPrice(props.location || region, sku);
        monthly = Number((price.monthly * count).toFixed(2));
        sku = `${sku} x${count}`;
      } else if (profile.type === 'postgresql') {
        sku = props[profile.skuField] || 'B_Standard_B1ms';
        const price = await lookupPostgresMonthlyPrice(props.location || region);
        monthly = price.monthly;
      } else {
        monthly = Number(profile.monthlyUsd || 0);
        sku = props.sku_name || props.sku || props.account_tier || 'Standard';
      }

      breakdown.push({
        componentId: comp.id,
        name: comp.name,
        type: catalog.displayName,
        sku,
        monthly,
      });
    }

    const envMonthly = Number(breakdown.reduce((sum, b) => sum + b.monthly, 0).toFixed(2));
    totalAllEnvsMonthly = Number((totalAllEnvsMonthly + envMonthly).toFixed(2));
    environments[envName] = {
      region,
      totalMonthly: envMonthly,
      breakdown,
    };
  }

  return {
    currency: 'USD',
    usdToInr,
    totalAllEnvsMonthly,
    environments,
    disclaimer: 'Estimated Azure retail rates; actual billing depends on usage, reserved instances, and egress.',
  };
}
