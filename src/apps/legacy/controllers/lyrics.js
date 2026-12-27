import { getLyricApi } from '@jellyfin/sdk/lib/utils/api/lyric-api';
import escapeHtml from 'escape-html';

import { AutoScroll } from 'apps/legacy/features/lyrics/constants/autoScroll';
import { canResumeFollowing } from 'apps/legacy/features/lyrics/utils/canResumeFollowing';
import { isDragClick } from 'apps/legacy/features/lyrics/utils/isDragClick';
import { changedLineRange, lyricIndexAt } from 'apps/legacy/features/lyrics/utils/lyricLines';
import { clippedRange, extendedWindow, isWindowBehind, windowAround } from 'apps/legacy/features/lyrics/utils/lyricWindow';
import { pathAfterPlayback } from 'apps/legacy/features/lyrics/utils/pathAfterPlayback';
import { stepsBackTo } from 'apps/legacy/features/lyrics/utils/stepsBackTo';
import autoFocuser from 'components/autoFocuser';
import { clearBackdrop, setBackdrops } from 'components/backdrop/backdrop';
import { appRouter } from 'components/router/appRouter';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import scrollManager from 'components/scrollManager';
import focusManager from 'components/focusManager';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import keyboardNavigation from 'scripts/keyboardNavigation';
import LibraryMenu from 'scripts/libraryMenu';
import { enableBackdrops } from 'scripts/settings/userSettings';
import { history } from 'RootAppRouter';
import Events from 'utils/events';

import 'elements/emby-button/emby-button';
import 'styles/lyrics.scss';

let currentPlayer;
let currentItem;

let savedLyrics;
let isDynamicLyric = false;
let autoScroll = AutoScroll.Instant;
// A book's read-along has thousands of lines (a 23-hour book ~22,000), and building them all froze the LG TV. So the
// page holds only a window of lines around the current one (`renderedWindow`, inclusive lyric indexes), grown by a
// chunk when the user scrolls near either end and rebuilt around the current line when playback runs off it.
const WINDOW_LINES_BEFORE = 50;
const WINDOW_LINES_AFTER = 150;
// Rebuild once the current line is this close to the window's end, so the next lines are always on the page.
const WINDOW_LEAD_LINES = 50;
const WINDOW_EXTEND_LINES = 100;
// How far off screen an end of the window starts growing.
const WINDOW_EDGE_MARGIN = '1000px 0px';

// The rendered line elements in window order (lyric index - renderedWindow.from), and the index painted as current
// (-1 before the first line, undefined before the first paint). Each time update re-classes only the lines whose
// state changed instead of walking them all.
let renderedWindow = null;
let lineElements = [];
let paintedLineIndex;
let windowEdgeObserver = null;

/**
 * A click on a line plays or pauses (handleLyricsClick) and never seeks: accidental clicks used to jump the audio. On
 * TV it is a button, because moving the focus from line to line is how the remote scrolls the page.
 */
function lyricHtml(lyric, index) {
    const elem = layoutManager.tv ? 'button' : 'div';
    const classes = ['lyricsLine'];
    if (layoutManager.tv) classes.push('listItem', 'show-focus');

    return `<${elem} class="${classes.join(' ')}" id="lyricPosition${index}">
    ${escapeHtml(lyric.Text)}
</${elem}>`;
}

/** The HTML of lyric lines `from`..`to` (inclusive), each keeping its lyric index in its id. */
function linesHtml(lyrics, from, to) {
    let html = '';
    for (let index = from; index <= to; index++) html += lyricHtml(lyrics[index], index);
    return html;
}

/** The element whose scrolling moves `elem`: the nearest scrollable ancestor, else the document. */
function scrollParentOf(elem) {
    for (let parent = elem.parentElement; parent; parent = parent.parentElement) {
        const overflowY = getComputedStyle(parent).overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
            return parent;
        }
    }
    return document.scrollingElement || document.documentElement;
}

function getCurrentPlayTime() {
    let currentTime = playbackManager.currentTime();
    if (currentTime === undefined) currentTime = 0;
    //convert to ticks
    return currentTime * 10000;
}

/** The app's paths behind the current page, nearest first. Empty in a browser without the Navigation API. */
function pathsBehind() {
    const { navigation } = window;
    if (!navigation?.currentEntry) return [];
    return navigation.entries()
        .slice(0, navigation.currentEntry.index)
        .reverse()
        .map(entry => (entry.url ? new URL(entry.url).hash.slice(1) : ''));
}

/**
 * The playing item's backdrop, or none. Cleared here because setBackdrops leaves the previous page's picture up when
 * the Backdrops setting is off, and a details page shows one even then.
 */
function showItemBackdrop(item) {
    if (enableBackdrops()) {
        setBackdrops([item]);
    } else {
        clearBackdrop();
    }
}

