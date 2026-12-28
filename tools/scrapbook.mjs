// Draws public/scrapbook.webp: a seamless greyscale sheet of rough, fibrous scrapbook paper.
// Mid grey leaves a colour alone, darker shades it, lighter lifts it, so the palette stays as it is.
// Run: node tools/scrapbook.mjs   (needs cwebp)
import { writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const N = 2048;
const S = new Float32Array(N * N).fill(0.5);
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let seed = 27;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + (b - a) * rnd();

// Gradient noise that repeats at the edge of the tile, baked to a lookup.
function noise(cells) {
  const g = Array.from({ length: cells * cells }, () => { const a = rnd() * 6.2832; return [Math.cos(a), Math.sin(a)]; });
  const out = new Float32Array(N * N), k = cells / N;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x * k, v = y * k, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const d = (p, q) => { const e = g[((j + q) % cells) * cells + ((i + p) % cells)]; return e[0] * (a - p) + e[1] * (b - q); };
    const s = f(a), t = f(b);
    out[y * N + x] = (d(0, 0) * (1 - s) + d(1, 0) * s) * (1 - t) + (d(0, 1) * (1 - s) + d(1, 1) * s) * t;
  }
  return out;
}
const cloud = noise(9), pulp = noise(70), tooth = noise(260), grit = noise(620);

// Height of the paper: soft pulp, coarse tooth, fine grit.
const H = new Float32Array(N * N);
for (let i = 0; i < N * N; i++) H[i] = pulp[i] * 0.5 + tooth[i] * 0.7 + grit[i] * 1.5;

// Fibres pressed into the surface: short, curved, lying every way.
function fibre(length, width, lift) {
  let x = rnd() * N, y = rnd() * N, a = rnd() * 6.2832;
  const bend = between(-0.02, 0.02), r = Math.ceil(width + 1);
  for (let n = 0; n < length; n++) {
    const end = Math.min(1, n / 12, (length - n) / 12);
    for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) {
      const X = Math.round(x) + p, Y = Math.round(y) + q, k = mod(Y, N) * N + mod(X, N);
      const c = clamp(width - Math.hypot(X - x, Y - y) + 0.5) * end * 0.4;
      H[k] += (lift - H[k]) * c;
    }
    x += Math.cos(a); y += Math.sin(a); a += bend + between(-0.05, 0.05);
  }
}
for (let i = 0; i < 2600; i++) fibre(between(30, 120), between(0.8, 1.7), between(0.5, 1.3));
for (let i = 0; i < 1300; i++) fibre(between(25, 90), between(0.8, 1.5), between(-1.3, -0.6));

// Light from the top left picks out the relief.
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const h = (p, q) => H[mod(y + q, N) * N + mod(x + p, N)];
  const slope = h(1, 1) - h(-1, -1) + (h(2, 2) - h(-2, -2)) * 0.5;
  S[y * N + x] = 0.5 + clamp(slope * 0.04, -0.1, 0.1) + h(0, 0) * 0.06 + cloud[y * N + x] * 0.045;
}

const bytes = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++) bytes.fill(Math.round(clamp(S[i]) * 255), i * 3, i * 3 + 3);
const tmp = join(tmpdir(), 'scrapbook.ppm');
writeFileSync(tmp, Buffer.concat([Buffer.from(`P6\n${N} ${N}\n255\n`), bytes]));
execFileSync('cwebp', ['-quiet', '-q', '60', '-m', '6', tmp, '-o', new URL('../public/scrapbook.webp', import.meta.url).pathname.replaceAll('%20', ' ')]);
rmSync(tmp);
