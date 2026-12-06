/**
 * Live Azure Retail Prices FinOps Estimator (unauthenticated public Azure Retail API).
 * https://prices.azure.com/api/retail/prices
 */

const priceCache = new Map();
let cachedInrRate = { rate: 84.5, fetchedAt: 0 };

async function getUsdToInrRate() {
  const now = Date.now();
  if (now - cachedInrRate.fetchedAt < 6 * 60 * 60 * 1000) {
    return cachedInrRate.rate;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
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
    const timer = setTimeout(() => controller.abort(), 5000);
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

async function lookupVmMonthlyPrice(region, vmSize, vmOs = 'Linux', priority = 'Regular') {
  const filter = `serviceName eq 'Virtual Machines' and armRegionName eq '${region}' and armSkuName eq '${vmSize}' and priceType eq 'Consumption'`;
  const items = await fetchAzureRetailPrice(filter);
  if (items && items.length > 0) {
    const isSpot = String(priority).toLowerCase() === 'spot';
    const isWindows = String(vmOs).toLowerCase() === 'windows';
    const match = items.find((i) => {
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
  return { monthly: 70.08, source: 'Fallback Estimate', currency: 'USD' };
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
  return { monthly: fallbackMap[sku] ?? 13.0, source: 'Fallback Estimate', currency: 'USD' };
}

async function lookupPostgresMonthlyPrice(region) {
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
      // GP_Standard_D2s_v3 = 2 vCores + 32GB P4 storage (~$3.68)
      return {
        monthly: Number((match.unitPrice * 2 * 730 + 3.68).toFixed(2)),
        source: 'Azure Retail API',
        currency: match.currencyCode || 'USD',
      };
    }
  }
  return { monthly: 127.78, source: 'Fallback Estimate', currency: 'USD' };
}

/**
 * Estimate live monthly Azure cost from current tfvars values.
 */
export async function estimateTfvarsCost(values = {}) {
  const region = String(values.location || values.region || 'centralindia').toLowerCase();
  const env = String(values.environment || values.env || '').toLowerCase();
  const breakdown = [];

  // 1. Virtual Machines
  const vmMap = values.virtual_machines_config || values.virtual_machines;
  if (vmMap && typeof vmMap === 'object' && !Array.isArray(vmMap)) {
    for (const [key, vm] of Object.entries(vmMap)) {
      if (!vm || typeof vm !== 'object') continue;
      const vmSize = vm.vm_size || 'Standard_D2s_v5';
      const price = await lookupVmMonthlyPrice(region, vmSize, vm.vm_os, vm.priority);
      breakdown.push({
        resource: key,
        type: 'Virtual Machine',
        sku: `${vmSize} (${vm.vm_os || 'Linux'})`,
        monthly: price.monthly,
        source: price.source,
      });
      if (vm.public_ip_enabled === true) {
        breakdown.push({
          resource: `${key}-pip`,
          type: 'Public IP (Static)',
          sku: 'Standard',
          monthly: 3.65,
          source: 'Azure Retail Rate',
        });
      }
    }
  }

  // 2. App Service Plans / Web Apps (deduplicated by asp_name)
  const webappMap = values.webapp_config || values.webapps;
  if (webappMap && typeof webappMap === 'object' && !Array.isArray(webappMap)) {
    const seenAsps = new Set();
    for (const [key, app] of Object.entries(webappMap)) {
      if (!app || typeof app !== 'object') continue;
      const aspKey = app.asp_name || key;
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
  }

  // 3. PostgreSQL Flexible Server
  const psqlMap = values.postgresql_flexible_server;
  if (psqlMap && typeof psqlMap === 'object' && !Array.isArray(psqlMap)) {
    for (const [key] of Object.entries(psqlMap)) {
      const price = await lookupPostgresMonthlyPrice(region);
      breakdown.push({
        resource: key,
        type: 'PostgreSQL Flexible Server',
        sku: 'GP_Standard_D2s_v3 + 32GB',
        monthly: price.monthly,
        source: price.source,
      });
    }
  }

  // 4. Private DNS Zone
  const dnsMap = values.private_dns_zone;
  if (dnsMap && typeof dnsMap === 'object' && !Array.isArray(dnsMap)) {
    const count = Object.keys(dnsMap).length;
    if (count > 0) {
      breakdown.push({
        resource: `private_dns_zone (${count})`,
        type: 'Azure Private DNS',
        sku: 'Zone Hosting',
        monthly: Number((count * 0.5).toFixed(2)),
        source: 'Azure Retail Rate',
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
