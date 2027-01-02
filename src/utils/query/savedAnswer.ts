import { hashKey, type QueryKey } from '@tanstack/react-query';

import { MAX_GC_TIME, queryClient } from './queryClient';

/** Hash of a query key whose last part holds the request's parameters, leaving one of them out. */
const hashWithoutParam = (queryKey: QueryKey, ignoredParam?: string) => {
    const params = queryKey[queryKey.length - 1];
    if (!ignoredParam || !params || typeof params !== 'object') return hashKey(queryKey);

    return hashKey([ ...queryKey.slice(0, -1), { ...params, [ignoredParam]: undefined } ]);
};

/**
 * Finds the newest answer saved for a query, even when it is too old to count as fresh.
 * @param queryKey The key of the query.
 * @param changingParam A request parameter that differs from one day to the next (a date). An answer saved with
 * another value of it counts too.
 * @returns The saved answer, or undefined when there is none.
 */
export function findSavedAnswer<T>(queryKey: QueryKey, changingParam?: string): T | undefined {
    const wantedHash = hashWithoutParam(queryKey, changingParam);
    const oldestTime = Date.now() - MAX_GC_TIME;

    const [ newestQuery ] = queryClient.getQueryCache()
        .findAll({ queryKey: queryKey.slice(0, -1) })
        .filter(({ queryKey: savedKey, state }) => (
            state.data
            && state.dataUpdatedAt >= oldestTime
            && hashWithoutParam(savedKey, changingParam) === wantedHash
        ))
        .sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);

    return newestQuery?.state.data as T | undefined;
}
