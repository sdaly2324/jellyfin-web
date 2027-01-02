import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { describe, expect, it, vi } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import { findMusicVideosToPlay, MAX_MUSIC_VIDEOS_TO_PLAY } from './musicVideoPlayback';

const clip = (id: string): ItemDto => ({ Id: id, Type: BaseItemKind.MusicVideo });
const folder = (id: string): ItemDto => ({ Id: id, Type: BaseItemKind.Folder });
const idsOf = (items: ItemDto[]) => items.map(({ Id }) => Id);

/** A server that lists these items for the filters, and these clips inside each folder. */
const serverWith = (listed: ItemDto[], clipsByFolder: Record<string, ItemDto[]> = {}) => (
    vi.fn(async (_types: BaseItemKind[], folderId?: string) => (folderId ? clipsByFolder[folderId] : listed))
);

const clipsOnly = [BaseItemKind.MusicVideo];
const foldersAndClips = [BaseItemKind.Folder, BaseItemKind.MusicVideo];

describe('findMusicVideosToPlay', () => {
    it('plays the clips a filter finds, in their order, with one request', async () => {
        const findItems = serverWith([clip('b'), clip('a'), clip('c')]);

        expect(idsOf(await findMusicVideosToPlay(findItems, clipsOnly, false))).toEqual(['b', 'a', 'c']);
        expect(findItems.mock.calls).toEqual([[clipsOnly]]);
    });

    it('searches for the clips themselves when the view lists only folders', async () => {
        const findItems = serverWith([clip('a')]);

        expect(idsOf(await findMusicVideosToPlay(findItems, null, false))).toEqual(['a']);
        expect(findItems.mock.calls).toEqual([[clipsOnly]]);
    });

    it('plays the clips of a folder in the folder\'s place, never the folder', async () => {
        const findItems = serverWith(
            [clip('first'), folder('artist'), clip('last')],
            { artist: [clip('x'), clip('y')] }
        );

        expect(idsOf(await findMusicVideosToPlay(findItems, foldersAndClips, false))).toEqual(['first', 'x', 'y', 'last']);
        expect(findItems.mock.calls).toEqual([[foldersAndClips], [clipsOnly, 'artist']]);
    });

    it('plays a clip once when it and its folder are both found', async () => {
        const findItems = serverWith([clip('x'), folder('artist')], { artist: [clip('x'), clip('y')] });

        expect(idsOf(await findMusicVideosToPlay(findItems, foldersAndClips, false))).toEqual(['x', 'y']);
    });

    it('shuffles the clips of folders and single clips together', async () => {
        const clips = Array.from({ length: 50 }, (_, index) => clip(`${index}`));
        const findItems = serverWith([folder('artist'), clip('single')], { artist: clips });

        const ids = idsOf(await findMusicVideosToPlay(findItems, foldersAndClips, true));

        const inOrder = [...idsOf(clips), 'single'];
        expect(ids).not.toEqual(inOrder);
        expect([...ids].sort()).toEqual([...inOrder].sort());
    });

    it('stops at the most clips a queue takes', async () => {
        const clips = Array.from({ length: MAX_MUSIC_VIDEOS_TO_PLAY }, (_, index) => clip(`${index}`));
        const findItems = serverWith([folder('artist'), clip('one too many')], { artist: clips });

        expect(idsOf(await findMusicVideosToPlay(findItems, foldersAndClips, false))).toEqual(idsOf(clips));
    });

    it('finds nothing in an empty folder', async () => {
        expect(await findMusicVideosToPlay(serverWith([folder('artist')], { artist: [] }), foldersAndClips, false)).toEqual([]);
    });
});
