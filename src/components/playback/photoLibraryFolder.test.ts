import { describe, expect, it, vi } from 'vitest';
import { isInPhotoLibrary, isPhotoLibraryType, photosOrElseMedia } from './photoLibraryFolder';

describe('photosOrElseMedia', () => {
    const answer = (ids: string[]) => Promise.resolve({ Items: ids.map(Id => ({ Id })) });

    it('plays the photos when the folder holds any, never asking for its media', async () => {
        const fetchMedia = vi.fn(() => answer(['v1']));

        const result = await photosOrElseMedia(answer(['p1', 'p2']), fetchMedia);

        expect(result.Items).toEqual([{ Id: 'p1' }, { Id: 'p2' }]);
        expect(fetchMedia).not.toHaveBeenCalled();
    });

    it('plays the folder\'s videos when it holds no photos, only videos', async () => {
        const result = await photosOrElseMedia(answer([]), () => answer(['v1', 'v2']));

        expect(result.Items).toEqual([{ Id: 'v1' }, { Id: 'v2' }]);
    });

    it('treats a missing item list as no photos', async () => {
        const result = await photosOrElseMedia(Promise.resolve({ Items: null }), () => answer(['v1']));

        expect(result.Items).toEqual([{ Id: 'v1' }]);
    });
});

const library = (collectionType?: string) => ({ Type: 'CollectionFolder', CollectionType: collectionType });
const folder = { Type: 'Folder' };
const root = { Type: 'UserRootFolder' };

describe('isPhotoLibraryType', () => {
    it('is true for the two library types that hold photos', () => {
        expect(isPhotoLibraryType('homevideos')).toBe(true);
        expect(isPhotoLibraryType('photos')).toBe(true);
    });

    it('is false for every other library type and for none', () => {
        for (const type of ['movies', 'tvshows', 'music', 'musicvideos', 'books', 'mixed', '', null, undefined]) {
            expect(isPhotoLibraryType(type)).toBe(false);
        }
    });
});

describe('isInPhotoLibrary', () => {
    it('is true for a folder whose library is a home videos library, however deep it sits', () => {
        expect(isInPhotoLibrary([library('homevideos'), root])).toBe(true);
        expect(isInPhotoLibrary([folder, folder, library('homevideos'), root])).toBe(true);
    });

    it('is true for a folder in a photos library', () => {
        expect(isInPhotoLibrary([folder, library('photos'), root])).toBe(true);
    });

    it('is false for a folder in any other library', () => {
        expect(isInPhotoLibrary([folder, library('music'), root])).toBe(false);
        expect(isInPhotoLibrary([library('movies'), root])).toBe(false);
        expect(isInPhotoLibrary([library(), root])).toBe(false);
    });

    it('reads the library only, never a folder that happens to carry a collection type', () => {
        expect(isInPhotoLibrary([{ Type: 'Folder', CollectionType: 'homevideos' }, library('music'), root])).toBe(false);
    });

    it('is false with no ancestors, or no answer', () => {
        expect(isInPhotoLibrary([])).toBe(false);
        expect(isInPhotoLibrary(null)).toBe(false);
        expect(isInPhotoLibrary(undefined)).toBe(false);
    });
});
