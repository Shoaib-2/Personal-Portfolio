import Link from 'next/link';
import { notFound } from 'next/navigation';
import { projects } from '../../../constants';
import NotebookCaseProgress from '../../../components/NotebookCaseProgress';
import ProjectScreenshot from '../../../components/ProjectScreenshot';
import styles from '../../../components/ProjectNotebook.module.css';

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

function getProject(slug) {
  const project = projects.find((entry) => entry.slug === slug);
  if (!project) notFound();
  return project;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const project = getProject(slug);
  return {
    title: `${project.name} | Shoaib Mohammed’s project notebook`,
    description: project.question,
  };
}

export default async function ProjectPage({ params }) {
  const { slug } = await params;
  const project = getProject(slug);

  return (
    <div className={styles.casePage}>
      <article className={styles.shell}>
        <Link href="/#projects" className={styles.backLink}>All projects</Link>
        <header className={styles.caseHeading}>
          <p className={styles.category}>{project.category}</p>
          <h1>{project.name}</h1>
          <p className={styles.caseQuestion}>{project.question}</p>
        </header>

        <div className={styles.caseSpread}>
          <figure className={styles.caseFigure}>
            <div className={styles.caseImage}>
              <ProjectScreenshot
                key={project.slug}
                src={project.image}
                alt={`${project.name} interface`}
                width={project.screenshot.width}
                height={project.screenshot.height}
                eager
              />
            </div>
            <figcaption>{project.screenshot.caption}</figcaption>
          </figure>
          <section aria-labelledby="lead-heading" className={styles.leadColumn}>
            <h2 id="lead-heading">Choose a lead</h2>
            <NotebookCaseProgress
              key={slug}
              slug={slug}
              leads={project.leads}
              publishedSlugs={projects.map((entry) => entry.slug)}
            >
              <a
                className={styles.caseDemo}
                href={project.source_code_link}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${project.name} live demo`}
              >
                Open live demo
              </a>
            </NotebookCaseProgress>
          </section>
        </div>

        <footer className={styles.caseFooter}>
          <div>
            <h2>Built with</h2>
            <ul className={styles.technologies}>
              {project.tags.map((tag) => <li key={tag.name}>{tag.name}</li>)}
            </ul>
          </div>
          <Link href="/#projects" className={styles.footerLink}>Explore another project</Link>
        </footer>
      </article>
    </div>
  );
}
