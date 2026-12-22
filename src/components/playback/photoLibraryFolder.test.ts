import { describe, expect, it } from 'vitest';
import { isInPhotoLibrary, isPhotoLibraryType } from './photoLibraryFolder';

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
