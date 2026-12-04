import { lazy, useRef, useState } from 'react';
import { credentials } from '../constants/credentials';
import SceneDecoration from './SceneDecoration';
import styles from './NotebookSections.module.css';

const MorphingGeometry = lazy(() => import('./MorphingGeometry'));
const skills = ['Full Stack Web Development', 'React Advanced Patterns', 'TypeScript Fundamentals', 'Node.js Backend Development'];

export default function Certifications() {
  const dialog = useRef(null);
  const trigger = useRef(null);
  const [preview, setPreview] = useState(null);

  function openPreview(event, credential) {
    // The title is a real PDF link until the browser successfully opens the dialog.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
    try {
      dialog.current.showModal();
    } catch {
      return;
    }
    event.preventDefault();
    trigger.current = event.currentTarget;
    setPreview(credential);
  }

  function finishPreview() {
    setPreview(null);
    // Pointer activation does not focus a link in every browser.
    trigger.current?.focus({ preventScroll: true });
    trigger.current = null;
  }

  function closeOnBackdrop(event) {
    const modal = event.currentTarget;
    if (event.target !== modal) return;

    // Backdrop clicks target the dialog itself, as do clicks on its inner padding.
    const { left, right, top, bottom } = modal.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      modal.close();
    }
  }

  return (
    <section id="certifications" aria-labelledby="certifications-heading" className={styles.section}>
      <div className={styles.content}>
        <h2 id="certifications-heading" className={styles.heading}>Certifications</h2>
        <div className={styles.evidenceSpread}>
          <div className={styles.evidence}>
            {credentials.map((credential) => (
              <article key={credential.id} aria-labelledby={credential.id}>
                <p className={styles.date}>{[credential.issuer, credential.dateLabel].filter(Boolean).join(' · ')}</p>
                <h3 id={credential.id} className={styles.credentialTitle}>
                  {credential.pdf ? (
                    <a href={credential.pdf} onClick={(event) => openPreview(event, credential)} aria-haspopup="dialog">
                      {credential.title}
                    </a>
                  ) : credential.title}
                </h3>
                {credential.description && <p className={styles.copy}>{credential.description}</p>}
                {credential.pdf && <a className={styles.textLink} href={credential.pdf}>View certificate PDF</a>}
                {credential.verificationUrl?.startsWith('https://') && (
                  <a className={styles.textLink} href={credential.verificationUrl}>Verify with {credential.issuer}</a>
                )}
              </article>
            ))}
            <div className={styles.skills}>
              <h3>Professional Skills</h3>
              <ul>{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
            </div>
          </div>
          <SceneDecoration desktopOnly className={styles.illustration}>
            <MorphingGeometry className={styles.scene} />
          </SceneDecoration>
        </div>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="certificate-preview-heading"
        className={styles.dialog}
        onClick={closeOnBackdrop}
        onClose={finishPreview}
      >
        <div className={styles.dialogHead}>
          <h2 id="certificate-preview-heading" className={styles.dialogTitle}>{preview?.title ?? 'Certificate preview'}</h2>
          <form method="dialog"><button type="submit">Close</button></form>
        </div>
        {preview && (
          <>
            {/* Include the fallback before the viewer even when WebKit skips ordinary links on Tab. */}
            <a className={styles.textLink} href={preview.pdf} tabIndex={0} target="_blank" rel="noopener noreferrer">Open PDF</a>
            <iframe src={preview.pdf} title={preview.title} />
          </>
        )}
      </dialog>
    </section>
  );
}
