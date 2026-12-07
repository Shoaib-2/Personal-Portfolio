// Coordinates use the width of the photograph as one world unit on both axes.
// This keeps a circular impulse circular after the responsive horizon has scaled.
export const imageAspect = 482 / 1536;

function seededRandom() {
  let state = 581921;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function maxChannel(pixels, i) {
  return Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
}

export function sampleEarth(image) {
  const sampler = document.createElement('canvas');
  sampler.width = 512;
  sampler.height = Math.round(512 * imageAspect);
  const context = sampler.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Earth image sampling is unavailable.');
  context.drawImage(image, 0, 0, sampler.width, sampler.height);
  const { width, height, data } = context.getImageData(0, 0, sampler.width, sampler.height);
  const random = seededRandom();
  const origins = [];
  const colours = [];
  const flights = [];
  const sizes = [];

  function indexAt(u, v) {
    return 4 * (Math.floor(v * height) * width + Math.floor(u * width));
  }

  function isSurface(u, v) {
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    return maxChannel(data, indexAt(u, v)) > 25;
  }

  // Sample the daylit limb, sea and cloud cover directly. Neither the empty
  // black pixels in the photograph nor the starfield can supply any debris.
  for (let row = 0; row < 107; row++) {
    for (let column = 0; column < 342; column++) {
      const u = (column + random()) / 342;
      const v = (row + random()) / 107;
      const i = indexAt(u, v);
      if (maxChannel(data, i) <= 13) continue;
      const depth = random();
      const jet = .035 + .11 * depth;
      // The main ejecta fan follows the curvature of the hemisphere. A coherent
      // ripple along a surface band keeps neighbouring material recognisable.
      const band = Math.sin(u * 23 + v * 6);
      origins.push(u, v * imageAspect);
      flights.push((u - .46) * jet + (random() - .5) * .055 + band * .024,
        -jet * (.52 + random()) + band * .015, random() * Math.PI * 2);
      colours.push(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
      sizes.push(.62 + depth * depth * 2.95);
    }
  }
  return {
    isSurface,
    origins: Float32Array.from(origins), colours: Float32Array.from(colours),
    flights: Float32Array.from(flights), sizes: Float32Array.from(sizes),
  };
}

export function makeCrust() {
  const random = seededRandom();
  const columns = 45, rows = 16;
  const corners = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (_, column) => [
      (column + (column > 0 && column < columns ? (random() - .5) * .7 : 0)) / columns,
      (row + (row > 0 && row < rows ? (random() - .5) * .7 : 0)) / rows,
    ]));
  const triangles = [];
  function shard(a, b, c) {
    const x = (a[0] + b[0] + c[0]) / 3;
    const y = (a[1] + b[1] + c[1]) / 3;
    const seed = random();
    for (const point of [a, b, c]) triangles.push(...point, x, y, seed);
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = corners[row][column], b = corners[row][column + 1];
      const c = corners[row + 1][column], d = corners[row + 1][column + 1];
      if (random() < .5) { shard(a, b, c); shard(b, d, c); }
      else { shard(a, b, d); shard(a, d, c); }
    }
  }
  return Float32Array.from(triangles);
}

export function createDustMotion({ origins, flights, sizes }) {
  const positions = origins.slice();
  const offsets = new Float32Array(origins.length);
  const velocities = new Float32Array(origins.length);
  let wobbleTime = 0;
  function reset() {
    offsets.fill(0);
    velocities.fill(0);
    wobbleTime = 0;
  }
  function advance(dt, phase, impact, pointer) {
    wobbleTime += dt;
    const damping = Math.exp(-3.6 * dt);
    const radiusSquared = pointer.radius * pointer.radius;
    for (let i = 0; i < sizes.length; i++) {
      const p = i * 2, f = i * 3;
      const x = origins[p], y = origins[p + 1];
      const dx = x - impact.x, dy = y - impact.y;
      const front = Math.max(0, phase * 1.32 - Math.sqrt(dx * dx + dy * dy) * .62);
      const spread = 1 - Math.exp(-2.5 * front);
      const angle = flights[f + 2] + wobbleTime * .55;
      const px = x + spread * (flights[f] + .007 * Math.cos(angle));
      const py = y + spread * (flights[f + 1] + .005 * Math.sin(angle));
      let vx = velocities[p] - offsets[p] * 7 * dt;
      let vy = velocities[p + 1] - offsets[p + 1] * 7 * dt;
      const rx = px + offsets[p] - pointer.x, ry = py + offsets[p + 1] - pointer.y;
      const distanceSquared = rx * rx + ry * ry;
      if (pointer.active && distanceSquared < radiusSquared && spread > 0) {
        const distance = Math.sqrt(distanceSquared);
        const weight = (1 - distance / pointer.radius) ** 2 * spread;
        const force = weight * dt / Math.max(.0015, distance);
        // Carry the hand's momentum into displaced material. Angular and radial
        // terms keep lighter grains flowing around a slowly moving fingertip.
        vx += (rx * 1.25 - ry * .85) * force + pointer.vx * weight * dt * 13;
        vy += (ry * 1.25 + rx * .85) * force + pointer.vy * weight * dt * 13;
      }
      velocities[p] = vx * damping;
      velocities[p + 1] = vy * damping;
      offsets[p] += velocities[p] * dt;
      offsets[p + 1] += velocities[p + 1] * dt;
      positions[p] = px + offsets[p] * phase;
      positions[p + 1] = py + offsets[p + 1] * phase;
    }
  }
  return { positions, advance, reset };
}
