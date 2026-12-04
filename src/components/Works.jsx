import Link from 'next/link';
import { projects } from '../constants';
import ProjectScreenshot from './ProjectScreenshot';
import NotebookReadingList from './NotebookReadingList';
import { useNotebookProgress } from '../lib/notebookProgress';
import progressStyles from './NotebookProgress.module.css';
import styles from './ProjectNotebook.module.css';

const publishedSlugs = projects.map((project) => project.slug);

export default function Works() {
  const progress = useNotebookProgress(publishedSlugs);
  return (
    <section id="projects" aria-labelledby="project-index-heading" className={styles.index}>
      <div className={styles.shell}>
        <div className={styles.indexHeading}>
          <h2 id="project-index-heading">Selected projects</h2>
          <span>{projects.length} projects</span>
        </div>
        <ul className={styles.projectList}>
          {projects.map((project) => (
            <li key={project.slug} className={styles.projectRow}>
              <div className={styles.indexFigure}>
                <ProjectScreenshot
                  src={project.image}
                  alt={project.name}
                  width={project.screenshot.width}
                  height={project.screenshot.height}
                />
              </div>
              <div className={styles.projectText}>
                <p className={styles.category}>{project.category}</p>
                <h3>
                  <Link href={`/projects/${project.slug}`} className={styles.projectTitle}>
                    {project.name}
                  </Link>
                </h3>
                <p className={styles.question}>{project.question}</p>
                {progress.explored.includes(project.slug) && (
                  <span className={progressStyles.rowStamp}><span aria-hidden="true">✓</span> Explored</span>
                )}
              </div>
              <a
                className={styles.demoLink}
                href={project.source_code_link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${project.name} live demo`}
              >
                Live demo
                <svg aria-hidden="true" width="15" height="15" viewBox="0 0 20 20" fill="none">
                  <path d="M4.5 15.5l10-10m-7 0h7v7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </a>
            </li>
          ))}
        </ul>
        <NotebookReadingList projects={projects} progress={progress} />
      </div>
    </section>
  );
}
