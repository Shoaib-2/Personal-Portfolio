import { lazy, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import Image from 'next/image';
import { planets } from '../lib/planetScene';
import usePlanetBreakup from './usePlanetBreakup';
import SceneDecoration from './SceneDecoration';
import styles from './SpaceJourney.module.css';

const BackgroundCanvas = lazy(() => import('./BackgroundCanvas'));

function Arrow({ diagonal = false }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={diagonal ? 'M5 19 19 5M7 5h12v12' : 'M12 4v15m-6-6 6 6 6-6'} />
  </svg>;
}

function PlanetScene() {
  const [available, setAvailable] = useState(false);
  const [paused, setPaused] = useState(false);
  const { entries, hovered, states, hover, pulse, clear } = usePlanetBreakup();
  const pointer = useRef({ active: false, x: 0, y: 0 });
  const pick = useRef(null);
  const contact = useRef([0, 0, 1]);
  const targets = useRef({});
  const stage = useRef(null);
  const focusedPlanet = useRef(false);

  const clearInteraction = useCallback(() => {
    pointer.current.active = false;
    focusedPlanet.current = false;
    if (stage.current) delete stage.current.dataset.hoverPlanet;
    clear();
  }, [clear]);
  const onAvailability = useCallback((ready) => {
    setAvailable(ready);
    if (!ready) clearInteraction();
  }, [clearInteraction]);

  useEffect(() => {
    if (!paused) return;
    // The layout owns Earth on every route. Release its pause when this hero unmounts.
    const signal = (suspended) => window.dispatchEvent(new CustomEvent('portfolio:earth-suspended', { detail: suspended }));
    signal(true);
    return () => { signal(false); };
  }, [paused]);

  function point(event) {
    if (!available || paused) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = 2 * (event.clientX - box.left) / box.width - 1;
    const y = 1 - 2 * (event.clientY - box.top) / box.height;
    Object.assign(pointer.current, { x, y, active: true });
    const hit = pick.current?.(x, y, hovered.current, contact.current) ?? null;
    hover(hit, contact.current);
    // The shared Earth horizon is also visible through the stage. Identify precisely
    // which foreground pixels belong to a globe, ring or existing debris cloud.
    if (hit) event.currentTarget.dataset.hoverPlanet = hit;
    else delete event.currentTarget.dataset.hoverPlanet;
  }

  function leave() {
    pointer.current.active = false;
    if (stage.current) delete stage.current.dataset.hoverPlanet;
    hover(null);
  }

  const releaseOnScroll = useEffectEvent(leave);
  useEffect(() => {
    if (!available) return;
    // The camera and artwork move under a stationary pointer during native scrolling.
    // Let the previous cloud reform until a fresh pointer sample identifies a hit.
    function release() { if (pointer.current.active) releaseOnScroll(); }
    window.addEventListener('scroll', release, { passive: true });
    return () => window.removeEventListener('scroll', release);
  }, [available]);

  function toggleMotion() {
    clearInteraction();
    setPaused((value) => !value);
  }

  return (
    <section className={styles.scene} aria-label="Interactive planets"
      data-ready={available} data-motion-paused={paused}>
      <div ref={stage} className={styles.stage} onPointerMove={point} onPointerDown={point} onPointerLeave={leave}
        onPointerCancel={leave} onPointerUp={(event) => { if (event.pointerType === 'touch') leave(event); }}>
        <Image className={styles.poster} src="/space/planetary-system.webp" alt="" fill sizes="(max-width: 740px) 100vw, 58vw" fetchPriority="high" loading="eager" />
        <SceneDecoration className={styles.canvas}>
          <BackgroundCanvas entries={entries} hovered={hovered} focusedPlanetRef={focusedPlanet}
            pointerRef={pointer} pickRef={pick} targetsRef={targets}
            paused={paused} onAvailability={onAvailability} onSceneHidden={clearInteraction} />
        </SceneDecoration>
        {available && planets.map((planet) => (
          <div key={planet.id} className={styles.target} ref={(node) => { targets.current[planet.id] = node; }}
            style={{ left: `${planet.x * 100}%`, top: `${planet.y * 100}%`, '--diameter': `${planet.diameter * 100}cqmin` }}>
            <button type="button" className={styles.planetHit} aria-label={`Disperse ${planet.label}`}
              disabled={paused} data-planet-hit={planet.id} data-state={states[planet.id] ? 'bursting' : 'idle'}
              onFocus={(event) => { focusedPlanet.current = event.currentTarget.matches(':focus-visible'); }}
              onBlur={() => { focusedPlanet.current = false; }}
              onClick={() => pulse(planet.id)} />
          </div>
        ))}
      </div>
      {available && (
        <div className={styles.legend}>
          <span className={styles.hint}>
            {paused ? 'Planet motion paused' : <>
              <span className={styles.mouseHint}>Hover to break a planet. Stir its dust.</span>
              <span className={styles.touchHint}>Touch a planet to scatter it</span>
              <span className={styles.keyHint}>Press Enter or Space to scatter a planet</span>
            </>}
          </span>
          <button className={styles.motion} aria-label={paused ? 'Resume planet motion' : 'Pause planet motion'} type="button" onClick={toggleMotion}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={paused ? 'M8 4 20 12 8 20Z' : 'M6 4h4v16H6zM14 4h4v16h-4z'} />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}

export default function Hero() {
  return (
    <section className={styles.journey} aria-labelledby="portfolio-name">
      <div className={styles.inner}>
        <div className={styles.copy}>
          <h1 id="portfolio-name">Shoaib{' '}<span>Mohammed</span></h1>
          <p>I’m an AI software engineer who likes making complicated things easier to use. I’ve built a tool that lets you watch a sorting algorithm work step by step and a desktop app that helps you tailor a CV to a role.</p>
          <p>My background in frontend and full-stack engineering shapes how I build with AI today. I care about what happens after the model responds. Can you understand the answer, check it and decide what to do next?</p>
          <div className={styles.actions}>
            <a href="#projects" className={styles.primary}>Explore my projects <Arrow /></a>
            <a href="#signal-lab" className={styles.secondary}>Play with AI <Arrow diagonal /></a>
          </div>
        </div>
        <PlanetScene />
      </div>
    </section>
  );
}
