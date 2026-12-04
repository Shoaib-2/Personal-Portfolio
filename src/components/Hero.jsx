import { lazy, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { projects } from '../constants';
import SceneDecoration from './SceneDecoration';
import styles from './SpaceJourney.module.css';

const BackgroundCanvas = lazy(() => import('./BackgroundCanvas'));
const scenery = {
  resumerocket: 'rings',
  curalink: 'ocean',
  rankforge: 'eclipse',
  sendstream: 'binary',
  'sort-your-life-with-algo': 'moon',
};

function Arrow({ direction = 'right' }) {
  const paths = {
    right: 'M4 12h15m-6-6 6 6-6 6',
    left: 'M20 12H5m6-6-6 6 6 6',
    down: 'M12 4v15m-6-6 6 6 6-6',
    diagonal: 'M5 19 19 5M7 5h12v12',
  };
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[direction]} />
    </svg>
  );
}

function flightBounds(journey, stage) {
  // CSS enables the pinned flight only when the viewport fits it and motion is welcome.
  const layout = getComputedStyle(stage);
  if (layout.position !== 'sticky') return null;
  const distance = journey.offsetHeight - stage.offsetHeight;
  if (distance <= 0) return null;
  return { start: window.scrollY + journey.getBoundingClientRect().top - parseFloat(layout.top), distance };
}

