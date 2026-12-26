import { ImageDto } from './ImageDto';
import type { IType } from './IType';
import type { IOwnStats, IStats } from './StatsDto';
import { type IOwnTraits, type ITraits, unknownTraits } from './TraitsDto';

import type { IKnowledgeCardRef } from '@/data/dtos/knowledge/KnowledgeDto';
import { IngredientType } from '@/shared/enums/IngredientType';
import type { Macros } from '@/shared/utils/nutrition';
import type { IPiece, IPieceSize } from '@/shared/utils/pieces';

/** Unit-to-grams conversion; inherited = from the parent ingredient. */
export interface IConversion {
    unitId: number;
    unitName: string;
    gramsMin: number;
    gramsMax: number | null;
    inherited: boolean;
}

export class IngredientDto {
    id: number = 0;
    name: string = '';
    parentId: number | null = null;
    /** Own short description: what sets it apart and what it's for. With a published card readers see its summary. */
    summary: string | null = null;
    /** Published knowledge card. */
    card: IKnowledgeCardRef | null = null;

    type: IType<IngredientType> = {
        name: '',
        code: IngredientType.OTHER,
    };

    skipShopping: boolean = false;
    /** Allergens it certainly contains (codes), from `traits`. */
    allergens: string[] = [];
    /** Set on the ingredient itself; the rest comes from the parent. */
    ownTraits: IOwnTraits = { allergens: {} };
    /** Allergens, origin, rennet, lactose with inheritance applied. */
    traits: ITraits = unknownTraits();
    /** Own strengths of the dish stats, and those with inheritance applied (fat comes from the macros). */
    ownStats: IOwnStats = {};
    stats: IStats = {};
    /** Number of recipes using it (list only). */
    usedIn: number = 0;

    image: ImageDto = new ImageDto({});

    /** Own macros per 100 g (missing key = inherited from sub-ingredients). */
    nutrition: Macros = {};
    /** Macros per 100 g for display: own or inherited. */
    resolvedNutrition: Macros = {};
    conversions: IConversion[] = [];
    /** Own named sizes of one piece, in order. */
    pieceSizes: IPieceSize[] = [];
    /** Weight of one "sztuka" with sizes, own or inherited; null = no such conversion. */
    piece: IPiece | null = null;

    constructor(obj: Partial<IngredientDto>) {
        Object.assign(this, obj);
        this.image = obj.image ? new ImageDto(obj.image) : new ImageDto({});
    }
}
