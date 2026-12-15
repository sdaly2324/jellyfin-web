/**
 * A client that runs jellyfin-web inside a native shell (the LG webOS app, the Android app) reports the shell's
 * version, so the web client's own version would never reach the server. apphost.js appends it as a trailing
 * "(web X)"; the Dashboard splits it back off and shows it on its own line. The server stores the version as an
 * opaque string and never parses it.
 */

/** The version a native-shell client reports: the shell's version, then the web client's, e.g. "1.2.2 (web 12.4.0)". */
export const shellAppVersion = (nativeVersion: string, webVersion: string) =>
    `${nativeVersion} (web ${webVersion})`;

/** A reported client version split into the app's own version and the web client's (null when none was reported). */
export function clientVersionParts(version: string | null | undefined): { appVersion: string; webVersion: string | null } {
    const unsplit = { appVersion: version ?? '', webVersion: null };
    // String handling, not one regex: the lint's slow-regex rule rejects a lazy match before optional spaces.
    const trimmed = (version ?? '').trimEnd();
    const open = trimmed.lastIndexOf('(');
    if (open === -1 || !trimmed.endsWith(')')) return unsplit;

    const words = trimmed.slice(open + 1, -1).trim().split(/\s+/);
    if (words.length !== 2 || words[0].toLowerCase() !== 'web') return unsplit;

    return { appVersion: trimmed.slice(0, open).trimEnd(), webVersion: words[1] };
}

/**
 * The Dashboard's lines for a client: "<client> <version>", then "Web <version>" for a native shell.
 * A plain browser stays on one line.
 */
export function clientVersionLines(client: string | null | undefined, version: string | null | undefined): string[] {
    const { appVersion, webVersion } = clientVersionParts(version);
    const appLine = [client, appVersion].filter(Boolean).join(' ');
    return [appLine, webVersion && `Web ${webVersion}`].filter((line): line is string => !!line);
}
