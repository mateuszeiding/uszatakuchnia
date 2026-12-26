// The traits of "Statystyki dania": names, words and scales. A new trait = one entry here (and in the API's list).

import type { StatCode } from '@/data/dtos/ingredients/StatsDto';

export interface IStatFeature {
    code: StatCode;
    name: string;
    up: string;
    down: string;
    /** Said when the dish loses the trait completely. */
    none?: string;
    /** 0 · 1–3 · 4–6 · 7–9 · 10 */
    levels: [string, string, string, string, string];
    /** Strength per 100 g of the dish → degrees; may go over 10. */
    degree: (v: number) => number;
    /** The smallest difference (degrees) worth saying. */
    threshold: number;
    /** An ingredient without a quantity ("do smaku") adds an unknown amount of the trait from this strength on. */
    tasteFrom?: number;
}

const FEMININE: IStatFeature['levels'] = ['brak', 'lekka', 'średnia', 'mocna', 'najmocniejsza'];

/** In display order. Scales are set on the real recipes, see docs/koncepcja-profil-skladnikow.md. */
export const FEATURES: IStatFeature[] = [
    {
        code: 'heat',
        name: 'Ostrość',
        up: 'ostrzej',
        down: 'mniej ostre',
        none: 'bez ostrości',
        levels: FEMININE,
        // we taste the ratio, not the difference: ten times more SHU = 3.9 degrees; a trace stays at 1–2
        degree: (v) => 3.9 * Math.log10(1 + v / 8),
        threshold: 0.7,
        tasteFrom: 20000,
    },
    {
        code: 'salt',
        name: 'Słoność',
        up: 'bardziej słone',
        down: 'mniej słone',
        levels: FEMININE,
        degree: (v) => v * 4,
        threshold: 0.7,
        tasteFrom: 1.5,
    },
    {
        code: 'acid',
        name: 'Kwaśność',
        up: 'bardziej kwaśne',
        down: 'mniej kwaśne',
        levels: FEMININE,
        degree: (v) => v * 20,
        // half a degree: a glass of wine left out of a ragù is noticed
        threshold: 0.5,
        tasteFrom: 3,
    },
    {
        code: 'smoke',
        name: 'Dym',
        up: 'więcej dymu',
        down: 'mniej dymu',
        none: 'bez dymu',
        levels: ['brak', 'lekki', 'średni', 'mocny', 'najmocniejszy'],
        degree: (v) => v * 3,
        threshold: 0.7,
    },
    {
        code: 'sweet',
        name: 'Słodycz',
        up: 'słodsze',
        down: 'mniej słodkie',
        levels: FEMININE,
        degree: (v) => v * 0.5,
        threshold: 1.5,
        tasteFrom: 50,
    },
    {
        code: 'umami',
        name: 'Umami',
        up: 'więcej umami',
        down: 'mniej umami',
        levels: ['brak', 'lekkie', 'średnie', 'mocne', 'najmocniejsze'],
        degree: (v) => v * 0.04,
        threshold: 1.5,
    },
    {
        code: 'fat',
        name: 'Tłustość',
        up: 'bardziej tłuste',
        down: 'mniej tłuste',
        levels: FEMININE,
        degree: (v) => v * 0.5,
        threshold: 1.5,
    },
];
