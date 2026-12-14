import type { VirtualFolderInfo } from '@jellyfin/sdk/lib/generated-client/models/virtual-folder-info';

/** Where a library is in a scan, as the dashboard shows it. */
export type LibraryScan =
    | { status: 'scanning', percent: number }
    | { status: 'queued' }
    | { status: 'idle' };

/**
 * The scan state of a library, from the refresh fields the server puts on it.
 * The server reports 'Active' whenever it has a percent, 'Queued' while the library waits in the
 * refresh queue, and 'Idle' otherwise (LibraryManager.GetVirtualFolders).
 */
export const libraryScan = (virtualFolder: VirtualFolderInfo): LibraryScan => {
    const percent = virtualFolder.RefreshProgress;

    if (virtualFolder.RefreshStatus === 'Active' || percent != null) {
        return { status: 'scanning', percent: percent ?? 0 };
    }

    if (virtualFolder.RefreshStatus === 'Queued') {
        return { status: 'queued' };
    }

    return { status: 'idle' };
};

/** The library list after a live RefreshProgress message, and whether to read the list from the server again. */
export type RefreshProgressUpdate = {
    virtualFolders: VirtualFolderInfo[] | undefined,
    shouldRefetch: boolean
};

const guidKey = (id: string) => id.replace(/-/g, '').toLowerCase();

/**
 * Applies a live RefreshProgress message to the library list. Only a percent between 0 and 100 is
 * applied as-is. On 100 the library goes idle, and on 0 the list is left as it is; both ask for a
 * refetch, because 0 can mean "started" or "no percent", and only the server's list says which
 * library is queued next. A message for an item that is not a library is ignored.
 */
export const refreshProgressUpdate = (
    virtualFolders: VirtualFolderInfo[] | undefined,
    data: { [key: string]: string | null } | null | undefined
): RefreshProgressUpdate => {
    const unchanged = { virtualFolders, shouldRefetch: false };
    const itemId = data?.ItemId;
    const percent = Number.parseFloat(data?.Progress ?? '');

    if (!virtualFolders || !itemId || Number.isNaN(percent)) return unchanged;

    const index = virtualFolders.findIndex(virtualFolder => (
        virtualFolder.ItemId && guidKey(virtualFolder.ItemId) === guidKey(itemId)
    ));

    if (index === -1) return unchanged;

    if (percent <= 0) return { virtualFolders, shouldRefetch: true };

    const isDone = percent >= 100;
    const updated = virtualFolders.slice();

    updated[index] = {
        ...virtualFolders[index],
        RefreshStatus: isDone ? 'Idle' : 'Active',
        RefreshProgress: isDone ? null : percent
    };

    return { virtualFolders: updated, shouldRefetch: isDone };
};
