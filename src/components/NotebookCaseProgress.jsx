'use client';

import { useCallback, useState } from 'react';
import { useNotebookProgress } from '../lib/notebookProgress';
import notebook from './ProjectNotebook.module.css';
import styles from './NotebookProgress.module.css';

export default function NotebookCaseProgress({ slug, leads, publishedSlugs, children }) {
  const { ready, explored, total, complete, temporary, markExplored } = useNotebookProgress(publishedSlugs);
  const [followedLead, setFollowedLead] = useState(false);
  const marked = explored.includes(slug);
  const needsLead = !marked && !followedLead;

  const rememberOpenLead = useCallback((element) => {
    if (element?.open) setFollowedLead(true);
  }, []);

  return (
    <>
      {leads.map((lead) => (
        <details
          key={lead.title}
          className={notebook.lead}
          // Also recognise a disclosure the visitor opened before hydration.
          ref={rememberOpenLead}
          onToggle={(event) => rememberOpenLead(event.currentTarget)}
        >
          <summary>{lead.title}</summary>
          <p>{lead.text}</p>
        </details>
      ))}
      {children}
      {ready && (
        <div className={styles.caseProgress}>
          <button
            type="button"
            className={styles.stampButton}
            disabled={needsLead}
            // Keep the earned stamp focusable so a keyboard user retains their place.
            aria-disabled={marked || undefined}
            aria-describedby={needsLead ? 'stamp-instruction' : undefined}
            onClick={() => {
              if (followedLead && !marked) markExplored(slug);
            }}
          >
            {marked && <span aria-hidden="true">✓ </span>}
            {marked ? 'Page explored' : 'Mark page explored'}
          </button>
          {needsLead && <p id="stamp-instruction" className={styles.hint}>Open either lead to stamp this page.</p>}
          <div role="status" aria-atomic="true" className={styles.caseStatus}>
            {marked && <p>{complete && 'Notebook complete. '}{explored.length} of {total} pages explored.</p>}
            {temporary && marked && <p className={styles.hint}>This browser can keep new stamps for this visit only.</p>}
          </div>
        </div>
      )}
    </>
  );
}
