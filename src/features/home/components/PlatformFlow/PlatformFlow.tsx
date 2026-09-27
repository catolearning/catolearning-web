'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { assets } from '@/assets/assets';
import cx from '@/shared/lib/cx';
import styles from './PlatformFlow.module.css';

const STEPS = [
  { image: assets.flow_browse, step: '1', label: 'Browse Courses' },
  { image: assets.flow_enroll, step: '2', label: 'Enroll in a Course' },
  { image: assets.flow_watch, step: '3', label: 'Watch the Lessons' },
];

const INTERVAL_MS = 4000;

const BrowserChrome = () => (
  <div className={styles.chrome}>
    <span className={cx(styles.dot, styles.red)} />
    <span className={cx(styles.dot, styles.yellow)} />
    <span className={cx(styles.dot, styles.green)} />
  </div>
);

const PlatformFlow = () => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => setActive((i) => (i + 1) % STEPS.length), INTERVAL_MS);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <div className={styles.section}>
      <h2 className={styles.eyebrow}>How it works</h2>

      <div className={styles.frame} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <BrowserChrome />
        <div className={styles.screen}>
          {STEPS.map(({ image, label }, i) => (
            <Image key={label} src={image} alt={label} fill className={cx(styles.shot, i === active && styles.visible)} />
          ))}
        </div>
      </div>

      <div className={styles.steps}>
        {STEPS.map(({ step, label }, i) => (
          <button key={label} type="button" onClick={() => setActive(i)} className={cx(styles.step, i === active && styles.stepActive)}>
            <span className={styles.stepNumber}>{step}.</span>
            {label}
          </button>
        ))}
      </div>

      {/* Remounted (via key) on each step change so the fill restarts from
          0% — .platform-flow-progress keyframes live in styles/globals.css. */}
      <div className={styles.progressTrack}>
        <div
          key={active}
          className={cx('platform-flow-progress', styles.progressFill)}
          style={{ animationDuration: `${INTERVAL_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }}
        />
      </div>
    </div>
  );
};

export default PlatformFlow;
