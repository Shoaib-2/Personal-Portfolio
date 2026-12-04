import { services } from '../constants';
import styles from './NotebookSections.module.css';

export default function About() {
  return (
    <section id="about" aria-labelledby="tools-heading" className={styles.section}>
      <div className={styles.content}>
        <h2 id="tools-heading" className={styles.heading}>Tools I work with</h2>
        <dl className={styles.tools}>
          {services.map(({ title, description }) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
