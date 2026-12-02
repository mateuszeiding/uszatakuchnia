import { API, type EndpointsConfig } from '../API';

export type IdeaStatus = 'todo' | 'done';

export interface IIdeaRecipe {
    id: number;
    name: string;
    status: 'draft' | 'published';
}

export interface IIdea {
    id: number;
    title: string;
    notes: string;
    status: IdeaStatus;
    doneAt: string | null;
    recipe: IIdeaRecipe | null;
    createdAt: string;
    updatedAt: string;
}

/** Only the fields to change; recipeId null unlinks. */
export interface IIdeaPatch {
    title?: string;
    notes?: string;
    status?: IdeaStatus;
    recipeId?: number | null;
}

const path = (p: string) => p as NestedKeyUnion<EndpointsConfig, '/'>;

/** All ideas, newest first (owner only). */
export const fetchIdeas = () => API.Client.get<IIdea[]>(path('ideas'));

export const fetchIdea = (id: number) => API.Client.get<IIdea>(path(`ideas/${id}`));

export const createIdea = (title: string) => API.Client.post<IIdea>('ideas', { title });

export const patchIdea = (id: number, body: IIdeaPatch) =>
    API.Client.patch<IIdea>(`ideas/${id}`, body);

/** On page exit: the request finishes after the tab is gone. */
export const patchIdeaKeepalive = (id: number, body: IIdeaPatch) =>
    API.Client.patchKeepalive(`ideas/${id}`, body);

export const deleteIdea = (id: number) => API.Client.delete<{ deleted: number }>(`ideas/${id}`);

/** A recipe draft named after the idea, linked to it. */
export const ideaDraft = (id: number) => API.Client.post<IIdea>(`ideas/${id}/draft`, {});
