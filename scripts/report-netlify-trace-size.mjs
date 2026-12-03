import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const nextDir = path.join(root, '.next', 'server');
const traces = [];

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && entry.name.endsWith('.nft.json')) traces.push(full);
  }
}

await walk(path.join(root, '.next'));
if (traces.length === 0) {
  console.error('No Next.js .nft.json trace files found.');
  process.exit(1);
}

const files = new Map();
for (const trace of traces) {
  let parsed;
  try {
    parsed = JSON.parse(await readFile(trace, 'utf8'));
  } catch {
    continue;
  }
  for (const relative of parsed.files ?? []) {
    const absolute = path.resolve(path.dirname(trace), relative);
    if (files.has(absolute)) continue;
    try {
      const info = await stat(absolute);
      if (info.isFile()) files.set(absolute, info.size);
    } catch {
      // A missing optional trace target should not fail the diagnostic.
    }
  }
}

const packageBytes = new Map();
for (const [file, size] of files) {
  const marker = file.lastIndexOf(`${path.sep}node_modules${path.sep}`);
  if (marker < 0) continue;
  const remainder = file.slice(marker + 14).split(path.sep);
  let name = remainder[0] ?? '(unknown)';
  if (name.startsWith('@') && remainder[1]) name += `/${remainder[1]}`;
  packageBytes.set(name, (packageBytes.get(name) ?? 0) + size);
}

const format = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
const largestFiles = [...files].sort((a, b) => b[1] - a[1]).slice(0, 35);
const largestPackages = [...packageBytes].sort((a, b) => b[1] - a[1]).slice(0, 30);

console.log('\n=== GODAN / NETLIFY OUTPUT-TRACE SIZE AUDIT ===');
console.log(`Trace files: ${traces.length}`);
console.log(`Unique traced files: ${files.size}`);
console.log(`Total traced file size (deduplicated): ${format([...files.values()].reduce((a, b) => a + b, 0))}`);
console.log('\n--- Largest traced packages ---');
for (const [name, size] of largestPackages) console.log(`${format(size).padStart(10)}  ${name}`);
console.log('\n--- Largest individual traced files ---');
for (const [file, size] of largestFiles) console.log(`${format(size).padStart(10)}  ${path.relative(root, file)}`);
console.log('\nThis is a diagnostic of Next.js traced files, not the final compressed Netlify upload size.\n');
