import { constants } from 'node:fs';
import { copyFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

// Next's static router requests dotted segment names. On Windows, Next 16.5 can
// export the same payload split across directories at native path separators.
if (process.platform === 'win32') {
  const output = fileURLToPath(new URL('../dist/', import.meta.url));
  const entries = await readdir(output, { withFileTypes: true, recursive: true });

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.txt')) continue;
    const source = path.join(entry.parentPath, entry.name);
    const parts = path.relative(output, source).split(path.sep);
    const segment = parts.findIndex((part) => part.startsWith('__next.'));
    if (segment < 0 || segment === parts.length - 1) continue;

    const filename = parts.slice(segment).join('.');
    const destination = path.join(output, ...parts.slice(0, segment), filename);
    try {
      await copyFile(source, destination, constants.COPYFILE_EXCL);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      // Re-running is safe. A different payload at the same URL must fail the build.
      const [existing, expected] = await Promise.all([readFile(destination), readFile(source)]);
      if (!existing.equals(expected)) throw new Error(`Conflicting route payload for ${filename}`, { cause: error });
    }
  }
}
