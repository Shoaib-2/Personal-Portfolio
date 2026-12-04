'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './ProjectNotebook.module.css';

export default function ProjectScreenshot({ src, alt, width, height, eager = false }) {
  const [failedSource, setFailedSource] = useState(null);

  // Scope a failure to its URL so another case can display its own image on navigation.
  if (!src || failedSource === src) {
    return <span className={styles.imageFallback}>Screenshot unavailable</span>;
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setFailedSource(src)}
    />
  );
}
