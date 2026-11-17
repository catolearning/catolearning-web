'use client';

import { createContext, useContext } from 'react';

// Who the course editor is for. 'educator' (their own panel) hides what stays with admins: price,
// discount, validity, URL, educator, publishing, and the shared video and file libraries (an
// educator keeps a lesson's existing video and PDFs; their own uploads come with their media pages).
export type CourseFormMode = 'admin' | 'educator';

export const CourseFormModeContext = createContext<CourseFormMode>('admin');

export const useCourseFormMode = () => useContext(CourseFormModeContext);
