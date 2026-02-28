/**
 * Layered radial gradient generator using SVG.
 * Inspired by the OpenAI homepage gradient (2020–2022).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

function randomHSL(baseHue, spread) {
  const h = ((baseHue + (Math.random() - 0.5) * spread) % 360 + 360) % 360;
  const s = 55 + Math.random() * 35;
  const l = 35 + Math.random() * 35;
  return `hsl(${h.toFixed(1)}, ${s.toFixed(0)}%, ${l.toFixed(0)}%)`;
}

function generatePalette(numColors = 4) {
  const baseHue = Math.random() * 360;
  const spread = 60 + Math.random() * 120;
  const colors = [];
  for (let i = 0; i < numColors; i++) {
    colors.push(randomHSL(baseHue, spread));
  }
  return { colors, baseHue };
}

/**
 * Create a single radial gradient layer with varied opacity behavior.
 * bold = true produces a more opaque, smaller, distinct shape.
 * bold = false produces a softer, larger, ambient wash.
 */
function createRadialLayer(defs, id, color1, color2, size, bold) {
  const gradId = `rg-${id}`;

  // Random focal point offset — bolder layers get more offset for asymmetry
  const focalSpread = bold ? 0.35 : 0.15;
  const fx = 0.5 + (Math.random() - 0.5) * focalSpread;
  const fy = 0.5 + (Math.random() - 0.5) * focalSpread;

  const grad = document.createElementNS(SVG_NS, 'radialGradient');
  grad.setAttribute('id', gradId);
  grad.setAttribute('cx', '0.5');
  grad.setAttribute('cy', '0.5');
  grad.setAttribute('r', '0.5');
  grad.setAttribute('fx', fx.toFixed(3));
  grad.setAttribute('fy', fy.toFixed(3));

  if (bold) {
    // Bold: solid center → intermediate hold → fade to transparent
    const centerOpacity = 0.7 + Math.random() * 0.3;
    const midOffset = 30 + Math.floor(Math.random() * 30);

    const s1 = document.createElementNS(SVG_NS, 'stop');
    s1.setAttribute('offset', '0%');
    s1.setAttribute('stop-color', color1);
    s1.setAttribute('stop-opacity', centerOpacity.toFixed(2));

    const s2 = document.createElementNS(SVG_NS, 'stop');
    s2.setAttribute('offset', `${midOffset}%`);
    s2.setAttribute('stop-color', color1);
    s2.setAttribute('stop-opacity', (centerOpacity * 0.6).toFixed(2));

    const s3 = document.createElementNS(SVG_NS, 'stop');
    s3.setAttribute('offset', '100%');
    s3.setAttribute('stop-color', color2);
    s3.setAttribute('stop-opacity', '0');

    grad.append(s1, s2, s3);
  } else {
    // Ambient: gentle transparent wash
    const centerOpacity = 0.25 + Math.random() * 0.3;

    const s1 = document.createElementNS(SVG_NS, 'stop');
    s1.setAttribute('offset', '0%');
    s1.setAttribute('stop-color', color1);
    s1.setAttribute('stop-opacity', centerOpacity.toFixed(2));

    const s2 = document.createElementNS(SVG_NS, 'stop');
    s2.setAttribute('offset', '100%');
    s2.setAttribute('stop-color', color2);
    s2.setAttribute('stop-opacity', '0');

    grad.append(s1, s2);
  }

  defs.append(grad);

  // Random transforms
  const cx = size / 2;
  const cy = size / 2;
  const scaleX = 0.8 + Math.random() * 1.2;
  const scaleY = 0.8 + Math.random() * 1.2;
  const rotation = Math.random() * 360;
  const tx = (Math.random() - 0.5) * size * 0.5;
  const ty = (Math.random() - 0.5) * size * 0.5;

  // Bold layers are smaller and more concentrated; ambient are larger
  const baseR = bold
    ? size * (0.2 + Math.random() * 0.25)
    : size * (0.45 + Math.random() * 0.35);
  // Vary rx/ry independently for more elliptical shapes
  const rxBase = baseR * (0.7 + Math.random() * 0.6);
  const ryBase = baseR * (0.7 + Math.random() * 0.6);

  const ellipse = document.createElementNS(SVG_NS, 'ellipse');
  ellipse.setAttribute('cx', cx.toString());
  ellipse.setAttribute('cy', cy.toString());
  ellipse.setAttribute('rx', rxBase.toFixed(0));
  ellipse.setAttribute('ry', ryBase.toFixed(0));
  ellipse.setAttribute('fill', `url(#${gradId})`);
  ellipse.setAttribute(
    'transform',
    `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) rotate(${rotation.toFixed(1)}, ${cx}, ${cy}) scale(${scaleX.toFixed(2)}, ${scaleY.toFixed(2)})`
  );

  // Store animation parameters for the animation loop
  ellipse.dataset.animTx = tx.toFixed(2);
  ellipse.dataset.animTy = ty.toFixed(2);
  ellipse.dataset.animRotation = rotation.toFixed(2);
  ellipse.dataset.animScaleX = scaleX.toFixed(3);
  ellipse.dataset.animScaleY = scaleY.toFixed(3);
  ellipse.dataset.animCx = cx.toString();
  ellipse.dataset.animCy = cy.toString();
  // Each layer gets unique drift speeds for organic variety
  ellipse.dataset.animRotSpeed = ((Math.random() - 0.5) * 20).toFixed(3);   // deg/sec (±10)
  ellipse.dataset.animDriftX = ((Math.random() - 0.5) * 200).toFixed(2);    // px amplitude (±100)
  ellipse.dataset.animDriftY = ((Math.random() - 0.5) * 200).toFixed(2);    // px amplitude (±100)
  ellipse.dataset.animScalePulse = (0.08 + Math.random() * 0.12).toFixed(4); // amplitude (0.08–0.20)
  ellipse.dataset.animPhase = (Math.random() * Math.PI * 2).toFixed(3);     // unique phase offset

  return ellipse;
}

