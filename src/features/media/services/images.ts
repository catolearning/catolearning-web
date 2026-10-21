import { http } from '@/api/http';

// Admin image uploads (course thumbnails, people's photos). Returns the URL
// to store on the record.
export function uploadImage(file: File) {
  const form = new FormData();
  form.append('file', file);
  return http.post<{ url: string }>('/uploads', form);
}
