import { describe, expect, it } from 'vitest';

import { firstLine, ideaDate } from '../ideas';

describe('ideaDate', () => {
    const now = new Date(2026, 11, 1, 9, 30);
    it('today and yesterday by calendar day, not by 24 h', () => {
        expect(ideaDate(new Date(2026, 11, 1, 0, 5).toISOString(), now)).toBe('dziś');
        expect(ideaDate(new Date(2026, 10, 30, 23, 50).toISOString(), now)).toBe('wczoraj');
    });
    it('day.month this year, with the year otherwise', () => {
        expect(ideaDate(new Date(2026, 10, 27, 12).toISOString(), now)).toBe('27.11');
        expect(ideaDate(new Date(2025, 0, 3, 12).toISOString(), now)).toBe('03.01.2025');
    });
    it('yesterday across a month boundary', () => {
        expect(ideaDate(new Date(2026, 1, 28, 12).toISOString(), new Date(2026, 2, 1, 8))).toBe(
            'wczoraj'
        );
    });
});

describe('firstLine', () => {
    it('skips blank lines', () => {
        expect(firstLine('\n  \nBulion z kurczaka\nhttps://x')).toBe('Bulion z kurczaka');
        expect(firstLine('')).toBe('');
    });
});
