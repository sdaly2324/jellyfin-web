import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { LIVE_SESSIONS_QUERY_KEY, LIVE_SESSION_WINDOW_SECONDS, applySessionsPush, liveSessions } from './liveSessions';

const NOW = new Date('2026-12-15T21:30:00Z');
const secondsAgo = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString();

const session = (id: string, overrides: Partial<SessionInfoDto> = {}): SessionInfoDto => ({
    Id: id,
    DeviceId: `device-${id}`,
    UserId: 'user',
    LastActivityDate: secondsAgo(5),
    ...overrides
});

describe('liveSessions', () => {
    it('keeps a signed-in session that was active just now', () => {
        expect(liveSessions([session('tv')], NOW).map(s => s.Id)).toEqual(['tv']);
    });

    it('keeps a session idle for up to the 16-minute window, the same one a refresh asks the server for', () => {
        expect(LIVE_SESSION_WINDOW_SECONDS).toBe(960);
        const sessions = [session('edge', { LastActivityDate: secondsAgo(960) }), session('idle', { LastActivityDate: secondsAgo(500) })];
        expect(liveSessions(sessions, NOW).map(s => s.Id)).toEqual(['edge', 'idle']);
    });

    it('drops a session idle for longer than the window', () => {
        expect(liveSessions([session('old', { LastActivityDate: secondsAgo(961) })], NOW)).toEqual([]);
    });

    it('drops a session with no activity date', () => {
        expect(liveSessions([session('none', { LastActivityDate: undefined })], NOW)).toEqual([]);
        expect(liveSessions([session('empty', { LastActivityDate: '' })], NOW)).toEqual([]);
    });

    it('drops a session with no user and nothing playing, and keeps a user-less one that is playing', () => {
        const sessions = [
            session('anonymous', { UserId: undefined }),
            session('playing', { UserId: undefined, NowPlayingItem: { Id: 'item' } })
        ];
        expect(liveSessions(sessions, NOW).map(s => s.Id)).toEqual(['playing']);
    });

    it('returns no sessions for none', () => {
        expect(liveSessions([], NOW)).toEqual([]);
        expect(liveSessions(undefined, NOW)).toEqual([]);
        expect(liveSessions(null, NOW)).toEqual([]);
    });
});

describe('applySessionsPush', () => {
    it('drops a device the server no longer lists, at once (the TV card that stayed after the TV signed out)', () => {
        const client = new QueryClient();
        client.setQueryData(LIVE_SESSIONS_QUERY_KEY, [session('tv'), session('chrome')]);

        applySessionsPush(client, [session('chrome')]);

        expect((client.getQueryData(LIVE_SESSIONS_QUERY_KEY) as SessionInfoDto[]).map(s => s.Id)).toEqual(['chrome']);
    });

    it('adds a new device and updates a known one', () => {
        const client = new QueryClient();
        client.setQueryData(LIVE_SESSIONS_QUERY_KEY, [session('chrome', { ApplicationVersion: 'old' })]);

        applySessionsPush(client, [session('chrome', { ApplicationVersion: 'new' }), session('tv')]);

        const cached = client.getQueryData(LIVE_SESSIONS_QUERY_KEY) as SessionInfoDto[];
        expect(cached.map(s => [s.Id, s.ApplicationVersion])).toEqual([['chrome', 'new'], ['tv', undefined]]);
    });

    it('fills an empty cache, and empties it when the server lists nobody', () => {
        const client = new QueryClient();
        applySessionsPush(client, [session('tv')]);
        expect((client.getQueryData(LIVE_SESSIONS_QUERY_KEY) as SessionInfoDto[]).map(s => s.Id)).toEqual(['tv']);

        applySessionsPush(client, undefined);
        expect(client.getQueryData(LIVE_SESSIONS_QUERY_KEY)).toEqual([]);
    });
});
