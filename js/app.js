import { renderHeightmapGradient } from './heightmap.js';
import { renderRadialGradient, exportSVG } from './radial.js';
import { applyFilters } from './filters.js';
import {
  initAnimation,
  startAnimation,
  stopAnimation,
  isAnimating,
  setSpeed,
  getHueRotation,
} from './animate.js';

// ─── DOM refs ───
const canvas = document.getElementById('heightmap-canvas');
const svg = document.getElementById('radial-svg');
const overlay = document.getElementById('filter-overlay');
const canvasWrap = document.querySelector('.canvas-wrap');
const btnGenerate = document.getElementById('btn-generate');
const btnExport = document.getElementById('btn-export');
const exportMenu = document.getElementById('export-menu');
const exportSvgSection = document.getElementById('export-svg-section');
const btnLock = document.getElementById('btn-lock');
const colorStrip = document.getElementById('color-strip');
const toast = document.getElementById('toast');
const navBtns = document.querySelectorAll('.nav-btn');
const aspectBtns = document.querySelectorAll('.aspect-btn');

const btnAnimate = document.getElementById('btn-animate');
const sliderSpeed = document.getElementById('filter-speed');
const valSpeed = document.getElementById('val-speed');

const sliderGrain = document.getElementById('filter-grain');
const sliderVignette = document.getElementById('filter-vignette');
const sliderHalation = document.getElementById('filter-halation');
const valGrain = document.getElementById('val-grain');
const valVignette = document.getElementById('val-vignette');
const valHalation = document.getElementById('val-halation');

// ─── State ───
let currentMethod = 'radial';
let currentColors = [];       // Current palette (stop objects or HSL strings)
let lockedIndices = new Set(); // Which swatch indices are locked
let currentRatio = { w: 16, h: 9 };

const filterState = { grain: 0, vignette: 0, halation: 0 };

const RATIOS = {
  '1:1':  { w: 1, h: 1 },
  '4:3':  { w: 4, h: 3 },
  '3:2':  { w: 3, h: 2 },
  '16:9': { w: 16, h: 9 },
  '9:16': { w: 9, h: 16 },
  '3:4':  { w: 3, h: 4 },
};

const BASE = 1200;

function getDimensions() {
  const { w, h } = currentRatio;
  if (w >= h) {
    return { width: BASE, height: Math.round(BASE * (h / w)) };
  }
  return { width: Math.round(BASE * (w / h)), height: BASE };
}

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2000);
}

// ─── Build sparse locked array from current state ───
function buildLockedArray() {
  if (lockedIndices.size === 0) return null;

  // Sparse array: locked positions have their color, unlocked are null
  return currentColors.map((c, i) => lockedIndices.has(i) ? c : null);
}

// ─── Color strip with per-swatch lock toggle ───
function renderColorStrip(colors) {
  colorStrip.innerHTML = '';
  if (!colors || colors.length === 0) return;

  // Prune locked indices that are out of range (palette size may change)
  for (const idx of lockedIndices) {
    if (idx >= colors.length) lockedIndices.delete(idx);
  }

  colors.forEach((c, i) => {
    const swatch = document.createElement('div');
    swatch.className = 'swatch';
    if (lockedIndices.has(i)) swatch.classList.add('locked');

    if (typeof c === 'string') {
      swatch.style.background = c;
    } else {
      swatch.style.background = `hsl(${c.hue}, ${c.saturation}%, ${c.lightness}%)`;
    }

    swatch.addEventListener('click', () => toggleSwatchLock(i));
    colorStrip.append(swatch);
  });

  updateGlobalLockButton();
}

function toggleSwatchLock(index) {
  if (lockedIndices.has(index)) {
    lockedIndices.delete(index);
  } else {
    lockedIndices.add(index);
  }
  // Re-render strip to update visual state
  renderColorStrip(currentColors);
}

function updateGlobalLockButton() {
  const allLocked = currentColors.length > 0 && lockedIndices.size === currentColors.length;
  btnLock.classList.toggle('locked', allLocked);
}

