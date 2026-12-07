import Link from 'next/link';
import { projects } from '../constants';
import { coordinates, projectDestinations } from '../lib/projectDestinations';
import { useNotebookProgress } from '../lib/notebookProgress';
import ProjectScreenshot from './ProjectScreenshot';
import NotebookReadingList from './NotebookReadingList';
import ProjectOrbit from './ProjectOrbit';
import useProjectFlight from './useProjectFlight';
import progressStyles from './NotebookProgress.module.css';
import styles from './ProjectAtlas.module.css';

const projectsBySlug = new Map(projects.map((project) => [project.slug, project]));
const publishedSlugs = projects.map((project) => project.slug);

function DirectionArrow({ diagonal = false }) {
  return <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d={diagonal ? 'M4 16 16 4M5.5 4H16v10.5' : 'M3 10h14m-6-6 6 6-6 6'} stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function ProjectStop({ destination, project, explored }) {
  return (
    <li id={`stop-${project.slug}`} data-project-stop={project.slug} className={styles.stop} tabIndex={-1}>
      <article className={styles.story}>
        <p className={styles.location}>
          <span aria-hidden="true" className={styles.locator} /> {destination.place}, {destination.country}
          <span className={styles.coord}>{coordinates(destination)}</span>
        </p>
        <h3><Link href={`/projects/${project.slug}`}>{project.name}</Link></h3>
        <p className={styles.question}>{project.question}</p>
        <div className={styles.evidence}>
          <div className={styles.screenLink}>
            <ProjectScreenshot src={project.image} alt={project.name}
              width={project.screenshot.width} height={project.screenshot.height} />
          </div>
          <div className={styles.details}>
            <span className={styles.category}>{project.category}</span>
            <Link className={styles.caseLink} href={`/projects/${project.slug}`} aria-label={`Read the ${project.name} case study`}>
              Case study <DirectionArrow />
            </Link>
            <a className={styles.demoLink} href={project.source_code_link} target="_blank" rel="noopener noreferrer"
              aria-label={`Open ${project.name} live demo`}>Live demo <DirectionArrow diagonal /></a>
          </div>
        </div>
        {explored && <span className={progressStyles.rowStamp}><span aria-hidden="true">✓</span> Explored</span>}
      </article>
    </li>
  );
}

export default function Works() {
  const progress = useNotebookProgress(publishedSlugs);
  const { trackRef, progressRef, activeIndex, guided } = useProjectFlight();
  return (
    <section id="projects" data-earth-atlas="" aria-labelledby="project-index-heading" className={styles.section}>
      <div className={styles.shell}>
        <div className={styles.heading}>
          <h2 id="project-index-heading">Selected projects</h2>
          <p>Scroll over Earth to explore five projects, or jump to a country.</p>
        </div>
        <div ref={trackRef} data-guided={guided} className={styles.track}>
          <ProjectOrbit activeIndex={activeIndex} progressRef={progressRef} projectsBySlug={projectsBySlug} />
          <ol className={styles.stops}>
            {projectDestinations.map((destination) => (
              <ProjectStop key={destination.slug} destination={destination} project={projectsBySlug.get(destination.slug)}
                explored={progress.explored.includes(destination.slug)} />
            ))}
          </ol>
        </div>
        <NotebookReadingList projects={projects} progress={progress} />
      </div>
    </section>
  );
}
