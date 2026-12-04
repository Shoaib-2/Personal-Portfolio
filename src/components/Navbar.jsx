'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { navLinks } from '../constants';
import { resumePdf } from '../assets';
import styles from './NotebookHeader.module.css';

function NavigationLinks({ home, closeMenu }) {
  return (
    <>
      <ul className={styles.links}>
        {navLinks.map(({ id, title }) => (
          <li key={id}>
            <Link href={home ? `#${id}` : `/#${id}`} onClick={closeMenu}>{title}</Link>
          </li>
        ))}
      </ul>
      <div className={styles.social}>
        <a href="https://github.com/Shoaib-2" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href="https://www.linkedin.com/in/mohammed-shoaib-dev/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
      </div>
      <a href={resumePdf} download="MohammedShoaibCV.pdf" className={styles.cv} onClick={closeMenu}>
        Download CV
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
        </svg>
      </a>
    </>
  );
}

export default function Navbar() {
  const menu = useRef(null);
  const home = usePathname() === '/';
  const closeMenu = () => {
    if (menu.current) menu.current.open = false;
  };

  useEffect(() => {
    function closeOnOutsidePress(event) {
      const disclosure = menu.current;
      if (disclosure?.open && !disclosure.contains(event.target)) disclosure.open = false;
    }
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, []);

  return (
    <header className={styles.header}>
      <a className={styles.skip} href="#main-content" tabIndex={0}>Skip to content</a>
      <nav className={styles.bar} aria-label="Main navigation">
        <Link href="/" className={styles.brand} onClick={closeMenu} aria-label="Shoaib Mohammed, home">
          <span aria-hidden="true" className={styles.monogram}>S</span>
          <span>Shoaib Mohammed</span>
        </Link>
        <div className={styles.desktop}><NavigationLinks home={home} /></div>
        <details
          className={styles.mobile} ref={menu}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && menu.current.open) {
              closeMenu();
              menu.current.querySelector('summary').focus();
            }
          }}
          onBlur={(event) => {
            // WebKit can blur the summary with no next focus target before a link receives its click.
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
          }}
        >
          <summary>Menu<span aria-hidden="true" className={styles.menuIcon} /></summary>
          <div className={styles.panel}><NavigationLinks home={home} closeMenu={closeMenu} /></div>
        </details>
      </nav>
    </header>
  );
}
