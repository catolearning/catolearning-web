'use client';

import Image from 'next/image';
import { useState } from 'react';
import { IconPause, IconPlay } from '@/shared/ui/icons';
import { useTestimonials } from '@/features/home/queries/testimonials';
import StarRating from '@/shared/ui/StarRating';
import SectionHeader from '../SectionHeader';
import cx from '@/shared/lib/cx';
import type { Testimonial } from '@/features/home/types';
import styles from './TestimonialsSection.module.css';

// Compact card for the marquee track, at every breakpoint — a scrolling
// row needs a definite card width, and stays deliberately smaller than a
// full "read every word" testimonial card since it's meant to be skimmed
// while it moves.
const TestimonialCard = ({ testimonial, decorative = false }: { testimonial: Testimonial; decorative?: boolean }) => (
  <div aria-hidden={decorative || undefined} className={styles.card}>
    <div className={styles.author}>
      <Image className={styles.avatar} src={testimonial.image} alt={decorative ? '' : testimonial.name} width={40} height={40} />
      <div className={styles.authorText}>
        <h3 className={styles.name}>{testimonial.name}</h3>
        <p className={styles.role}>{testimonial.role}</p>
      </div>
    </div>
    <StarRating rating={testimonial.rating} size="sm" spaced />
    <p className={styles.feedback}>{testimonial.feedback}</p>
  </div>
);

const TestimonialsSection = () => {
  const { data: testimonials = [], isSuccess } = useTestimonials();
  // Moving content needs a way to stop it (WCAG 2.2.2): the button, a hover with a mouse, or keyboard focus inside.
  const [paused, setPaused] = useState(false);

  // Hidden only once loaded and empty, so the page doesn't shift while it loads.
  if (isSuccess && testimonials.length === 0) return null;

  return (
    <div id="testimonials" className={styles.section}>
      <div className={styles.header}>
        <SectionHeader title="Testimonials">
          Hear from our learners as they share their journeys of transformation, success, and how our platform has made a
          difference in their lives.
        </SectionHeader>
        <button type="button" className={styles.pause} onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
          {paused ? <IconPlay className={styles.pauseIcon} /> : <IconPause className={styles.pauseIcon} />}
          {paused ? 'Play' : 'Pause'}
          <span className="sr-only"> the testimonials</span>
        </button>
      </div>

      {/* Continuous horizontal scroll at every breakpoint — full-bleed,
          track is the testimonial list duplicated 4x (marquee-track-x4 in
          styles/globals.css, not the 2x -50% trick used for the college
          logos) since with only 3 testimonials, one copy is narrower than a
          typical desktop screen — a single duplicate would run out of
          content and show blank space at the tail before looping. */}
      <div className={styles.band}>
        <div className={cx('marquee-track-x4', 'marquee-pausable', styles.track, paused && styles.paused)}>
          {[...testimonials, ...testimonials, ...testimonials, ...testimonials].map((testimonial, i) => (
            <TestimonialCard key={i} testimonial={testimonial} decorative={i >= testimonials.length} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default TestimonialsSection;