// ─── Aspect ratio ───
function applyAspectRatio() {
  const { w, h } = currentRatio;
  canvasWrap.style.setProperty('--aspect', `${w} / ${h}`);
  canvasWrap.style.setProperty('--aw', w);
  canvasWrap.style.setProperty('--ah', h);

  const dim = getDimensions();
  canvas.width = dim.width;
  canvas.height = dim.height;
  overlay.width = dim.width;
  overlay.height = dim.height;
}

// ─── Filters ───
function refreshFilters() {
  const dim = getDimensions();
  overlay.width = dim.width;
  overlay.height = dim.height;
  applyFilters(overlay, filterState);
}

// ─── Animation toggle ───
function toggleAnimation() {
  if (isAnimating()) {
    stopAnimation();
    btnAnimate.classList.remove('active');
    showToast('Animation paused');
  } else {
    startAnimation(currentMethod);
    btnAnimate.classList.add('active');
    showToast('Animation started');
  }
}

// ─── Generate ───
function generate() {
  btnGenerate.classList.add('generating');
  const dim = getDimensions();

  requestAnimationFrame(() => {
    setTimeout(() => {
      const locked = buildLockedArray();

      if (currentMethod === 'heightmap') {
        currentColors = renderHeightmapGradient(canvas, { lockedColors: locked });
      } else {
        currentColors = renderRadialGradient(svg, {
          width: dim.width,
          height: dim.height,
          lockedColors: locked,
        });
      }
      renderColorStrip(currentColors);
      refreshFilters();
      btnGenerate.classList.remove('generating');

      // Restart animation with new data if it was running
      if (isAnimating()) {
        stopAnimation();
        startAnimation(currentMethod);
      }
    }, 16);
  });
}

// ─── Method switching ───
function switchMethod(method) {
  const wasAnimating = isAnimating();
  if (wasAnimating) stopAnimation();

  currentMethod = method;
  navBtns.forEach((b) => b.classList.toggle('active', b.dataset.method === method));

  // Clear locks when switching methods (palette types differ)
  lockedIndices.clear();

  // Render into the (still-hidden) target so content is ready before it fades in
  const dim = getDimensions();
  if (method === 'heightmap') {
    currentColors = renderHeightmapGradient(canvas, { lockedColors: null });
  } else {
    currentColors = renderRadialGradient(svg, {
      width: dim.width,
      height: dim.height,
      lockedColors: null,
    });
  }

  // Now swap visibility — content is already rendered
  canvas.classList.toggle('active', method === 'heightmap');
  svg.classList.toggle('active', method === 'radial');
  exportSvgSection.style.display = method === 'radial' ? '' : 'none';
  renderColorStrip(currentColors);
  refreshFilters();

  // Resume animation with the new method if it was running
  if (wasAnimating) {
    startAnimation(currentMethod);
  }
}

// ─── Aspect ratio switching ───
function switchAspect(label) {
  currentRatio = RATIOS[label] || RATIOS['1:1'];
  aspectBtns.forEach((b) => b.classList.toggle('active', b.dataset.ratio === label));
  applyAspectRatio();
  generate();
}

// ─── Global lock toggle (lock all / unlock all) ───
function toggleLockAll() {
  const allLocked = currentColors.length > 0 && lockedIndices.size === currentColors.length;
  if (allLocked) {
    lockedIndices.clear();
    showToast('All colors unlocked');
  } else {
    currentColors.forEach((_, i) => lockedIndices.add(i));
    showToast('All colors locked');
  }
  renderColorStrip(currentColors);
}

// ─── Export menu toggle ───
function toggleExportMenu() {
  exportMenu.classList.toggle('open');
}

function closeExportMenu() {
  exportMenu.classList.remove('open');
}

// ─── Rasterise current gradient to an export canvas ───
async function rasterise(scale) {
  const dim = getDimensions();
  const ew = dim.width * scale;
  const eh = dim.height * scale;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = ew;
  exportCanvas.height = eh;
  const ctx = exportCanvas.getContext('2d');

  if (currentMethod === 'heightmap') {
    // Apply current hue-rotation if animating
    const hue = getHueRotation();
    if (hue) ctx.filter = `hue-rotate(${hue}deg)`;
    ctx.drawImage(canvas, 0, 0, ew, eh);
    ctx.filter = 'none';
  } else {
    const svgData = exportSVG(svg);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise((resolve) => { img.onload = resolve; img.src = url; });
    ctx.drawImage(img, 0, 0, ew, eh);
    URL.revokeObjectURL(url);
  }

  // Composite filter overlay at export resolution
  if (filterState.grain > 0 || filterState.vignette > 0 || filterState.halation > 0) {
    const filterCanvas = new OffscreenCanvas(ew, eh);
    applyFilters(filterCanvas, filterState);
    ctx.drawImage(filterCanvas, 0, 0);
  }

  return exportCanvas;
}

