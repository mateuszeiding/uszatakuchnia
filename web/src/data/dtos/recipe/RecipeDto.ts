import { RecipeIngredientDto, type SubRating } from './RecipeIngredientDto';
import { RecipeStepDto } from './RecipeStepDto';

import { API } from '@/data/api/API';
import type { ITraits } from '@/data/dtos/ingredients/TraitsDto';
import type { ITaxonomyValue, RecipeTaxonomy } from '@/data/dtos/taxonomy/DictionariesDto';
import type { IMiseItem } from '@/shared/utils/mise';
import type { IRecipeNutrition, SumRange } from '@/shared/utils/nutrition';
import type { IFormDto, IPieceSize, IPortion, PortionMode } from '@/shared/utils/portion';
import type { ITerm } from '@/shared/utils/stepRefs';

type BackendRecipePhoto = { url: string } | null;

export type RecipeStatus = 'draft' | 'published';

export const STATUS_LABEL: Record<RecipeStatus, string> = {
    draft: 'Szkic',
    published: 'Opublikowany',
};

/** A row's main ingredient with its traits (list only). */
export interface IRecipeItem {
    ingredientId: number;
    name: string;
    optional: boolean;
    traits: ITraits;
}

export class RecipeBaseDto {
    id: number = 0;
    name: string = '';
    tagline: string | null = null;
    /** Time in minutes; 0 = not given (draft). */
    timeMin: number = 0;
    timeMax: number | null = null;
    difficulty: number | null = null;
    status: RecipeStatus = 'draft';
    /** Computed: the recipe has a step marked as prep ahead. */
    needsPrep: boolean = false;
    taxonomy: RecipeTaxonomy = {};
    /** URL for display (locally with the API host). */
    photoUrl: string | null = null;
    /** URL stored in the database (e.g. /api/photos/1), sent back on save. */
    photoPath: string | null = null;
    /** Per serving / base-size piece / piece of the form (whole form without pieces). */
    kcal: SumRange | null = null;
    servings: number = 0;
    /** What one serving is (pieces in sizes, a baking form); null from an older API = servings. */
    portion: IPortion | null = null;
    /** Ingredient names (list: search by ingredient). */
    ingredientNames: string[] = [];
    /** Substitute names (list search: "pancetta" finds the recipe with bacon). */
    substituteNames: string[] = [];
    /** Main ingredients with traits: diets on the list and in its filters (list only). */
    items: IRecipeItem[] = [];

    constructor(obj: Partial<RecipeBaseDto> & { photo?: BackendRecipePhoto }) {
        Object.assign(this, obj);
        this.taxonomy = obj.taxonomy ?? {};
        if ('photo' in obj) {
            this.photoPath = obj.photo?.url ?? null;
            this.photoUrl = API.resolveUrl(this.photoPath);
        }
    }
}

/** First dish type: the main badge on the card. The API returns plain objects, hence a helper instead of a getter. */
export const mainDish = (r: Pick<RecipeBaseDto, 'taxonomy'>): ITaxonomyValue | null =>
    r.taxonomy.dish?.[0] ?? null;

export const cuisineOf = (r: Pick<RecipeBaseDto, 'taxonomy'>): ITaxonomyValue | null =>
    r.taxonomy.cuisine?.[0] ?? null;

export const taxonomyLabels = (r: Pick<RecipeBaseDto, 'taxonomy'>, axis: string): string[] =>
    (r.taxonomy[axis] ?? []).map((v) => v.label);

export interface IRecipeEquipment {
    equipmentId: number;
    name: string;
    spec: string | null;
    optional: boolean;
    /** Litres for the base portion; null = no capacity (scaledCapacity scales it). */
    capacityL: number | null;
}

/** "Na podstawie" (practically the same recipe) or "Inspiracja" (an idea taken; the recipe is our own). */
export type SourceRelation = 'based_on' | 'inspiration';

/** One source entry; the kind (YouTube, web, ...) comes from the URL (shared/utils/sources). */
export interface IRecipeSource {
    name: string;
    url: string | null;
    note: string | null;
    /** Missing = 'based_on' (as in the API). */
    relation?: SourceRelation;
}

