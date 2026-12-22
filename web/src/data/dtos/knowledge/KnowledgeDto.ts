/** The published card behind an ingredient name or a glossary term. */
export interface IKnowledgeCardRef {
    slug: string;
    name: string;
    summary: string;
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
    similar: IKnowledgeListItem[];
    recipes: { id: number; name: string }[];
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
