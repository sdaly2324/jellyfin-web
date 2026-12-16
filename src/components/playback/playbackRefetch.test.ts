import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { describe, expect, it } from 'vitest';
import { PLAYBACK_ITEM_FIELDS, playbackRefetchIds } from './playbackRefetch';

const SERVER = 'server-1';
const book = (id: string, extra = {}) => ({ Id: id, ServerId: SERVER, MediaType: 'Audio', Type: 'AudioBook', ...extra });
const movie = (id: string, extra = {}) => ({ Id: id, ServerId: SERVER, MediaType: 'Video', Type: 'Movie', ...extra });
// A YouTube trailer, as playbackManager.playTrailers builds it: a URL, the server's id, and no Jellyfin Id.
const youtubeTrailer = () => ({ Url: 'https://www.youtube.com/watch?v=x', ServerId: SERVER, MediaType: 'Video', Type: 'Trailer' });

describe('playbackRefetchIds', () => {
    it('refetches an audiobook that came without its chapters', () => {
        expect(playbackRefetchIds([book('b1')])).toEqual(['b1']);
    });

    it('refetches a local trailer: it is a server item with an Id', () => {
        expect(playbackRefetchIds([movie('t1', { Type: 'Trailer' })])).toEqual(['t1']);
    });

    it('skips items that already have their chapters', () => {
        expect(playbackRefetchIds([book('b1', { Chapters: [] })])).toEqual([]);
    });

    it('never asks the server for a YouTube trailer: it has no Id (sent "Ids=," and waited 5 s, 2026-12-15)', () => {
        expect(playbackRefetchIds([youtubeTrailer()])).toEqual([]);
        expect(playbackRefetchIds([youtubeTrailer(), youtubeTrailer()])).toEqual([]);
    });

    it('refetches only the items with an Id in a mixed queue', () => {
        expect(playbackRefetchIds([youtubeTrailer(), book('b1'), movie('m1', { Chapters: [] })])).toEqual(['b1']);
    });

    it('skips a queue whose items come from different servers', () => {
        expect(playbackRefetchIds([book('b1'), book('b2', { ServerId: 'server-2' })])).toEqual([]);
    });

    it('skips items with no server', () => {
        expect(playbackRefetchIds([book('b1', { ServerId: undefined })])).toEqual([]);
    });

    it('skips media that is neither audio nor video', () => {
        expect(playbackRefetchIds([{ Id: 'p1', ServerId: SERVER, MediaType: 'Photo' }])).toEqual([]);
    });

    it('returns nothing for an empty queue', () => {
        expect(playbackRefetchIds([])).toEqual([]);
    });
});

describe('PLAYBACK_ITEM_FIELDS', () => {
    it('asks for ParentId: a photo queues its folder by it, and without it the queue was the whole server (23,099 items, 56 s, 2026-12-15)', () => {
        expect(PLAYBACK_ITEM_FIELDS).toContain(ItemFields.ParentId);
    });

    it('still asks for chapters, media sources and trickplay', () => {
        expect(PLAYBACK_ITEM_FIELDS).toEqual(expect.arrayContaining([ItemFields.Chapters, ItemFields.MediaSources, ItemFields.Trickplay]));
    });
});
