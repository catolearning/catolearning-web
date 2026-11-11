// The File Library's one storage zone, in admin URLs like the Video Library's
// Bunny library id: /admin/files/<FILE_LIBRARY_ID>/<collectionId>.
export const FILE_LIBRARY_ID = 'storage';

export const fileLibraryPath = '/admin/files';
export const fileCollectionsPath = `${fileLibraryPath}/${FILE_LIBRARY_ID}`;
export const fileCollectionPath = (collectionId: string) => `${fileCollectionsPath}/${collectionId}`;
