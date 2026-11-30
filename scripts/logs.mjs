import { existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

export const logsDirectory = 'logs';

export function collectProjectLogs() {
  mkdirSync(logsDirectory, { recursive: true });
  const moved = [];

  for (const entry of readdirSync('.', { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.log')) continue;

    const name = entry.name.replace(/^\./, '');
    let destination = join(logsDirectory, name);
    let suffix = 1;

    // Preserve earlier runs when collecting another log with the same name.
    while (existsSync(destination)) {
      destination = join(logsDirectory, `${basename(name, extname(name))}-${suffix}.log`);
      suffix += 1;
    }

    renameSync(entry.name, destination);
    moved.push(destination);
  }

  return moved;
}
