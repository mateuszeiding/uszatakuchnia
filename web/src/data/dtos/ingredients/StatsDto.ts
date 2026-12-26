/** Traits of a dish that ingredients add up to; the API's order is in db/entities/ingredient_stat.go. */
export type StatCode = 'heat' | 'salt' | 'acid' | 'smoke' | 'sweet' | 'umami' | 'fat';

/** Strengths per 100 g, inheritance applied. A missing code = unknown, 0 = checked, there is none. */
export type IStats = Partial<Record<StatCode, number>>;

/** The ingredient's own strengths: a missing code = taken from the parent, null = own "unknown". */
export type IOwnStats = Partial<Record<StatCode, number | null>>;
