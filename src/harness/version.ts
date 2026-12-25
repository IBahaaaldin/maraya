/** A fingerprint of everything that can change a result. Runs with different ones never mix. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HARNESS = ['browser.ts', 'claude.ts', 'compatible.ts', 'random.ts', 'run.ts', 'tools.ts'];

export function benchmarkVersion(root = '.'): string {
  const sites = join(root, 'src/sites');
  const harness = join(root, 'src/harness');
  const files = [
    ...readdirSync(sites).map((f) => join(sites, f)),
    ...HARNESS.map((f) => join(harness, f)),
  ].sort();
  const hash = createHash('sha256');
  for (const file of files) hash.update(readFileSync(file)).update('\0');
  return hash.digest('hex').slice(0, 12);
}
