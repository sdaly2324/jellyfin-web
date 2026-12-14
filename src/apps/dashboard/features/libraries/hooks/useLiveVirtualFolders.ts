import { useEffect } from 'react';
import type { VirtualFolderInfo } from '@jellyfin/sdk/lib/generated-client/models/virtual-folder-info';
import { OutboundWebSocketMessageType } from '@jellyfin/sdk/lib/websocket';

import { useApi } from 'hooks/useApi';
import { queryClient } from 'utils/query/queryClient';

import { QUERY_KEY, useVirtualFolders } from '../api/useVirtualFolders';
import { libraryScan, refreshProgressUpdate } from '../utils/libraryScan';

/** How often the library list is read again while any library is queued or scanning. */
const BUSY_REFETCH_MS = 5000;

const refetchVirtualFolders = () => {
    void queryClient.invalidateQueries({ queryKey: [ QUERY_KEY ], exact: true });
};

/**
 * The library list, kept current while libraries scan: live RefreshProgress messages move each
 * library's percent, and the list is read again while anything is busy, because only the server's
 * list says which library is queued (the live messages never do).
 */
const useLiveVirtualFolders = () => {
    const { api } = useApi();
    const virtualFoldersQuery = useVirtualFolders();
    const isAnyLibraryBusy = virtualFoldersQuery.data?.some(virtualFolder => (
        libraryScan(virtualFolder).status !== 'idle'
    )) ?? false;

    useEffect(() => {
        return api?.subscribe([ OutboundWebSocketMessageType.RefreshProgress ], ({ Data }) => {
            const current = queryClient.getQueryData<VirtualFolderInfo[]>([ QUERY_KEY ]);
            const update = refreshProgressUpdate(current, Data);

            if (update.virtualFolders !== current) queryClient.setQueryData([ QUERY_KEY ], update.virtualFolders);
            if (update.shouldRefetch) refetchVirtualFolders();
        });
    }, [ api ]);

    useEffect(() => {
        if (!isAnyLibraryBusy) return;

        const interval = setInterval(refetchVirtualFolders, BUSY_REFETCH_MS);
        return () => clearInterval(interval);
    }, [ isAnyLibraryBusy ]);

    return virtualFoldersQuery;
};

export default useLiveVirtualFolders;
