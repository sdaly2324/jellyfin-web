import { describe, expect, it, vi } from 'vitest';
import { FAST_START_PHOTO_COUNT, REST_PHOTO_COUNT, fetchShuffledPhotos, type PhotoLimit } from './photoShuffleFastStart';

const photo = (id: string) => ({ Id: id });
const photos = (count: number, prefix = 'p') => Array.from({ length: count }, (_, i) => photo(`${prefix}${i}`));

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

        const { firstBatch } = await fetchShuffledPhotos(server.fetchPhotos);

        expect(FAST_START_PHOTO_COUNT).toBe(50);
        expect(firstBatch).toHaveLength(FAST_START_PHOTO_COUNT);
        expect(server.limits[0]).toBe(FAST_START_PHOTO_COUNT);
    });

    it('asks for the rest only after the first batch is in, so the two never compete', async () => {
        let answerFirstBatch: (value: { Items: Array<{ Id: string }> }) => void = () => undefined;
        const fetchPhotos = vi.fn((limit: PhotoLimit) => (limit === REST_PHOTO_COUNT ?
            Promise.resolve({ Items: [] }) :
            new Promise<{ Items: Array<{ Id: string }> }>(resolve => { answerFirstBatch = resolve; })));

        const pending = fetchShuffledPhotos(fetchPhotos);
        await Promise.resolve();
        expect(fetchPhotos).toHaveBeenCalledTimes(1);

        answerFirstBatch({ Items: photos(FAST_START_PHOTO_COUNT) });
        await pending;
        expect(fetchPhotos).toHaveBeenCalledTimes(2);
    });

    it('caps the rest at a random sample, never the whole library: 834k photos would freeze a TV', async () => {
        const server = fakeServer(photos(FAST_START_PHOTO_COUNT));

        await fetchShuffledPhotos(server.fetchPhotos);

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

        const { rest } = await fetchShuffledPhotos(server.fetchPhotos);

        expect(await rest).toEqual(others);
    });

    it('fetches nothing more when the first batch already holds the whole library', async () => {
        const server = fakeServer(photos(FAST_START_PHOTO_COUNT - 1));

        const { firstBatch, rest } = await fetchShuffledPhotos(server.fetchPhotos);

        expect(firstBatch).toHaveLength(FAST_START_PHOTO_COUNT - 1);
        expect(await rest).toEqual([]);
        expect(server.fetchPhotos).toHaveBeenCalledTimes(1);
    });

    it('fetches nothing more for an empty library', async () => {
        const server = fakeServer([]);

        const { firstBatch, rest } = await fetchShuffledPhotos(server.fetchPhotos);

        expect(firstBatch).toEqual([]);
        expect(await rest).toEqual([]);
        expect(server.fetchPhotos).toHaveBeenCalledTimes(1);
    });

    it('keeps the slideshow going on the first batch when fetching the rest fails', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const fetchPhotos = vi.fn((limit: PhotoLimit) => (limit === REST_PHOTO_COUNT ?
            Promise.reject(new Error('network down')) :
            Promise.resolve({ Items: photos(FAST_START_PHOTO_COUNT) })));

        const { firstBatch, rest } = await fetchShuffledPhotos(fetchPhotos);

        expect(firstBatch).toHaveLength(FAST_START_PHOTO_COUNT);
        expect(await rest).toEqual([]);
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });

    it('lets a failed first batch fail the shuffle, as a failed fetch did before', async () => {
        const fetchPhotos = vi.fn(() => Promise.reject(new Error('server down')));

        await expect(fetchShuffledPhotos(fetchPhotos)).rejects.toThrow('server down');
    });

    it('keeps a photo without an id in the rest: it cannot be one already shown', async () => {
        const firstBatch = [...photos(FAST_START_PHOTO_COUNT - 1), {}];
        const server = fakeServer(firstBatch as Array<{ Id: string }>, [photo('x'), {} as { Id: string }]);

        const { rest } = await fetchShuffledPhotos(server.fetchPhotos);

        expect(await rest).toEqual([photo('x'), {}]);
    });
});
