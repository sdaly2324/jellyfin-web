import type { Api } from '@jellyfin/sdk';
import { isAxiosError } from 'axios';

/**
 * Cancels a library's scan: `DELETE /Items/{id}/Refresh`, an endpoint of this fork's server that the SDK
 * doesn't know. The server removes a queued scan, cancels a running one, or, while "Scan All Libraries" is
 * scanning the library, stops that whole task. A 404 means there was nothing left to cancel (the scan
 * ended first), which is what was wanted.
 */
export const cancelLibraryScan = async (api: Api, libraryId: string): Promise<void> => {
    try {
        await api.axiosInstance.delete(`${api.basePath}/Items/${libraryId}/Refresh`, {
            headers: { Authorization: api.authorizationHeader }
        });
    } catch (error) {
        if (isAxiosError(error) && error.response?.status === 404) return;
        throw error;
    }
};
