/**
 * Compresses a UTF-8 string into a downloadable RFC 1952 gzip Blob
 * using 100% vanilla JavaScript (no CompressionStream, no libraries).
 *
 * @param {string} text
 * @returns {Blob}
 */
function stringToGzipBlob(text) {
  const input = new TextEncoder().encode(text);

  // --- CRC-32 (IEEE 802.3) lookup table ---
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  // --- Bitstream writer (LSB-first, as required by DEFLATE) ---
  const out = [];
  let bitBuf = 0;
  let bitCount = 0;

  function writeBits(value, count) {
    bitBuf |= (value << bitCount) >>> 0;
    bitCount += count;
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  }

  function flushToByteBoundary() {
    if (bitCount > 0) {
      out.push(bitBuf & 0xff);
      bitBuf = 0;
      bitCount = 0;
    }
  }

  function writeUint16LE(n) {
    out.push(n & 0xff, (n >>> 8) & 0xff);
  }

  function writeUint32LE(n) {
    out.push(
      n & 0xff,
      (n >>> 8) & 0xff,
      (n >>> 16) & 0xff,
      (n >>> 24) & 0xff
    );
  }

  function reverseBits(code, len) {
    let rev = 0;
    for (let i = 0; i < len; i++) {
      rev = (rev << 1) | (code & 1);
      code >>>= 1;
    }
    return rev;
  }

  // --- Fixed Huffman tables (RFC 1951 Section 3.2.6) ---
  const literalCodes = new Uint16Array(288);
  const literalLengths = new Uint8Array(288);
  for (let i = 0; i <= 143; i++) {
    literalLengths[i] = 8;
    literalCodes[i] = reverseBits(0x30 + i, 8);
  }
  for (let i = 144; i <= 255; i++) {
    literalLengths[i] = 9;
    literalCodes[i] = reverseBits(0x190 + (i - 144), 9);
  }
  for (let i = 256; i <= 279; i++) {
    literalLengths[i] = 7;
    literalCodes[i] = reverseBits(i - 256, 7);
  }
  for (let i = 280; i <= 287; i++) {
    literalLengths[i] = 8;
    literalCodes[i] = reverseBits(0xc0 + (i - 280), 8);
  }

  const distCodes = new Uint16Array(32);
  for (let i = 0; i < 32; i++) {
    distCodes[i] = reverseBits(i, 5);
  }

  // Length extra bits tables (RFC 1951)
  const LENGTH_BASE = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31,
    35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258
  ];
  const LENGTH_EXTRA = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2,
    3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0
  ];

  // Distance extra bits tables (RFC 1951)
  const DIST_BASE = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
    257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289,
    16385, 24577
  ];
  const DIST_EXTRA = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13
  ];

  function findLengthCode(len) {
    for (let i = LENGTH_BASE.length - 1; i >= 0; i--) {
      if (len >= LENGTH_BASE[i]) return i;
    }
    return 0;
  }

  function findDistCode(dist) {
    for (let i = DIST_BASE.length - 1; i >= 0; i--) {
      if (dist >= DIST_BASE[i]) return i;
    }
    return 0;
  }

  // --- Gzip header (10 bytes, RFC 1952) ---
  out.push(
    0x1f, 0x8b, // ID1, ID2 (gzip magic)
    0x08,       // CM = 8 (deflate)
    0x00,       // FLG = 0
    0x00, 0x00, 0x00, 0x00, // MTIME = 0
    0x00,       // XFL = 0
    0xff        // OS = unknown
  );

  // --- DEFLATE block: BFINAL=1, BTYPE=01 (fixed Huffman) ---
  writeBits(1, 1); // BFINAL
  writeBits(1, 2); // BTYPE = fixed Huffman

  // Simple hash-chain LZ77 matcher (window <= 32768, match length 3..258)
  const WINDOW_SIZE = 32768;
  const MIN_MATCH = 3;
  const MAX_MATCH = 258;
  const head = new Int32Array(65536).fill(-1);
  const prev = new Int32Array(input.length).fill(-1);

  let pos = 0;
  while (pos < input.length) {
    let bestLen = 0;
    let bestDist = 0;

    if (pos + MIN_MATCH <= input.length) {
      const hash = ((input[pos] << 8) ^ input[pos + 1] ^ (input[pos + 2] << 4)) & 0xffff;
      let chainPos = head[hash];
      let checks = 64; // Cap search depth for predictable speed

      while (chainPos !== -1 && checks-- > 0) {
        const dist = pos - chainPos;
        if (dist > WINDOW_SIZE) break;

        if (input[chainPos + bestLen] === input[pos + bestLen]) {
          let len = 0;
          const maxLen = Math.min(MAX_MATCH, input.length - pos);
          while (len < maxLen && input[chainPos + len] === input[pos + len]) {
            len++;
          }
          if (len > bestLen) {
            bestLen = len;
            bestDist = dist;
            if (len === MAX_MATCH) break;
          }
        }
        chainPos = prev[chainPos];
      }

      // Insert current position into hash chain
      prev[pos] = head[hash];
      head[hash] = pos;
    }

    if (bestLen >= MIN_MATCH) {
      const lIdx = findLengthCode(bestLen);
      const sym = 257 + lIdx;
      writeBits(literalCodes[sym], literalLengths[sym]);
      if (LENGTH_EXTRA[lIdx] > 0) {
        writeBits(bestLen - LENGTH_BASE[lIdx], LENGTH_EXTRA[lIdx]);
      }

      const dIdx = findDistCode(bestDist);
      writeBits(distCodes[dIdx], 5);
      if (DIST_EXTRA[dIdx] > 0) {
        writeBits(bestDist - DIST_BASE[dIdx], DIST_EXTRA[dIdx]);
      }

      // Backfill hash entries for skipped bytes so later matches stay strong
      for (let i = 1; i < bestLen && pos + i + MIN_MATCH <= input.length; i++) {
        const p = pos + i;
        const h = ((input[p] << 8) ^ input[p + 1] ^ (input[p + 2] << 4)) & 0xffff;
        prev[p] = head[h];
        head[h] = p;
      }
      pos += bestLen;
    } else {
      const b = input[pos];
      writeBits(literalCodes[b], literalLengths[b]);
      pos++;
    }
  }

  // End-of-block symbol (256)
  writeBits(literalCodes[256], literalLengths[256]);
  flushToByteBoundary();

  // --- Gzip trailer (8 bytes: CRC-32 + ISIZE mod 2^32) ---
  writeUint32LE(crc32(input));
  writeUint32LE(input.length >>> 0);

  return new Blob([new Uint8Array(out)], { type: "application/gzip" });
}
