'use client';

import Link from 'next/link';
import { useState } from 'react';
import { IconPause, IconPlay } from '@/shared/ui/icons';
import { useTestimonials } from '@/features/home/queries/testimonials';
import StarRating from '@/shared/ui/StarRating';
import SectionHeader from '../SectionHeader';
import TestimonialAvatar from '../TestimonialAvatar';
import TestimonialDialog from '../TestimonialDialog';
import cx from '@/shared/lib/cx';
import type { Testimonial } from '@/features/home/types';
import styles from './TestimonialsSection.module.css';

// Roughly what four lines of a card hold; longer feedback (or more than one paragraph) says "Read more".
const isLong = (feedback: string) => feedback.length > 160 || feedback.includes('\n');

// Compact card for the marquee track, at every breakpoint: a scrolling row needs a definite card
// width, so it shows the first lines only, and clicking it opens the whole testimonial. The copies
// that fill the loop are hidden from screen readers and the keyboard, but still open on click.
const TestimonialCard = ({ testimonial, decorative = false, onOpen }: { testimonial: Testimonial; decorative?: boolean; onOpen: () => void }) => (
  <button type="button" aria-hidden={decorative || undefined} tabIndex={decorative ? -1 : undefined} className={styles.card} onClick={onOpen}>
    <span className={styles.author}>
      <TestimonialAvatar name={testimonial.name} image={testimonial.image} size={40} />
      <span className={styles.authorText}>
        <span className={styles.name}>{testimonial.name}</span>
        <span className={styles.role}>{testimonial.role}</span>
      </span>
    </span>
    <StarRating rating={testimonial.rating} size="sm" spaced />
    <span className={styles.feedback}>{testimonial.feedback}</span>
    {isLong(testimonial.feedback) && <span className={styles.more}>Read more</span>}
    <span className="sr-only">, open the full testimonial</span>
  </button>
);

const TestimonialsSection = () => {
  const { data: testimonials = [], isSuccess } = useTestimonials();
  // Moving content needs a way to stop it (WCAG 2.2.2): the button, a hover with a mouse, or keyboard focus inside.
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<Testimonial | null>(null);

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
        <div className={cx('marquee-track-x4', 'marquee-pausable', styles.track, (paused || open) && styles.paused)}>
          {[...testimonials, ...testimonials, ...testimonials, ...testimonials].map((testimonial, i) => (
            <TestimonialCard key={i} testimonial={testimonial} decorative={i >= testimonials.length} onOpen={() => setOpen(testimonial)} />
          ))}
        </div>
      </div>

      <div className={styles.allRow}>
        <Link href="/testimonials" className={styles.all}>
          Read all testimonials
        </Link>
      </div>

      {open && <TestimonialDialog testimonial={open} onClose={() => setOpen(null)} />}
    </div>
  );
};

export default TestimonialsSection;
