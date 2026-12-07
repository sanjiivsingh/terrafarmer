import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { listPatterns } from '../../server/patterns/index.js';
import { compileProject } from '../../server/compiler/projectCompiler.js';
import { validateDesignAndProject } from '../../server/validation/validator.js';

describe('TerrAPS 2.0 Architecture Patterns Integration', () => {
  for (const pattern of listPatterns()) {
    it(`compiles and validates pattern "${pattern.name}" (${pattern.id})`, async () => {
      const design = {
        project: {
          name: `test-${pattern.id}`,
          defaultLocation: 'centralindia',
          backendStrategy: 'azurerm',
        },
        components: pattern.components,
        relationships: pattern.relationships,
      };

      const compiled = await compileProject({ design });
      assert.equal(compiled.success, true, `Pattern ${pattern.id} should compile`);
      assert.ok(compiled.fileList.length >= 15);

      const validation = await validateDesignAndProject(design, { runTerraformInit: false });
      assert.equal(validation.valid, true, `Pattern ${pattern.id} should pass validation`);
      assert.equal(validation.levels.hclParse.passed, true);
    });
  }
});
