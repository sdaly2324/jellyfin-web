/** Pages about what is playing: once nothing plays, they have nothing to show. */
const PLAYBACK_PAGES = ['/queue', '/lyrics'];

function splitPath(path: string) {
    const [pathname, search] = path.split('?');
    return { pathname, itemId: new URLSearchParams(search).get('id') };
}

/**
 * How many steps back in the history the item page `path` is, looking past playback pages only. Null when another page
 * comes first, or the page isn't there.
 * @param pathsBehind The paths behind the current page, nearest first.
 */
export function stepsBackTo(path: string, pathsBehind: string[]): number | null {
    const index = pathsBehind.findIndex(behind => !PLAYBACK_PAGES.includes(splitPath(behind).pathname));
    if (index < 0) return null;

    const target = splitPath(path);
    const candidate = splitPath(pathsBehind[index]);
    const isTarget = candidate.pathname === target.pathname && candidate.itemId === target.itemId;
    return isTarget ? index + 1 : null;
}
