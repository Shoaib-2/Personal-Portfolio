import { useEffect, useRef, useState } from 'react';

const clamp = (value) => Math.max(0, Math.min(1, value));

export default function useProjectFlight() {
  const trackRef = useRef(null);
  const progressRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [guided, setGuided] = useState(false);

  useEffect(() => {
    if (!guided) return;
    const hash = window.location.hash;
    const stop = document.getElementById(hash.slice(1));
    if (!stop?.matches('[data-project-stop]') || !trackRef.current?.contains(stop)) return;
    // A fresh bookmark can land in the compact, server-rendered catalogue.
    // Re-align it once the enhanced layout exists. History traversal keeps
    // the browser's saved scroll offset and subsequent scrolling stays native.
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') return;
    stop.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [guided]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !window.ResizeObserver || !window.IntersectionObserver) return;
    setGuided(true);
    const stops = Array.from(track.querySelectorAll('[data-project-stop]'));
    const rail = track.querySelector('[data-project-earth]');
    let frame = 0, inRange = false;
    let centers = [], sightline = 0, trackTop = 0, trackBottom = 0, lastWeight = -1;
    let stacked = false, navHeight = 0, railHeight = 0;
    function broadcast(progress, weight) {
      window.dispatchEvent(new CustomEvent('portfolio:earth-flight', { detail: { progress, weight } }));
    }
    function sample() {
      frame = 0;
      if (!centers.length) return;
      // The mobile rail is transparent so the same Earth is visible behind its
      // pins. Clip stories as they pass underneath it, including their hit areas.
      const covered = stacked ? Math.max(0, window.scrollY + navHeight - trackTop) : 0;
      track.style.setProperty('--covered', Math.round(covered) + 'px');
      const position = window.scrollY + sightline;
      let leg = 0;
      while (leg < centers.length - 1 && position >= centers[leg + 1]) leg++;
      const length = centers[leg + 1] - centers[leg];
      const fraction = length > 0 ? clamp((position - centers[leg]) / length) : 0;
      const next = leg + fraction;
      const height = Math.max(1, window.innerHeight);
      const entering = (.95 * height - (trackTop - window.scrollY)) / (.62 * height);
      const leaving = (trackBottom - window.scrollY - .16 * height) / (.65 * height);
      const edge = clamp(Math.min(entering, leaving));
      const weight = edge * edge * (3 - 2 * edge);
      if (progressRef.current === next && lastWeight === weight) return;
      lastWeight = weight;
      progressRef.current = next;
      setActiveIndex(Math.round(next));
      // All passengers share one position: the photograph, pins and active case.
      // Blending at the section edges returns the horizon to ordinary page framing.
      broadcast(next, weight);
    }
    function measure() {
      const top = window.scrollY;
      const box = track.getBoundingClientRect();
      trackTop = box.top + top;
      trackBottom = box.bottom + top;
      centers = stops.map((stop) => {
        const box = stop.getBoundingClientRect();
        return top + box.top + box.height / 2;
      });
      stacked = getComputedStyle(track).getPropertyValue('--stacked').trim() === '1';
      navHeight = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
      railHeight = rail.offsetHeight;
      const occupied = navHeight + (stacked ? railHeight : 0);
      sightline = occupied + Math.max(0, window.innerHeight - occupied) * .49;
      sample();
    }
    function onScroll() {
      if (inRange && !frame) frame = requestAnimationFrame(sample);
    }
    function revealFocus(event) {
      if (!stacked || !event.target.closest('[data-project-stop]') || !event.target.matches(':focus-visible')) return;
      const distance = event.target.getBoundingClientRect().top - (navHeight + railHeight + 12);
      if (distance < 0) window.scrollBy({ top: distance, behavior: 'instant' });
    }
    // Font swaps, resized screenshots and browser back/forward restoration can
    // change document positions without a corresponding scroll event.
    const resize = new ResizeObserver(measure);
    for (const element of [track, rail, ...stops, document.body]) resize.observe(element);
    const visibility = new IntersectionObserver(([entry]) => {
      inRange = entry.isIntersecting;
      // A deep link can skip the entire flight in one scroll. Release its
      // camera pose even when the section has already left the viewport.
      measure();
    }, { rootMargin: '100% 0px' });
    visibility.observe(track);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', measure);
    track.addEventListener('focusin', revealFocus);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pageshow', measure);
      track.removeEventListener('focusin', revealFocus);
      broadcast(0, 0);
    };
  }, []);
  return { trackRef, progressRef, activeIndex, guided };
}
