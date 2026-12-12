import { describe, expect, it } from 'vitest';

import {
    blankSource,
    isValidSourceUrl,
    sourceDomain,
    sourceKind,
    sourceRows,
    sourcesPayload,
    sourceStartTime,
    sourceView,
    validateSources,
} from '../sources';

describe('źródła — rodzaj z adresu', () => {
    it.each([
        ['https://www.youtube.com/watch?v=abc&t=754', 'yt'],
        ['https://m.youtube.com/watch?v=abc', 'yt'],
        ['https://music.youtube.com/x', 'yt'],
        ['https://youtu.be/XyZ987?t=95', 'yt'],
        ['https://www.instagram.com/p/Cx12AbC', 'short'],
        ['https://vm.tiktok.com/abc', 'short'],
        ['https://www.kwestiasmaku.com/przepis/x', 'web'],
        ['https://notyoutube.com/x', 'web'],
        ['', 'none'],
        [null, 'none'],
    ])('%s → %s', (url, kind) => {
        expect(sourceKind(url)).toBe(kind);
    });

    it('domena bez www. / m. i portu', () => {
        expect(sourceDomain('https://www.Kwestiasmaku.com/przepis?a=1')).toBe('kwestiasmaku.com');
        expect(sourceDomain('http://m.youtube.com:443/watch')).toBe('youtube.com');
        expect(sourceDomain('https://player.pl#x')).toBe('player.pl');
    });
});

describe('źródła — minuta filmu', () => {
    it.each([
        ['https://www.youtube.com/watch?v=abc&t=754', '12:34'],
        ['https://youtu.be/abc?t=95', '1:35'],
        ['https://youtu.be/abc?t=95s', '1:35'],
        ['https://www.youtube.com/watch?v=abc&t=12m34s', '12:34'],
        ['https://www.youtube.com/watch?v=abc#t=754', '12:34'],
        ['https://www.youtube.com/watch?v=abc#t=2m', '2:00'],
        ['https://www.youtube.com/watch?v=abc&t=1h2m3s', '1:02:03'],
        ['https://www.youtube.com/watch?v=abc&t=0', null],
        ['https://www.youtube.com/watch?v=abc&start=12', null],
        ['https://example.com/?at=12', null],
        ['https://www.kwestiasmaku.com/przepis?t=1700000000', null],
        ['https://blog.example.com/x?t=754', null],
        ['https://www.tiktok.com/@kucharz/video/123#t=95', '1:35'],
        ['https://www.instagram.com/reel/abc?t=12', '0:12'],
        [null, null],
    ])('%s → %s', (url, t) => {
        expect(sourceStartTime(url)).toBe(t);
    });
});

describe('źródła — formularz', () => {
    it('adres: tylko http(s), z hostem, bez spacji', () => {
        expect(isValidSourceUrl('https://youtu.be/x')).toBe(true);
        expect(isValidSourceUrl(' HTTP://example.com ')).toBe(true);
        expect(isValidSourceUrl('pizzeriapodwawelem.pl/przepis')).toBe(false);
        expect(isValidSourceUrl('ftp://example.com')).toBe(false);
        expect(isValidSourceUrl('https://exa mple.com')).toBe(false);
        expect(isValidSourceUrl('https://')).toBe(false);
    });

    it('błędy przy wierszu, puste wiersze pominięte', () => {
        const rows = [
            blankSource({ name: 'Kenji', url: 'https://youtu.be/x', note: 'ciasto' }),
            blankSource(),
            blankSource({ url: 'https://youtu.be/XyZ987?t=95' }),
            blankSource({ name: 'Pizzeria', url: 'pizzeriapodwawelem.pl/przepis' }),
            blankSource({ note: 'sos' }),
            blankSource({ name: 'Blog', note: 'x'.repeat(81) }),
        ];
        expect(validateSources(rows)).toEqual({
            'sources[2].name': 'Podaj nazwę — link sam nie wystarczy.',
            'sources[3].url': 'Link musi zaczynać się od https:// albo http://',
            'sources[4].name': 'Podaj nazwę — link sam nie wystarczy.',
            'sources[5].note': '„Co stąd jest” może mieć najwyżej 80 znaków',
        });
    });

    it('API → wiersze → zapis bez pustych, przycięty, null zamiast pustych', () => {
        const rows = sourceRows([{ name: 'Babcia Hela', url: null, note: null }]);
        expect(rows[0]).toMatchObject({ name: 'Babcia Hela', url: '', note: '' });
        rows.push(blankSource({ name: '  ', url: ' ' }));
        rows.push(blankSource({ name: ' Kenji ', url: ' https://youtu.be/x ', note: ' ciasto ' }));
        expect(sourcesPayload(rows)).toEqual([
            { name: 'Babcia Hela', url: null, note: null },
            { name: 'Kenji', url: 'https://youtu.be/x', note: 'ciasto' },
        ]);
        expect(new Set(rows.map((r) => r.id)).size).toBe(3);
    });
});

describe('źródła — widok na stronie', () => {
    it('link http(s): rodzaj, domena, minuta, tekst dla czytnika', () => {
        expect(
            sourceView({
                name: 'Kenji',
                url: ' https://www.youtube.com/watch?v=a&t=754 ',
                note: null,
            })
        ).toEqual({
            name: 'Kenji',
            url: 'https://www.youtube.com/watch?v=a&t=754',
            note: null,
            kind: 'yt',
            domain: 'youtube.com',
            start: '12:34',
            srText: 'film na YouTube (otwiera się w nowej karcie)',
        });
    });

    it.each([
        'javascript:alert(1)',
        'data:text/html,x',
        'www.example.com',
        'ftp://example.com',
        '',
    ])('adres %s spoza http(s) → źródło bez linku', (url) => {
        expect(sourceView({ name: 'X', url, note: 'n' })).toMatchObject({
            url: null,
            kind: 'none',
            domain: '',
            start: null,
            srText: 'bez linku',
        });
    });
});
