import Link from 'next/link';
import styles from '../components/ProjectNotebook.module.css';

export default function NotFound() {
  return (
    <section aria-labelledby="missing-page-title" className={styles.missingPage}>
      <div className={styles.shell}>
        <p className={styles.category}>404</p>
        <h1 id="missing-page-title">Page not found</h1>
        <p>The address may have changed. Choose a project from the notebook or return to the homepage.</p>
        <div className={styles.missingActions}>
          <Link href="/#projects" className={styles.caseDemo}>Explore all projects</Link>
          <Link href="/" className={styles.footerLink}>Home</Link>
        </div>
      </div>
    </section>
  );
}
