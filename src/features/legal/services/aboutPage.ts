import type { AboutPageContent, AboutPageInput } from '@/features/legal/types';
import { http } from '@/api/http';

export const getAboutPage = () => http.get<AboutPageContent>('/about-page');

export const saveAboutPage = (input: AboutPageInput) => http.put<AboutPageContent>('/about-page', input);
