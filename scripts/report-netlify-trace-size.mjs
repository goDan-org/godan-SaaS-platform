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

await walk(nextDir);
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
console.log(`Next.js server trace files: ${traces.length}`);
console.log(`Unique traced files: ${files.size}`);
console.log(`Total Next.js server trace size (diagnostic only): ${format([...files.values()].reduce((a, b) => a + b, 0))}`);
console.log('\n--- Largest traced packages ---');
for (const [name, size] of largestPackages) console.log(`${format(size).padStart(10)}  ${name}`);
console.log('\n--- Largest individual traced files ---');
for (const [file, size] of largestFiles) console.log(`${format(size).padStart(10)}  ${path.relative(root, file)}`);
console.log('\nThese server traces exclude .next/standalone and are diagnostics only, not the final Netlify function size.\n');

// Per-entrypoint view: the global total above is intentionally not a function
// size estimate. This section identifies which Next.js route traces pull in
// the largest dependency sets, so Netlify function-splitting work can target
// actual import graphs instead of removing packages speculatively.
const routeReports = [];
for (const trace of traces) {
  let parsed;
  try {
    parsed = JSON.parse(await readFile(trace, 'utf8'));
  } catch {
    continue;
  }

  const routeFiles = new Map();
  for (const relative of parsed.files ?? []) {
    const absolute = path.resolve(path.dirname(trace), relative);
    try {
      const info = await stat(absolute);
      if (info.isFile()) routeFiles.set(absolute, info.size);
    } catch {
      // Ignore optional files missing from the build output.
    }
  }

  const routePackages = new Map();
  for (const [file, size] of routeFiles) {
    const marker = file.lastIndexOf(`${path.sep}node_modules${path.sep}`);
    if (marker < 0) continue;
    const remainder = file.slice(marker + 14).split(path.sep);
    let name = remainder[0] ?? '(unknown)';
    if (name.startsWith('@') && remainder[1]) name += `/${remainder[1]}`;
    routePackages.set(name, (routePackages.get(name) ?? 0) + size);
  }

  routeReports.push({
    trace: path.relative(root, trace),
    bytes: [...routeFiles.values()].reduce((sum, size) => sum + size, 0),
    files: routeFiles.size,
    packages: [...routePackages].sort((a, b) => b[1] - a[1]).slice(0, 8),
  });
}

routeReports.sort((a, b) => b.bytes - a.bytes);
console.log('\n--- Largest individual Next.js server route traces (not Netlify function sizes) ---');
for (const route of routeReports.slice(0, 30)) {
  console.log(`\n${format(route.bytes).padStart(10)}  ${route.trace} (${route.files} files)`);
  for (const [name, size] of route.packages) {
    console.log(`  ${format(size).padStart(9)}  ${name}`);
  }
}

