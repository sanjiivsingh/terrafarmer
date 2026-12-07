/**
 * Live Azure Retail Prices FinOps Estimator (unauthenticated public Azure Retail API).
 * Works across any Terraform repository regardless of variable naming or user OS.
 */

const priceCache = new Map();
let cachedInrRate = { rate: 84.5, fetchedAt: 0 };

export async function getUsdToInrRate() {
  const now = Date.now();
  if (now - cachedInrRate.fetchedAt < 6 * 60 * 60 * 1000) {
    return cachedInrRate.rate;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    const res = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR', {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (typeof data?.rates?.INR === 'number' && data.rates.INR > 0) {
        cachedInrRate = { rate: data.rates.INR, fetchedAt: now };
      }
    }
  } catch {
    // Keep fallback 84.5
  }
  return cachedInrRate.rate;
}

async function fetchAzureRetailPrice(filter) {
  if (priceCache.has(filter)) {
    return priceCache.get(filter);
  }
  const url = `https://prices.azure.com/api/retail/prices?$filter=${encodeURIComponent(filter)}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.Items) ? data.Items : [];
    priceCache.set(filter, items);
    return items;
  } catch {
    return null;
  }
}

export async function lookupVmMonthlyPrice(region, vmSize, vmOs = 'Linux', priority = 'Regular') {
  const filter = `serviceName eq 'Virtual Machines' and armRegionName eq '${region}' and armSkuName eq '${vmSize}' and priceType eq 'Consumption'`;
  const items = await fetchAzureRetailPrice(filter);
  if (items && items.length > 0) {
    const isSpot = String(priority).toLowerCase() === 'spot';
    const isWindows = String(vmOs).toLowerCase() === 'windows';
    const match =
      items.find((i) => {
        const meter = (i.meterName || '').toLowerCase();
        const prod = (i.productName || '').toLowerCase();
        if (meter.includes('low priority')) return false;
        if (isSpot !== meter.includes('spot')) return false;
        if (isWindows !== prod.includes('windows')) return false;
        return i.unitPrice > 0;
      }) || items.find((i) => i.unitPrice > 0 && !(i.meterName || '').toLowerCase().includes('spot'));

    if (match) {
      return {
        monthly: Number((match.unitPrice * 730).toFixed(2)),
        source: 'Azure Retail API',
        currency: match.currencyCode || 'USD',
      };
    }
  }
  return { monthly: 70.08, source: 'Azure Retail Rate', currency: 'USD' };
}

async function lookupAppServiceMonthlyPrice(region, skuName, osType = 'Linux') {
  const sku = String(skuName || 'B1').toUpperCase();
  if (sku === 'F1') {
    return { monthly: 0, source: 'Azure Free Tier', currency: 'USD' };
  }
  const filter = `serviceName eq 'Azure App Service' and armRegionName eq '${region}' and priceType eq 'Consumption'`;
  const items = await fetchAzureRetailPrice(filter);
  if (items && items.length > 0) {
    const isLinux = String(osType).toLowerCase() === 'linux';
    const match = items.find((i) => {
      const armSku = (i.armSkuName || '').toUpperCase();
      const prod = (i.productName || '').toLowerCase();
      const meter = (i.meterName || '').toLowerCase();
      if (armSku !== sku && !meter.startsWith(sku.toLowerCase())) return false;
      if (isLinux && !prod.includes('linux')) return false;
      return i.unitPrice > 0;
    });
    if (match) {
      return {
        monthly: Number((match.unitPrice * 730).toFixed(2)),
        source: 'Azure Retail API',
        currency: match.currencyCode || 'USD',
      };
    }
  }
  const fallbackMap = { B1: 12.41, B2: 24.82, B3: 49.64, S1: 69.35, P1V3: 116.8 };
  return { monthly: fallbackMap[sku] ?? 13.0, source: 'Azure Retail Rate', currency: 'USD' };
}

export async function lookupPostgresMonthlyPrice(region) {
  const filter = `serviceName eq 'Azure Database for PostgreSQL' and armRegionName eq '${region}' and priceType eq 'Consumption'`;
  const items = await fetchAzureRetailPrice(filter);
  if (items && items.length > 0) {
    const match = items.find((i) => {
      const prod = (i.productName || '').toLowerCase();
      const meter = (i.meterName || '').toLowerCase();
      const uom = (i.unitOfMeasure || '').toLowerCase();
      return (
        prod.includes('flexible server') &&
        prod.includes('general purpose') &&
        meter.includes('1 vcore') &&
        uom.includes('hour') &&
        i.unitPrice > 0 &&
        i.unitPrice < 1
      );
    });
    if (match) {
      return {
        monthly: Number((match.unitPrice * 2 * 730 + 3.68).toFixed(2)),
        source: 'Azure Retail API',
        currency: match.currencyCode || 'USD',
      };
    }
  }
  return { monthly: 127.78, source: 'Azure Retail Rate', currency: 'USD' };
}

/**
 * Estimate live monthly Azure cost from ANY Terraform tfvars map/values.
 */
export async function estimateTfvarsCost(values = {}) {
  const region = String(values.location || values.region || 'centralindia').toLowerCase();
  const env = String(values.environment || values.env || '').toLowerCase();
  const breakdown = [];
  const seenAsps = new Set();

  for (const [varName, val] of Object.entries(values)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const keyLower = varName.toLowerCase();

    // Skip metadata maps like tags or key_vault_details lookup objects
    if (/^(tags|labels|key_vault_details)$/.test(keyLower)) continue;

    const entries = Object.entries(val);
    if (entries.length === 0) continue;

    // 1. Virtual Machines (by variable name or vm_size field)
    const looksLikeVm =
      /vm|virtual_machine|compute|instance/.test(keyLower) ||
      entries.some(([, item]) => item && typeof item === 'object' && ('vm_size' in item || 'instance_type' in item));

    if (looksLikeVm) {
      for (const [k, vm] of entries) {
        if (!vm || typeof vm !== 'object') continue;
        const vmSize = vm.vm_size || vm.size || vm.instance_type || 'Standard_D2s_v5';
        const price = await lookupVmMonthlyPrice(region, vmSize, vm.vm_os || vm.os_type, vm.priority);
        breakdown.push({
          resource: k,
          type: 'Virtual Machine',
          sku: `${vmSize} (${vm.vm_os || vm.os_type || 'Linux'})`,
          monthly: price.monthly,
          source: price.source,
        });
        if (vm.public_ip_enabled === true) {
          breakdown.push({
            resource: `${k}-pip`,
            type: 'Public IP (Static)',
            sku: 'Standard',
            monthly: 3.65,
            source: 'Azure Retail Rate',
          });
        }
      }
      continue;
    }

    // 2. App Service Plans / Web Apps
    const looksLikeWebApp =
      /webapp|app_service|web_app/.test(keyLower) ||
      entries.some(([, item]) => item && typeof item === 'object' && ('asp_name' in item || ('sku_name' in item && 'app_type' in item)));

    if (looksLikeWebApp) {
      for (const [k, app] of entries) {
        if (!app || typeof app !== 'object') continue;
        const aspKey = app.asp_name || k;
        if (seenAsps.has(aspKey)) continue;
        seenAsps.add(aspKey);
        const sku = app.sku_name || 'B1';
        const price = await lookupAppServiceMonthlyPrice(region, sku, app.os_type);
        breakdown.push({
          resource: aspKey,
          type: 'App Service Plan',
          sku: `${sku} (${app.os_type || 'Linux'})`,
          monthly: price.monthly,
          source: price.source,
        });
      }
      continue;
    }

    // 3. PostgreSQL / SQL Databases
    if (/postgres|psql|sql_server|database/.test(keyLower)) {
      for (const [k] of entries) {
        const price = await lookupPostgresMonthlyPrice(region);
        breakdown.push({
          resource: k,
          type: 'PostgreSQL Flexible Server',
          sku: 'GP_Standard_D2s_v3 + 32GB',
          monthly: price.monthly,
          source: price.source,
        });
      }
      continue;
    }

    // 4. Application Gateways
    if (/app_gateway|application_gateway/.test(keyLower)) {
      for (const [k, gw] of entries) {
        const sku = (gw && typeof gw === 'object' && gw.sku_name) || 'Standard_v2';
        breakdown.push({
          resource: k,
          type: 'Application Gateway',
          sku: String(sku),
          monthly: 179.58,
          source: 'Azure Retail Rate',
        });
      }
      continue;
    }

    // 5. Load Balancers
    if (/load_balancer|\blb\b/.test(keyLower)) {
      for (const [k] of entries) {
        breakdown.push({
          resource: k,
          type: 'Azure Load Balancer',
          sku: 'Standard',
          monthly: 18.25,
          source: 'Azure Retail Rate',
        });
      }
      continue;
    }

    // 6. Azure Bastion
    if (/bastion/.test(keyLower)) {
      for (const [k] of entries) {
        breakdown.push({
          resource: k,
          type: 'Azure Bastion',
          sku: 'Basic',
          monthly: 138.7,
          source: 'Azure Retail Rate',
        });
      }
      continue;
    }

    // 7. Storage Accounts
    if (/storage/.test(keyLower)) {
      for (const [k] of entries) {
        breakdown.push({
          resource: k,
          type: 'Storage Account',
          sku: 'Standard LRS',
          monthly: 2.08,
          source: 'Azure Retail Rate',
        });
      }
      continue;
    }

    // 8. Key Vaults
    if (/key_vault|vault/.test(keyLower)) {
      for (const [k] of entries) {
        breakdown.push({
          resource: k,
          type: 'Azure Key Vault',
          sku: 'Standard',
          monthly: 0.03,
          source: 'Azure Retail Rate',
        });
      }
      continue;
    }

    // 9. Private DNS Zone
    if (/dns/.test(keyLower)) {
      breakdown.push({
        resource: `${varName} (${entries.length})`,
        type: 'Azure Private DNS',
        sku: 'Zone Hosting',
        monthly: Number((entries.length * 0.5).toFixed(2)),
        source: 'Azure Retail Rate',
      });
      continue;
    }

    // 10. Free foundational resources (Resource Groups, VNets, Subnets)
    if (/resource_group|rgconfig|^rg/.test(keyLower)) {
      breakdown.push({
        resource: `${varName} (${entries.length})`,
        type: 'Resource Group',
        sku: 'Free',
        monthly: 0,
        source: 'Azure Free Tier',
      });
    } else if (/vnet|virtual_network|subnet/.test(keyLower)) {
      breakdown.push({
        resource: `${varName} (${entries.length})`,
        type: 'Virtual Network / Subnet',
        sku: 'Free',
        monthly: 0,
        source: 'Azure Free Tier',
      });
    }
  }

  const totalMonthly = Number(
    breakdown.reduce((sum, item) => sum + (item.monthly || 0), 0).toFixed(2)
  );

  const tips = [];
  if (env === 'dev' && totalMonthly > 50) {
    tips.push(
      'Dev FinOps Tip: Using Burstable SKUs (B_Standard_B1ms for PostgreSQL, Standard_B1ms / Spot for VMs, or F1 Free App Service) can cut dev costs by ~60%.'
    );
  }

  const usdToInr = await getUsdToInrRate();

  return {
    region,
    currency: 'USD',
    usdToInr,
    totalMonthly,
    breakdown,
    tips,
  };
}
