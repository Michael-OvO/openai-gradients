/**
 * Post-processing filters rendered as a transparent overlay canvas.
 * Non-destructive: the gradient source stays clean.
 */

/**
 * Apply all active filters to the overlay canvas.
 * @param {HTMLCanvasElement} overlay - transparent overlay canvas
 * @param {object} settings - { grain: 0-100, vignette: 0-100, halation: 0-100 }
 */
export function applyFilters(overlay, settings) {
  const ctx = overlay.getContext('2d');
  const w = overlay.width;
  const h = overlay.height;

  ctx.clearRect(0, 0, w, h);

  if (settings.grain > 0) {
    renderGrain(ctx, w, h, settings.grain);
  }
  if (settings.halation > 0) {
    renderHalation(ctx, w, h, settings.halation);
  }
  if (settings.vignette > 0) {
    renderVignette(ctx, w, h, settings.vignette);
  }
}

/**
 * Film grain — monochrome noise at variable opacity.
 */
function renderGrain(ctx, w, h, intensity) {
  // Render grain at 1/3 resolution for performance + natural softness
  const scale = 3;
  const gw = Math.ceil(w / scale);
  const gh = Math.ceil(h / scale);

  const offscreen = new OffscreenCanvas(gw, gh);
  const offCtx = offscreen.getContext('2d');
  const imageData = offCtx.createImageData(gw, gh);
  const px = imageData.data;

  const alpha = Math.round((intensity / 100) * 60);

  for (let i = 0; i < px.length; i += 4) {
    const v = Math.random() * 255;
    px[i] = v;
    px[i + 1] = v;
    px[i + 2] = v;
    px[i + 3] = alpha;
  }

  offCtx.putImageData(imageData, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(offscreen, 0, 0, w, h);
  ctx.restore();
}

/**
 * Vignette — radial darkening from edges toward center.
 */
function renderVignette(ctx, w, h, intensity) {
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.sqrt(cx * cx + cy * cy);
  const alpha = (intensity / 100) * 0.7;

  const grad = ctx.createRadialGradient(cx, cy, radius * 0.3, cx, cy, radius);
  grad.addColorStop(0, `rgba(0, 0, 0, 0)`);
  grad.addColorStop(0.6, `rgba(0, 0, 0, ${(alpha * 0.3).toFixed(3)})`);
  grad.addColorStop(1, `rgba(0, 0, 0, ${alpha.toFixed(3)})`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/**
 * Halation — warm light bloom, a soft glow from center.
 * Simulates light scattering in analog film / lens flare.
 */
function renderHalation(ctx, w, h, intensity) {
  const cx = w * (0.3 + Math.random() * 0.4);
  const cy = h * (0.3 + Math.random() * 0.4);
  const radius = Math.max(w, h) * 0.6;
  const alpha = (intensity / 100) * 0.25;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, `rgba(255, 200, 140, ${alpha.toFixed(3)})`);
  grad.addColorStop(0.5, `rgba(255, 180, 120, ${(alpha * 0.4).toFixed(3)})`);
  grad.addColorStop(1, `rgba(255, 160, 100, 0)`);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}
