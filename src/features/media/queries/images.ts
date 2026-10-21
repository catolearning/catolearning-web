import { useApiMutation } from '@/shared/query/useApiMutation';
import { uploadImage } from '@/features/media/services/images';

// Nothing cached changes until the record using the image is saved.
export const useImageUpload = () => useApiMutation(uploadImage, []);
