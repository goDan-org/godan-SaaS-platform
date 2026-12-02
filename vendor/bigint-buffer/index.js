"use strict";

const { Buffer } = globalThis;

// Keep conversions in JavaScript; the upstream native binding has no patched release.
function toBigIntLE(buf) {
  const reversed = Buffer.from(buf);
  reversed.reverse();
  const hex = reversed.toString("hex");
  return hex.length === 0 ? 0n : BigInt(`0x${hex}`);
}

function toBigIntBE(buf) {
  const hex = buf.toString("hex");
  return hex.length === 0 ? 0n : BigInt(`0x${hex}`);
}

function toBufferLE(num, width) {
  const hex = num.toString(16);
  const result = Buffer.from(hex.padStart(width * 2, "0").slice(0, width * 2), "hex");
  result.reverse();
  return result;
}

function toBufferBE(num, width) {
  const hex = num.toString(16);
  return Buffer.from(hex.padStart(width * 2, "0").slice(0, width * 2), "hex");
}

module.exports = { toBigIntLE, toBigIntBE, toBufferLE, toBufferBE };
