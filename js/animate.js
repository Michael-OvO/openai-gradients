/**
 * Animation engine for gradient motion.
 *
 * Heightmap: GPU-accelerated CSS hue-rotate (smooth, no pixelation).
 * Radial:    drifts / rotates / pulses SVG ellipse layers.
 */

import { animateRadialFrame } from './radial.js';

let _rafId = null;
let _running = false;
let _speed = 0.5;          // 0 → 1 normalized speed
let _startTime = null;
let _hueRotation = 0;      // current heightmap hue-rotate degrees

// External refs set once via init()
let _method = 'heightmap';
let _canvas = null;
let _svg = null;

/**
 * Initialize animation targets. Call once after DOM is ready.
 */
export function initAnimation(canvas, svg) {
  _canvas = canvas;
  _svg = svg;
}

/**
 * Start the animation loop.
 * @param {string} method - 'heightmap' or 'radial'
 */
export function startAnimation(method) {
  _method = method;
  _startTime = performance.now();
  _running = true;
  tick();
}

/**
 * Stop the animation loop.
 * Clears the CSS hue-rotate filter on the heightmap canvas.
 */
export function stopAnimation() {
  _running = false;
  if (_rafId !== null) {
    cancelAnimationFrame(_rafId);
    _rafId = null;
  }
  // Clear CSS filter when stopping
  if (_canvas) _canvas.style.filter = '';
  _hueRotation = 0;
}

/**
 * Is the animation currently running?
 */
export function isAnimating() {
  return _running;
}

/**
 * Get current hue-rotate degrees (for export compositing).
 */
export function getHueRotation() {
  return _hueRotation;
}

/**
 * Set animation speed (0–1). Affects both methods proportionally.
 */
export function setSpeed(s) {
  _speed = Math.max(0, Math.min(1, s));
}

// ─── Internal loop ───

function tick() {
  if (!_running) return;

  const elapsed = (performance.now() - _startTime) / 1000; // seconds
  const t = elapsed * mapSpeed(_speed);

  if (_method === 'heightmap' && _canvas) {
    // GPU-accelerated hue rotation — smooth at any resolution
    _hueRotation = (t * 18) % 360;  // ~18 deg/sec at speed=0.5
    _canvas.style.filter = `hue-rotate(${_hueRotation.toFixed(1)}deg)`;
  } else if (_method === 'radial' && _svg) {
    animateRadialFrame(_svg, t);
  }

  _rafId = requestAnimationFrame(tick);
}

/**
 * Map the 0–1 speed slider to a multiplier for animation rate.
 * Range: 0.15× (very slow) → 3× (fast).
 * Uses an exponential curve so the middle feels natural.
 */
function mapSpeed(s) {
  return 0.15 * Math.pow(20, s);
}
