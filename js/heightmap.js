import { generateHeightmap } from './noise.js';

// ─── Cached state for animation (color cycling) ───
let _cachedHeightmap = null;
let _cachedColorStops = null;
let _cachedResolution = 0;

/**
 * Generate a random color scale with smooth blending between stops.
 */
function generateColorScale(numStops = 5) {
  const stops = [];
  const baseHue = Math.random() * 360;
  const hueRange = 30 + Math.random() * 60;

  for (let i = 0; i < numStops; i++) {
    const t = i / (numStops - 1);
    stops.push({
      position: t,
      hue: (baseHue + t * hueRange + (Math.random() - 0.5) * 20) % 360,
      saturation: 20 + Math.random() * 30,
      lightness: 30 + Math.random() * 40,
    });
  }

  return stops;
}

/**
 * Interpolate a color from the color scale at position t ∈ [0, 1].
 */
function sampleColorScale(stops, t) {
  t = Math.max(0, Math.min(1, t));

  let lower = stops[0];
  let upper = stops[stops.length - 1];

  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i].position && t <= stops[i + 1].position) {
      lower = stops[i];
      upper = stops[i + 1];
      break;
    }
  }

  const range = upper.position - lower.position || 1;
  const f = (t - lower.position) / range;
  // Smooth interpolation (smoothstep)
  const s = f * f * (3 - 2 * f);

  const h = lerpHue(lower.hue, upper.hue, s);
  const sat = lower.saturation + (upper.saturation - lower.saturation) * s;
  const lig = lower.lightness + (upper.lightness - lower.lightness) * s;

  return hslToRgb(h, sat, lig);
}

function lerpHue(a, b, t) {
  let diff = b - a;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return ((a + diff * t) % 360 + 360) % 360;
}

function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [
    Math.round(f(0) * 255),
    Math.round(f(8) * 255),
    Math.round(f(4) * 255),
  ];
}

/**
 * Merge locked color stops with freshly generated ones.
 * lockedColors is a sparse array: non-null entries stay, nulls get new values.
 */
function mergeLockedStops(lockedColors, numStops) {
  if (!lockedColors || lockedColors.every((c) => c === null)) {
    return generateColorScale(numStops);
  }

  // Use the locked array length as our stop count
  const count = lockedColors.length;
  const fresh = generateColorScale(count);

  return lockedColors.map((locked, i) => locked || fresh[i]);
}

/**
 * Render a heightmap gradient onto a canvas.
 * Returns the color stops used for the strip display.
 */
export function renderHeightmapGradient(canvas, options = {}) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  const {
    // Low resolution → heavy upscale smoothing acts as free blur
    resolution = 200,
    // Very low frequency for broad, sweeping color fields
    octaves = 2 + Math.floor(Math.random() * 2),
    frequency = 0.8 + Math.random() * 1.0,
    numStops = 3 + Math.floor(Math.random() * 2),
    lockedColors = null,
  } = options;

  const heightmap = generateHeightmap(resolution, resolution, {
    octaves,
    frequency,
    lacunarity: 2,
    persistence: 0.45,
    blurPasses: 3,
    blurRadius: 6,
  });

  // lockedColors is a sparse array: non-null entries are pinned, nulls get regenerated
  const colorStops = mergeLockedStops(lockedColors, numStops);

  // Cache for animation
  _cachedHeightmap = heightmap;
  _cachedColorStops = colorStops;
  _cachedResolution = resolution;

  // Render at low resolution then upscale — bilinear smoothing adds softness
  renderFromHeightmap(canvas, heightmap, colorStops, resolution, 0);

  return colorStops;
}

/**
 * Internal: render a heightmap with a given color scale and optional time offset.
 * timeOffset shifts the noise→color mapping for animation (wraps 0–1).
 */
function renderFromHeightmap(canvas, heightmap, colorStops, resolution, timeOffset) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  const offscreen = new OffscreenCanvas(resolution, resolution);
  const offCtx = offscreen.getContext('2d');
  const imageData = offCtx.createImageData(resolution, resolution);
  const pixels = imageData.data;

  for (let i = 0; i < heightmap.length; i++) {
    const t = ((heightmap[i] + timeOffset) % 1 + 1) % 1;
    const [r, g, b] = sampleColorScale(colorStops, t);
    const idx = i * 4;
    pixels[idx] = r;
    pixels[idx + 1] = g;
    pixels[idx + 2] = b;
    pixels[idx + 3] = 255;
  }

  offCtx.putImageData(imageData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(offscreen, 0, 0, w, h);
}

/**
 * Re-render the cached heightmap with a shifted color mapping.
 * Used by the animation loop — keeps the noise field static, cycles colors.
 */
export function recolorHeightmap(canvas, timeOffset) {
  if (!_cachedHeightmap || !_cachedColorStops) return;
  renderFromHeightmap(canvas, _cachedHeightmap, _cachedColorStops, _cachedResolution, timeOffset);
}
