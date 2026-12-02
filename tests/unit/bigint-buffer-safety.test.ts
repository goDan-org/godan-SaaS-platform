import { describe, expect, it } from 'vitest'
import { toBigIntBE, toBigIntLE, toBufferBE, toBufferLE } from 'bigint-buffer'

describe('bigint-buffer safe override', () => {
  it('converts byte sequences in either endianness without mutating input', () => {
    const bytes = Buffer.from([0x34, 0x12])

    expect(toBigIntLE(bytes)).toBe(BigInt(0x1234))
    expect(toBigIntBE(bytes)).toBe(BigInt(0x3412))
    expect(bytes).toEqual(Buffer.from([0x34, 0x12]))
  })

  it('preserves fixed-width output for both endiannesses', () => {
    expect(toBufferLE(BigInt(0x1234), 4)).toEqual(Buffer.from([0x34, 0x12, 0, 0]))
    expect(toBufferBE(BigInt(0x1234), 4)).toEqual(Buffer.from([0, 0, 0x12, 0x34]))
  })

  it('safely parses long input buffers without native bindings', () => {
    const bytes = Buffer.alloc(8192, 0xff)

    const expected = (BigInt(1) << BigInt(65536)) - BigInt(1)
    expect(toBigIntLE(bytes)).toBe(expected)
    expect(toBigIntBE(bytes)).toBe(expected)
  })
})
