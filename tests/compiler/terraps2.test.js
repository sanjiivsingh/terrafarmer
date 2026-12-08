import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';

import { AZURE_CATALOG, getCatalogItem } from '../../server/catalog/azure/index.js';
import { migrateIr, validateIrDesign } from '../../server/designer/irSchema.js';
import { buildDependencyGraph } from '../../server/designer/dependencyGraph.js';
import { resolveModules } from '../../server/designer/moduleResolver.js';
import { compileProject } from '../../server/compiler/projectCompiler.js';
import { packageProjectZip } from '../../server/compiler/projectPackager.js';
import { validateDesignAndProject } from '../../server/validation/validator.js';
import { getPattern, listPatterns } from '../../server/patterns/index.js';
import { serializeTfvars } from '../../server/hclSerializer.js';
import { parseTypeExpr } from '../../server/hclSchema.js';

describe('TerrAPS 2.0 Azure Catalog', () => {
  it('contains generation-ready Azure components with valid contracts', () => {
    assert.ok(AZURE_CATALOG.length >= 12);
    for (const item of AZURE_CATALOG) {
      assert.equal(item.provider, 'azurerm');
      assert.equal(item.generationReady, true);
      assert.ok(item.id.startsWith('azure.'));
      assert.ok(item.moduleId);
      assert.ok(item.inputSchema);
      assert.ok(item.outputSchema);
    }
    assert.ok(getCatalogItem('azure.resource-group'));
    assert.ok(getCatalogItem('azure.virtual-network'));
  });
});

describe('TerrAPS 2.0 IR & Dependency Graph', () => {
  it('detects missing required parent and circular dependencies', () => {
    const missingParentIr = migrateIr({
      project: { name: 'missing-parent' },
      components: [
        { id: 'vnet-1', catalogId: 'azure.virtual-network', name: 'main', properties: { name: 'vnet-1', address_space: ['10.0.0.0/16'] } },
      ],
      relationships: [],
    });
    const graphMissing = buildDependencyGraph(missingParentIr);
    assert.equal(graphMissing.valid, false);
    assert.ok(graphMissing.errors.some((e) => e.code === 'MISSING_PARENT_COMPONENT'));

    const cyclicIr = migrateIr({
      project: { name: 'cycle-test' },
      components: [
        { id: 'rg-1', catalogId: 'azure.resource-group', name: 'rg1', properties: { name: 'rg-1', location: 'centralindia' } },
        { id: 'vnet-1', catalogId: 'azure.virtual-network', name: 'v1', properties: { name: 'vnet-1', address_space: ['10.0.0.0/16'] } },
      ],
      relationships: [
        { id: 'r1', source: 'rg-1', target: 'vnet-1', type: 'containment' },
        { id: 'r2', source: 'vnet-1', target: 'rg-1', type: 'depends_on' },
      ],
    });
    const graphCycle = buildDependencyGraph(cyclicIr);
    assert.equal(graphCycle.hasCycle, true);
    assert.equal(graphCycle.valid, false);
    assert.ok(graphCycle.errors.some((e) => e.code === 'CIRCULAR_DEPENDENCY'));
  });

  it('validates CIDR rules in IR', () => {
    const badCidrIr = migrateIr({
      project: { name: 'bad-cidr' },
      components: [
        { id: 'rg-1', catalogId: 'azure.resource-group', name: 'rg1', properties: { name: 'rg-1', location: 'centralindia' } },
        { id: 'vnet-1', catalogId: 'azure.virtual-network', name: 'v1', properties: { name: 'vnet-1', address_space: ['not-a-cidr'] } },
      ],
      relationships: [{ id: 'r1', source: 'rg-1', target: 'vnet-1', type: 'containment' }],
    });
    const res = validateIrDesign(badCidrIr);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => e.code === 'INVALID_CIDR'));
  });
});

