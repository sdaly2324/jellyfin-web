import { describe, expect, it } from 'vitest';

import { isDragClick } from './isDragClick';

describe('isDragClick', () => {
    const pressPoint = { clientX: 100, clientY: 200 };

    it('is false for a click where the pointer went down', () => {
        expect(isDragClick(pressPoint, { clientX: 100, clientY: 200, detail: 1 })).toBe(false);
    });

    it('is false for a slightly shaky click', () => {
        expect(isDragClick(pressPoint, { clientX: 106, clientY: 192, detail: 1 })).toBe(false);
    });

    it('is true once the pointer moved further than a shaky click, in any direction', () => {
        expect(isDragClick(pressPoint, { clientX: 111, clientY: 200, detail: 1 })).toBe(true);
        expect(isDragClick(pressPoint, { clientX: 100, clientY: 150, detail: 1 })).toBe(true);
    });

    it('is false for a key press, which clicks at no point and leaves an older press behind', () => {
        expect(isDragClick(pressPoint, { clientX: 0, clientY: 0, detail: 0 })).toBe(false);
    });

    it('is false when no press was seen', () => {
        expect(isDragClick(null, { clientX: 100, clientY: 200, detail: 1 })).toBe(false);
    });
});
