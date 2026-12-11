import { getLyricApi } from '@jellyfin/sdk/lib/utils/api/lyric-api';
import escapeHtml from 'escape-html';

import { AutoScroll } from 'apps/legacy/features/lyrics/constants/autoScroll';
import { changedLineRange, lyricIndexAt } from 'apps/legacy/features/lyrics/utils/lyricLines';
import autoFocuser from 'components/autoFocuser';
import { appRouter } from 'components/router/appRouter';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import scrollManager from 'components/scrollManager';
import focusManager from 'components/focusManager';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import keyboardNavigation from 'scripts/keyboardNavigation';
import LibraryMenu from 'scripts/libraryMenu';
import Events from 'utils/events';

import 'styles/lyrics.scss';

let currentPlayer;
let currentItem;

let savedLyrics;
let isDynamicLyric = false;
let autoScroll = AutoScroll.Instant;
// The rendered line elements, by lyric index, and the index painted as current (-1 before the first line,
// undefined before the first paint). A book's read-along has thousands of lines, so each time update re-classes
// only the lines whose state changed instead of walking them all.
let lineElements = [];
let paintedLineIndex;

function lyricHtmlReducer(htmlAccumulator, lyric, index) {
    const elem = layoutManager.tv ? 'button' : 'div';
    const classes = [];
    if (isDynamicLyric) classes.push('dynamicLyric');
    if (layoutManager.tv) classes.push('listItem', 'show-focus');
    const lyricTime = typeof lyric.Start !== 'undefined' ? `data-lyrictime="${lyric.Start}"` : '';

    htmlAccumulator += `<${elem} class="lyricsLine ${classes.join(' ')}" id="lyricPosition${index}" ${lyricTime}>
    ${escapeHtml(lyric.Text)}
</${elem}>`;

    return htmlAccumulator;
}

function getCurrentPlayTime() {
    let currentTime = playbackManager.currentTime();
    if (currentTime === undefined) currentTime = 0;
    //convert to ticks
    return currentTime * 10000;
}

