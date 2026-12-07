import { Router } from 'express';
import {
  compileProjectHandler,
  createProjectHandler,
  downloadProjectZipHandler,
  finopsArchitectureHandler,
  getArtifactsHandler,
  getCatalogHandler,
  getCatalogItemHandler,
  getDesignHandler,
  getPatternsHandler,
  getProjectHandler,
  githubCreateRepoHandler,
  githubPreviewHandler,
  githubPublishHandler,
  githubReposHandler,
  listProjectsHandler,
  updateDesignHandler,
  updateProjectHandler,
  validateProjectHandler,
} from '../controllers/v2Controller.js';

const router = Router();

// Catalog & Patterns
router.get('/catalog', getCatalogHandler);
router.get('/catalog/:id', getCatalogItemHandler);
router.get('/patterns', getPatternsHandler);

// Projects & Designs
router.get('/projects', listProjectsHandler);
router.post('/projects', createProjectHandler);
router.get('/projects/:id', getProjectHandler);
router.put('/projects/:id', updateProjectHandler);

router.get('/projects/:id/design', getDesignHandler);
router.put('/projects/:id/design', updateDesignHandler);

// Validation, Compilation, Artifacts, ZIP & FinOps
router.post('/projects/:id/validate', validateProjectHandler);
router.post('/projects/:id/compile', compileProjectHandler);
router.get('/projects/:id/artifacts', getArtifactsHandler);
router.post('/projects/:id/download', downloadProjectZipHandler);
router.post('/projects/:id/finops', finopsArchitectureHandler);

// GitHub Delivery
router.post('/github/repos', githubReposHandler);
router.post('/github/repos/create', githubCreateRepoHandler);
router.post('/projects/:id/github/preview', githubPreviewHandler);
router.post('/projects/:id/github/publish', githubPublishHandler);

export default router;
