import type { VirtualFolderInfo } from '@jellyfin/sdk/lib/generated-client/models/virtual-folder-info';
import { describe, expect, it } from 'vitest';

import { libraryScan, refreshProgressUpdate } from './libraryScan';

const music = { Name: 'Music', ItemId: '7e64e319657a9516ec78490da03edccb', RefreshStatus: 'Idle' } as VirtualFolderInfo;
const movies = { Name: 'Movies', ItemId: 'f137a2dd21bbc1b99aa5c0f6bf02a805', RefreshStatus: 'Queued' } as VirtualFolderInfo;
const virtualFolders = [ music, movies ];

describe('refreshProgressUpdate()', () => {
    it('should mark the library as scanning at the reported percent', () => {
        const update = refreshProgressUpdate(virtualFolders, { ItemId: music.ItemId!, Progress: '37.5' });

        expect(update.virtualFolders).toEqual([
            { ...music, RefreshStatus: 'Active', RefreshProgress: 37.5 },
            movies
        ]);
        expect(update.shouldRefetch).toBe(false);
    });

    it('should match the library id regardless of dashes and case', () => {
        const update = refreshProgressUpdate(virtualFolders, {
            ItemId: '7E64E319-657A-9516-EC78-490DA03EDCCB',
            Progress: '10'
        });

        expect(update.virtualFolders?.[0]).toEqual({ ...music, RefreshStatus: 'Active', RefreshProgress: 10 });
    });

    it('should mark the library idle and refetch when it reaches 100', () => {
        const scanning = { ...music, RefreshStatus: 'Active', RefreshProgress: 99 };
        const update = refreshProgressUpdate([ scanning, movies ], { ItemId: music.ItemId!, Progress: '100' });

        expect(update.virtualFolders).toEqual([
            { ...music, RefreshStatus: 'Idle', RefreshProgress: null },
            movies
        ]);
        expect(update.shouldRefetch).toBe(true);
    });

    // The server sends 0 both when a scan starts and when it has no percent for the library
    // (LibraryChangedNotifier sends GetRefreshProgress() ?? 0), so 0 alone can't say which.
    it('should leave the list alone and refetch on 0', () => {
        const update = refreshProgressUpdate(virtualFolders, { ItemId: movies.ItemId!, Progress: '0' });

        expect(update.virtualFolders).toBe(virtualFolders);
        expect(update.shouldRefetch).toBe(true);
    });

    it('should ignore a message for an item that is not a library', () => {
        const update = refreshProgressUpdate(virtualFolders, { ItemId: '0123456789abcdef0123456789abcdef', Progress: '50' });

        expect(update.virtualFolders).toBe(virtualFolders);
        expect(update.shouldRefetch).toBe(false);
    });

    it('should ignore a message with no item id or an unreadable percent', () => {
        expect(refreshProgressUpdate(virtualFolders, null))
            .toEqual({ virtualFolders, shouldRefetch: false });
        expect(refreshProgressUpdate(virtualFolders, { Progress: '50' }))
            .toEqual({ virtualFolders, shouldRefetch: false });
        expect(refreshProgressUpdate(virtualFolders, { ItemId: music.ItemId!, Progress: 'abc' }))
            .toEqual({ virtualFolders, shouldRefetch: false });
        expect(refreshProgressUpdate(virtualFolders, { ItemId: music.ItemId!, Progress: null }))
            .toEqual({ virtualFolders, shouldRefetch: false });
    });

    it('should ignore any message when the library list is not loaded', () => {
        expect(refreshProgressUpdate(undefined, { ItemId: music.ItemId!, Progress: '50' }))
            .toEqual({ virtualFolders: undefined, shouldRefetch: false });
    });
});

describe('libraryScan()', () => {
    it('should report an active library as scanning, with its percent', () => {
        expect(libraryScan({ RefreshStatus: 'Active', RefreshProgress: 42.5 } as VirtualFolderInfo))
            .toEqual({ status: 'scanning', percent: 42.5 });
    });

    it('should report an active library that has no percent yet as scanning at 0', () => {
        expect(libraryScan({ RefreshStatus: 'Active' } as VirtualFolderInfo))
            .toEqual({ status: 'scanning', percent: 0 });
    });

    it('should treat a percent as scanning even when the status is missing', () => {
        expect(libraryScan({ RefreshProgress: 0 } as VirtualFolderInfo))
            .toEqual({ status: 'scanning', percent: 0 });
    });

    it('should report a queued library as queued', () => {
        expect(libraryScan({ RefreshStatus: 'Queued' } as VirtualFolderInfo))
            .toEqual({ status: 'queued' });
    });

    it('should report an idle library as idle', () => {
        expect(libraryScan({ RefreshStatus: 'Idle' } as VirtualFolderInfo))
            .toEqual({ status: 'idle' });
    });

    it('should report a library with no refresh fields as idle', () => {
        expect(libraryScan({} as VirtualFolderInfo)).toEqual({ status: 'idle' });
        expect(libraryScan({ RefreshStatus: null, RefreshProgress: null } as VirtualFolderInfo))
            .toEqual({ status: 'idle' });
    });
});
