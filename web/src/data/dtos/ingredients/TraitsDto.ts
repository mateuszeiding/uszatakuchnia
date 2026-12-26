/** Sure to be in it / depends on the producer / checked, not in it. */
export type AllergenState = 'contains' | 'may' | 'no';
/** Gelatine counts as meat; honey is vegetarian but not vegan. */
export type OriginCode = 'plant' | 'dairy' | 'eggs' | 'meat' | 'fish' | 'honey';
export type RennetState = 'yes' | 'no' | 'unknown';
export type LactoseState = 'yes' | 'traces' | 'no' | 'unknown';

/** What we know about an ingredient, inheritance already applied. */
export interface ITraits {
    /** A missing code = unknown, never "doesn't contain". */
    allergens: Record<string, AllergenState>;
    /** null = unknown; [] = checked, nothing from the list (salt, water). */
    origin: OriginCode[] | null;
    animalRennet: RennetState;
    lactose: LactoseState;
    /** Ingredients below this one in the tree whose traits differ. */
    varieties?: { name: string; traits: ITraits }[];
}

/** The ingredient's own values; a missing key = taken from the parent. */
export interface IOwnTraits {
    allergens: Record<string, AllergenState | 'unknown'>;
    /** null = own "unknown". */
    origin?: OriginCode[] | null;
    animalRennet?: RennetState;
    lactose?: LactoseState;
}

export const unknownTraits = (): ITraits => ({
    allergens: {},
    origin: null,
    animalRennet: 'unknown',
    lactose: 'unknown',
});
