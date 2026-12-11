import fs from 'node:fs';

/**
 * Close the SQLite store (if open) and remove a temp data dir.
 * Windows keeps file locks on the database/WAL files, so a single
 * rmSync can fail with EPERM; retry with a short backoff.
 *
 * The store module is imported lazily: a static import would load it
 * before the test sets PEACEAI_DATA_DIR, pinning the wrong data dir.
 */
export async function cleanupTempDir(tempDir) {
  try {
    const { closeStore } = await import('../../src/lib/store.js');
    closeStore();
  } catch {
    // store may not have been opened
  }
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 4) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }
}