export default function (view) {
    const backToLineButton = view.querySelector('.btnBackToLine');
    const lyricsContainer = view.querySelector('.lyricsContainer');
    // Where the pointer last went down in the lyrics.
    let pressPoint = null;

    function updateBackToLineButton() {
        backToLineButton.classList.toggle('hide', !canResumeFollowing(autoScroll, isDynamicLyric));
    }

    function stopFollowing() {
        autoScroll = AutoScroll.NoScroll;
        updateBackToLineButton();
    }

    // Show the current line and follow playback again. Never seeks, and never starts a paused player.
    function resumeFollowing() {
        autoScroll = AutoScroll.Smooth;
        updateBackToLineButton();
        const currentLine = lyricIndexAt(getCurrentPlayTime(), savedLyrics);
        // Paint every line again, so the current one scrolls into view even when it hasn't changed.
        paintedLineIndex = undefined;
        updateLyricLines(currentLine);
        // Before the first line starts there is no current line: show the first one.
        if (currentLine < 0) scrollToLine(lineElements[0]);
    }

    function scrollToLine(line) {
        // instant scroll is used when the view is first loaded
        scrollManager.scrollToElement(line, autoScroll === AutoScroll.Smooth);
        focusManager.focus(line);
        autoScroll = AutoScroll.Smooth;
    }

    function setCurrentLyricClassOnLine(lyric) {
        lyric.classList.remove('pastLyric');
        lyric.classList.remove('futureLyric');
        if (autoScroll !== AutoScroll.NoScroll) scrollToLine(lyric);
    }

    // Lines before the current one are past, after it future.
    function paintLine(lyricIndex, currentLine) {
        const lyric = lineElements[lyricIndex - renderedWindow.from];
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

    // Only the lines on the page whose state changed since the last paint are touched, and the current line scrolls
    // into view only when it changes. While the page follows playback, the window is rebuilt around the current
    // line before it runs off the page (or a seek lands outside it); a user scrolling the page keeps their window.
    function updateLyricLines(currentLine) {
        const lineCount = savedLyrics.length;
        if (autoScroll !== AutoScroll.NoScroll && isWindowBehind(renderedWindow, currentLine, lineCount, WINDOW_LEAD_LINES)) {
            buildWindow(windowAround(currentLine, lineCount, WINDOW_LINES_BEFORE, WINDOW_LINES_AFTER));
            // The rebuilt page holds the same text around the current line: jump to it, never scroll across.
            autoScroll = AutoScroll.Instant;
        }
        const range = clippedRange(changedLineRange(paintedLineIndex, currentLine, lineCount), renderedWindow);
        paintedLineIndex = currentLine;
        if (!range) return;
        for (let lyricIndex = range.from; lyricIndex <= range.to; lyricIndex++) {
            paintLine(lyricIndex, currentLine);
        }
    }

    // The page's lines become exactly `lineWindow`'s, between the two edge markers that grow it on scroll.
    function buildWindow(lineWindow) {
        const itemsContainer = view.querySelector('.lyricsContainer');
        windowEdgeObserver?.disconnect();
        renderedWindow = lineWindow;
        paintedLineIndex = undefined;
        if (!itemsContainer) {
            lineElements = [];
            return;
        }
        itemsContainer.innerHTML = '<div class="lyricsWindowEdge" data-side="before"></div>'
            + linesHtml(savedLyrics, lineWindow.from, lineWindow.to)
            + '<div class="lyricsWindowEdge" data-side="after"></div>';
        lineElements = [...itemsContainer.querySelectorAll('.lyricsLine')];
        observeWindowEdges(itemsContainer);
    }

    function observeWindowEdges(itemsContainer) {
        windowEdgeObserver = new IntersectionObserver(handleWindowEdgeIntersection, { rootMargin: WINDOW_EDGE_MARGIN });
        itemsContainer.querySelectorAll('.lyricsWindowEdge').forEach(edge => windowEdgeObserver.observe(edge));
    }

    function handleWindowEdgeIntersection(entries) {
        for (const entry of entries) {
            if (entry.isIntersecting) extendWindow(entry.target);
        }
    }

    // An edge marker came near the screen: add a chunk of lines on its side, keeping what is on screen where it is.
    function extendWindow(edge) {
        const side = edge.getAttribute('data-side');
        const grown = extendedWindow(renderedWindow, side, WINDOW_EXTEND_LINES, savedLyrics.length);
        if (grown.from === renderedWindow.from && grown.to === renderedWindow.to) return;

        if (side === 'after') {
            edge.insertAdjacentHTML('beforebegin', linesHtml(savedLyrics, renderedWindow.to + 1, grown.to));
        } else {
            const anchor = lineElements[0];
            const anchorTop = anchor.getBoundingClientRect().top;
            edge.insertAdjacentHTML('afterend', linesHtml(savedLyrics, grown.from, renderedWindow.from - 1));
            // Lines added above push the page down unless the browser's scroll anchoring already held it.
            const shift = anchor.getBoundingClientRect().top - anchorTop;
            if (shift) scrollParentOf(anchor).scrollTop += shift;
        }
        const addedFrom = side === 'after' ? renderedWindow.to + 1 : grown.from;
        const addedTo = side === 'after' ? grown.to : renderedWindow.from - 1;
        renderedWindow = grown;
        lineElements = [...view.querySelectorAll('.lyricsContainer .lyricsLine')];
        if (isDynamicLyric && paintedLineIndex !== undefined) {
            for (let lyricIndex = addedFrom; lyricIndex <= addedTo; lyricIndex++) {
                paintLine(lyricIndex, paintedLineIndex);
            }
        }
        // Observing again reports the marker's place now: still near the screen grows the window once more.
        windowEdgeObserver.unobserve(edge);
        windowEdgeObserver.observe(edge);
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
        const currentLine = isDynamicLyric ? lyricIndexAt(getCurrentPlayTime(), lyrics) : -1;
        buildWindow(windowAround(currentLine, lyrics.length, WINDOW_LINES_BEFORE, WINDOW_LINES_AFTER));

        if (isDynamicLyric) {
            updateLyricLines(currentLine);
        }
    }

    function updateLyrics(lyrics) {
        savedLyrics = lyrics;

        isDynamicLyric = Object.prototype.hasOwnProperty.call(lyrics[0], 'Start');

        renderLyrics(savedLyrics);
        updateBackToLineButton();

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
        if (!state.NextMediaType) leaveFinishedLyrics(state.NowPlayingItem);
    }

    /**
     * Nothing plays next: show the album (or the book) that just ended. Back to its page when the lyrics were opened
     * from it, so that it isn't in the history twice. Otherwise it replaces the lyrics page, because Back to a lyrics
     * page with nothing playing goes home.
     */
    function leaveFinishedLyrics(playedItem) {
        const path = pathAfterPlayback(playedItem);
        if (!path) {
            appRouter.goHome();
            return;
        }

        const steps = stepsBackTo(path, pathsBehind());
        if (steps) {
            history.go(-steps);
        } else {
            history.replace(path);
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
        windowEdgeObserver?.disconnect();
        renderedWindow = null;
        lineElements = [];
        paintedLineIndex = undefined;
        updateBackToLineButton();

        LibraryMenu.setTitle(globalize.translate('Lyrics'));

        const player = playbackManager.getCurrentPlayer();

        if (player) {
            bindToPlayer(player);

            const state = playbackManager.getPlayerState(player);
            currentItem = state.NowPlayingItem;
            showItemBackdrop(currentItem);

            const serverId = state.NowPlayingItem.ServerId;
            const itemId = state.NowPlayingItem.Id;

            getLyrics(serverId, itemId).then(updateLyrics).catch(renderNoLyricMessage);
        } else {
            // if nothing is currently playing, no lyrics to display redirect to home
            appRouter.goHome();
        }
    }

    function onWheelOrTouchMove() {
        stopFollowing();
    }

    function handleLyricsPointerDown(e) {
        pressPoint = { clientX: e.clientX, clientY: e.clientY };
    }

    // A click (OK on the TV remote) anywhere in the lyrics plays or pauses, for songs and audiobooks alike. Handled on
    // the container, not per line: playback can rebuild the lines between a press and its release.
    function handleLyricsClick(e) {
        if (!isDragClick(pressPoint, e)) playbackManager.playPause(currentPlayer);
    }

    function onKeyDown(e) {
        const key = keyboardNavigation.getKeyName(e);
        if (key === 'ArrowUp' || key === 'ArrowDown') {
            stopFollowing();
        } else if (key === 'Enter' && e.repeat && document.activeElement?.classList.contains('lyricsLine')) {
            // OK held down on the remote clicks over and over: only the first one plays or pauses.
            e.preventDefault();
        } else if (key === 'ArrowRight' && layoutManager.tv && canResumeFollowing(autoScroll, isDynamicLyric)
            && document.activeElement?.classList.contains('lyricsLine')) {
            // The remote's Right goes from any line to the button. Left to itself, focus navigation picks what is
            // nearest, and a line as wide as the page leaves nothing to its right.
            focusManager.focus(backToLineButton);
            e.preventDefault();
        }
    }

    backToLineButton.addEventListener('click', resumeFollowing);
    lyricsContainer.addEventListener('pointerdown', handleLyricsPointerDown);
    lyricsContainer.addEventListener('click', handleLyricsClick);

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
        windowEdgeObserver?.disconnect();
        releaseCurrentPlayer();
    });
}
