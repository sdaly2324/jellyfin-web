/**
 * Shuffling a whole photo library used to fetch every photo in one request before the slideshow opened: ~5 s for
 * 14,000 photos (12.5 MB, measured 2026-12-20), growing with the library. Now the slideshow opens on a small random
 * first batch (0.12-0.18 s on the same library) and a capped random sample of the rest follows in the background.
 */

/** How many random photos the slideshow opens with. */
export const FAST_START_PHOTO_COUNT = 50;

/**
 * How many more random photos follow in the background. A cap, not the whole library: theDenOfCosplayModels holds 223k
 * photos (~200 MB as one answer), enough to freeze a TV. Not paged either: every random query reshuffles, so pages
 * would overlap. 5,000 is hours of slideshow, and well under the 14,000 a whole-library fetch handled fine.
 */
export const REST_PHOTO_COUNT = 5000;

/** How many photos one request asks for: a number, or the whole library. */
export type PhotoLimit = number | 'all';

interface PhotoWithId {
    Id?: string | null
}

interface ShuffledPhotos<T> {
    /** The photos the slideshow opens with, in the server's random order. */
    firstBatch: T[]
    /**
     * Up to REST_PHOTO_COUNT more of the library in the server's random order, without the first batch; empty when
     * fetching it fails.
     */
    rest: Promise<T[]>
}

/**
 * Fetches a shuffled photo library as a first batch to start on and the rest to add later.
 * @param fetchPhotos Asks the server for that many photos of the library, in random order.
 * @returns The first batch once it is in; the rest is still on its way.
 */
export async function fetchShuffledPhotos<T extends PhotoWithId>(
    fetchPhotos: (limit: PhotoLimit) => Promise<{ Items?: T[] | null }>
): Promise<ShuffledPhotos<T>> {
    const firstBatch = (await fetchPhotos(FAST_START_PHOTO_COUNT)).Items ?? [];

    if (firstBatch.length < FAST_START_PHOTO_COUNT) {
        // The first batch is already the whole library.
        return { firstBatch, rest: Promise.resolve([]) };
    }

    // Asked only now, so the bigger request never slows the first batch down. A second random query comes back in
    // another order, so the first batch's photos are taken out of it wherever they fall.
    const shownIds = new Set(firstBatch.map(photo => photo.Id).filter(Boolean));
    const rest = fetchPhotos(REST_PHOTO_COUNT)
        .then(result => (result.Items ?? []).filter(photo => !photo.Id || !shownIds.has(photo.Id)))
        .catch((error: unknown) => {
            // The slideshow carries on with the first batch.
            console.warn('[photoShuffleFastStart] could not fetch the rest of the photos', error);
            return [];
        });

    return { firstBatch, rest };
}
