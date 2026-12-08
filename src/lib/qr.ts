/**
 * Tiny QR code encoder (byte mode, error-correction level M, versions 1–10,
 * i.e. up to 213 bytes). Enough for a Raast payment payload; no dependency.
 */

// Per version (1..10): [ecc codewords per block, [blocks, data codewords per block][]]
const M_TABLE: [number, [number, number][]][] = [
  [10, [[1, 16]]],
  [16, [[1, 28]]],
  [26, [[1, 44]]],
  [18, [[2, 32]]],
  [24, [[2, 43]]],
  [16, [[4, 27]]],
  [18, [[4, 31]]],
  [22, [[2, 38], [2, 39]]],
  [22, [[3, 36], [2, 37]]],
  [26, [[4, 43], [1, 44]]],
];

const ALIGN: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

// GF(256) arithmetic for Reed–Solomon
const EXP = new Array<number>(512);
const LOG = new Array<number>(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: number[], degree: number): number[] {
  const gen = rsGenerator(degree);
  const rem = new Array<number>(degree).fill(0);
  for (const b of data) {
    const factor = b ^ rem.shift()!;
    rem.push(0);
    for (let i = 0; i < degree; i++) rem[i] ^= gfMul(gen[i + 1], factor);
  }
  return rem;
}

const toBytes = (text: string) => Array.from(new TextEncoder().encode(text));

function dataCapacity(version: number) {
  return M_TABLE[version - 1][1].reduce((sum, [n, k]) => sum + n * k, 0);
}

function buildCodewords(bytes: number[], version: number): number[] {
  const capacity = dataCapacity(version);
  const bits: number[] = [];
  const push = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4); // byte mode
  push(bytes.length, 8); // character count (8 bits for versions 1–9)
  if (version >= 10) throw new Error('unsupported');
  bytes.forEach((b) => push(b, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  }
  for (let pad = 0xec; data.length < capacity; pad ^= 0xec ^ 0x11) data.push(pad);

  // Split into blocks, add error correction, interleave.
  const [eccLen, groups] = M_TABLE[version - 1];
  const blocks: number[][] = [];
  let at = 0;
  for (const [count, size] of groups) {
    for (let i = 0; i < count; i++) {
      blocks.push(data.slice(at, at + size));
      at += size;
    }
  }
  const eccs = blocks.map((b) => rsRemainder(b, eccLen));
  const out: number[] = [];
  const maxData = Math.max(...blocks.map((b) => b.length));
  for (let i = 0; i < maxData; i++) blocks.forEach((b) => i < b.length && out.push(b[i]));
  for (let i = 0; i < eccLen; i++) eccs.forEach((e) => out.push(e[i]));
  return out;
}

function bch(value: number, poly: number, polyBits: number, shift: number) {
  let v = value << shift;
  for (let i = polyBits + shift - 1; i >= polyBits - 1; i--) {
    if ((v >>> i) & 1) v ^= poly << (i - (polyBits - 1));
  }
  return v;
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penalty(m: boolean[][]): number {
  const n = m.length;
  let score = 0;
  const runScore = (line: boolean[]) => {
    let s = 0;
    let run = 1;
    for (let i = 1; i < n; i++) {
      if (line[i] === line[i - 1]) run++;
      else {
        if (run >= 5) s += run - 2;
        run = 1;
      }
    }
    if (run >= 5) s += run - 2;
    return s;
  };
  for (let i = 0; i < n; i++) {
    score += runScore(m[i]);
    score += runScore(m.map((row) => row[i]));
  }
  for (let r = 0; r < n - 1; r++)
    for (let c = 0; c < n - 1; c++)
      if (m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) score += 3;
  const pat1 = [true, false, true, true, true, false, true, false, false, false, false];
  const pat2 = [...pat1].reverse();
  const match = (get: (k: number) => boolean, p: boolean[]) => p.every((v, k) => get(k) === v);
  for (let r = 0; r < n; r++)
    for (let c = 0; c <= n - 11; c++) {
      if (match((k) => m[r][c + k], pat1) || match((k) => m[r][c + k], pat2)) score += 40;
      if (match((k) => m[c + k][r], pat1) || match((k) => m[c + k][r], pat2)) score += 40;
    }
  const dark = m.flat().filter(Boolean).length;
  score += Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
  return score;
}

/** Returns the QR modules (true = dark) for the text. */
export function qrMatrix(text: string): boolean[][] {
  const bytes = toBytes(text);
  let version = 1;
  while (version <= 9 && dataCapacity(version) < bytes.length + 2) version++;
  if (version > 9) throw new Error('Text too long for QR');
  const n = 17 + version * 4;
  const codewords = buildCodewords(bytes, version);

  const modules: boolean[][] = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const set = (r: number, c: number, dark: boolean, fn = true) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    modules[r][c] = dark;
    if (fn) reserved[r][c] = true;
  };

  // Finder patterns with separators
  for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    for (let dr = -1; dr <= 7; dr++)
      for (let dc = -1; dc <= 7; dc++) {
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inside && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        set(fr + dr, fc + dc, dark);
      }
  }
  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // Alignment patterns
  const pos = ALIGN[version - 1];
  for (const r of pos)
    for (const c of pos) {
      if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++)
          set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }
  // Reserve format areas, dark module
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue; // keep the timing pattern
    set(8, i, false);
    set(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    set(8, n - 1 - i, false);
    set(n - 1 - i, 8, false);
  }
  set(n - 8, 8, true);
  // Version information
  if (version >= 7) {
    const info = (version << 12) | bch(version, 0x1f25, 13, 12);
    for (let i = 0; i < 18; i++) {
      const bit = ((info >>> i) & 1) === 1;
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, bit);
      set(b, a, bit);
    }
  }

  // Place data bits in the zig-zag order
  const bitsOut: boolean[] = [];
  codewords.forEach((cw) => {
    for (let i = 7; i >= 0; i--) bitsOut.push(((cw >>> i) & 1) === 1);
  });
  const dataCells: [number, number][] = [];
  let up = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) {
      const r = up ? n - 1 - k : k;
      for (const c of [right, right - 1]) if (!reserved[r][c]) dataCells.push([r, c]);
    }
    up = !up;
  }
  dataCells.forEach(([r, c], i) => {
    modules[r][c] = i < bitsOut.length ? bitsOut[i] : false;
  });

  const withMask = (mask: number) => {
    const m = modules.map((row) => [...row]);
    for (const [r, c] of dataCells) if (MASKS[mask](r, c)) m[r][c] = !m[r][c];
    // Format information (level M = 0b00)
    const fmt = (((0b00 << 3) | mask) << 10) | bch((0b00 << 3) | mask, 0x537, 11, 10);
    const f = (i: number) => ((fmt ^ 0x5412) >>> i) & 1;
    for (let i = 0; i <= 5; i++) m[i][8] = f(i) === 1;
    m[7][8] = f(6) === 1;
    m[8][8] = f(7) === 1;
    m[8][7] = f(8) === 1;
    for (let i = 9; i < 15; i++) m[8][14 - i] = f(i) === 1;
    for (let i = 0; i < 8; i++) m[8][n - 1 - i] = f(i) === 1;
    for (let i = 8; i < 15; i++) m[n - 15 + i][8] = f(i) === 1;
    m[n - 8][8] = true;
    return m;
  };

  let best = withMask(0);
  let bestScore = penalty(best);
  for (let mask = 1; mask < 8; mask++) {
    const candidate = withMask(mask);
    const score = penalty(candidate);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
