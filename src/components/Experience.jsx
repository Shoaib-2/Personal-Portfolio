import { useState } from 'react';
import Image from 'next/image';
import { experiences } from '../constants';
import styles from './NotebookSections.module.css';

export default function Experience() {
  const [activeIndex, setActiveIndex] = useState(0);
  const experience = experiences[activeIndex];

  return (
    <section id="work" aria-labelledby="work-heading" className={styles.section}>
      <div className={styles.content}>
        <h2 id="work-heading" className={styles.heading}>Work experience</h2>
        <div className={styles.workSpread}>
          <div className={styles.employers} role="group" aria-label="Choose an employer">
            {experiences.map(({ company_name }, index) => (
              <button
                key={company_name}
                type="button"
                aria-pressed={index === activeIndex}
                aria-controls="work-entry"
                onClick={() => setActiveIndex(index)}
              >
                {company_name}
              </button>
            ))}
          </div>
          <article id="work-entry" aria-labelledby="work-title" className={styles.entry}>
            <p className={styles.date}>{experience.date}</p>
            <div className={styles.role}>
              <div>
                <h3 id="work-title">{experience.title}</h3>
                <p>{experience.team && `${experience.team}, `}{experience.company_name}</p>
              </div>
              {experience.icon && (
                <Image
                  src={experience.icon}
                  alt=""
                  width={experience.iconSize?.width ?? 64}
                  height={experience.iconSize?.height ?? 64}
                  className={styles.companyLogo}
                />
              )}
            </div>
            {experience.points.length > 0 && (
              <ul className={styles.points}>
                {experience.points.map((point) => <li key={point}>{point}</li>)}
              </ul>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
