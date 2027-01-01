/**
 * Shuffling a whole photo library used to fetch every photo in one request before the slideshow opened: ~5 s for
 * 14,000 photos (12.5 MB, measured 2026-12-20), growing with the library. Now the slideshow opens on a small random
 * first batch (0.12-0.18 s on the same library) and a capped random sample of the rest follows in the background.
 * Near the end of those the slideshow asks for more (slideshowMorePhotos.ts): every photo is shown once before any
 * comes back.
 */

/** How many random photos the slideshow opens with. */
export const FAST_START_PHOTO_COUNT = 50;

/**
 * How many more random photos follow in the background. A cap, not the whole library: theDenOfCosplayModels holds 223k
 * photos (~200 MB as one answer), enough to freeze a TV. Not paged either: every random query reshuffles, so pages
 * would overlap. 5,000 is hours of slideshow, and well under the 14,000 a whole-library fetch handled fine.
 */
export const REST_PHOTO_COUNT = 5000;

/** When the shuffle starts over, this many of the latest photos come last in the new round. */
export const RECENT_PHOTO_COUNT = 50;

/** fetchMore stops asking once it has this many unshown photos, or after MAX_TRIES_FOR_UNSHOWN random answers. */
const ENOUGH_UNSHOWN_PHOTOS = 50;
export const MAX_TRIES_FOR_UNSHOWN = 10;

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
    /**
     * More photos for when the slideshow nears its end: ones not shown yet, and once every photo of the library was
     * shown, a new round in a new order. Empty for a library of one photo.
     */
    fetchMore: () => Promise<T[]>
}

/**
 * Fetches a shuffled photo library as a first batch to start on, the rest to add later, and more near the end.
 * @param fetchPhotos Asks the server for that many photos of the library, in random order.
 * @param fetchPhotoCount Asks the server how many photos the library holds; called only by fetchMore, never at the start.
 * @returns The first batch once it is in; the rest is still on its way.
 */
export async function fetchShuffledPhotos<T extends PhotoWithId>(
    fetchPhotos: (limit: PhotoLimit) => Promise<{ Items?: T[] | null }>,
    fetchPhotoCount: () => Promise<number>
): Promise<ShuffledPhotos<T>> {
    const firstBatch = (await fetchPhotos(FAST_START_PHOTO_COUNT)).Items ?? [];
    /** The photos given to the slideshow this round, in its order. */
    const shownIds = new Set<string>();
    markShown(firstBatch);

    function markShown(photos: T[]) {
        for (const photo of photos) {
            if (photo.Id) shownIds.add(photo.Id);
        }
    }

    async function fetchMore(): Promise<T[]> {
        const photoCount = await fetchPhotoCount();
        if (photoCount <= 1) return [];

        // Every random answer overlaps the ones before it, the more so the fewer photos are left.
        const unshown: T[] = [];
        for (let tries = 0; tries < MAX_TRIES_FOR_UNSHOWN; tries++) {
            if (unshown.length >= ENOUGH_UNSHOWN_PHOTOS || shownIds.size >= photoCount) break;
            const photos = ((await fetchPhotos(REST_PHOTO_COUNT)).Items ?? []).filter(photo => photo.Id && !shownIds.has(photo.Id));
            markShown(photos);
            unshown.push(...photos);
        }
        return unshown.length ? unshown : startNewRound(photoCount);
    }

    async function startNewRound(photoCount: number): Promise<T[]> {
        const recentCount = Math.min(RECENT_PHOTO_COUNT, Math.floor(photoCount / 2));
        const recentIds = new Set([...shownIds].slice(-recentCount));
        const isRecent = (photo: T) => !!photo.Id && recentIds.has(photo.Id);

        const photos = (await fetchPhotos(REST_PHOTO_COUNT)).Items ?? [];
        const newRound = [...photos.filter(photo => !isRecent(photo)), ...photos.filter(isRecent)];
        shownIds.clear();
        markShown(newRound);
        return newRound;
    }

    if (firstBatch.length < FAST_START_PHOTO_COUNT) {
        // The first batch is already the whole library.
        return { firstBatch, rest: Promise.resolve([]), fetchMore };
    }

    // Asked only now, so the bigger request never slows the first batch down. A second random query comes back in
    // another order, so the first batch's photos are taken out of it wherever they fall.
    const rest = fetchPhotos(REST_PHOTO_COUNT)
        .then(result => {
            const photos = (result.Items ?? []).filter(photo => !photo.Id || !shownIds.has(photo.Id));
            markShown(photos);
            return photos;
        })
        .catch((error: unknown) => {
            // The slideshow carries on with the first batch.
            console.warn('[photoShuffleFastStart] could not fetch the rest of the photos', error);
            return [];
        });

    return { firstBatch, rest, fetchMore };
}
