import styles from './NotebookSections.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <p>© {new Date().getFullYear()} Shoaib Mohammed. All rights reserved.</p>
        <div className={styles.footerLinks}>
          <a href="/space/NOTICE.txt">Planet texture credits</a>
          <a href="https://github.com/Shoaib-2" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://www.linkedin.com/in/mohammed-shoaib-dev/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        </div>
      </div>
    </footer>
  );
}
