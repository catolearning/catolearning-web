import type { Testimonial, TestimonialInput } from '@/features/home/types';
import { http } from '@/api/http';

export const listTestimonials = () => http.get<Testimonial[]>('/testimonials');

export const createTestimonial = (input: TestimonialInput) => http.post<Testimonial>('/testimonials', input);

export const updateTestimonial = (id: string, input: Partial<TestimonialInput>) => http.patch<Testimonial>(`/testimonials/${id}`, input);

export const deleteTestimonial = (id: string) => http.delete(`/testimonials/${id}`);