function triggerDownload(blobOrUrl, filename) {
  const a = document.createElement('a');
  if (blobOrUrl instanceof Blob) {
    const url = URL.createObjectURL(blobOrUrl);
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  } else {
    a.href = blobOrUrl;
    a.download = filename;
    a.click();
  }
}

// ─── CSS generation ───

function hslWithAlpha(hslStr, alpha) {
  if (alpha >= 0.99) return hslStr;
  if (alpha <= 0.01) return 'transparent';
  return hslStr.replace('hsl(', 'hsla(').replace(')', `, ${alpha.toFixed(2)})`);
}

function generateCSS(animated) {
  const dim = getDimensions();
  const lines = ['.gradient {'];

  if (currentMethod === 'radial') {
    // Convert SVG radial layers directly to CSS radial-gradient() layers
    const bgRect = svg.querySelector('rect');
    const bgColor = bgRect ? bgRect.getAttribute('fill') : '#222';
    const ellipses = svg.querySelectorAll('ellipse');
    const layers = [];

    for (const el of ellipses) {
      const gradId = el.getAttribute('fill')?.match(/url\(#(.+)\)/)?.[1];
      const grad = gradId ? svg.querySelector(`#${gradId}`) : null;
      if (!grad) continue;

      // Effective center from base position + transform offset
      const cx = parseFloat(el.dataset.animCx || el.getAttribute('cx'));
      const cy = parseFloat(el.dataset.animCy || el.getAttribute('cy'));
      const tx = parseFloat(el.dataset.animTx || 0);
      const ty = parseFloat(el.dataset.animTy || 0);
      const sx = parseFloat(el.dataset.animScaleX || 1);
      const sy = parseFloat(el.dataset.animScaleY || 1);
      const rx = parseFloat(el.getAttribute('rx'));
      const ry = parseFloat(el.getAttribute('ry'));

      const xPct = ((cx + tx) / dim.width * 100).toFixed(1);
      const yPct = ((cy + ty) / dim.height * 100).toFixed(1);
      const rxPct = (rx * sx / dim.width * 100).toFixed(1);
      const ryPct = (ry * sy / dim.height * 100).toFixed(1);

      // Read gradient stops → CSS color stops
      const stops = grad.querySelectorAll('stop');
      const cssStops = [];
      for (const stop of stops) {
        const color = stop.getAttribute('stop-color');
        const opacity = parseFloat(stop.getAttribute('stop-opacity') ?? 1);
        const offset = stop.getAttribute('offset');
        cssStops.push(`${hslWithAlpha(color, opacity)} ${offset}`);
      }

      layers.push(`radial-gradient(${rxPct}% ${ryPct}% at ${xPct}% ${yPct}%, ${cssStops.join(', ')})`);
    }

    lines.push('  background:');
    layers.forEach((layer, i) => {
      lines.push(`    ${layer}${i < layers.length - 1 ? ',' : ';'}`);
    });
    lines.push(`  background-color: ${bgColor};`);
  } else {
    // Heightmap: approximate with layered radial blobs + blur
    const colors = currentColors.map((c) =>
      typeof c === 'string' ? c : `hsl(${c.hue.toFixed(0)}, ${c.saturation.toFixed(0)}%, ${c.lightness.toFixed(0)}%)`
    );
    const layers = [];
    // Distribute color blobs at pseudo-random positions
    const positions = [
      [25, 20], [70, 35], [40, 70], [80, 75], [15, 50], [55, 15], [60, 85], [30, 45],
    ];
    colors.forEach((color, i) => {
      const [x, y] = positions[i % positions.length];
      const size = 40 + (i % 3) * 15;
      layers.push(`radial-gradient(circle ${size}% at ${x}% ${y}%, ${color}, transparent)`);
    });

    lines.push('  background:');
    layers.forEach((layer, i) => {
      lines.push(`    ${layer}${i < layers.length - 1 ? ',' : ';'}`);
    });
    lines.push(`  background-color: ${colors[colors.length - 1] || '#222'};`);
    lines.push('  filter: blur(40px) saturate(1.2);');
    lines.push('  overflow: hidden;');
  }

  lines.push('}');

  if (animated) {
    // For heightmap CSS, the blur is part of the base filter — compose both
    const baseFilter = currentMethod === 'heightmap' ? 'blur(40px) saturate(1.2) ' : '';
    lines.push('');
    lines.push('.gradient {');
    lines.push('  animation: gradient-shift 20s linear infinite;');
    lines.push('}');
    lines.push('');
    lines.push('@keyframes gradient-shift {');
    lines.push(`  from { filter: ${baseFilter}hue-rotate(0deg); }`);
    lines.push(`  to   { filter: ${baseFilter}hue-rotate(360deg); }`);
    lines.push('}');
  }

  return lines.join('\n');
}

// ─── Export handler ───
async function handleExport(btn) {
  const format = btn.dataset.format;
  const base = `gradient-${currentMethod}`;

  closeExportMenu();

  if (format === 'css-static' || format === 'css-animated') {
    const css = generateCSS(format === 'css-animated');
    try {
      await navigator.clipboard.writeText(css);
      showToast('CSS copied to clipboard');
    } catch {
      showToast('Copy failed');
    }
    return;
  }

  if (format === 'svg') {
    const svgString = exportSVG(svg);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `${base}.svg`);
    showToast('SVG downloaded');
    return;
  }

  if (format === 'svg-copy') {
    try {
      await navigator.clipboard.writeText(exportSVG(svg));
      showToast('SVG copied to clipboard');
    } catch {
      showToast('Copy failed');
    }
    return;
  }

  // Raster formats: png, jpeg, webp
  const scale = parseInt(btn.dataset.scale, 10) || 2;
  const quality = parseFloat(btn.dataset.quality) || undefined;
  const exportCanvas = await rasterise(scale);

  const mimeTypes = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };
  const extensions = { png: 'png', jpeg: 'jpg', webp: 'webp' };
  const mime = mimeTypes[format];
  const ext = extensions[format];
  const suffix = format === 'png' ? `-${scale}x` : '';

  exportCanvas.toBlob(
    (blob) => {
      triggerDownload(blob, `${base}${suffix}.${ext}`);
      showToast(`${ext.toUpperCase()} downloaded`);
    },
    mime,
    quality,
  );
}

