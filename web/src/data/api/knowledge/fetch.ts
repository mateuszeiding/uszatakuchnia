import type { QueryClient } from '@tanstack/vue-query';

import { API, type EndpointsConfig } from '../API';

import type {
    IKnowledgeCard,
    IKnowledgeFactName,
    IKnowledgeGroupRef,
    IKnowledgeListItem,
    IKnowledgeTopic,
    IKnowledgeTopicRef,
    IKnowledgeVariety,
    IUpsertKnowledgeCard,
} from '@/data/dtos/knowledge/KnowledgeDto';

const STALE = 60 * 1000;
const path = (p: string) => p as NestedKeyUnion<EndpointsConfig, '/'>;

/** All published cards (search and groups are computed in the browser). */
export const fetchKnowledgeWithClient = (qc: QueryClient) =>
    qc.fetchQuery({
        queryKey: ['knowledge'],
        queryFn: () => API.Client.get<IKnowledgeListItem[]>(path('knowledge')),
        staleTime: STALE,
    });

/** Kinds and varieties without their own card, found by name in the browser. */
export const fetchKnowledgeVarietiesWithClient = (qc: QueryClient) =>
    qc.fetchQuery({
        queryKey: ['knowledge', 'varieties'],
        queryFn: () => API.Client.get<IKnowledgeVariety[]>(path('knowledge/varieties')),
        staleTime: STALE,
    });

/** The recipe row the reader came from; the card then says what to buy for it. */
export interface ICardOrigin {
    recipe: string;
    ingredient: string;
}

/** A card by its address; a draft is 404 unless the owner asks. */
export const fetchKnowledgeCardWithClient = (
    qc: QueryClient,
    slug: string,
    origin: ICardOrigin | null = null
) =>
    qc.fetchQuery({
        queryKey: ['knowledge', 'card', slug, origin],
        queryFn: () =>
            API.Client.get<IKnowledgeCard>(
                path(`knowledge/${encodeURIComponent(slug)}`),
                origin ? { ...origin } : undefined
            ),
        staleTime: STALE,
        retry: false,
    });

export const invalidateKnowledge = (qc: QueryClient) =>
    qc.invalidateQueries({ queryKey: ['knowledge'] });

// ─── Panel (owner) ───

export const fetchAdminKnowledge = () =>
    API.Client.get<IKnowledgeListItem[]>(path('knowledge'), { admin: 'true' });

export const fetchAdminKnowledgeCard = (id: number) =>
    API.Client.get<IKnowledgeCard>(path(`knowledge/cards/${id}`));

export const createKnowledgeCard = (body: IUpsertKnowledgeCard) =>
    API.Client.post<IKnowledgeCard>('knowledge/cards', body);

export const updateKnowledgeCard = (id: number, body: Partial<IUpsertKnowledgeCard>) =>
    API.Client.put<IKnowledgeCard>(`knowledge/cards/${id}`, body);

export const deleteKnowledgeCard = (id: number) =>
    API.Client.delete<{ deleted: number }>(`knowledge/cards/${id}`);

export const fetchKnowledgeTopics = () =>
    API.Client.get<IKnowledgeTopic[]>(path('knowledge/topics'));

export const createKnowledgeTopic = (name: string) =>
    API.Client.post<IKnowledgeTopicRef>('knowledge/topics', { name });

export const createKnowledgeGroup = (topicId: number, name: string) =>
    API.Client.post<IKnowledgeGroupRef>('knowledge/groups', { topicId, name });

/** With an ingredient: the names its siblings' cards use come first. */
export const fetchFactNames = (topicId: number, ingredientId: number | null = null) =>
    API.Client.get<IKnowledgeFactName[]>(
        path(`knowledge/topics/${topicId}/fact-names`),
        ingredientId ? { ingredient: String(ingredientId) } : undefined
    );
