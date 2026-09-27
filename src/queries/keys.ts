import type { CourseFilters } from '@/services/courses';
import type { EnrollmentFilters } from '@/services/enrollments';
import type { VideoFilters } from '@/services/videos';

// Every TanStack Query cache key in one place. The first segment is the
// resource, so invalidating e.g. ['courses'] refreshes every course query.
// "mine" keys include the user id, so switching accounts never shows the
// previous user's cached data.
export const keys = {
  courses: {
    all: ['courses'] as const,
    list: (filters: CourseFilters = {}) => ['courses', 'list', filters] as const,
    detail: (id: string) => ['courses', 'detail', id] as const,
    platformStats: ['courses', 'platformStats'] as const,
  },
  educators: {
    all: ['educators'] as const,
    list: ['educators', 'list'] as const,
    detail: (id: string) => ['educators', 'detail', id] as const,
  },
  students: {
    all: ['students'] as const,
    list: ['students', 'list'] as const,
  },
  enrollments: {
    all: ['enrollments'] as const,
    list: (filters: EnrollmentFilters = {}) => ['enrollments', 'list', filters] as const,
    mine: (userId: string | undefined) => ['enrollments', 'mine', userId] as const,
  },
  payments: {
    all: ['payments'] as const,
    list: ['payments', 'list'] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    admin: ['dashboard', 'admin'] as const,
    instructor: (educatorId: string) => ['dashboard', 'instructor', educatorId] as const,
  },
  libraries: {
    all: ['libraries'] as const,
    list: (educatorId?: string) => ['libraries', 'list', educatorId] as const,
    detail: (id: string) => ['libraries', 'detail', id] as const,
  },
  videos: {
    all: ['videos'] as const,
    list: (filters: VideoFilters = {}) => ['videos', 'list', filters] as const,
    analytics: (videoId: string) => ['videos', 'analytics', videoId] as const,
  },
  progress: {
    all: ['progress'] as const,
    mine: (userId: string | undefined) => ['progress', 'mine', userId] as const,
  },
  testimonials: ['testimonials'] as const,
};

