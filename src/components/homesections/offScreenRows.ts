import ResizeObserver from 'resize-observer-polyfill';

/** On a row that the browser may skip while it is off screen (homesections.scss). */
export const MEASURED_ROW_CLASS = 'measuredRow';

/**
 * Lets the browser skip the Home rows that are off screen, each from the moment its scroller has a size.
 *
 * The scroller (lib/scroller) learns its width from its own ResizeObserver, which a skipped row doesn't trigger. Skipped
 * from the start, a row that got the focus centered the card with the wrong width, or scrolled back to its first card.
 */
export function skipRowsOffScreen(home: HTMLElement) {
    const observer = new ResizeObserver(entries => {
        for (const { target, contentRect } of entries) {
            // A row without items is hidden and has no size yet.
            if (!contentRect.width || !contentRect.height) continue;

            target.closest('.verticalSection')?.classList.add(MEASURED_ROW_CLASS);
            observer.unobserve(target);
        }
    });

    home.querySelectorAll('.verticalSection .emby-scroller').forEach(scroller => {
        observer.observe(scroller);
    });
}
