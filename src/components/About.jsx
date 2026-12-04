import Image from 'next/image';
import { services } from '../constants';
import styles from './NotebookSections.module.css';

export default function About() {
  return (
    <section id="about" aria-labelledby="tools-heading" className={styles.section}>
      <div className={styles.content}>
        <h2 id="tools-heading" className={styles.heading}>Tools I work with</h2>
        <dl className={styles.tools}>
          {services.map(({ title, description, icons }) => (
            <div key={title}>
              <dt>
                {title}
                <span aria-hidden="true" className={styles.toolIcons}>
                  {icons.map((icon) => (
                    <Image key={icon} src={`/tools/${icon}.svg`} width={26} height={26} alt="" />
                  ))}
                </span>
              </dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
