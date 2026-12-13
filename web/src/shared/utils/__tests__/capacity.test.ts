import { describe, expect, it } from 'vitest';

import { capacityText, fmtLitres, parseLitres, scaledCapacity, specHasLitres } from '../capacity';

describe('pojemność naczyń', () => {
    it('przy porcji bazowej: dokładnie wpisana wartość', () => {
        expect(scaledCapacity(4, 1)).toBe(4);
        expect(scaledCapacity(0.3, 1)).toBe(0.3);
        expect(scaledCapacity(6.2, 1)).toBe(6.2);
    });

    it('przeskalowana: w górę do 0,25 (< 1 l), 0,5 (1–10 l), 1 (> 10 l)', () => {
        // garnek 4 l i pojemnik 1,5 l dla 2 porcji
        const both = (ratio: number) => [4, 1.5].map((c) => fmtLitres(scaledCapacity(c, ratio)));
        expect(both(2)).toEqual(['8', '3']); // 4 porcje
        expect(both(1.5)).toEqual(['6', '2,5']); // 3 porcje
        expect(both(0.5)).toEqual(['2', '0,75']); // 1 porcja
        expect(both(3)).toEqual(['12', '4,5']); // 6 porcji
        expect(scaledCapacity(3.1, 2)).toBe(6.5);
        expect(scaledCapacity(5.1, 2)).toBe(11);
        expect(scaledCapacity(0.3, 0.5)).toBe(0.25);
        expect(scaledCapacity(0.7, 1.2)).toBe(1);
    });

    it('tekst „ok. n l”, pusty bez pojemności', () => {
        expect(capacityText(1.5, 1)).toBe('ok. 1,5 l');
        expect(capacityText(1.5, 1.5)).toBe('ok. 2,5 l');
        expect(capacityText(null, 2)).toBe('');
    });

    it('pole w formularzu: przecinek i kropka', () => {
        expect(parseLitres('1,5')).toBe(1.5);
        expect(parseLitres(' 0.75 ')).toBe(0.75);
        expect(parseLitres('')).toBeNull();
        expect(parseLitres('0')).toBeNaN();
        expect(parseLitres('4 l')).toBeNaN();
    });

    it('litry w doprecyzowaniu → ostrzeżenie', () => {
        expect(specHasLitres('ok. 3 l, szeroka')).toBe(true);
        expect(specHasLitres('Garnek — ok. 4 l')).toBe(true);
        expect(specHasLitres('min. 2 litry')).toBe(true);
        expect(specHasLitres('z grubym dnem')).toBe(false);
        expect(specHasLitres('26 cm')).toBe(false);
    });
});
