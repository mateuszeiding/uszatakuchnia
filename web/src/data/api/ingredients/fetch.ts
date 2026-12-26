import { type QueryClient, useQueryClient } from '@tanstack/vue-query';

import { API } from '../API';

import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { IOwnStats } from '@/data/dtos/ingredients/StatsDto';
import type { IOwnTraits } from '@/data/dtos/ingredients/TraitsDto';
import type { Macros } from '@/shared/utils/nutrition';
import type { IPieceSize } from '@/shared/utils/pieces';

const LIST_KEY = ['ingredients/list'];

export const fetchIngredientsWithClient = (qc: QueryClient) =>
    qc.fetchQuery({
        queryKey: LIST_KEY,
        queryFn: () => API.Client.get<IngredientDto[]>('ingredients/list'),
    });

// Use only from setup() context
export const fetchIngredients = (_endpoint: 'list' = 'list') =>
    fetchIngredientsWithClient(useQueryClient());

export const invalidateIngredients = (qc: QueryClient) =>
    qc.invalidateQueries({ queryKey: LIST_KEY });

/** Full ingredient state. PUT overwrites everything: missing nutrition / conversions / parentId = clear.
 *  Only pieceSizes ([] = remove them), summary (null = none) and stats stay as they are when missing. */
export interface IIngredientPayload {
    name: string;
    typeCode: string;
    /** All own traits: a missing key = taken from the parent. */
    traits: IOwnTraits;
    /** All own stats: a missing key = taken from the parent. */
    stats?: IOwnStats;
    parentId: number | null;
    summary?: string | null;
    skipShopping: boolean;
    /** Own macros per 100 g; an omitted key = no own data. */
    nutrition: Macros;
    conversions: { unitId: number; gramsMin: number; gramsMax: number | null }[];
    pieceSizes?: IPieceSize[];
}

/** New ingredient: macros, conversions and parent are optional (e.g. quick add from the recipe form). */
export type INewIngredientPayload = Pick<IIngredientPayload, 'name' | 'typeCode' | 'traits'> &
    Partial<Pick<IIngredientPayload, 'parentId' | 'nutrition' | 'conversions' | 'skipShopping'>>;

export const createIngredient = (payload: INewIngredientPayload): Promise<IngredientDto> =>
    API.Client.post<IngredientDto>('ingredients', payload);

export const updateIngredient = (id: number, payload: IIngredientPayload): Promise<IngredientDto> =>
    API.Client.put<IngredientDto>(`ingredients/${id}`, payload);

/** Adds sub-ingredients and moves loose ones under the parent, all or nothing (422 with the first problem). */
export const addVarieties = (
    parentId: number,
    body: {
        items: { name: string; summary: string | null }[];
        move: { id: number; summary: string | null }[];
    }
) => API.Client.post<unknown>(`ingredients/${parentId}/varieties`, body);

/** 409 = the ingredient is used in recipes (body: { usedIn }). */
export const deleteIngredient = (id: number) =>
    API.Client.delete<{ deleted: number }>(`ingredients/${id}`);
