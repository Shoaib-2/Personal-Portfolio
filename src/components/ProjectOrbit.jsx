import { useEffect, useId, useRef } from 'react';
import Link from 'next/link';
import { projectDestinations } from '../lib/projectDestinations';
import styles from './ProjectAtlas.module.css';
import waypoints from './ProjectWaypoints.module.css';

const lastStop = projectDestinations.length - 1;

// All points share the photograph's camera position. An approaching stop climbs
// out of the distance; a stop behind the camera sweeps past faster and lower.
function projectStation(index, position) {
  const stop = projectDestinations[Math.min(lastStop, Math.max(0, index))];
  const distance = index - position;
  const near = Math.max(0, -distance);
  const x = 50 + 4 * Math.sin(stop.lon * Math.PI / 180) + distance * (72 + near * 14);
  const y = 67 - stop.lat * .095 - distance * 13 + near * near * 3.8;
  const scale = Math.min(1.18, Math.max(.65, 1 - .23 * distance));
  return { x, y, scale };
}

function arc(a, b) {
  const span = b.x - a.x;
  const lift = 8 + Math.abs(b.y - a.y) * .15;
  return `C ${a.x + span * .31} ${a.y - lift}, ${b.x - span * .27} ${b.y - lift}, ${b.x} ${b.y}`;
}

function draw({ stops, line, travelled }, position, quiet) {
  const active = Math.min(lastStop, Math.max(0, Math.round(position)));
  const points = Array.from({ length: projectDestinations.length + 2 }, (_, index) =>
    projectStation(index - 1, quiet ? active : position));
  const first = points[0];
  let route = `M ${first.x} ${first.y}`;
  for (let i = 1; i < points.length; i++) route += ' ' + arc(points[i - 1], points[i]);
  line.setAttribute('d', route);

  const leg = Math.min(lastStop - 1, Math.max(0, Math.floor(position)));
  const a = points[leg + 1];
  travelled.setAttribute('d', `M ${a.x} ${a.y} ${arc(a, points[leg + 2])}`);
  travelled.setAttribute('stroke-dasharray', `${Math.min(1, Math.max(0, position - leg))} 1`);

  for (let index = 0; index < stops.length; index++) {
    const node = stops[index];
    const point = quiet ? { x: 50, y: 64, scale: 1 } : points[index + 1];
    const visible = quiet ? index === active : point.x > -13 && point.x < 112;
    node.hidden = !visible;
    if (!visible) continue;
    node.style.setProperty('--waypoint-x', point.x + '%');
    node.style.setProperty('--waypoint-y', point.y + '%');
    node.style.setProperty('--waypoint-scale', point.scale);
    // On phones, the secondary label belongs below both anchors. Its parent
    // scales in perspective, so compensate when converting the gap to frame units.
    const separation = Math.max(0, (points[active + 1].y - point.y) / point.scale);
    node.style.setProperty('--passing-gap', separation.toFixed(2) + 'cqh');
    // Shift the *label* toward the window interior; the surface anchor continues on the curve.
    const lean = Math.min(1, Math.max(-1, (point.x - 50) / 35));
    node.style.setProperty('--label-offset', (-50 - lean * 43) + '%');
  }
}

export default function ProjectOrbit({ progressRef, activeIndex, projectsBySlug }) {
  const frameRef = useRef(null);
  const strokeId = useId();
  useEffect(() => {
    const frame = frameRef.current;
    const drawing = {
      stops: frame.querySelectorAll('[data-waypoint]'),
      line: frame.querySelector('[data-route-line]'),
      travelled: frame.querySelector('[data-route-travelled]'),
    };
    const media = window.matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let paused = Boolean(document.querySelector('[data-motion-paused="true"]'));
    let weight = 1;
    function update() {
      const progress = progressRef.current;
      // The first waypoint enters with the horizon and the last departs with it.
      const lead = (1 - weight) * (progress === 0 ? -.36 : progress === lastStop ? .25 : 0);
      const quiet = media.matches || paused;
      frame.dataset.still = String(quiet);
      draw(drawing, progress + lead, quiet);
    }
    function travel(event) {
      if (Number.isFinite(event.detail?.weight)) weight = event.detail.weight;
      update();
    }
    function changePause(event) { paused = event.detail === true; update(); }
    update();
    window.addEventListener('portfolio:earth-flight', travel);
    window.addEventListener('portfolio:earth-suspended', changePause);
    media.addEventListener('change', update);
    return () => {
      window.removeEventListener('portfolio:earth-flight', travel);
      window.removeEventListener('portfolio:earth-suspended', changePause);
      media.removeEventListener('change', update);
    };
  }, [progressRef]);

  return (
    <aside className={styles.rail} aria-label="Project flight around Earth"
      data-project-earth="" data-active-stop={projectDestinations[activeIndex].slug}>
      <div className={styles.frame} data-orbit-frame="">
        <div className={waypoints.window} ref={frameRef}>
          <svg className={waypoints.route} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={strokeId} gradientUnits="userSpaceOnUse" x1="0" x2="100">
                <stop offset="0" stopColor="#f4d49d" stopOpacity="0" />
                <stop offset=".15" stopColor="#f4d49d" stopOpacity=".72" />
                <stop offset=".65" stopColor="#f9e1ae" />
                <stop offset="1" stopColor="#c7d7ed" stopOpacity=".12" />
              </linearGradient>
            </defs>
            <path data-route-line="" fill="none" stroke={`url(#${strokeId})`} strokeWidth="1.2"
              strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <path data-route-travelled="" fill="none" stroke="#f4d49d" strokeWidth="1.65" pathLength="1"
              vectorEffect="non-scaling-stroke" />
          </svg>
          {projectDestinations.map((stop, index) => {
            const active = index === activeIndex;
            const project = projectsBySlug.get(stop.slug);
            return (
              <div key={stop.slug} data-waypoint={stop.slug} data-current={active} className={waypoints.station}>
                <span className={waypoints.anchor} aria-hidden="true" />
                <span className={waypoints.stem} aria-hidden="true" />
                <Link data-waypoint-pin="" href={`/projects/${stop.slug}`} className={waypoints.label}
                  aria-label={`Open ${project.name} in ${stop.place}`}
                  aria-hidden={active ? undefined : true} tabIndex={active ? 0 : -1}>
                  <span className={waypoints.country}>{stop.place} · {stop.country}</span>
                  <span className={waypoints.project}>{project.name}
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M3 13 13 3M4 3h9v9" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
      <nav className={styles.destinations} aria-label="Project destinations">
        {projectDestinations.map((destination, index) => (
          <a href={`#stop-${destination.slug}`} key={destination.slug} aria-label={`Fly to ${destination.place}, ${destination.country}`}
            aria-current={index === activeIndex ? 'location' : undefined} title={`${destination.place}, ${destination.country}`}>
            {destination.code}
          </a>
        ))}
      </nav>
    </aside>
  );
}
