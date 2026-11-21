'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { clip } from '@/features/home/lib/clips';
import cx from '@/shared/lib/cx';
import { IconCheck, IconPause, IconPlay } from '@/shared/ui/icons';
import LoopVideo from './LoopVideo';
import SectionHeader from '../SectionHeader';
import styles from './PlatformFlow.module.css';

// "How it works": four steps as tabs over one framed screen recording of the real site (and a phone
// for the player), so the section is about one screen tall. It plays through the steps by itself,
// each moving on when its clip ends, until the visitor picks a tab (that step then loops) or presses
// Pause, which moving content needs (WCAG 2.2.2).
// The clips (MP4 plus a WebP poster) live in /public/assets/how-it-works and
// need re-recording whenever those pages change.

const STEPS = [
  {
    tab: 'Find',
    title: 'Find your course',
    text: 'Search every course by exam, topic or educator, and see what each one covers before you decide.',
    points: ['Courses for UGC NET, Kerala SET, PSC and more', 'Mapped to the exam syllabus'],
    url: 'catolearning.com/course-list',
    clip: clip('find'),
    alt: 'Searching the course catalogue for “economics” and opening the course',
  },
  {
    tab: 'Enroll',
    title: 'Look inside, then enroll',
    text: 'Search the full lesson list and see what the course includes before you pay. Enroll with a secure Razorpay payment when you are ready.',
    points: ['Every lesson listed before you pay', 'Secure payment via Razorpay'],
    url: 'catolearning.com/course/…',
    clip: clip('enroll'),
    alt: 'Searching a course’s lessons for “finance”, then the Enroll now button',
  },
  {
    tab: 'Learn',
    title: 'Learn at your pace',
    text: 'Stream on your laptop or phone. Pick up exactly where you stopped, and watch your progress fill in as you tick off lessons.',
    points: ['Resumes where you left off', 'Progress saved on every lesson'],
    url: 'catolearning.com/player/…',
    clip: clip('learn'),
    alt: 'The Finance Commission lesson playing in the course player, then marked complete',
    phone: clip('learn-phone'),
  },
  {
    tab: 'Practise',
    title: 'Practise like the real exam',
    text: 'Take mock tests on a screen laid out like the NTA exam: a timer, the question palette, Save & Next and Mark for Review. Submit to see your score, your rank and every answer explained.',
    points: ['Free mock tests to start', 'Test series for UGC NET and more'],
    url: 'catolearning.com/mock-tests',
    clip: clip('practise'),
    alt: 'Browsing the mock tests, opening a test series, then answering questions on the exam screen',
  },
];

const PlatformFlow = () => {
  const [active, setActive] = useState(0);
  // Until the visitor picks a step, the section moves on to the next one when a clip ends.
  const [chosen, setChosen] = useState(false);
  const [paused, setPaused] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const step = STEPS[active];

  const choose = (i: number) => {
    setActive(i);
    setChosen(true);
  };

  // Arrow keys move between the tabs, as a tab list should.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!move) return;
    e.preventDefault();
    const next = (active + move + STEPS.length) % STEPS.length;
    choose(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="how-it-works" className={styles.section} aria-labelledby="how-it-works-title">
      <p className={styles.eyebrow} id="how-it-works-title">
        How it works
      </p>
      <SectionHeader title="From first look to exam ready">
        Find your course, enroll in a minute, study on your phone or laptop, then practise with mock tests.
      </SectionHeader>

      <div className={styles.layout}>
        <div className={styles.tabs} role="tablist" aria-label="Steps" onKeyDown={onKeyDown}>
          {STEPS.map((s, i) => (
            <button
              key={s.tab}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`how-tab-${i}`}
              aria-selected={i === active}
              aria-controls="how-panel"
              tabIndex={i === active ? 0 : -1}
              className={cx(styles.tab, i === active && styles.tabActive)}
              onClick={() => choose(i)}
            >
              <span className={styles.number}>{i + 1}</span>
              <span className={styles.tabLabel}>{s.tab}</span>
            </button>
          ))}
        </div>

        <div className={styles.panel} role="tabpanel" id="how-panel" aria-labelledby={`how-tab-${active}`}>
          <div className={styles.media}>
            <div className={styles.browser}>
              <div className={styles.chrome} aria-hidden="true">
                <span className={styles.dots}>
                  <span />
                  <span />
                  <span />
                </span>
                <span className={styles.url}>{step.url}</span>
              </div>
              {/* Keyed by step, so each clip starts from its beginning. */}
              <LoopVideo
                key={step.tab}
                src={step.clip.video}
                poster={step.clip.poster}
                label={step.alt}
                width={1280}
                height={720}
                className={styles.shot}
                loop={chosen}
                paused={paused}
                onEnded={() => setActive((i) => (i + 1) % STEPS.length)}
              />
            </div>
            {step.phone && (
              <div className={styles.phone}>
                <LoopVideo
                  key={`${step.tab}-phone`}
                  src={step.phone.video}
                  poster={step.phone.poster}
                  label="The same lesson on a phone, marked complete"
                  width={390}
                  height={844}
                  className={styles.phoneShot}
                  paused={paused}
                />
              </div>
            )}
          </div>

          <div className={styles.body}>
            <h3 className={styles.title}>{step.title}</h3>
            <p className={styles.text}>{step.text}</p>
            <ul className={styles.points}>
              {step.points.map((point) => (
                <li key={point}>
                  <IconCheck className={styles.check} />
                  {point}
                </li>
              ))}
            </ul>
            <button type="button" className={styles.pause} onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
              {paused ? <IconPlay className={styles.pauseIcon} /> : <IconPause className={styles.pauseIcon} />}
              {paused ? 'Play' : 'Pause'}
              <span className="sr-only"> the screen recording</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PlatformFlow;
