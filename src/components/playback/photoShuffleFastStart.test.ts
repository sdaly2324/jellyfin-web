import { describe, expect, it, vi } from 'vitest';
import {
    FAST_START_PHOTO_COUNT, MAX_TRIES_FOR_UNSHOWN, RECENT_PHOTO_COUNT, REST_PHOTO_COUNT, fetchShuffledPhotos, type PhotoLimit
} from './photoShuffleFastStart';

const photo = (id: string) => ({ Id: id });
const photos = (count: number, prefix = 'p') => Array.from({ length: count }, (_, i) => photo(`${prefix}${i}`));

/** The library's count is asked for only near the end of the slideshow, never at its start. */
const countNotExpected = () => Promise.reject(new Error('the start must not ask for the count'));

/** A server that answers the first batch and the rest's sample from the given lists, recording each request's limit. */
function fakeServer(firstBatch: Array<{ Id: string }>, restSample: Array<{ Id: string }> = []) {
    const limits: PhotoLimit[] = [];
    const fetchPhotos = vi.fn((limit: PhotoLimit) => {
        limits.push(limit);
        return Promise.resolve({ Items: limit === FAST_START_PHOTO_COUNT ? firstBatch : restSample });
    });
    return { fetchPhotos, limits };
}

describe('fetchShuffledPhotos', () => {
    it('starts on a small first batch, so the slideshow opens before the whole library is fetched', async () => {
        const server = fakeServer(photos(FAST_START_PHOTO_COUNT));

        const { firstBatch } = await fetchShuffledPhotos(server.fetchPhotos, countNotExpected);

        expect(FAST_START_PHOTO_COUNT).toBe(50);
        expect(firstBatch).toHaveLength(FAST_START_PHOTO_COUNT);
        expect(server.limits[0]).toBe(FAST_START_PHOTO_COUNT);
    });

    it('asks for the rest only after the first batch is in, so the two never compete', async () => {
        let answerFirstBatch: (value: { Items: Array<{ Id: string }> }) => void = () => undefined;
        const fetchPhotos = vi.fn((limit: PhotoLimit) => (limit === REST_PHOTO_COUNT ?
            Promise.resolve({ Items: [] }) :
            new Promise<{ Items: Array<{ Id: string }> }>(resolve => { answerFirstBatch = resolve; })));

        const pending = fetchShuffledPhotos(fetchPhotos, countNotExpected);
        await Promise.resolve();
        expect(fetchPhotos).toHaveBeenCalledTimes(1);

        answerFirstBatch({ Items: photos(FAST_START_PHOTO_COUNT) });
        await pending;
        expect(fetchPhotos).toHaveBeenCalledTimes(2);
    });

    it('caps the rest at a random sample, never the whole library: 834k photos would freeze a TV', async () => {
        const server = fakeServer(photos(FAST_START_PHOTO_COUNT));

        await fetchShuffledPhotos(server.fetchPhotos, countNotExpected);

        expect(REST_PHOTO_COUNT).toBe(5000);
        expect(server.limits).toEqual([FAST_START_PHOTO_COUNT, REST_PHOTO_COUNT]);
        expect(server.limits).not.toContain('all');
    });

    it('adds the rest of the library in the server\'s random order, without the photos already shown', async () => {
        const firstBatch = photos(FAST_START_PHOTO_COUNT);
        const others = photos(120, 'q');
        // The second random query comes back in another order, with the first batch's photos spread through it.
        const wholeLibrary = [others[0], firstBatch[7], ...others.slice(1, 60), firstBatch[0], ...others.slice(60), ...firstBatch.slice(8)];
        const server = fakeServer(firstBatch, [...wholeLibrary, ...firstBatch.slice(1, 7)]);

        const { rest } = await fetchShuffledPhotos(server.fetchPhotos, countNotExpected);

        expect(await rest).toEqual(others);
    });

    it('fetches nothing more when the first batch already holds the whole library', async () => {
        const server = fakeServer(photos(FAST_START_PHOTO_COUNT - 1));

        const { firstBatch, rest } = await fetchShuffledPhotos(server.fetchPhotos, countNotExpected);

        expect(firstBatch).toHaveLength(FAST_START_PHOTO_COUNT - 1);
        expect(await rest).toEqual([]);
        expect(server.fetchPhotos).toHaveBeenCalledTimes(1);
    });

    it('fetches nothing more for an empty library', async () => {
        const server = fakeServer([]);

        const { firstBatch, rest } = await fetchShuffledPhotos(server.fetchPhotos, countNotExpected);

        expect(firstBatch).toEqual([]);
        expect(await rest).toEqual([]);
        expect(server.fetchPhotos).toHaveBeenCalledTimes(1);
    });

    it('keeps the slideshow going on the first batch when fetching the rest fails', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const fetchPhotos = vi.fn((limit: PhotoLimit) => (limit === REST_PHOTO_COUNT ?
            Promise.reject(new Error('network down')) :
            Promise.resolve({ Items: photos(FAST_START_PHOTO_COUNT) })));

        const { firstBatch, rest } = await fetchShuffledPhotos(fetchPhotos, countNotExpected);

        expect(firstBatch).toHaveLength(FAST_START_PHOTO_COUNT);
        expect(await rest).toEqual([]);
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });

    it('lets a failed first batch fail the shuffle, as a failed fetch did before', async () => {
        const fetchPhotos = vi.fn(() => Promise.reject(new Error('server down')));

        await expect(fetchShuffledPhotos(fetchPhotos, countNotExpected)).rejects.toThrow('server down');
    });

    describe('fetchMore, when the slideshow nears its end', () => {
        /** A library whose random answers come from a shuffle that differs on every request. */
        function fakeLibrary(size: number) {
            const library = photos(size);
            let seed = 1;
            const random = () => {
                seed = (seed * 48271) % 2147483647;
                return seed / 2147483647;
            };
            const fetchPhotos = vi.fn((limit: PhotoLimit) => {
                const shuffled = library.map(item => ({ item, at: random() })).sort((a, b) => a.at - b.at).map(({ item }) => item);
                return Promise.resolve({ Items: limit === 'all' ? shuffled : shuffled.slice(0, limit) });
            });
            const fetchPhotoCount = vi.fn(() => Promise.resolve(library.length));
            return { library, fetchPhotos, fetchPhotoCount };
        }
        const ids = (items: Array<{ Id?: string | null }>) => items.map(({ Id }) => Id);

        it('costs the start nothing: no count and no third request until it is called', async () => {
            const { fetchPhotos, fetchPhotoCount } = fakeLibrary(REST_PHOTO_COUNT * 2);

            const { rest } = await fetchShuffledPhotos(fetchPhotos, fetchPhotoCount);
            await rest;

            expect(fetchPhotos.mock.calls).toEqual([[FAST_START_PHOTO_COUNT], [REST_PHOTO_COUNT]]);
            expect(fetchPhotoCount).not.toHaveBeenCalled();
        });

        it('shows every photo of the library once before any comes back', async () => {
            const { library, fetchPhotos, fetchPhotoCount } = fakeLibrary(REST_PHOTO_COUNT * 2);
            const { firstBatch, rest, fetchMore } = await fetchShuffledPhotos(fetchPhotos, fetchPhotoCount);
            const shown = ids([...firstBatch, ...await rest]);

            while (shown.length < library.length) {
                const more = ids(await fetchMore());
                expect(more.length).toBeGreaterThan(0);
                shown.push(...more);
            }

            expect(shown).toHaveLength(library.length);
            expect(new Set(shown).size).toBe(library.length);
        });

        it('starts over in a new order once every photo was shown, the latest ones last', async () => {
            const { library, fetchPhotos, fetchPhotoCount } = fakeLibrary(FAST_START_PHOTO_COUNT * 4);
            const { firstBatch, rest, fetchMore } = await fetchShuffledPhotos(fetchPhotos, fetchPhotoCount);
            const firstRound = ids([...firstBatch, ...await rest]);

            const secondRound = ids(await fetchMore());

            expect(firstRound).toHaveLength(library.length);
            expect(new Set(secondRound).size).toBe(library.length);
            expect(secondRound).not.toEqual(firstRound);
            expect(new Set(secondRound.slice(-RECENT_PHOTO_COUNT))).toEqual(new Set(firstRound.slice(-RECENT_PHOTO_COUNT)));
        });

        it('reshuffles a folder smaller than the first batch, never the same photo twice in a row', async () => {
            const { fetchPhotos, fetchPhotoCount } = fakeLibrary(3);
            const { firstBatch, fetchMore } = await fetchShuffledPhotos(fetchPhotos, fetchPhotoCount);
            const shown = ids(firstBatch);

            for (let round = 0; round < 20; round++) shown.push(...ids(await fetchMore()));

            expect(shown).toHaveLength(63);
            expect(shown.filter((id, i) => id === shown[i - 1])).toEqual([]);
        });

        it('has nothing to add to a single photo', async () => {
            const { fetchPhotos, fetchPhotoCount } = fakeLibrary(1);
            const { fetchMore } = await fetchShuffledPhotos(fetchPhotos, fetchPhotoCount);

            expect(await fetchMore()).toEqual([]);
        });

        it('starts over when the count promises photos the server never sends', async () => {
            const { library, fetchPhotos } = fakeLibrary(FAST_START_PHOTO_COUNT * 2);
            const { rest, fetchMore } = await fetchShuffledPhotos(fetchPhotos, () => Promise.resolve(library.length + 1));
            await rest;
            fetchPhotos.mockClear();

            expect(await fetchMore()).toHaveLength(library.length);
            expect(fetchPhotos).toHaveBeenCalledTimes(MAX_TRIES_FOR_UNSHOWN + 1);
        });
    });

    it('keeps a photo without an id in the rest: it cannot be one already shown', async () => {
        const firstBatch = [...photos(FAST_START_PHOTO_COUNT - 1), {}];
        const server = fakeServer(firstBatch as Array<{ Id: string }>, [photo('x'), {} as { Id: string }]);

        const { rest } = await fetchShuffledPhotos(server.fetchPhotos, countNotExpected);

        expect(await rest).toEqual([photo('x'), {}]);
    });
});
