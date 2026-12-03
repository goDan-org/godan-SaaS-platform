import { open, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.cwd();
const functionName = '___netlify-server-handler.zip';
const defaultLimit = 250_000_000;

function parseArguments(args) {
  let artifact;
  let limit = defaultLimit;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--artifact') {
      artifact = args[++index];
      if (!artifact) throw new Error('--artifact requires a path');
    } else if (args[index] === '--limit-bytes') {
      const value = Number(args[++index]);
      if (!Number.isSafeInteger(value) || value <= 0) {
        throw new Error('--limit-bytes requires a positive integer');
      }
      limit = value;
    } else {
      throw new Error(`Unknown argument: ${args[index]}`);
    }
  }
  return { artifact, limit };
}

async function findArtifact() {
  const candidates = [root];
  const packagesRoot = path.join(root, 'packages');
  for (const entry of await readdir(packagesRoot, { withFileTypes: true })) {
    if (entry.isDirectory()) candidates.push(path.join(packagesRoot, entry.name));
  }

  const artifacts = [];
  for (const candidate of candidates) {
    const artifact = path.join(candidate, '.netlify', 'functions', functionName);
    try {
      if ((await stat(artifact)).isFile()) artifacts.push(artifact);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  if (artifacts.length !== 1) {
    throw new Error(
      artifacts.length === 0
        ? `Could not find ${functionName} in the Netlify build output.`
        : `Found multiple ${functionName} artifacts: ${artifacts.join(', ')}`,
    );
  }
  return artifacts[0];
}

async function readExactly(handle, buffer, position) {
  let offset = 0;
  while (offset < buffer.length) {
    const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, position + offset);
    if (bytesRead === 0) throw new Error('Unexpected end of Netlify function ZIP archive.');
    offset += bytesRead;
  }
}

export async function inspectZip(artifact) {
  const handle = await open(artifact, 'r');
  try {
    const { size } = await handle.stat();
    const tailSize = Math.min(size, 22 + 0xffff);
    const tail = Buffer.alloc(tailSize);
    await readExactly(handle, tail, size - tailSize);
    const eocdOffset = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocdOffset < 0 || eocdOffset + 22 > tail.length) {
      throw new Error(`Invalid ZIP archive: ${artifact}`);
    }

    const entryCount = tail.readUInt16LE(eocdOffset + 10);
    const directorySize = tail.readUInt32LE(eocdOffset + 12);
    const directoryOffset = tail.readUInt32LE(eocdOffset + 16);
    if (entryCount === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
      throw new Error('ZIP64 Netlify function archives are not supported by the size checker.');
    }

    const directory = Buffer.alloc(directorySize);
    await readExactly(handle, directory, directoryOffset);
    const packages = new Map();
    const largestFiles = [];
    const environmentFiles = [];
    let totalBytes = 0;
    let offset = 0;

    for (let index = 0; index < entryCount; index += 1) {
      if (directory.readUInt32LE(offset) !== 0x02014b50) {
        throw new Error('Invalid ZIP central directory in Netlify function archive.');
      }
      const uncompressedBytes = directory.readUInt32LE(offset + 24);
      const filenameLength = directory.readUInt16LE(offset + 28);
      const extraLength = directory.readUInt16LE(offset + 30);
      const commentLength = directory.readUInt16LE(offset + 32);
      if (uncompressedBytes === 0xffffffff) {
        throw new Error('ZIP64 Netlify function entries are not supported by the size checker.');
      }
      const filename = directory
        .subarray(offset + 46, offset + 46 + filenameLength)
        .toString('utf8');
      offset += 46 + filenameLength + extraLength + commentLength;
      if (filename.endsWith('/')) continue;

      totalBytes += uncompressedBytes;
      if (filename.split('/').some((part) => /^\.env(?:\.|$)/i.test(part))) {
        environmentFiles.push(filename);
      }
      const parts = filename.split('/');
      const group = parts[0] === 'node_modules'
        ? `node_modules/${parts[1]?.startsWith('@') ? `${parts[1]}/${parts[2]}` : parts[1]}`
        : parts[0];
      packages.set(group, (packages.get(group) ?? 0) + uncompressedBytes);
      largestFiles.push({ filename, bytes: uncompressedBytes });
    }

    return {
      totalBytes,
      packages: [...packages].sort((a, b) => b[1] - a[1]).slice(0, 15),
      largestFiles: largestFiles.sort((a, b) => b.bytes - a.bytes).slice(0, 15),
      environmentFiles,
    };
  } finally {
    await handle.close();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { artifact: requestedArtifact, limit } = parseArguments(process.argv.slice(2));
  const artifact = requestedArtifact
    ? path.resolve(root, requestedArtifact)
    : await findArtifact();
  const { totalBytes, packages, largestFiles, environmentFiles } = await inspectZip(artifact);
  const archiveBytes = (await stat(artifact)).size;
  const format = (bytes) => `${(bytes / 1_000_000).toFixed(1)} MB`;

  console.log(`Netlify function artifact: ${path.relative(root, artifact)}`);
  console.log(`ZIP archive size: ${archiveBytes.toLocaleString()} bytes (${format(archiveBytes)})`);
  console.log(`Uncompressed function size: ${totalBytes.toLocaleString()} bytes (${format(totalBytes)})`);
  console.log(`Netlify function limit (ZIP and expanded): ${limit.toLocaleString()} bytes (${format(limit)})`);

  if (archiveBytes > limit || totalBytes > limit || environmentFiles.length > 0) {
    if (environmentFiles.length > 0) {
      console.error('\nEnvironment files must not be included in the function archive:');
      for (const filename of environmentFiles) console.error(`  ${filename}`);
    }
    if (archiveBytes > limit || totalBytes > limit) {
      console.error('\nLargest package/path contributors:');
      for (const [name, bytes] of packages) console.error(`${format(bytes).padStart(10)}  ${name}`);
      console.error('\nLargest files:');
      for (const file of largestFiles) {
        console.error(`${format(file.bytes).padStart(10)}  ${file.filename}`);
      }
    }
    process.exitCode = 1;
  } else {
    console.log('Netlify function size check passed; no environment files found.');
  }
}
