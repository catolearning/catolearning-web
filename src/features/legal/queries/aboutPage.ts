import { useQuery } from '@tanstack/react-query';
import * as aboutService from '@/features/legal/services/aboutPage';
import type { AboutPageInput } from '@/features/legal/types';
import { keys } from '@/shared/query/keys';
import { useApiMutation } from '@/shared/query/useApiMutation';

/** The admin editor's copy (read fresh, past the public cache). */
export const useAboutPageForEditing = () => useQuery({ queryKey: keys.aboutPage.view('admin-edit'), queryFn: aboutService.getAboutPage });

export const useSaveAboutPage = () => useApiMutation((input: AboutPageInput) => aboutService.saveAboutPage(input), [keys.aboutPage.all]);