describe('TerrAPS 2.0 Compiler, Patterns & ZIP Packager', () => {
  it('compiles Three-Tier Architecture deterministically across dev, staging, prod', async () => {
    const pattern = getPattern('three-tier');
    assert.ok(pattern);
    assert.ok(listPatterns().length >= 5);

    const design = {
      project: {
        name: 'three-tier-platform',
        defaultLocation: 'centralindia',
        backendStrategy: 'azurerm',
      },
      components: pattern.components,
      relationships: pattern.relationships,
    };

    const run1 = await compileProject({ design });
    const run2 = await compileProject({ design });

    assert.equal(run1.success, true);
    assert.deepEqual(run1.files, run2.files, 'Compiler output must be deterministic');

    // Verify expected structure
    assert.ok(run1.files['README.md']);
    assert.ok(run1.files['.gitignore']);
    assert.ok(run1.files['docs/architecture.md']);
    assert.ok(run1.files['docs/deployment.md']);
    assert.ok(run1.files['modules/resource-group/main.tf']);
    assert.ok(run1.files['modules/networking/main.tf']);
    assert.ok(run1.files['modules/postgresql/main.tf']);

    for (const env of ['dev', 'staging', 'prod']) {
      assert.ok(run1.files[`environments/${env}/main.tf`]);
      assert.ok(run1.files[`environments/${env}/variables.tf`]);
      assert.ok(run1.files[`environments/${env}/terraform.tfvars.example`]);
      assert.ok(run1.files[`environments/${env}/outputs.tf`]);
      assert.ok(run1.files[`environments/${env}/providers.tf`]);
      assert.ok(run1.files[`environments/${env}/backend.tf`]);
      assert.ok(run1.files[`environments/${env}/backend.tf`].includes(`key                  = "${env}.terraform.tfstate"`));
      assert.ok(!run1.files[`environments/${env}/backend.tf`].includes('access_key'));
    }

    // Validate HCL parsing & isolated checks
    const validation = await validateDesignAndProject(design, { runTerraformInit: false });
    assert.equal(validation.valid, true);
    assert.equal(validation.levels.hclParse.passed, true);
    assert.ok(validation.levels.hclParse.checkedFiles > 10);

    // Verify ZIP packaging
    const zipBuffer = await packageProjectZip('three-tier-platform', run1.files);
    const loadedZip = await JSZip.loadAsync(zipBuffer);
    assert.ok(loadedZip.file('three-tier-platform/README.md'));
    assert.ok(loadedZip.file('three-tier-platform/environments/dev/main.tf'));
  });

  it('orchestrates single or multiple Resource Groups via for_each and supports flat-root layout', async () => {
    const design = {
      project: {
        name: 'rg-only',
        defaultLocation: 'centralindia',
        folderStructure: 'flat-root',
      },
      components: [
        {
          id: 'rg-1',
          catalogId: 'azure.resource-group',
          name: 'platform',
          properties: { name: 'rg-platform', location: 'centralindia', instances: 3 },
        },
      ],
      relationships: [],
    };
    const res = await compileProject({ design });
    assert.equal(res.success, true);
    assert.ok(res.files['main.tf'].includes('source = "./modules/resource-group"'));
    assert.ok(res.files['modules/resource-group/main.tf'].includes('for_each = var.configs'));
    assert.ok(res.files['terraform.tfvars'].includes('platform_1'));
    assert.ok(res.files['terraform.tfvars'].includes('platform_2'));
    assert.ok(res.files['terraform.tfvars'].includes('platform_3'));
  });

  it('resolves resource_group_key accurately even when RG instances > 1', async () => {
    const design = {
      project: { name: 'rg-vnet-link', defaultLocation: 'centralindia', folderStructure: 'flat-root' },
      components: [
        { id: 'rg-1', catalogId: 'azure.resource-group', name: 'rg_core', properties: { name: 'rg-core', location: 'centralindia', instances: 2 } },
        { id: 'vnet-1', catalogId: 'azure.virtual-network', name: 'vnet_core', properties: { name: 'vnet-core', address_space: ['10.0.0.0/16'] } },
      ],
      relationships: [{ id: 'r1', source: 'rg-1', target: 'vnet-1', type: 'containment' }],
    };
    const res = await compileProject({ design });
    assert.equal(res.success, true);
    assert.ok(res.files['terraform.tfvars'].includes('rg_core_1'));
    assert.ok(res.files['terraform.tfvars'].includes('resource_group_key = "rg_core_1"'));
  });

  it('generates supporting VM & PostgreSQL bundle resources (Public IP, Extension, Private DNS, Firewall)', async () => {
    const design = {
      project: { name: 'bundles-test', defaultLocation: 'centralindia', folderStructure: 'flat-root' },
      components: [
        { id: 'rg-1', catalogId: 'azure.resource-group', name: 'rg', properties: { name: 'rg-b', location: 'centralindia' } },
        { id: 'vnet-1', catalogId: 'azure.virtual-network', name: 'vnet', properties: { name: 'vnet-b', address_space: ['10.0.0.0/16'] } },
        { id: 'snet-1', catalogId: 'azure.subnet', name: 'snet', properties: { name: 'snet-b', address_prefixes: ['10.0.1.0/24'] } },
        {
          id: 'vm-1',
          catalogId: 'azure.linux-vm',
          name: 'vm1',
          properties: { name: 'vm-b', attach_public_ip: true, install_vm_extension: true },
        },
        {
          id: 'pg-1',
          catalogId: 'azure.postgresql-flexible',
          name: 'pg1',
          properties: { name: 'pg-b', public_network_access_enabled: false, create_private_dns_zone: true },
        },
      ],
      relationships: [
        { id: 'r1', source: 'rg-1', target: 'vnet-1', type: 'containment' },
        { id: 'r2', source: 'vnet-1', target: 'snet-1', type: 'containment' },
        { id: 'r3', source: 'snet-1', target: 'vm-1', type: 'network' },
      ],
    };
    const res = await compileProject({ design });
    assert.equal(res.success, true);
    assert.ok(res.files['modules/virtual-machine/main.tf'].includes('azurerm_public_ip'));
    assert.ok(res.files['modules/virtual-machine/main.tf'].includes('azurerm_virtual_machine_extension'));
    assert.ok(res.files['modules/postgresql/main.tf'].includes('azurerm_private_dns_zone'));
    assert.ok(res.files['modules/postgresql/main.tf'].includes('azurerm_postgresql_flexible_server_firewall_rule'));
    assert.ok(res.files['main.tf'].includes('vnet_ids'));
  });

  it('rejects path traversal in ZIP packager', async () => {
    await assert.rejects(
      () => packageProjectZip('bad', { '../../etc/passwd': 'nope' }),
      /Unsafe file path/
    );
  });
});

describe('TerrAPS 1.x Regression Checks', () => {
  it('preserves tfvars serialization and type expression parsing', () => {
    const parsedType = parseTypeExpr('map(object({ name = string, enabled = bool }))');
    assert.equal(parsedType.kind, 'map');
    assert.equal(parsedType.elem.kind, 'object');

    const hcl = serializeTfvars([
      { name: 'location', typeNode: { kind: 'primitive', type: 'string' } },
      { name: 'tags', typeNode: { kind: 'map', elem: { kind: 'primitive', type: 'string' } } },
    ], {
      location: 'centralindia',
      tags: { owner: 'platform' },
      custom_unknown_var: 'preserved-value',
    });

    assert.ok(hcl.includes('location = "centralindia"'));
    assert.ok(hcl.includes('custom_unknown_var = "preserved-value"'));
  });
});
