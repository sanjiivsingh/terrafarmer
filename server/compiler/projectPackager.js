import JSZip from 'jszip';
import path from 'node:path';

/**
 * Safely package compiled project files into a deterministic ZIP Buffer.
 * Prevents path traversal or absolute paths inside ZIP entries.
 */
export async function packageProjectZip(projectName, filesMap) {
  const safeRoot = String(projectName || 'terraps-project')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'terraps-project';

  const zip = new JSZip();
  const rootFolder = zip.folder(safeRoot);
  const fixedDate = new Date('2026-01-01T00:00:00Z');

  for (const [relPath, content] of Object.entries(filesMap).sort(([a], [b]) => a.localeCompare(b))) {
    const normalized = path.posix.normalize(String(relPath).replace(/\\/g, '/'));
    if (!normalized || normalized.startsWith('..') || path.posix.isAbsolute(normalized)) {
      throw new Error(`Unsafe file path in compiler output: "${relPath}"`);
    }
    rootFolder.file(normalized, String(content ?? ''), { date: fixedDate });
  }

  return zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}
