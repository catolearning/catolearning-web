import { db, mockRequest } from '@/api/mock/db';

// Backend: GET /testimonials (or keep as static CMS content).

export const listTestimonials = () => mockRequest(() => db.all('testimonials'));
