const HELD_FRAME_CLASS = 'heldVideoFrame';

/** Whether the video is out in the small window; Safari tells it on the video itself. */
const isInPictureInPicture = (video: HTMLVideoElement & { webkitPresentationMode?: string }) =>
    // eslint-disable-next-line compat/compat -- undefined in browsers without it, which is a right "no"
    document.pictureInPictureElement === video || video.webkitPresentationMode === 'picture-in-picture';

/**
 * Keeps a video's current picture on screen, as a still over the video element, while its source is replaced.
 * Clearing the source wipes the picture, which showed the poster between two videos of a playlist.
 * @returns The still, or null when the video has no picture to keep here.
 */
export function holdVideoFrame(video: HTMLVideoElement): HTMLCanvasElement | null {
    // The still would flash up in the main window, which shows no picture then.
    if (isInPictureInPicture(video)) return null;
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) return null;

    const canvas = document.createElement('canvas');
    // No more pixels than the screen shows: a 4K frame on a phone would only cost memory.
    const shownWidth = video.clientWidth * (window.devicePixelRatio || 1);
    const scale = shownWidth ? Math.min(1, shownWidth / video.videoWidth) : 1;
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    try {
        const context = canvas.getContext('2d');
        if (!context) return null;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
    } catch (err) {
        console.warn('[htmlVideoPlayer] could not hold the last frame', err);
        return null;
    }

    canvas.className = HELD_FRAME_CLASS;
    canvas.style.objectFit = video.style.objectFit;
    video.parentNode?.querySelector(`.${HELD_FRAME_CLASS}`)?.remove();
    video.after(canvas);
    return canvas;
}

/** Takes the held picture away once the video that is now playing has put its own first picture on screen. */
export function releaseHeldVideoFrame(video: HTMLVideoElement) {
    const held = video.parentNode?.querySelector(`.${HELD_FRAME_CLASS}`);
    if (!held) return;

    // Without a picture (audio only) no frame would ever be reported.
    if (video.videoWidth && 'requestVideoFrameCallback' in video) {
        video.requestVideoFrameCallback(() => held.remove());
    } else {
        held.remove();
    }
}
