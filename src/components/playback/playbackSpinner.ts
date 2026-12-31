import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';

import loading from 'components/loading/loading';

/** How long a change from one video to the next may take before the spinner shows. */
export const BETWEEN_VIDEOS_SPINNER_DELAY_MS = 1000;

interface SpinnerPlayer {
    /** The player keeps the last picture on screen until the next video has its own. */
    holdsLastFrame?: boolean
}

/**
 * Shows the spinner for an item that is about to play: at once, or, from one video to the next, only when the
 * wait gets long, because the last picture stays up.
 */
export function showPlaybackSpinner(mediaType: string | null | undefined, currentPlayer: SpinnerPlayer | null | undefined) {
    if (mediaType === MediaType.Video && currentPlayer?.holdsLastFrame) {
        loading.showAfter(BETWEEN_VIDEOS_SPINNER_DELAY_MS);
    } else {
        loading.show();
    }
}