export class RecipeDto extends RecipeBaseDto {
    servings: number = 1;
    description: string | null = null;
    tip: string | null = null;
    cautions: string[] = [];
    nutrition: IRecipeNutrition | null = null;
    /** Cooked weight (g) of a serving / a base-size piece / the whole form; null = not given. */
    portionWeightG: number | null = null;
    allergens: string[] = [];

    steps: RecipeStepDto[] = [];
    ingredients: RecipeIngredientDto[] = [];
    equipment: IRecipeEquipment[] = [];
    /** Sources ("Na podstawie" / "Inspiracja") in the author's order. */
    sources: IRecipeSource[] = [];
    /** "Mise en place" preparations in the author's order. */
    mise: IMiseItem[] = [];
    /** Glossary terms marked in the steps and hints. */
    terms: ITerm[] = [];
    /** Ingredient rows of other recipes that link to this one (delete modal). */
    linkedFrom: { recipeId: number; recipeName: string; ingredientName: string }[] = [];

    constructor(obj: Partial<RecipeDto> & { photo?: BackendRecipePhoto }) {
        super(obj);
        Object.assign(this, obj);
        this.taxonomy = obj.taxonomy ?? {};
        this.allergens = obj.allergens ?? [];
        this.cautions = obj.cautions ?? [];
        this.steps = (obj.steps ?? []).map((s) => new RecipeStepDto(s));
        this.ingredients = (obj.ingredients ?? []).map((i) => new RecipeIngredientDto(i));
        this.linkedFrom = obj.linkedFrom ?? [];
        this.equipment = obj.equipment ?? [];
        this.sources = obj.sources ?? [];
        this.mise = (obj.mise ?? []).map((m) => ({
            ...m,
            how: m.how ?? null,
            when: m.when ?? null,
        }));
        this.terms = obj.terms ?? [];
    }
}

export interface IUpsertRecipeRequest {
    name: string;
    servings: number;
    description?: string | null;
    tagline?: string | null;
    tip?: string | null;
    /** Notes without empty items; missing field = unchanged. */
    cautions?: string[];
    /** Fields of every mode (switching modes loses nothing); missing = unchanged. */
    portion?: {
        mode: PortionMode;
        pieceUnitId: number | null;
        sizes: IPieceSize[];
        form: IFormDto | null;
    };
    /** Cooked weight in grams; null = none, missing = unchanged. */
    portionWeightG?: number | null;
    timeMin: number;
    timeMax?: number | null;
    difficulty?: number | null;
    photoUrl?: string | null;
    status: RecipeStatus;
    taxonomyValueIds: number[];
    steps: {
        stepNo: number;
        section?: string | null;
        text: string;
        prep: boolean;
        prepLead?: string | null;
        optional: boolean;
        /** Minutes: null = none, 0 = a moment; both missing = the time the step already has. */
        timeMin?: number | null;
        timeMax?: number | null;
        hints: string[];
    }[];
    ingredients: {
        sortOrder: number;
        /** Stable row key (kept on edit, new rows get a random one). */
        key: string;
        section?: string | null;
        ingredientId: number;
        quantity?: string | null;
        unitId?: number | null;
        note?: string | null;
        optional: boolean;
        /** How much of the row we eat, in % (0–100); missing = 100. */
        eatenPct: number;
        linkedRecipeId?: number | null;
        /** quantity + unitId: own amount (both or neither; null = like the row). */
        substitutes: {
            ingredientId: number;
            mix: boolean;
            quantity: string | null;
            unitId: number | null;
            /** null = not rated; a missing field would leave the saved one. */
            rating: SubRating | null;
        }[];
    }[];
    equipment: {
        equipmentId: number;
        spec: string | null;
        optional: boolean;
        capacityL: number | null;
    }[];
    /** Without blank rows; missing field = unchanged. */
    sources?: IRecipeSource[];
    /** Missing field = unchanged; beforeStep 0 = the step was removed (drafts only). */
    mise?: IMiseItem[];
}

/** Validation error from the API (422). */
export interface IFieldError {
    field: string;
    message: string;
}
