import { useQuery } from '@tanstack/react-query';
import * as testimonialsService from '@/services/testimonials';
import { keys } from '@/shared/query/keys';

export const useTestimonials = () => useQuery({ queryKey: keys.testimonials, queryFn: testimonialsService.listTestimonials });
