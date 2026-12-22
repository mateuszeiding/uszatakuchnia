import type { QueryClient } from '@tanstack/vue-query';

import { API, type EndpointsConfig } from '../API';

import type {
    IKnowledgeCard,
    IKnowledgeFactName,
    IKnowledgeGroupRef,
    IKnowledgeListItem,
    IKnowledgeTopic,
    IKnowledgeTopicRef,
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

/** A card by its address; a draft is 404 unless the owner asks. */
export const fetchKnowledgeCardWithClient = (qc: QueryClient, slug: string) =>
    qc.fetchQuery({
        queryKey: ['knowledge', slug],
        queryFn: () =>
            API.Client.get<IKnowledgeCard>(path(`knowledge/${encodeURIComponent(slug)}`)),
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

export const fetchFactNames = (topicId: number) =>
    API.Client.get<IKnowledgeFactName[]>(path(`knowledge/topics/${topicId}/fact-names`));
