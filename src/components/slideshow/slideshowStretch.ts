/**
 * How far the Stretch Small Photos setting enlarges a photo: twice its own size at most. Enlarging an old JPEG past
 * about 2x shows its compression blocks (a 200x150 photo stretched 9x to fill a window was a wall of blocks), so a
 * photo grows until it fills the screen or reaches 2x, whichever comes first.
 */
export const MAX_STRETCH = 2;

/** The CSS size limit that keeps a stretched photo within MAX_STRETCH; null while the photo has no size yet. */
export function stretchLimit(naturalWidth: number, naturalHeight: number) {
    if (!(naturalWidth > 0) || !(naturalHeight > 0)) return null;
    return { maxWidth: `${naturalWidth * MAX_STRETCH}px`, maxHeight: `${naturalHeight * MAX_STRETCH}px` };
}
