import type { SessionInfoDto } from '@jellyfin/sdk/lib/generated-client/models/session-info-dto';
import type { QueryClient } from '@tanstack/react-query';
import { parseISO, subSeconds } from 'date-fns';

import { QUERY_KEY } from '../api/queryKey';

// The Dashboard's device cards: sessions active in the last 16 minutes that are signed in or playing. One rule for
// both the page's fetch (the server filters by activeWithinSeconds) and the live updates; when the live updates used
// 95 s, a refresh and a live update could disagree.
export const LIVE_SESSION_WINDOW_SECONDS = 960;

export const LIVE_SESSIONS_QUERY_KEY = [ QUERY_KEY, { activeWithinSeconds: LIVE_SESSION_WINDOW_SECONDS } ];

export const liveSessions = (sessions: SessionInfoDto[] | null = [], now = new Date()) => {
    const minActiveDate = subSeconds(now, LIVE_SESSION_WINDOW_SECONDS);

    return (sessions ?? []).filter(session => {
        if (!session.LastActivityDate) return false;

        const lastActivityDate = parseISO(session.LastActivityDate);

        return !!((lastActivityDate >= minActiveDate) && (session.NowPlayingItem || session.UserId));
    });
};

// The server's "Sessions" push is its whole list, sent the moment a session starts or ends (a device's last WebSocket
// closing ends its session). So it replaces the cached list: merging it in kept the card of a device that had signed
// out or closed the app until the page was refreshed (2026-12-15). liveSessions() filters at display time.
export const applySessionsPush = (client: QueryClient, sessions: SessionInfoDto[] | null | undefined) => {
    client.setQueryData(LIVE_SESSIONS_QUERY_KEY, sessions ?? []);
};
