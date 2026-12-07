// The five framings sample the original photograph, in itinerary order. The
// coordinates describe photographic composition rather than geographic latitude.
const framings = [
  { u: .35, v: .49, height: .92 },
  { u: .60, v: .41, height: 1.15 },
  { u: .46, v: .61, height: 1.05 },
  { u: .27, v: .59, height: 1.14 },
  { u: .55, v: .42, height: .94 },
];

const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

export function listenToProjectFlight(layer, plane, horizon) {
  const media = matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
  let progress = 0, weight = 0;
  let paused = Boolean(document.querySelector('[data-motion-paused="true"]'));

  function reset() {
    plane.style.removeProperty('transform');
    layer.style.removeProperty('--flight-light');
    layer.style.removeProperty('--flight-weight');
    delete layer.dataset.projectFlight;
  }

  function render() {
    if (paused || !media.matches || weight === 0) { reset(); return; }
    const width = layer.clientWidth, height = layer.clientHeight;
    const photoWidth = horizon.offsetWidth, photoHeight = horizon.offsetHeight;
    if (!photoWidth || !photoHeight || !height) return;
    const mobile = width <= 700 && height > width;
    const leg = Math.min(Math.floor(progress), framings.length - 2);
    const t = progress - leg, arrival = smooth(t);
    const a = framings[leg], b = framings[leg + 1];
    const climb = Math.sin(Math.PI * t) ** 2;
    const bank = Math.sin(Math.PI * 2 * t) * climb;

    // Pull back to reveal the limb midway across the ocean, then descend through
    // a different bank of terrain. All three curves have zero velocity at a stop.
    const projectedHeight = mix(a.height, b.height, arrival) * (1 - .31 * climb);
    const zoom = height * projectedHeight / photoHeight;
    const u = mix(a.u, b.u, arrival) + .047 * bank;
    const v = mix(a.v, b.v, arrival) - .085 * climb;
    const targetX = width * ((mobile ? .45 : .735) + (mobile ? .07 : .045) * bank);
    const targetY = mobile
      ? Math.min(height * .30, 242) + height * .06 * climb
      : height * (.61 + .092 * climb);
    const originalX = horizon.offsetLeft + (u - .5) * photoWidth;
    const originalY = horizon.offsetTop + v * photoHeight;

    // Both the Earth and its debris live in this translated/scaled plane. The
    // axis-aligned bounding box remains a valid inverse map for dust picking.
    // Scale about the viewport's bottom centre, so entering the track feels
    // like gaining altitude from the existing horizon instead of a hard cut.
    const x = targetX - (width / 2 + (originalX - width / 2) * zoom);
    const y = targetY - (height + (originalY - height) * zoom);
    const blend = smooth(weight);
    plane.style.transform = `translate3d(${(x * blend).toFixed(2)}px,${(y * blend).toFixed(2)}px,0) scale(${mix(1, zoom, blend).toFixed(5)})`;
    layer.style.setProperty('--flight-light', mix(.22, .96, blend).toFixed(4));
    layer.style.setProperty('--flight-weight', blend.toFixed(4));
    layer.dataset.projectFlight = 'active';
  }

  function onFlight({ detail }) {
    if (!Number.isFinite(detail?.progress) || !Number.isFinite(detail?.weight)) return;
    progress = clamp(detail.progress, 0, framings.length - 1);
    weight = clamp(detail.weight, 0, 1);
    render();
  }
  function onPause(event) { paused = event.detail === true; render(); }
  // The scroll owner already coalesces input into animation frames. Listening
  // here also handles hash jumps and back navigation without a second frame loop.
  window.addEventListener('portfolio:earth-flight', onFlight);
  window.addEventListener('portfolio:earth-suspended', onPause);
  window.addEventListener('resize', render, { passive: true });
  media.addEventListener('change', render);
  return () => {
    window.removeEventListener('portfolio:earth-flight', onFlight);
    window.removeEventListener('portfolio:earth-suspended', onPause);
    window.removeEventListener('resize', render);
    media.removeEventListener('change', render);
    reset();
  };
}