/**
 * Merge locked palette colors with freshly generated ones.
 * lockedColors is a sparse array: non-null entries stay, nulls get new values.
 */
function mergeLockedPalette(lockedColors, numColors) {
  if (!lockedColors || lockedColors.every((c) => c === null)) {
    return generatePalette(numColors);
  }

  const { colors: fresh } = generatePalette(lockedColors.length);
  const colors = lockedColors.map((locked, i) => locked || fresh[i]);
  return { colors, baseHue: 0 };
}

/**
 * Render layered radial gradient into an SVG element.
 * Accepts width/height for non-square aspect ratios.
 * Returns the palette used.
 */
export function renderRadialGradient(svgEl, options = {}) {
  const {
    width = 1200,
    height = 1200,
    numLayers = 8 + Math.floor(Math.random() * 6),
    numColors = 3 + Math.floor(Math.random() * 3),
    lockedColors = null,
  } = options;

  const size = Math.max(width, height);

  // Update viewBox for aspect ratio
  svgEl.setAttribute('viewBox', `0 0 ${width} ${height}`);

  // Clear previous
  svgEl.innerHTML = '';

  const defs = document.createElementNS(SVG_NS, 'defs');
  svgEl.append(defs);

  // lockedColors is a sparse array: non-null entries are pinned, nulls get regenerated
  const { colors } = mergeLockedPalette(lockedColors, numColors);

  // Background: pick from the final palette
  const bgColor = colors[Math.floor(Math.random() * colors.length)];

  const bgRect = document.createElementNS(SVG_NS, 'rect');
  bgRect.setAttribute('width', width.toString());
  bgRect.setAttribute('height', height.toString());
  bgRect.setAttribute('fill', bgColor);
  svgEl.append(bgRect);

  // Layer ordering: ambient layers first (background wash), bold layers on top
  const ambientCount = Math.floor(numLayers * 0.4);
  const boldCount = numLayers - ambientCount;

  // Ambient layers — large, soft, background wash
  for (let i = 0; i < ambientCount; i++) {
    const c1 = colors[Math.floor(Math.random() * colors.length)];
    const c2 = colors[Math.floor(Math.random() * colors.length)];
    const layer = createRadialLayer(defs, i, c1, c2, size, false);
    svgEl.append(layer);
  }

  // Bold layers — smaller, more opaque, distinct composite shapes
  for (let i = 0; i < boldCount; i++) {
    const c1 = colors[Math.floor(Math.random() * colors.length)];
    const c2 = colors[Math.floor(Math.random() * colors.length)];
    const layer = createRadialLayer(defs, ambientCount + i, c1, c2, size, true);
    svgEl.append(layer);
  }

  return colors;
}

/**
 * Animate all radial layers by updating transforms based on elapsed time.
 * Each layer drifts, rotates, and pulses independently for organic motion.
 */
export function animateRadialFrame(svgEl, time) {
  const ellipses = svgEl.querySelectorAll('ellipse');
  for (const el of ellipses) {
    const baseTx = parseFloat(el.dataset.animTx);
    const baseTy = parseFloat(el.dataset.animTy);
    const baseRot = parseFloat(el.dataset.animRotation);
    const baseSx = parseFloat(el.dataset.animScaleX);
    const baseSy = parseFloat(el.dataset.animScaleY);
    const cx = parseFloat(el.dataset.animCx);
    const cy = parseFloat(el.dataset.animCy);
    const rotSpeed = parseFloat(el.dataset.animRotSpeed);
    const driftX = parseFloat(el.dataset.animDriftX);
    const driftY = parseFloat(el.dataset.animDriftY);
    const pulse = parseFloat(el.dataset.animScalePulse);
    const phase = parseFloat(el.dataset.animPhase);

    // Sinusoidal drift keeps layers within bounds — faster frequencies for visible motion
    const tx = baseTx + Math.sin(time * 0.7 + phase) * driftX;
    const ty = baseTy + Math.cos(time * 0.6 + phase) * driftY;
    const rot = baseRot + time * rotSpeed;
    const sx = baseSx + Math.sin(time * 0.9 + phase) * pulse;
    const sy = baseSy + Math.cos(time * 0.8 + phase) * pulse;

    el.setAttribute(
      'transform',
      `translate(${tx.toFixed(1)}, ${ty.toFixed(1)}) rotate(${rot.toFixed(1)}, ${cx}, ${cy}) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`
    );
  }
}

/**
 * Export the SVG element as a string for copying.
 */
export function exportSVG(svgEl) {
  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', SVG_NS);
  return new XMLSerializer().serializeToString(clone);
}