// ─── Slider wiring ───
function wireSlider(slider, valEl, key) {
  slider.addEventListener('input', () => {
    const v = parseInt(slider.value, 10);
    filterState[key] = v;
    valEl.textContent = v;
    refreshFilters();
  });
}

// ─── Event listeners ───
btnGenerate.addEventListener('click', generate);
btnExport.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleExportMenu();
});
exportMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('.export-option');
  if (btn) handleExport(btn);
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.export-wrap')) closeExportMenu();
});
btnLock.addEventListener('click', toggleLockAll);
btnAnimate.addEventListener('click', toggleAnimation);

navBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchMethod(btn.dataset.method));
});

aspectBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchAspect(btn.dataset.ratio));
});

wireSlider(sliderGrain, valGrain, 'grain');
wireSlider(sliderVignette, valVignette, 'vignette');
wireSlider(sliderHalation, valHalation, 'halation');

// Speed slider — maps 0–100 to 0–1 and updates animation engine
sliderSpeed.addEventListener('input', () => {
  const v = parseInt(sliderSpeed.value, 10);
  valSpeed.textContent = v;
  setSpeed(v / 100);
});

document.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    closeExportMenu();
    return;
  }
  if (e.code === 'Space' && e.target === document.body) {
    e.preventDefault();
    generate();
  }
  if (e.code === 'KeyL' && e.target === document.body) {
    toggleLockAll();
  }
  if (e.code === 'KeyA' && e.target === document.body) {
    toggleAnimation();
  }
});

// ─── Initialize ───
initAnimation(canvas, svg);
setSpeed(parseInt(sliderSpeed.value, 10) / 100);
exportSvgSection.style.display = currentMethod === 'radial' ? '' : 'none';
applyAspectRatio();
generate();