export default function (view) {
    function setCurrentLyricClassOnLine(lyric) {
        lyric.classList.remove('pastLyric');
        lyric.classList.remove('futureLyric');
        if (autoScroll !== AutoScroll.NoScroll) {
            // instant scroll is used when the view is first loaded
            scrollManager.scrollToElement(lyric, autoScroll === AutoScroll.Smooth);
            focusManager.focus(lyric);
            autoScroll = AutoScroll.Smooth;
        }
    }

    // Lines before the current one are past, after it future. Only the lines whose state changed since the last
    // paint are touched, and the current line scrolls into view only when it changes.
    function updateLyricLines(currentLine) {
        const range = changedLineRange(paintedLineIndex, currentLine, lineElements.length);
        paintedLineIndex = currentLine;
        if (!range) return;
        for (let lyricIndex = range.from; lyricIndex <= range.to; lyricIndex++) {
            const lyric = lineElements[lyricIndex];
            if (lyricIndex < currentLine) {
                lyric.classList.remove('futureLyric');
                lyric.classList.add('pastLyric');
            } else if (lyricIndex === currentLine) {
                setCurrentLyricClassOnLine(lyric);
            } else {
                lyric.classList.remove('pastLyric');
                lyric.classList.add('futureLyric');
            }
        }
    }

    function renderNoLyricMessage() {
        const itemsContainer = view.querySelector('.lyricsContainer');
        if (itemsContainer) {
            const html = `<h1>${globalize.translate('HeaderNoLyrics')}</h1>`;
            itemsContainer.innerHTML = html;
        }
        autoFocuser.autoFocus();
    }

    function renderLyrics(lyrics) {
        const itemsContainer = view.querySelector('.lyricsContainer');
        if (itemsContainer) {
            const html = lyrics.reduce(lyricHtmlReducer, '');
            itemsContainer.innerHTML = html;
        }

        lineElements = itemsContainer ? [...itemsContainer.querySelectorAll('.lyricsLine')] : [];
        paintedLineIndex = undefined;

        if (isDynamicLyric) {
            updateLyricLines(lyricIndexAt(getCurrentPlayTime(), lyrics));
        }
    }

    // One listener for every line: a click on a timed line seeks to its start.
    function handleLyricsContainerClick(e) {
        if (!isDynamicLyric) return;
        const line = e.target.closest('.lyricsLine');
        if (line) onLyricClick(line.getAttribute('data-lyrictime'));
    }

    function updateLyrics(lyrics) {
        savedLyrics = lyrics;

        isDynamicLyric = Object.prototype.hasOwnProperty.call(lyrics[0], 'Start');

        renderLyrics(savedLyrics);

        autoFocuser.autoFocus(view);
    }

    function getLyrics(serverId, itemId) {
        const api = ServerConnections.getApi(serverId);
        if (!api) {
            console.error('[Lyrics] no Api instance available for server', serverId);
            return;
        }

        return getLyricApi(api).getLyrics({ itemId })
            .then(({ data }) => {
                if (!data.Lyrics?.length) {
                    throw new Error('No lyrics returned');
                }
                return data.Lyrics;
            });
    }

    function bindToPlayer(player) {
        if (player === currentPlayer) {
            return;
        }

        releaseCurrentPlayer();

        currentPlayer = player;

        if (!player) {
            return;
        }

        Events.on(player, 'timeupdate', onTimeUpdate);
        Events.on(player, 'playbackstart', onPlaybackStart);
        Events.on(player, 'playbackstop', onPlaybackStop);
    }

    function releaseCurrentPlayer() {
        const player = currentPlayer;

        if (player) {
            Events.off(player, 'timeupdate', onTimeUpdate);
            Events.off(player, 'playbackstart', onPlaybackStart);
            Events.off(player, 'playbackstop', onPlaybackStop);
            currentPlayer = null;
        }
    }

    function onLyricClick(lyricTime) {
        autoScroll = AutoScroll.Smooth;
        playbackManager.seek(lyricTime);
        if (playbackManager.paused()) {
            playbackManager.playPause(currentPlayer);
        }
    }

    function onTimeUpdate() {
        if (isDynamicLyric) {
            updateLyricLines(lyricIndexAt(getCurrentPlayTime(), savedLyrics));
        }
    }

    function onPlaybackStart(event, state) {
        if (currentItem.Id !== state.NowPlayingItem.Id) {
            onLoad();
        }
    }

    function onPlaybackStop(_, state) {
        // TODO: switch to appRouter.back(), with fix to navigation to /#/queue. Which is broken when it has nothing playing
        if (!state.NextMediaType) {
            appRouter.goHome();
        }
    }

    function onPlayerChange() {
        const player = playbackManager.getCurrentPlayer();
        bindToPlayer(player);
    }

    function onLoad() {
        savedLyrics = null;
        currentItem = null;
        isDynamicLyric = false;
        lineElements = [];
        paintedLineIndex = undefined;

        LibraryMenu.setTitle(globalize.translate('Lyrics'));

        const player = playbackManager.getCurrentPlayer();

        if (player) {
            bindToPlayer(player);

            const state = playbackManager.getPlayerState(player);
            currentItem = state.NowPlayingItem;

            const serverId = state.NowPlayingItem.ServerId;
            const itemId = state.NowPlayingItem.Id;

            getLyrics(serverId, itemId).then(updateLyrics).catch(renderNoLyricMessage);
        } else {
            // if nothing is currently playing, no lyrics to display redirect to home
            appRouter.goHome();
        }
    }

    function onWheelOrTouchMove() {
        autoScroll = AutoScroll.NoScroll;
    }

    function onKeyDown(e) {
        const key = keyboardNavigation.getKeyName(e);
        if (key === 'ArrowUp' || key === 'ArrowDown') {
            autoScroll = AutoScroll.NoScroll;
        }
    }

    view.querySelector('.lyricsContainer').addEventListener('click', handleLyricsContainerClick);

    view.addEventListener('viewshow', function () {
        Events.on(playbackManager, 'playerchange', onPlayerChange);
        autoScroll = AutoScroll.Instant;
        document.addEventListener('wheel', onWheelOrTouchMove);
        document.addEventListener('touchmove', onWheelOrTouchMove);
        document.addEventListener('keydown', onKeyDown);
        try {
            onLoad();
        } catch {
            appRouter.goHome();
        }
    });

    view.addEventListener('viewbeforehide', function () {
        Events.off(playbackManager, 'playerchange', onPlayerChange);
        document.removeEventListener('wheel', onWheelOrTouchMove);
        document.removeEventListener('touchmove', onWheelOrTouchMove);
        document.removeEventListener('keydown', onKeyDown);
        releaseCurrentPlayer();
    });
}