export default function Hero() {
  const journey = useRef(null);
  const stage = useRef(null);
  const progressRef = useRef(0);
  const steeringRef = useRef({ x: 0, y: 0 });
  const timedFlight = useRef(false);
  const [available, setAvailable] = useState(false);
  const [mode, setMode] = useState('idle');
  const [destination, setDestination] = useState(0);
  const last = projects.length - 1;
  const project = projects[destination];

  useEffect(() => {
    const section = journey.current;
    const viewport = stage.current;
    let frame = 0;
    let visible = true;
    function update() {
      frame = 0;
      if (!visible || timedFlight.current) return;
      const bounds = flightBounds(section, viewport);
      if (!bounds || last < 1) return;
      const progress = Math.max(0, Math.min(1, (window.scrollY - bounds.start) / bounds.distance));
      progressRef.current = progress;
      viewport.style.setProperty('--flight-progress', progress.toFixed(4));
      setDestination(Math.round(progress * last));
    }
    function schedule() {
      if (visible && !frame) frame = requestAnimationFrame(update);
    }
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }) : null;
    observer?.observe(section);
    schedule();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      observer?.disconnect();
      motion.removeEventListener('change', schedule);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, [last]);

  useEffect(() => {
    if (mode !== 'playing') return;
    let frame = 0;
    let launchTime;
    const launchProgress = progressRef.current;
    const steering = steeringRef.current;
    timedFlight.current = true;
    const bounds = flightBounds(journey.current, stage.current);
    function pause() { setMode('paused'); }
    function onKey(event) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const direction = event.key === 'ArrowRight' ? 1 : -1;
        steering.x = Math.max(-1, Math.min(1, steering.x + direction * .28));
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Escape'].includes(event.key)) pause();
    }
    function fly(now) {
      launchTime ??= now;
      const progress = Math.min(1, launchProgress + (now - launchTime) / 32000);
      progressRef.current = progress;
      setDestination(Math.round(progress * last));
      if (bounds) window.scrollTo({ top: bounds.start + progress * bounds.distance, behavior: 'instant' });
      if (progress === 1) setMode('complete');
      else frame = requestAnimationFrame(fly);
    }
    if (available) frame = requestAnimationFrame(fly);
    else frame = requestAnimationFrame(pause);
    // A wheel, touch scroll, focus leaving the scene or hidden tab immediately gives navigation back to the visitor.
    const section = journey.current;
    const onFocus = (event) => { if (!section.contains(event.target)) pause(); };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) pause(); });
    observer.observe(stage.current);
    window.addEventListener('wheel', pause, { passive: true });
    window.addEventListener('touchmove', pause, { passive: true });
    window.addEventListener('resize', pause);
    window.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocus);
    document.addEventListener('visibilitychange', pause);
    return () => {
      timedFlight.current = false;
      steering.x = 0;
      steering.y = 0;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('wheel', pause);
      window.removeEventListener('touchmove', pause);
      window.removeEventListener('resize', pause);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [mode, available, last]);

  function steer(event) {
    if (mode !== 'playing' || event.target.closest('button, a')) return;
    if (event.pointerType === 'touch' && event.type !== 'pointerdown') return;
    const rect = stage.current.getBoundingClientRect();
    steeringRef.current.x = Math.max(-1, Math.min(1, 2 * (event.clientX - rect.left) / rect.width - 1));
    steeringRef.current.y = Math.max(-1, Math.min(1, 1 - 2 * (event.clientY - rect.top) / rect.height));
  }

  function toggleFlyby() {
    if (mode === 'playing') { setMode('paused'); return; }
    if (progressRef.current > .995) progressRef.current = 0;
    if (!flightBounds(journey.current, stage.current)) journey.current.scrollIntoView({ behavior: 'instant' });
    setMode('playing');
  }

  function visit(index) {
    if (last < 0) return;
    setMode('idle');
    const next = (index + projects.length) % projects.length;
    progressRef.current = last > 0 ? next / last : 0;
    const bounds = flightBounds(journey.current, stage.current);
    if (bounds && last > 0) {
      // A manual jump chooses one stop immediately. The camera animates that single flight.
      window.scrollTo({ top: bounds.start + bounds.distance * next / last, behavior: 'instant' });
    }
    setDestination(next);
  }

  return (
    <section ref={journey} className={styles.journey} aria-labelledby="portfolio-name">
      {/* Give a sky tap a focus target inside the scene. Otherwise it focuses main and pauses the flight. */}
      <div ref={stage} className={styles.stage} tabIndex={-1} data-playing={mode === 'playing'} onPointerMove={steer} onPointerDown={steer}>
        <div className={styles.space} aria-hidden="true">
          <div className={styles.camera}>
            {projects.map(({ slug }, index) => (
              <div key={slug} className={styles.plate} data-active={destination === index}>
                <Image src={`/space/${scenery[slug] ?? 'rings'}.webp`} alt="" fill sizes="100vw"
                  loading={index === 0 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : 'low'} />
              </div>
            ))}
          </div>
          <SceneDecoration className={styles.stars}><BackgroundCanvas progressRef={progressRef} steeringRef={steeringRef} onAvailability={setAvailable} /></SceneDecoration>
        </div>
        <div className={styles.inner}>
          <div className={styles.copy}>
            <h1 id="portfolio-name">Shoaib{' '}<span>Mohammed</span></h1>
            <p>I’m an AI software engineer who likes making complicated things easier to use. I’ve built a tool that lets you watch a sorting algorithm work step by step and a desktop app that helps you tailor a CV to a role.</p>
            <p>My background in frontend and full-stack engineering shapes how I build with AI today. I care about what happens after the model responds. Can you understand the answer, check it and decide what to do next?</p>
            <div className={styles.actions}>
              <a href="#projects" className={styles.primary}>Explore my projects <Arrow direction="down" /></a>
              <a href="#signal-lab" className={styles.secondary}>Play with AI <Arrow direction="diagonal" /></a>
            </div>
          </div>
          {project && (
            <div className={styles.flightBar} role="region" aria-label="Project flight path">
              <div className={styles.current} aria-live="polite" aria-atomic="true">
                <div className={styles.counter}><i aria-hidden="true" />Destination {String(destination + 1).padStart(2, '0')} / {String(projects.length).padStart(2, '0')}</div>
                <Link href={`/projects/${project.slug}`} className={styles.projectLink}>{project.name}<Arrow direction="diagonal" /></Link>
              </div>
              <div className={styles.stops} role="group" aria-label="Choose a destination">
                {projects.map(({ name, slug }, index) => (
                  <button key={slug} type="button" aria-label={`Fly to ${name}`} aria-pressed={destination === index} onClick={() => visit(index)}>
                    <i aria-hidden="true" />
                    <span className={styles.stopName}>{name}</span>
                    <span aria-hidden="true" className={styles.stopNumber}>{String(index + 1).padStart(2, '0')}</span>
                  </button>
                ))}
              </div>
              <div className={styles.controls}>
                <span className={styles.scrollCue} aria-hidden="true">Scroll to fly <Arrow direction="down" /></span>
                {mode === 'playing' && <span className={styles.steeringHint}>
                  <span className={styles.desktopHint}>Steer with the pointer or left and right arrows</span>
                  <span className={styles.touchHint}>Tap the sky to steer</span>
                </span>}
                {available && (
                  <button className={styles.pilot} type="button" onClick={toggleFlyby}>
                    {mode === 'playing' ? 'Pause flyby' : mode === 'paused' ? 'Resume flyby' : mode === 'complete' ? 'Replay flyby' : 'Start flyby'}
                  </button>
                )}
                <button type="button" aria-label="Previous project" onClick={() => visit(destination - 1)}><Arrow direction="left" /></button>
                <button type="button" aria-label="Next project" onClick={() => visit(destination + 1)}><Arrow /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
