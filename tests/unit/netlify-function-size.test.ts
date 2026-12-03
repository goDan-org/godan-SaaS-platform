import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { deflateRawSync } from 'node:zlib'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { inspectZip } from '../../scripts/check-netlify-function-size.mjs'
import { onPostBuild } from '../../scripts/netlify-function-sanitizer.mjs'

const script = path.resolve('scripts/check-netlify-function-size.mjs')
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1)
  }
  return crc >>> 0
})

let fixtureDirectory: string

function crc32(bytes: Buffer) {
  let crc = 0xffffffff
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function zipFile(filename: string, contents: Buffer) {
  const name = Buffer.from(filename)
  const compressed = deflateRawSync(contents)
  const checksum = crc32(contents)
  const localHeader = Buffer.alloc(30)
  localHeader.writeUInt32LE(0x04034b50, 0)
  localHeader.writeUInt16LE(20, 4)
  localHeader.writeUInt16LE(8, 8)
  localHeader.writeUInt32LE(checksum, 14)
  localHeader.writeUInt32LE(compressed.length, 18)
  localHeader.writeUInt32LE(contents.length, 22)
  localHeader.writeUInt16LE(name.length, 26)

  const centralHeader = Buffer.alloc(46)
  centralHeader.writeUInt32LE(0x02014b50, 0)
  centralHeader.writeUInt16LE(20, 4)
  centralHeader.writeUInt16LE(20, 6)
  centralHeader.writeUInt16LE(8, 10)
  centralHeader.writeUInt32LE(checksum, 16)
  centralHeader.writeUInt32LE(compressed.length, 20)
  centralHeader.writeUInt32LE(contents.length, 24)
  centralHeader.writeUInt16LE(name.length, 28)

  const localRecord = Buffer.concat([localHeader, name, compressed])
  const centralDirectory = Buffer.concat([centralHeader, name])
  const endRecord = Buffer.alloc(22)
  endRecord.writeUInt32LE(0x06054b50, 0)
  endRecord.writeUInt16LE(1, 8)
  endRecord.writeUInt16LE(1, 10)
  endRecord.writeUInt32LE(centralDirectory.length, 12)
  endRecord.writeUInt32LE(localRecord.length, 16)
  return Buffer.concat([localRecord, centralDirectory, endRecord])
}

function checkArtifact(artifact: string, limitBytes: number) {
  return spawnSync(process.execPath, [
    script,
    '--artifact',
    artifact,
    '--limit-bytes',
    String(limitBytes),
  ], { encoding: 'utf8' })
}

beforeEach(async () => {
  fixtureDirectory = await mkdtemp(path.join(tmpdir(), 'netlify-function-size-'))
})

afterEach(async () => {
  await rm(fixtureDirectory, { recursive: true, force: true })
})

describe('Netlify function size checker', () => {
  it('passes when both the ZIP and its expanded contents fit', async () => {
    const artifact = path.join(fixtureDirectory, 'handler.zip')
    await writeFile(artifact, zipFile('index.mjs', Buffer.from('ok')))

    const result = checkArtifact(artifact, 1_000)

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('ZIP archive size:')
    expect(result.stdout).toContain('Uncompressed function size:')
  })

  it('rejects expanded contents over the limit even when the ZIP is small', async () => {
    const artifact = path.join(fixtureDirectory, 'handler.zip')
    await writeFile(artifact, zipFile('docs/large.md', Buffer.alloc(10_000, 65)))

    const result = checkArtifact(artifact, 1_000)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('docs/large.md')
    expect(result.stderr).toContain('Largest package/path contributors')
  })

  it('rejects an oversized ZIP archive even if its contents fit', async () => {
    const artifact = path.join(fixtureDirectory, 'handler.zip')
    await writeFile(artifact, zipFile('index.mjs', Buffer.from('ok')))

    const result = checkArtifact(artifact, 100)

    expect(result.status).toBe(1)
    expect(result.stdout).toContain('ZIP archive size:')
  })

  it('rejects environment files without printing their contents', async () => {
    const artifact = path.join(fixtureDirectory, 'handler.zip')
    await writeFile(artifact, zipFile('.env.local', Buffer.from('SECRET_VALUE=must-not-print')))

    const result = checkArtifact(artifact, 1_000)

    expect(result.status).toBe(1)
    expect(result.stderr).toContain('.env.local')
    expect(result.stderr).not.toContain('must-not-print')
  })

  it('removes environment files from the packaged handler before deployment', async () => {
    const artifact = path.join(fixtureDirectory, '___netlify-server-handler.zip')
    await writeFile(artifact, zipFile('.env.local', Buffer.from('SECRET_VALUE=must-not-print')))

    await onPostBuild({ constants: { FUNCTIONS_DIST: fixtureDirectory } })

    expect((await inspectZip(artifact)).environmentFiles).toEqual([])
  })
})
