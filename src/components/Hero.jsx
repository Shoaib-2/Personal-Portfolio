import { lazy, useState } from 'react';
import Link from 'next/link';
import { projects } from '../constants';
import SceneDecoration from './SceneDecoration';
import ProjectScreenshot from './ProjectScreenshot';
import styles from './NotebookHero.module.css';

const BackgroundCanvas = lazy(() => import('./BackgroundCanvas'));

function Chevron({ reverse = false }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d={reverse ? 'm14 6-6 6 6 6' : 'm10 6 6 6-6 6'} />
    </svg>
  );
}

function ProjectNotebook() {
  const [page, setPage] = useState(0);
  const project = projects[page];
  if (!project) return null;

  function turnPage(direction) {
    // Wrap both ends so all five entries are reachable from either control.
    setPage((current) => (current + direction + projects.length) % projects.length);
  }

  return (
    <div className={styles.notebook} role="region" aria-label="Project notebook">
      <div className={styles.book}>
        <div className={styles.ribbon} aria-hidden="true" />
        <figure className={styles.sheet}>
          <div className={styles.sheetTitle}>Project notebook</div>
          <div className={styles.photo}>
            <ProjectScreenshot src={project.image} alt={project.screenshot.caption}
              width={project.screenshot.width} height={project.screenshot.height} eager />
          </div>
          <figcaption className={styles.caption}>
            <div>
              <span className={styles.category}>{project.category}</span>
              <Link href={`/projects/${project.slug}`} className={styles.chapterLink}>{project.name}</Link>
            </div>
          </figcaption>
        </figure>
      </div>
      <div className={styles.pageControls}>
        <button type="button" aria-label="Previous project" onClick={() => turnPage(-1)}><Chevron reverse /></button>
        <span aria-live="polite" aria-atomic="true">
          <span className="sr-only">{project.name}, </span>Page {page + 1} of {projects.length}
        </span>
        <button type="button" aria-label="Next project" onClick={() => turnPage(1)}><Chevron /></button>
      </div>
    </div>
  );
}

export default function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="portfolio-name">
      <div className={styles.copy}>
        <h1 id="portfolio-name">Shoaib{' '}<em>Mohammed</em></h1>
        <p>I’m an AI software engineer who likes making complicated things easier to use. I’ve built a tool that lets you watch a sorting algorithm work step by step and a desktop app that helps you tailor a CV to a role.</p>
        <p>My background in frontend and full-stack engineering shapes how I build with AI today. I care about what happens after the model responds. Can you understand the answer, check it and decide what to do next?</p>
        <div className={styles.actions}>
          <a href="#projects" className={styles.primary}>Explore my projects</a>
          <a href="#contact" className={styles.secondary}>Get in touch</a>
        </div>
      </div>
      <div className={styles.desk}>
        <SceneDecoration className={styles.deskScene}><BackgroundCanvas /></SceneDecoration>
        <ProjectNotebook />
      </div>
    </section>
  );
}
