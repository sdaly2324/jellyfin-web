import { afterEach, describe, expect, it } from 'vitest';

import { MAX_GC_TIME, MAX_STALENESS, queryClient } from './queryClient';
import { findSavedAnswer } from './savedAnswer';

const nextUpKey = (userId: string, nextUpDateCutoff: string, limit = 24) => [
    'User', userId, 'NextUp', { userId, limit, nextUpDateCutoff }
];

const save = (queryKey: unknown[], answer: unknown, ageMs = 0) => {
    queryClient.setQueryData(queryKey, answer, { updatedAt: Date.now() - ageMs });
};

describe('findSavedAnswer', () => {
    afterEach(() => {
        queryClient.clear();
    });

    it('finds nothing when nothing was saved', () => {
        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'))).toBeUndefined();
    });

    it('finds an answer that is too old to count as fresh', () => {
        const answer = { Items: [{ Id: 'a' }] };
        save(nextUpKey('sean', '2026-01-01'), answer, MAX_STALENESS + 1);

        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'))).toBe(answer);
    });

    it('ignores an answer older than answers are kept', () => {
        save(nextUpKey('sean', '2026-01-01'), { Items: [] }, MAX_GC_TIME + 1);

        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'))).toBeUndefined();
    });

    it('never finds another user\'s answer', () => {
        save(nextUpKey('jeannie', '2026-01-01'), { Items: [{ Id: 'hers' }] });

        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'), 'nextUpDateCutoff')).toBeUndefined();
    });

    it('does not find yesterday\'s key unless told which parameter changes', () => {
        save(nextUpKey('sean', '2025-12-31'), { Items: [] });

        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'))).toBeUndefined();
    });

    it('finds the newest answer whose key differs only in the changing parameter', () => {
        const yesterday = { Items: [{ Id: 'yesterday' }] };
        save(nextUpKey('sean', '2025-12-31'), yesterday, 2 * MAX_STALENESS);
        save(nextUpKey('sean', '2025-12-30'), { Items: [{ Id: 'older' }] }, 3 * MAX_STALENESS);
        save(nextUpKey('sean', '2025-12-31', 15), { Items: [{ Id: 'other limit' }] });

        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'), 'nextUpDateCutoff')).toBe(yesterday);
    });

    it('skips a query that was cleared because the user was no longer authorized', () => {
        save(nextUpKey('sean', '2026-01-01'), null);

        expect(findSavedAnswer(nextUpKey('sean', '2026-01-01'))).toBeUndefined();
    });
});
