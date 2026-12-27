/** How far, in CSS pixels, the pointer may move between press and release and still count as a click. */
const CLICK_MOVE_TOLERANCE = 10;

type Point = Pick<MouseEvent, 'clientX' | 'clientY'>;

/**
 * Whether a click ended a drag (selecting text) instead of being a press in one place. A click made by a key (OK on
 * the TV remote) has no pointer behind it, `detail` 0, and is never a drag.
 */
export function isDragClick(pressPoint: Point | null, click: Point & Pick<MouseEvent, 'detail'>): boolean {
    if (!pressPoint || click.detail === 0) return false;
    return Math.hypot(click.clientX - pressPoint.clientX, click.clientY - pressPoint.clientY) > CLICK_MOVE_TOLERANCE;
}
