import type { SubRating } from '@/data/dtos/recipe/RecipeIngredientDto';

/** The published card behind an ingredient name or a glossary term. */
export interface IKnowledgeCardRef {
    slug: string;
    name: string;
    summary: string;
    /** Recipe rows only: the general ingredient's card, when the ingredient sits under one. "Więcej" opens it. */
    overview?: IKnowledgeCardLink | null;
}

export interface IKnowledgeCardLink {
    slug: string;
    name: string;
}

export interface IKnowledgeTopicRef {
    id: number;
    name: string;
    slug: string;
    sort: number;
}

export interface IKnowledgeGroupRef {
    id: number;
    name: string;
    sort: number;
}

export interface IKnowledgeImage {
    /** API path (/api/photos/<id>), before resolveUrl. */
    url: string;
    alt: string;
}

export interface IKnowledgeFact {
    name: string;
    value: string;
    note: string | null;
}

/** What leads to the card; the owner only. */
export interface IKnowledgeLinks {
    ingredient: { id: number; name: string; usedIn: number } | null;
    terms: { id: number; name: string }[];
    updatedAt: string;
}

export interface IKnowledgeListItem {
    id: number;
    slug: string;
    name: string;
    /** "Also known as". */
    aliases: string[];
    topic: IKnowledgeTopicRef;
    /** null = outside groups. */
    group: IKnowledgeGroupRef | null;
    summary: string;
    image: IKnowledgeImage | null;
    /** Readers only ever get "published". */
    status: 'draft' | 'published';
    links?: IKnowledgeLinks;
}

export interface IKnowledgeCard extends IKnowledgeListItem {
    /** Paragraphs separated by a blank line. */
    body: string | null;
    facts: IKnowledgeFact[];
    /** Same group, without the ingredient's own family. */
    similar: IKnowledgeListItem[];
    /** Recipes with exactly this ingredient first, then with something below it (`ingredient` = its name). */
    recipes: IKnowledgeRecipe[];
    /** null = the card has no ingredient. */
    tree: IKnowledgeTree | null;
    /** The recipe the reader came from; null = none, or nothing to say about it. */
    from: IKnowledgeFrom | null;
}

export interface IKnowledgeRecipe {
    id: number;
    name: string;
    ingredient: string | null;
}

/** The card's ingredient in the ingredient tree. */
export interface IKnowledgeTree {
    id: number;
    name: string;
    /** The general ingredient's name (its own when it is one). */
    root: string;
    /** The closest published card above. */
    up: IKnowledgeCardLink | null;
    children: IKnowledgeNode[];
}

/** A kind or a variety. */
export interface IKnowledgeNode {
    id: number;
    name: string;
    /** The published card's summary, else the ingredient's own description. */
    about: string | null;
    /** The published card. */
    slug: string | null;
    /** From that card. */
    facts: IKnowledgeFact[];
    children: IKnowledgeNode[];
}

/** What the recipe asks for, with its substitutes in the author's order. */
export interface IKnowledgeFrom {
    recipe: { id: number; name: string };
    ingredientId: number;
    name: string;
    substitutes: { ingredientId: number; name: string; mix: boolean; rating: SubRating | null }[];
}

/** An ingredient without its own card, found by name; leads to the closest card above. */
export interface IKnowledgeVariety {
    id: number;
    name: string;
    parent: string;
    root: string;
    /** Has varieties of its own. */
    kind: boolean;
    /** Its own description, else the closest one above. */
    about: string | null;
    card: IKnowledgeCardLink;
}

/** PUT: a missing field = unchanged, null = cleared, [] = emptied. */
export interface IUpsertKnowledgeCard {
    name: string;
    /** "" = from the name. */
    slug: string;
    aliases: string[];
    topicId: number;
    groupId: number | null;
    summary: string;
    body: string | null;
    image: IKnowledgeImage | null;
    facts: IKnowledgeFact[];
    ingredientId: number | null;
    termIds: number[];
    status: 'draft' | 'published';
}

/** Card counts include drafts. */
export interface IKnowledgeTopic extends IKnowledgeTopicRef {
    cards: number;
    groups: (IKnowledgeGroupRef & { cards: number })[];
}

export interface IKnowledgeFactName {
    name: string;
    cards: number;
}
