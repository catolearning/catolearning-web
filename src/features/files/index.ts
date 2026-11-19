// Public API of the File Library feature — other code imports from '@/features/files' only.
export type * from './types';
export { default as FilePickerModal } from './components/FilePickerModal';
export { FILE_LIBRARY_ID, fileCollectionPath } from './lib/library';
export { default as FileUploader } from './components/FileUploader';
export { useFileCollectionGrants, useReviewFile, useSetFileCollectionGrants } from './queries/files';
