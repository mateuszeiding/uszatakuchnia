import type { IStats } from '@/data/dtos/ingredients/StatsDto';
import { type ITraits, unknownTraits } from '@/data/dtos/ingredients/TraitsDto';
import type { IKnowledgeCardRef } from '@/data/dtos/knowledge/KnowledgeDto';
import type { IRecipeNutrition } from '@/shared/utils/nutrition';
import type { IPiece } from '@/shared/utils/pieces';

export interface ILinkedRecipe {
    id: number;
    title: string;
    status: 'draft' | 'published';
    /** Photo URL from the API (before resolveUrl); null = none. */
    image: string | null;
}

/** The author's rating of a swap: "dobry" / "średni" / "awaryjny". */
export type SubRating = 'good' | 'medium' | 'fallback';

export interface IRecipeSubstitute {
    ingredientId: number;
    name: string;
    /** "Half and half" with the main ingredient (half the quantity each). */
    mix: boolean;
    /** Own amount for the whole recipe (full, also with mix), as in the row; all null = the row's quantity and unit. */
    quantity: string | null;
    unitId: number | null;
    /** Unit name (dictionary form); unitLabel() inflects it. */
    unit: string | null;
    allergens: string[];
    traits: ITraits;
    /** Strengths per 100 g for the dish stats (shared/stats/engine.ts). */
    stats: IStats;
    ingredientType: { code: string; label: string };
    skipShopping: boolean;
    /** Grams per 1 unit, in the substitute's own unit when it has one (else the row's); null = can't convert. */
    gramsPerUnit: { min: number; max: number } | null;
    /** Weight of one "sztuka" with sizes, for approximate pieces next to grams; null = no such conversion. */
    piece: IPiece | null;
    /** The ingredient's published knowledge card; the name in the row opens it. */
    card: IKnowledgeCardRef | null;
    /** What it is and what it's for (the card's summary, else the ingredient's own); null = none. */
    about: string | null;
    /** null = the author hasn't rated it. */
    rating: SubRating | null;
    /** The ingredient has macro data (otherwise "no nutrition data"). */
    hasNutrition: boolean;
    /** The variant's share of the per-serving macros; null = the row doesn't count. */
    nutrition: IRecipeNutrition | null;
}

export class RecipeIngredientDto {
    sortOrder: number = 0;
    /** Stable row key; steps refer to the row with {{ing:<key>}}. */
    key: string = '';
    section: string | null = null;

    ingredientId: number = 0;
    ingredientName: string = '';

    /** Quantity as text: "2", "½", "1,5", "2–3". */
    quantity: string | null = null;
    unitId: number | null = null;
    /** Unit name (dictionary form); unitLabel() inflects it. */
    unit: string | null = null;
    note: string | null = null;
    optional: boolean = false;
    /** How much of the row we eat, in % (100 all, 0 strained, 1–99 a part); substitutes inherit it. */
    eatenPct: number = 100;
    /** Allergens it certainly contains; what may be in it or isn't known is only in `traits`. */
    allergens: string[] = [];
    traits: ITraits = unknownTraits();
    /** Strengths per 100 g for the dish stats (shared/stats/engine.ts). */
    stats: IStats = {};
    /** Store aisle (ingredient type), for the shopping list. */
    ingredientType: { code: string; label: string } = { code: 'OTHER', label: 'inne' };
    skipShopping: boolean = false;
    /** Grams per 1 unit of this row; null = can't convert. */
    gramsPerUnit: { min: number; max: number } | null = null;
    /** Weight of one "sztuka" with sizes, for approximate pieces next to grams; null = no such conversion. */
    piece: IPiece | null = null;
    /** The ingredient's published knowledge card; the name in the row opens it. */
    card: IKnowledgeCardRef | null = null;
    /** What it is and what it's for (the card's summary, else the ingredient's own); null = none. */
    about: string | null = null;
    /** The ingredient sits under another one in the tree. */
    hasParent: boolean = false;
    /** Recipe link; drafts come too, and the public page hides them (publicLink). */
    linkedRecipe: ILinkedRecipe | null = null;
    /** This row's share of the per-serving macros (shares add up to the recipe's nutrition); null = the row doesn't count. */
    nutrition: IRecipeNutrition | null = null;
    substitutes: IRecipeSubstitute[] = [];

    constructor(obj: Partial<RecipeIngredientDto>) {
        Object.assign(this, obj);
        // an API older than these fields: no own amount = like the row, no pieces = no hint, no card = plain name,
        // no traits or stats = nothing is known
        this.substitutes = (obj.substitutes ?? []).map((s) => ({
            ...s,
            quantity: s.quantity ?? null,
            unitId: s.unitId ?? null,
            unit: s.unit ?? null,
            traits: s.traits ?? unknownTraits(),
            stats: s.stats ?? {},
            piece: s.piece ?? null,
            card: s.card ?? null,
            about: s.about ?? null,
            rating: s.rating ?? null,
        }));
    }
}
