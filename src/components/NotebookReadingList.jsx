'use client';

import Link from 'next/link';
import { useRef } from 'react';
import styles from './NotebookProgress.module.css';

export default function NotebookReadingList({ projects, progress }) {
  const confirmation = useRef(null);
  const countLabel = useRef(null);
  const { ready, explored, total, complete, temporary, resetMayReappear, resetProgress } = progress;
  if (!ready || total === 0) return null;

  const entries = projects.filter(({ slug }) => explored.includes(slug));

  function openReset(event) {
    // Give the native dialog a return target even in browsers that do not focus buttons on click.
    event.currentTarget.focus({ preventScroll: true });
    confirmation.current.showModal();
  }

  function confirmReset() {
    confirmation.current.close();
    resetProgress();
    // Clearing the last stamp removes the reset trigger. Keep keyboard focus in the notebook.
    countLabel.current.focus();
  }

  return (
    <section className={styles.readingList} aria-label="Reading list">
      <div className={styles.progressLine}>
        <p ref={countLabel} tabIndex={-1} className={styles.count} role="status">
          <span aria-hidden="true" className={styles.tally}>
            {projects.map(({ slug }) => (
              <i key={slug} data-stamped={explored.includes(slug)} />
            ))}
          </span>
          <span>{explored.length} of {total} pages explored</span>
          {complete && <strong className={styles.complete}>Notebook complete</strong>}
        </p>
        {(entries.length > 0 || resetMayReappear) && (
          <button className={styles.reset} type="button" aria-haspopup="dialog" onClick={openReset}>
            Reset progress
          </button>
        )}
      </div>

      {entries.length > 0 ? (
        <details className={styles.savedList}>
          <summary>Reading list</summary>
          <ul>
            {entries.map(({ name, slug }) => (
              <li key={slug}><Link href={`/projects/${slug}`}>{name}</Link></li>
            ))}
          </ul>
        </details>
      ) : (
        <p className={styles.hint}>Follow either lead on a project page, then stamp it to add it to your reading list.</p>
      )}
      {resetMayReappear && (
        <p className={styles.hint} role="status">Earlier stamps may return on reload because this browser could not clear saved progress.</p>
      )}
      {temporary && entries.length > 0 && (
        <p className={styles.hint}>This browser can keep new stamps for this visit only.</p>
      )}

      <dialog ref={confirmation} className={styles.resetDialog} aria-labelledby="reset-notebook-title" aria-describedby="reset-notebook-description">
        <h2 id="reset-notebook-title">Clear your stamps?</h2>
        <p id="reset-notebook-description">This clears the notebook stamps and reading list saved in this browser.</p>
        <form method="dialog">
          <button className={styles.cancel} type="submit">Cancel</button>
          <button className={styles.confirm} type="button" onClick={confirmReset}>Clear stamps</button>
        </form>
      </dialog>
    </section>
  );
}
