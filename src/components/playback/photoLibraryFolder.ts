/**
 * A folder in a photo library holding no photos of its own, only subfolders that do, is not a PhotoAlbum: the server
 * makes a PhotoAlbum only of a folder with photos directly in it (`PhotoAlbumResolver.HasPhotos`), so this one comes
 * back as a plain Folder with no CollectionType. Its library tells it is a photo folder.
 */

interface AncestorItem {
    Type?: string | null
    CollectionType?: string | null
}

/** Whether a library of this collection type holds photos (home videos and photos libraries both do). */
export function isPhotoLibraryType(collectionType: string | null | undefined): boolean {
    return collectionType === 'homevideos' || collectionType === 'photos';
}

interface ItemsAnswer<T> {
    Items?: T[] | null
}

/**
 * A photo library, or a folder of one, plays as a slideshow of its photos; one with no photos at all (only videos, in
 * a home videos library) plays its audio and video instead. Asked for photos alone, it came back empty and Play and
 * Shuffle failed with "Unable to find a valid media source to play".
 * @param photos The folder's photos, as the server answered.
 * @param fetchMedia Asks the server for the folder's audio and video; called only when there are no photos.
 */
export async function photosOrElseMedia<T>(
    photos: Promise<ItemsAnswer<T>>,
    fetchMedia: () => Promise<ItemsAnswer<T>>
): Promise<ItemsAnswer<T>> {
    const photoAnswer = await photos;
    return photoAnswer.Items?.length ? photoAnswer : fetchMedia();
}

/**
 * Whether an item lies in a photo library.
 * @param ancestors The item's ancestors, as the server's `/Items/{id}/Ancestors` gives them; its library is the one
 * CollectionFolder among them.
 */
export function isInPhotoLibrary(ancestors: AncestorItem[] | null | undefined): boolean {
    const library = ancestors?.find(ancestor => ancestor.Type === 'CollectionFolder');
    return isPhotoLibraryType(library?.CollectionType);
}
