'use client';

import { useState, useSyncExternalStore } from 'react';
import { predictSignal, signalFeatures, signals } from '../lib/signalLab';
import styles from './SignalLab.module.css';

const subscribeToHydration = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

function tracePath(times) {
  // The trace and classifier share the same pulse times. Each spike is a short ringing pulse.
  const points = ['M0 65'];
  for (const time of times) {
    const x = time / 2;
    points.push(`L${x - 8} 65 l2 -3 2 9 3 -49 3 79 3 -53 2 24 2 -10 2 3`);
  }
  points.push('L500 65');
  return points.join(' ');
}

export default function SignalLab() {
  // The static export exposes the trace and an explanation until React owns its controls.
  const ready = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);
  const [index, setIndex] = useState(0);
  const [labels, setLabels] = useState({});
  const times = signals[index];
  const features = signalFeatures(times);
  const prediction = predictSignal(times, labels);
  const taught = Object.keys(labels).length;

  function resetLab() {
    setIndex(0);
    setLabels({});
  }

  return (
    <section id="signal-lab" aria-labelledby="signal-lab-heading" className={styles.lab}>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <h2 id="signal-lab-heading">Signal lab</h2>
          <p>Can you teach a receiver to tell a beacon from noise? Label a simulated transmission, then tune to the next one to see what your model predicts.</p>
          <details className={styles.explanation}>
            <summary>How it learns</summary>
            <p>The model starts with one example of each kind. It predicts the label of the closest example using pulse rate and timing variation. Your labels teach it new examples and stay in this page until you reset or leave.</p>
          </details>
        </div>

        <div className={styles.receiver}>
          <div className={styles.readout} role="status" aria-atomic="true">
            <span>Transmission <b>{String(index + 1).padStart(2, '0')}</b> / {String(signals.length).padStart(2, '0')}</span>
            <span>Model predicts <strong>{prediction}</strong></span>
          </div>

          <figure className={styles.plot}>
            <svg viewBox="0 0 500 130" role="img" aria-label={`Signal trace with ${features.rate} pulses in one second`} preserveAspectRatio="none">
              <path key={index} className={styles.trace} d={tracePath(times)} pathLength="1" />
            </svg>
            <figcaption>
              <span>{features.rate} pulses / s</span>
              <span>{Math.round(features.variation * 100)}% timing variation</span>
            </figcaption>
          </figure>

          <div className={styles.actions}>
            <div className={styles.teach} role="group" aria-label="Teach the model">
              {['Beacon', 'Noise'].map((label) => (
                <button key={label} type="button" disabled={!ready} aria-pressed={labels[index] === label}
                  onClick={() => setLabels((current) => ({ ...current, [index]: label }))}>
                  Teach {label.toLowerCase()}
                </button>
              ))}
            </div>
            <button className={styles.next} type="button" disabled={!ready} onClick={() => setIndex((current) => (current + 1) % signals.length)}>
              Next signal <span aria-hidden="true">→</span>
            </button>
          </div>
          <div className={styles.session}>
            <span role="status">{taught} {taught === 1 ? 'signal' : 'signals'} labelled by you</span>
            <button type="button" disabled={!ready || (index === 0 && taught === 0)} onClick={resetLab}>Reset lab</button>
          </div>
          {!ready && <p className={styles.staticNote}>Enable JavaScript to teach the model or switch signals.</p>}
        </div>
      </div>
    </section>
  );
}
