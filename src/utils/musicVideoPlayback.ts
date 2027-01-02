import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import shuffle from 'lodash-es/shuffle';
import uniqBy from 'lodash-es/uniqBy';

import type { ItemDto } from 'types/base/models/item-dto';

/** As many as the older list view has always put in a queue. */
export const MAX_MUSIC_VIDEOS_TO_PLAY = 300;

/**
 * Asks the server for items of a music video library, in the order they are to be played: what the view's filters find
 * or, with a folder id, that folder's clips. What picked the folder itself (favorite, its first letter) must not be asked
 * of its clips.
 */
type FindItems = (types: BaseItemKind[], folderId?: string) => Promise<ItemDto[]>;

/**
 * The clips to play for the filters of a music video library's folders: every clip they find, and all clips of every
 * folder they find.
 * @param findItems Asks the server.
 * @param searchTypes What the view searches for; null when it lists the folders themselves (played, unplayed). The clips
 * are then searched for directly: an unplayed folder can hold played clips.
 * @param isShuffle Whether to mix the clips.
 */
export async function findMusicVideosToPlay(
    findItems: FindItems,
    searchTypes: BaseItemKind[] | null,
    isShuffle: boolean
): Promise<ItemDto[]> {
    const found = await findItems(searchTypes ?? [BaseItemKind.MusicVideo]);
    const clips = await Promise.all(found.map(item => (
        item.Type === BaseItemKind.Folder && item.Id ? findItems([BaseItemKind.MusicVideo], item.Id) : [item]
    )));
    const uniqueClips = uniqBy(clips.flat(), 'Id');

    return (isShuffle ? shuffle(uniqueClips) : uniqueClips).slice(0, MAX_MUSIC_VIDEOS_TO_PLAY);
}
