'use client';

import { useEffect, useState } from 'react';
import cx from '@/shared/lib/cx';
import styles from './RotatingWord.module.css';

const WORDS = ['IES', 'UPSC', 'NET & SET', 'HSST'];
const INTERVAL_MS = 2500;

const RotatingWord = () => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % WORDS.length);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    // Words are stacked in the same grid cell so the box's intrinsic width/height
    // tracks the longest word automatically — no hardcoded ch guess, no layout jump.
    <span className={styles.stack}>
      {WORDS.map((word, i) => (
        <span key={word} aria-hidden={i !== index} className={cx(styles.word, i === index && styles.active)}>
          {word}
        </span>
      ))}
    </span>
  );
};

export default RotatingWord;
