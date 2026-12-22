<script lang="ts" setup>
import { computed, watch } from 'vue';

import { type IKnowledgeForm, LIMITS } from '../knowledgeForm';

import KnowledgeAliases from './KnowledgeAliases.vue';
import SelectOrNew from './SelectOrNew.vue';

import UFieldError from '@/components/form/UFieldError.vue';
import { createKnowledgeGroup, createKnowledgeTopic } from '@/data/api/knowledge/fetch';
import type { IKnowledgeTopic } from '@/data/dtos/knowledge/KnowledgeDto';
import { slugify } from '@/shared/utils/knowledge';

defineProps<{ errors: Record<string, string>; published: boolean }>();
const form = defineModel<IKnowledgeForm>({ required: true });
const topics = defineModel<IKnowledgeTopic[]>('topics', { required: true });

const groups = computed(() => topics.value.find((t) => t.id === form.value.topicId)?.groups ?? []);
// a group belongs to its topic
watch(
    () => form.value.topicId,
    () => {
        if (!groups.value.some((g) => g.id === form.value.groupId)) form.value.groupId = null;
    }
);

/** The API's own message (e.g. a name already taken), or a general one. */
async function created<T>(request: Promise<T>): Promise<T> {
    try {
        return await request;
    } catch (e) {
        const data = (e as { response?: { data?: { fields?: { message: string }[] } } }).response
            ?.data;
        throw new Error(data?.fields?.[0]?.message ?? 'Nie udało się dodać');
    }
}
async function addTopic(name: string) {
    const t = await created(createKnowledgeTopic(name));
    topics.value = [...topics.value, { ...t, cards: 0, groups: [] }];
    return t.id;
}
async function addGroup(name: string) {
    const topicId = form.value.topicId!;
    const g = await created(createKnowledgeGroup(topicId, name));
    topics.value = topics.value.map((t) =>
        t.id === topicId ? { ...t, groups: [...t.groups, { ...g, cards: 0 }] } : t
    );
    return g.id;
}
</script>

<template>
    <div class="kb">
        <div class="field">
            <label
                for="kn-name"
                class="field-label"
            >
                Nazwa
                <span
                    class="req"
                    aria-hidden="true"
                >
                    *
                </span>
            </label>
            <input
                id="kn-name"
                v-model="form.name"
                class="input"
                :class="{ 'is-invalid': errors.name }"
                :maxlength="LIMITS.name"
                required
            />
            <UFieldError v-if="errors.name">{{ errors.name }}</UFieldError>
        </div>
        <div class="field">
            <label
                for="kn-slug"
                class="field-label"
            >
                Adres
            </label>
            <div
                class="input kb__slug"
                :class="{ 'is-invalid': errors.slug }"
            >
                <span class="kb__prefix">/wiedza/</span>
                <input
                    id="kn-slug"
                    v-model="form.slug"
                    class="kb__slug-input"
                    :placeholder="slugify(form.name) || 'z-nazwy'"
                    :maxlength="LIMITS.slug"
                    spellcheck="false"
                    autocomplete="off"
                    aria-describedby="kn-slug-hint"
                />
            </div>
            <UFieldError v-if="errors.slug">{{ errors.slug }}</UFieldError>
            <span
                id="kn-slug-hint"
                class="field-hint"
            >
                {{
                    published
                        ? 'Po zmianie adresu stare linki przestaną działać.'
                        : 'Puste = z nazwy.'
                }}
            </span>
        </div>
        <div class="field">
            <label
                for="kn-aliases"
                class="field-label"
            >
                Inne nazwy (Enter dodaje)
            </label>
            <KnowledgeAliases
                id="kn-aliases"
                v-model="form.aliases"
                :invalid="!!errors.aliases"
            />
            <UFieldError v-if="errors.aliases">{{ errors.aliases }}</UFieldError>
        </div>
        <div class="kb__pair">
            <div class="field">
                <label
                    for="kn-topic"
                    class="field-label"
                >
                    Temat
                    <span
                        class="req"
                        aria-hidden="true"
                    >
                        *
                    </span>
                </label>
                <SelectOrNew
                    id="kn-topic"
                    v-model="form.topicId"
                    :options="topics"
                    empty="Wybierz temat"
                    new-label="Nowy temat"
                    :maxlength="LIMITS.group"
                    :invalid="!!errors.topicId"
                    :create="addTopic"
                />
                <UFieldError v-if="errors.topicId">{{ errors.topicId }}</UFieldError>
            </div>
            <div class="field">
                <label
                    for="kn-group"
                    class="field-label"
                >
                    Grupa
                </label>
                <SelectOrNew
                    id="kn-group"
                    v-model="form.groupId"
                    :options="groups"
                    empty="Bez grupy"
                    new-label="Nowa grupa"
                    :maxlength="LIMITS.group"
                    :disabled="!form.topicId"
                    :invalid="!!errors.groupId"
                    :create="addGroup"
                />
                <UFieldError v-if="errors.groupId">{{ errors.groupId }}</UFieldError>
            </div>
        </div>
    </div>
</template>

<style scoped>
.kb {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    align-items: start;
}
.kb__pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
}
.kb__slug {
    display: flex;
    align-items: center;
    font-family: var(--font-mono);
    font-size: 13px;
}
.kb__slug:focus-within {
    border-color: var(--accent);
    box-shadow: var(--focus-ring);
}
.kb__prefix {
    color: var(--ink-muted);
}
.kb__slug-input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--ink);
    font: inherit;
    font-weight: 600;
}
.kb__slug-input::placeholder {
    color: var(--ink-faint);
}

@media (max-width: 900px) {
    .kb {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
