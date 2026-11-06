import { useQuery } from '@tanstack/react-query';
import * as testimonialsService from '@/features/home/services/testimonials';
import type { TestimonialInput } from '@/features/home/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

const AFFECTED = [keys.testimonials];

export const useTestimonials = () => useQuery({ queryKey: keys.testimonials, queryFn: testimonialsService.listTestimonials });

export const useCreateTestimonial = () => useApiMutation((input: TestimonialInput) => testimonialsService.createTestimonial(input), AFFECTED);

export const useUpdateTestimonial = () =>
  useApiMutation(({ id, input }: { id: string; input: Partial<TestimonialInput> }) => testimonialsService.updateTestimonial(id, input), AFFECTED);

export const useDeleteTestimonial = () => useApiMutation(testimonialsService.deleteTestimonial, AFFECTED);
