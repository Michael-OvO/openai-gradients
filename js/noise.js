/**
 * Simplex noise implementation for heightmap generation.
 * Based on Stefan Gustavson's simplex noise algorithm.
 */

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

const grad3 = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

function buildPermTable() {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  const permMod8 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255];
    permMod8[i] = perm[i] % 8;
  }
  return { perm, permMod8 };
}

function simplex2D(x, y, perm, permMod8) {
  const s = (x + y) * F2;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const t = (i + j) * G2;
  const x0 = x - (i - t);
  const y0 = y - (j - t);

  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;

  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;

  const ii = i & 255;
  const jj = j & 255;

  let n0 = 0, n1 = 0, n2 = 0;

  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 >= 0) {
    t0 *= t0;
    const g = grad3[permMod8[ii + perm[jj]]];
    n0 = t0 * t0 * (g[0] * x0 + g[1] * y0);
  }

  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 >= 0) {
    t1 *= t1;
    const g = grad3[permMod8[ii + i1 + perm[jj + j1]]];
    n1 = t1 * t1 * (g[0] * x1 + g[1] * y1);
  }

  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 >= 0) {
    t2 *= t2;
    const g = grad3[permMod8[ii + 1 + perm[jj + 1]]];
    n2 = t2 * t2 * (g[0] * x2 + g[1] * y2);
  }

  return 70 * (n0 + n1 + n2);
}

/**
 * Box blur a 2D Float32Array in-place. Radius determines kernel size.
 */
function blur(data, width, height, radius) {
  const tmp = new Float32Array(data.length);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0, count = 0;
      for (let dx = -radius; dx <= radius; dx++) {
        const sx = Math.min(width - 1, Math.max(0, x + dx));
        sum += data[y * width + sx];
        count++;
      }
      tmp[y * width + x] = sum / count;
    }
  }

  // Vertical pass
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0, count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const sy = Math.min(height - 1, Math.max(0, y + dy));
        sum += tmp[sy * width + x];
        count++;
      }
      data[y * width + x] = sum / count;
    }
  }
}

/**
 * Generate a 2D heightmap using fractal Brownian motion (fBm).
 * Returns Float32Array with values normalized to [0, 1].
 */
export function generateHeightmap(width, height, options = {}) {
  const {
    octaves = 4,
    frequency = 3,
    lacunarity = 2,
    persistence = 0.5,
    blurPasses = 0,
    blurRadius = 4,
  } = options;

  const { perm, permMod8 } = buildPermTable();
  const data = new Float32Array(width * height);

  let min = Infinity, max = -Infinity;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = 0;
      let amp = 1;
      let freq = frequency;

      for (let o = 0; o < octaves; o++) {
        const nx = (x / width) * freq;
        const ny = (y / height) * freq;
        value += simplex2D(nx, ny, perm, permMod8) * amp;
        amp *= persistence;
        freq *= lacunarity;
      }

      data[y * width + x] = value;
      if (value < min) min = value;
      if (value > max) max = value;
    }
  }

  // Normalize to [0, 1]
  const range = max - min || 1;
  for (let i = 0; i < data.length; i++) {
    data[i] = (data[i] - min) / range;
  }

  // Apply blur passes for smoother gradients
  for (let p = 0; p < blurPasses; p++) {
    blur(data, width, height, blurRadius);
  }

  return data;
}
