'use client';

import Link from 'next/link';
import Modal, { ModalHeader } from '@/shared/ui/Modal';
import StarRating from '@/shared/ui/StarRating';
import type { Testimonial } from '@/features/home/types';
import TestimonialAvatar from '../TestimonialAvatar';
import styles from './TestimonialDialog.module.css';

// One testimonial in full: the home page's cards show only its first lines.
export default function TestimonialDialog({ testimonial, onClose }: { testimonial: Testimonial; onClose: () => void }) {
  return (
    <Modal onClose={onClose} className={styles.dialog}>
      <ModalHeader title={testimonial.name} onClose={onClose} />
      <div className={styles.body}>
        <div className={styles.author}>
          <TestimonialAvatar name={testimonial.name} image={testimonial.image} size={56} />
          <div>
            {testimonial.role && <p className={styles.role}>{testimonial.role}</p>}
            <StarRating rating={testimonial.rating} size="sm" spaced />
          </div>
        </div>
        <p className={styles.feedback}>{testimonial.feedback}</p>
      </div>
      <div className={styles.foot}>
        <Link href="/testimonials" className={styles.all}>
          Read all testimonials
        </Link>
      </div>
    </Modal>
  );
}
