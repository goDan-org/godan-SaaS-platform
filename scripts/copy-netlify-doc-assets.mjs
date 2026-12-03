import { copyFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const docsRoot = path.join(root, 'docs');
const staticDocsRoot = path.join(root, '.next', 'static', 'docs');
const mediaExtensions = new Set([
  '.gif', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.svg',
  '.mp4', '.webm', '.mp3', '.wav', '.ogg', '.mov', '.pdf',
]);
let copied = 0;

async function copyMedia(sourceDirectory) {
  for (const entry of await readdir(sourceDirectory, { withFileTypes: true })) {
    const source = path.join(sourceDirectory, entry.name);
    if (entry.isDirectory()) {
      await copyMedia(source);
    } else if (entry.isFile() && mediaExtensions.has(path.extname(entry.name).toLowerCase())) {
      const relative = path.relative(docsRoot, source);
      const destination = path.join(staticDocsRoot, relative);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(source, destination);
      copied += 1;
    }
  }
}

await copyMedia(docsRoot);
console.log(`Copied ${copied} documentation media files to .next/static/docs.`);
