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
          <h2 id="project-index-heading">Project notebook</h2>
          <span>{projects.length} projects</span>
        </div>
        <NotebookReadingList projects={projects} progress={progress} />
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
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
