import type { Api } from '@jellyfin/sdk';
import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it, vi } from 'vitest';

import { cancelLibraryScan } from './cancelLibraryScan';

const libraryId = '7e64e319657a9516ec78490da03edccb';

const fakeApi = (deleteRequest: () => Promise<unknown>) => {
    const del = vi.fn(deleteRequest);
    const api = {
        basePath: 'https://mancave.example/jf',
        authorizationHeader: 'MediaBrowser Token="abc"',
        axiosInstance: { delete: del }
    } as unknown as Api;
    return { api, del };
};

const httpError = (status: number) => new AxiosError(
    `Request failed with status code ${status}`,
    String(status),
    undefined,
    undefined,
    { status, statusText: '', data: '', headers: {}, config: { headers: new AxiosHeaders() } }
);

describe('cancelLibraryScan()', () => {
    it('should DELETE the library\'s refresh with the session\'s authorization', async () => {
        const { api, del } = fakeApi(() => Promise.resolve({ status: 204 }));

        await cancelLibraryScan(api, libraryId);

        expect(del).toHaveBeenCalledOnce();
        expect(del).toHaveBeenCalledWith(
            `https://mancave.example/jf/Items/${libraryId}/Refresh`,
            { headers: { Authorization: 'MediaBrowser Token="abc"' } }
        );
    });

    // 404 = the server has nothing to cancel: the scan finished between the click and the request.
    it('should treat a 404 as done', async () => {
        const { api } = fakeApi(() => Promise.reject(httpError(404)));

        await expect(cancelLibraryScan(api, libraryId)).resolves.toBeUndefined();
    });

    it('should pass any other failure on', async () => {
        const { api } = fakeApi(() => Promise.reject(httpError(403)));

        await expect(cancelLibraryScan(api, libraryId)).rejects.toThrow('403');
    });

    it('should pass on a failure that is not an HTTP error', async () => {
        const { api } = fakeApi(() => Promise.reject(new Error('Network Error')));

        await expect(cancelLibraryScan(api, libraryId)).rejects.toThrow('Network Error');
    });
});
