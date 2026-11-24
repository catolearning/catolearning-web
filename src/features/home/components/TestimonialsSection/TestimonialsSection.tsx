'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTestimonials } from '@/features/home/queries/testimonials';
import Carousel from '@/shared/ui/Carousel';
import StarRating from '@/shared/ui/StarRating';
import SectionHeader from '../SectionHeader';
import TestimonialAvatar from '../TestimonialAvatar';
import TestimonialDialog from '../TestimonialDialog';
import type { Testimonial } from '@/features/home/types';
import styles from './TestimonialsSection.module.css';

// Roughly what four lines of a card hold; longer feedback (or more than one paragraph) says "Read more".
const isLong = (feedback: string) => feedback.length > 160 || feedback.includes('\n');

// A compact card showing the first lines; clicking it opens the whole testimonial.
const TestimonialCard = ({ testimonial, onOpen }: { testimonial: Testimonial; onOpen: () => void }) => (
  <button type="button" className={styles.card} onClick={onOpen}>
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

// Right under the courses: the same row as theirs (Carousel with autoplay, a card every 4s, ‹ ›, swipe,
// Pause), held still while a testimonial is open.
const TestimonialsSection = () => {
  const { data: testimonials = [], isSuccess } = useTestimonials();
  const [open, setOpen] = useState<Testimonial | null>(null);

  // Hidden only once loaded and empty, so the page doesn't shift while it loads.
  if (isSuccess && testimonials.length === 0) return null;

  return (
    <section id="testimonials" className={styles.section}>
      <SectionHeader title="Testimonials">
        Hear from our learners as they share their journeys of transformation, success, and how our platform has made a
        difference in their lives.
      </SectionHeader>

      <div className={styles.row}>
        <Carousel label="Testimonials" autoplay hold={open !== null}>
          {(track) => (
            <div ref={track.ref} className={track.className}>
              {testimonials.map((testimonial) => (
                <div key={testimonial._id}>
                  <TestimonialCard testimonial={testimonial} onOpen={() => setOpen(testimonial)} />
                </div>
              ))}
            </div>
          )}
        </Carousel>
      </div>

      <Link href="/testimonials" className={styles.all}>
        Read all testimonials
      </Link>

      {open && <TestimonialDialog testimonial={open} onClose={() => setOpen(null)} />}
    </section>
  );
};

export default TestimonialsSection;
