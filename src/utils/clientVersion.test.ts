import { describe, expect, it } from 'vitest';

import { clientVersionLines, clientVersionParts, shellAppVersion } from './clientVersion';

describe('shellAppVersion', () => {
    it('appends the web client\'s version to a native shell\'s version', () => {
        expect(shellAppVersion('1.2.2-sean.2', '12.4.0-sean.6')).toBe('1.2.2-sean.2 (web 12.4.0-sean.6)');
    });

    it('is read back by clientVersionParts', () => {
        expect(clientVersionParts(shellAppVersion('1.2.2-sean.2', '12.4.0-sean.6')))
            .toEqual({ appVersion: '1.2.2-sean.2', webVersion: '12.4.0-sean.6' });
    });
});

describe('clientVersionParts', () => {
    it('leaves a version with no web suffix alone (a plain browser)', () => {
        expect(clientVersionParts('12.4.0-sean.6')).toEqual({ appVersion: '12.4.0-sean.6', webVersion: null });
    });

    it('splits the web suffix off a native shell\'s version', () => {
        expect(clientVersionParts('1.2.2-sean.2 (web 12.4.0-sean.6)'))
            .toEqual({ appVersion: '1.2.2-sean.2', webVersion: '12.4.0-sean.6' });
    });

    it.each([
        ['no space before the bracket', '1.2.2(web 12.4.0)'],
        ['extra spaces everywhere', '1.2.2   (  web    12.4.0  )   '],
        ['a capital Web', '1.2.2 (Web 12.4.0)'],
        ['a tab', '1.2.2\t(web\t12.4.0)']
    ])('splits it with %s', (_name, version) => {
        expect(clientVersionParts(version)).toEqual({ appVersion: '1.2.2', webVersion: '12.4.0' });
    });

    it('leaves brackets that are not a web suffix alone', () => {
        expect(clientVersionParts('2.0 (build 7)')).toEqual({ appVersion: '2.0 (build 7)', webVersion: null });
    });

    it('only splits a suffix at the very end', () => {
        expect(clientVersionParts('1.0 (web 2) beta')).toEqual({ appVersion: '1.0 (web 2) beta', webVersion: null });
    });

    it('splits a suffix with nothing before it', () => {
        expect(clientVersionParts('(web 12.4.0)')).toEqual({ appVersion: '', webVersion: '12.4.0' });
    });

    it.each([
        ['empty', ''],
        ['null', null],
        ['undefined', undefined]
    ])('gives nothing for an %s version', (_name, version) => {
        expect(clientVersionParts(version)).toEqual({ appVersion: '', webVersion: null });
    });
});

describe('clientVersionLines', () => {
    it('shows a native shell and the web client on two lines', () => {
        expect(clientVersionLines('Jellyfin for WebOS', '1.2.2-sean.2 (web 12.4.0-sean.6)'))
            .toEqual(['Jellyfin for WebOS 1.2.2-sean.2', 'Web 12.4.0-sean.6']);
    });

    it('shows a plain browser on one line, as before', () => {
        expect(clientVersionLines('Jellyfin Web', '12.4.0-sean.6')).toEqual(['Jellyfin Web 12.4.0-sean.6']);
    });

    it('leaves out a missing client name instead of writing "undefined"', () => {
        expect(clientVersionLines(undefined, '1.2.2 (web 12.4.0)')).toEqual(['1.2.2', 'Web 12.4.0']);
    });

    it('shows just the client when there is no version', () => {
        expect(clientVersionLines('Jellyfin Web', null)).toEqual(['Jellyfin Web']);
    });

    it('shows nothing when there is neither', () => {
        expect(clientVersionLines(null, undefined)).toEqual([]);
    });
});
