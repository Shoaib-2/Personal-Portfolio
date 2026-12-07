import { imageAspect } from './earthFragments';

const foreground = [
  'a', 'button', 'input', 'textarea', 'select', 'label', 'summary', 'header', 'dialog',
  '[role="button"]', '[role="link"]', '[contenteditable="true"]', '[data-planet-hit]',
  '[data-hover-planet]:not([data-hover-planet=""])',
  'img', 'svg', 'p', 'h1', 'h2', 'h3', 'h4', 'li', 'pre', 'figcaption',
].join(',');

export function listenToEarth({ layer, horizon, button, renderer, samples }) {
  const controller = new AbortController();
  const passive = { capture: true, passive: true, signal: controller.signal };
  const impact = { x: .42, y: .48 * imageAspect };
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false, radius: .075 };
  let mode = 'idle', phase = 0, frame = 0, lastDraw = 0, lastMove = 0, expires = 0;
  let originPhase = 0, transitionStart = 0, touchStart;
  let suspended = Boolean(document.querySelector('[data-motion-paused="true"]'));

  function setSuspended(event) {
    suspended = event.detail === true;
    if (suspended) { touchStart = undefined; reset(); }
  }

  function changeMode(next, now) {
    if (next !== mode) {
      mode = next;
      originPhase = phase;
      transitionStart = now;
    }
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    phase = 0;
    mode = 'idle';
    expires = 0;
    pointer.active = false;
    pointer.vx = pointer.vy = 0;
    layer.dataset.earthState = 'idle';
    renderer.reset();
  }
  function draw(now) {
    if (document.hidden) { reset(); return; }
    const dt = Math.max(0, Math.min((now - lastDraw) / 1000, .04));
    lastDraw = now;
    if (expires && now >= expires) {
      expires = 0;
      pointer.active = false;
      changeMode('recovering', now);
    }
    const elapsed = Math.max(0, now - transitionStart);
    phase = mode === 'held' ? Math.min(1, originPhase + elapsed / 1080)
      : Math.max(0, originPhase - elapsed / 1040);
    if (mode === 'recovering' && phase === 0) { reset(); return; }
    pointer.vx *= Math.exp(-8 * dt);
    pointer.vy *= Math.exp(-8 * dt);
    renderer.draw(dt, phase, impact, pointer);
    layer.dataset.earthState = 'bursting';
    frame = requestAnimationFrame(draw);
  }
  function hold(x, y, timeLimit = 0) {
    if (suspended) return;
    const now = performance.now();
    if (mode === 'idle') {
      impact.x = x;
      impact.y = y;
      renderer.resize();
      lastDraw = now;
    }
    changeMode('held', now);
    expires = timeLimit ? now + timeLimit : 0;
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function leave() {
    pointer.active = false;
    if (mode === 'held' && !expires) expires = performance.now() + 135;
  }
  function point(event) {
    const box = horizon.getBoundingClientRect();
    if (!box.width || !box.height) return null;
    const u = (event.clientX - box.left) / box.width;
    const v = (event.clientY - box.top) / box.height;
    return { x: u, y: v * imageAspect, onSurface: samples.isSurface(u, v),
      radius: Math.max(.04, Math.min(.11, 85 / box.width)) };
  }
  function overContent(target) {
    return !(target instanceof Element) || Boolean(target.closest(foreground));
  }
  function follow(event) {
    if (suspended || event.pointerType === 'touch') return;
    if (event.buttons || overContent(event.target)) { leave(); return; }
    const p = point(event);
    if (!p || (!p.onSurface && (mode === 'idle' || !renderer.containsDust(p.x, p.y, p.radius * .66)))) {
      leave();
      return;
    }
    const now = performance.now();
    const dt = Math.max(1 / 60, (now - lastMove) / 1000);
    const clampSpeed = (speed) => Math.max(-1.45, Math.min(1.45, speed));
    pointer.vx = pointer.active ? clampSpeed((p.x - pointer.x) / dt) : 0;
    pointer.vy = pointer.active ? clampSpeed((p.y - pointer.y) / dt) : 0;
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.radius = p.radius;
    pointer.active = true;
    lastMove = now;
    hold(p.x, p.y);
  }
  function touchDown(event) {
    if (event.pointerType === 'touch' && event.isPrimary && !overContent(event.target)) {
      touchStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    } else {
      touchStart = undefined;
      leave();
    }
  }
  function touchUp(event) {
    if (event.pointerId !== touchStart?.id) return;
    const travel = Math.hypot(event.clientX - touchStart.x, event.clientY - touchStart.y);
    touchStart = undefined;
    // Native pan/zoom and link activation own this gesture. Only a completed
    // tap on exposed artwork plays a short, self-restoring visual sequence.
    if (travel > 9 || overContent(event.target)) return;
    const p = point(event);
    if (p?.onSurface) hold(p.x, p.y, 1900);
  }
  function cancel() {
    touchStart = undefined;
    expires = 0;
    leave();
  }
  function leaveWindow(event) { if (!event.relatedTarget) cancel(); }
  function keyboardBurst() {
    pointer.active = false;
    hold(.42, .48 * imageAspect, 2200);
  }
  function key(event) { if (event.key === 'Escape') cancel(); }
  function resize() { if (mode !== 'idle') renderer.resize(); }
  function visibilityChanged() { if (document.hidden) reset(); }
  // React marks ring and cloud hits during bubbling. Let the foreground finish
  // picking the current event before considering the Earth visible behind it.
  window.addEventListener('pointermove', follow, { ...passive, capture: false });
  window.addEventListener('pointerdown', touchDown, passive);
  window.addEventListener('pointerup', touchUp, passive);
  window.addEventListener('pointerout', leaveWindow, passive);
  window.addEventListener('pointercancel', cancel, passive);
  window.addEventListener('blur', cancel, passive);
  window.addEventListener('scroll', cancel, passive);
  window.addEventListener('resize', resize, passive);
  window.addEventListener('keydown', key, passive);
  document.addEventListener('visibilitychange', visibilityChanged, passive);
  window.addEventListener('portfolio:earth-suspended', setSuspended, { signal: controller.signal });
  button.addEventListener('click', keyboardBurst, { signal: controller.signal });
  return () => { controller.abort(); reset(); };
}
