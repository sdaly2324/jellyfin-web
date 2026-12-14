import { describe, expect, it } from 'vitest';

import { serverDisplayVersion } from './serverDisplayVersion';

describe('serverDisplayVersion', () => {
    it('shows a fork build\'s informational version in full', () => {
        expect(serverDisplayVersion({ Version: '12.4.0', InformationalVersion: '12.4.0-sean.2' }))
            .toBe('12.4.0-sean.2');
    });

    it('shows a stock server\'s version the way upstream does', () => {
        expect(serverDisplayVersion({ Version: '12.4.0' })).toBe('12.4');
    });

    it('treats a null informational version as a stock server', () => {
        expect(serverDisplayVersion({ Version: '12.4.0', InformationalVersion: null })).toBe('12.4');
    });

    it('treats an empty informational version as a stock server', () => {
        expect(serverDisplayVersion({ Version: '12.4.0', InformationalVersion: '' })).toBe('12.4');
    });

    it('shows nothing before the system info has loaded', () => {
        expect(serverDisplayVersion(undefined)).toBeUndefined();
    });
});
