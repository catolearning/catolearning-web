import type { Testimonial } from '@/features/home/types';
import { http } from '@/api/http';

export const listTestimonials = () => http.get<Testimonial[]>('/testimonials');
