import { useApi } from 'hooks/useApi';
import { useEffect } from 'react';
import { useSessions } from '../api/useSessions';
import { queryClient } from 'utils/query/queryClient';
import { LIVE_SESSION_WINDOW_SECONDS, applySessionsPush, liveSessions } from '../utils/liveSessions';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';

const QUERY_PARAMS = {
    activeWithinSeconds: LIVE_SESSION_WINDOW_SECONDS
};

const useLiveSessions = () => {
    const { api } = useApi();

    const sessionsQuery = useSessions(QUERY_PARAMS);

    useEffect(() => {
        // Return function for unsubscribing
        return api?.subscribe([OutboundWebSocketMessageType.Sessions], ({ Data }) => {
            applySessionsPush(queryClient, Data);
        });
    }, [api]);

    // The fetch and the pushes both go through the same rule.
    return { ...sessionsQuery, data: liveSessions(sessionsQuery.data) };
};

export default useLiveSessions;
