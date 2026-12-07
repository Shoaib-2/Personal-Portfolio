'use client';

import { useEffect, useRef } from 'react';
import { listenToProjectFlight } from './projectHorizonFlight';
import styles from './SiteBackground.module.css';

function mountEarth(layer, horizon, button) {
  let disposed = false;
  let renderer, unlisten, samples, restart;
  const canvas = document.createElement('canvas');
  let gl;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power',
    });
  } catch {
    return undefined;
  }
  if (!gl) return undefined;

  function showPoster() {
    button.hidden = true;
    unlisten?.();
    unlisten = undefined;
    renderer?.dispose();
    renderer = undefined;
    canvas.remove();
    layer.dataset.earthState = 'idle';
  }
  function fallback(error) {
    showPoster();
    if (!disposed && !gl.isContextLost()) console.warn('Earth is using its static photograph.', error);
  }
  function onLost(event) {
    event.preventDefault();
    showPoster();
  }
  function onRestored() { restart?.(); }
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  const image = new Image();
  image.src = '/space/earth-horizon.webp';
  Promise.all([image.decode(), import('../lib/earthFragments'), import('../lib/earthRenderer'),
    import('../lib/earthInteraction')]).then(([, fragments, graphics, interaction]) => {
    if (disposed) return;
    samples = fragments.sampleEarth(image);
    restart = () => {
      if (disposed || gl.isContextLost()) return;
      try {
        renderer = graphics.createEarthRenderer(canvas, gl, image, samples);
        horizon.append(canvas);
        unlisten = interaction.listenToEarth({ layer, horizon, button, renderer, samples });
        button.hidden = false;
      } catch (error) {
        fallback(error);
      }
    };
    restart();
  }).catch((error) => { if (!disposed) fallback(error); });
  return () => {
    disposed = true;
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    showPoster();
    // A visitor may switch motion settings repeatedly without leaving the page.
    if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

export default function SiteBackground() {
  const layer = useRef(null);
  const plane = useRef(null);
  const horizon = useRef(null);
  const button = useRef(null);
  useEffect(() => listenToProjectFlight(layer.current, plane.current, horizon.current), []);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)');
    let dispose;
    function sync() {
      dispose?.();
      dispose = media.matches ? mountEarth(layer.current, horizon.current, button.current) : undefined;
    }
    sync();
    media.addEventListener('change', sync);
    return () => {
      media.removeEventListener('change', sync);
      dispose?.();
    };
  }, []);

  return <>
    <div ref={layer} className={styles.sky} data-site-background="" data-earth-state="idle" aria-hidden="true">
      <div ref={plane} className={styles.plane}>
        <div ref={horizon} className={styles.horizon} data-earth-horizon="">
          <div className={styles.surface} />
        </div>
      </div>
    </div>
    <button ref={button} className={styles.earthControl} type="button" hidden>Disperse Earth</button>
  </>;
}
