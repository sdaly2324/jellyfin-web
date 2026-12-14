import { useMutation } from '@tanstack/react-query';

import { useApi } from 'hooks/useApi';

import { cancelLibraryScan } from './cancelLibraryScan';
import { invalidateVirtualFolders } from './invalidateVirtualFolders';

/** Cancels a library's scan; while Scan All Libraries is scanning it, that stops the whole Scan All. */
export const useCancelLibraryScan = () => {
    const { api } = useApi();
    return useMutation({
        mutationFn: (libraryId: string) => cancelLibraryScan(api!, libraryId),
        onSettled: () => {
            // Read the list again at once rather than at the next 5 s refetch, so the bar goes away.
            invalidateVirtualFolders();
        }
    });
};
