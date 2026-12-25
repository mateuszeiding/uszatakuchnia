<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import KnowledgeFacts from './components/KnowledgeFacts.vue';
import KnowledgeFromRecipe from './components/KnowledgeFromRecipe.vue';
import KnowledgeNotFound from './components/KnowledgeNotFound.vue';
import KnowledgeRecipes from './components/KnowledgeRecipes.vue';
import KnowledgeSimilar from './components/KnowledgeSimilar.vue';
import KnowledgeTree from './components/KnowledgeTree.vue';

import { API } from '@/data/api/API';
import { fetchKnowledgeCardWithClient, type ICardOrigin } from '@/data/api/knowledge/fetch';
import type { IKnowledgeCard } from '@/data/dtos/knowledge/KnowledgeDto';
import { paragraphs } from '@/shared/utils/challenges';
import { keepType } from '@/shared/utils/knowledge';
import { setTitle } from '@/shared/utils/title';

// Knowledge card, one column and one order for every topic: header, image, kinds and varieties, facts, text, similar,
// recipes. An empty section disappears with its heading.
// In the address: ?przepis=&skladnik= (opened from a recipe row), ?odmiana= (a variety found by its name).
const props = defineProps<{ slug: string }>();

const route = useRoute();
const qc = useQueryClient();

const idParam = (name: string) => {
    const v = route.query[name];
    return typeof v === 'string' && /^[1-9]\d{0,8}$/.test(v) ? v : null;
};
const origin = computed<ICardOrigin | null>(() => {
    const recipe = idParam('przepis');
    const ingredient = idParam('skladnik');
    return recipe && ingredient ? { recipe, ingredient } : null;
});
const mark = computed(() => Number(idParam('odmiana')) || null);
/** What to load; also tells a late answer from the current one. */
const wanted = computed(() => JSON.stringify([props.slug, origin.value]));

const card = ref<IKnowledgeCard>();
const state = ref<'loading' | 'ready' | 'missing' | 'failed'>('loading');

/** On the way to another page the query empties before this view goes away. */
const left = () => route.params.slug !== props.slug;

async function load(key: string) {
    if (left()) return;
    state.value = 'loading';
    try {
        const c = await fetchKnowledgeCardWithClient(qc, props.slug, origin.value);
        if (key !== wanted.value || left()) return; // another card or page opened meanwhile
        card.value = c;
        state.value = 'ready';
        setTitle(`${c.name} — Wiedza`);
    } catch (e) {
        if (key !== wanted.value || left()) return;
        const status = (e as { response?: { status?: number } }).response?.status;
        state.value = status === 404 ? 'missing' : 'failed';
    }
}
watch(wanted, load, { immediate: true });
</script>

<template>
    <KnowledgeNotFound
        v-if="state === 'missing'"
        :key="slug"
        :slug="slug"
    />
    <div
        v-else
        class="kc"
    >
        <div
            v-if="state === 'loading'"
            role="status"
        >
            <span class="sr-only">Wczytywanie…</span>
            <span class="sk kc__sk kc__sk--crumbs" />
            <span class="sk kc__sk kc__sk--title" />
            <span class="sk kc__sk kc__sk--lead" />
            <span class="sk kc__sk kc__sk--box" />
        </div>
        <p
            v-else-if="state === 'failed' || !card"
            class="kc__state"
            role="status"
        >
            Nie udało się wczytać karty.
        </p>
        <template v-else>
            <div
                v-if="card.status === 'draft'"
                class="kc__draft"
                role="status"
            >
                <span>
                    <strong class="kc__draft-tag">Szkic</strong>
                    — widzisz go tylko ty. Nie ma go na liście ani w linkach z przepisów.
                </span>
                <RouterLink
                    :to="`/admin/knowledge/${card.id}`"
                    class="kc__draft-edit"
                >
                    Edytuj
                </RouterLink>
            </div>
            <article class="kc__page">
                <header>
                    <nav
                        class="kc__crumbs"
                        aria-label="Okruszki"
                    >
                        <RouterLink to="/wiedza">Wiedza</RouterLink>
                        <span aria-hidden="true">/</span>
                        <RouterLink
                            v-if="card.tree?.up"
                            :to="`/wiedza/${card.tree.up.slug}`"
                        >
                            {{ card.tree.up.name }}
                        </RouterLink>
                        <template v-else>
                            <span>{{ card.topic.name }}</span>
                            <template v-if="card.group">
                                <span aria-hidden="true">/</span>
                                <span>{{ card.group.name }}</span>
                            </template>
                        </template>
                    </nav>
                    <h1 class="kc__title">{{ keepType(card.name) }}</h1>
                    <p
                        v-if="card.aliases.length"
                        class="kc__aka"
                    >
                        też:
                        <span class="kc__aka-list">{{ card.aliases.join(', ') }}</span>
                    </p>
                    <p class="kc__summary">{{ card.summary }}</p>
                    <KnowledgeFromRecipe
                        v-if="card.from && card.tree"
                        :from="card.from"
                        :root="card.tree.root"
                    />
                </header>
                <img
                    v-if="card.image"
                    class="kc__img"
                    :src="API.resolveUrl(card.image.url)!"
                    :alt="card.image.alt"
                />
                <KnowledgeTree
                    v-if="card.tree?.children.length"
                    :key="`${card.id}-${mark}`"
                    :tree="card.tree"
                    :mark="mark"
                    :from="card.from"
                />
                <KnowledgeFacts
                    v-if="card.facts.length"
                    :facts="card.facts"
                />
                <div
                    v-if="card.body"
                    class="kc__body"
                >
                    <p
                        v-for="(p, i) in paragraphs(card.body)"
                        :key="i"
                    >
                        {{ p }}
                    </p>
                </div>
                <KnowledgeSimilar
                    v-if="card.group && card.similar.length"
                    :group="card.group.name"
                    :cards="card.similar"
                />
                <KnowledgeRecipes
                    v-if="card.recipes.length"
                    :key="card.id"
                    :recipes="card.recipes"
                    :root="card.tree?.root ?? ''"
                />
            </article>
        </template>
    </div>
</template>

<style scoped>
.kc {
    max-width: 1280px;
    margin: 0 auto;
    padding: 28px 56px 48px;
}
.kc__page {
    display: flex;
    flex-direction: column;
    gap: 28px;
    max-width: 820px;
}
.kc__crumbs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 13px;
    color: var(--ink-muted);
}
.kc__crumbs a {
    color: var(--ink-muted);
    text-decoration: underline;
    text-underline-offset: 3px;
}
.kc__title {
    margin-top: 10px;
    font-size: 52px;
    font-weight: 500;
    letter-spacing: -2px;
    line-height: 1.02;
    overflow-wrap: anywhere;
}
.kc__aka {
    margin-top: 8px;
    font-size: 15px;
    color: var(--ink-muted);
}
.kc__aka-list {
    color: var(--ink-dim);
}
.kc__summary {
    margin-top: 16px;
    font-size: 19px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.kc__img {
    width: 100%;
    max-width: 480px;
    height: auto;
    border: 1px solid var(--rule);
    border-radius: var(--r-xl);
    background: var(--bg-alt);
}
.kc__body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    font-size: 17px;
    line-height: 1.65;
}
.kc__body p {
    text-wrap: pretty;
    white-space: pre-line;
}
/* the mono headings of the sections, shared by the components below */
.kc :deep(.kc-label) {
    margin: 0;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule-strong);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    line-height: 1.6;
    text-transform: uppercase;
}
.kc :deep(.kc-label--plain) {
    margin-bottom: 10px;
    padding: 0;
    border: none;
}
/* "Pokaż wszystkie" under a list */
.kc :deep(.kc-more) {
    min-height: 44px;
    margin-top: 6px;
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}
.kc__draft {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 12px;
    max-width: 820px;
    margin-bottom: 16px;
    padding: 10px 14px;
    border: 1px solid var(--prep-line);
    border-radius: var(--r-lg);
    background: var(--prep-soft);
    font-size: 14px;
}
.kc__draft-tag {
    color: var(--prep);
}
.kc__draft-edit {
    color: var(--ink-dim);
    text-decoration: underline;
    text-underline-offset: 3px;
}
.kc__state {
    color: var(--ink-muted);
}
.kc__sk {
    display: block;
}
.kc__sk--crumbs {
    width: 160px;
    height: 14px;
}
.kc__sk--title {
    width: min(360px, 80%);
    height: 48px;
    margin-top: 14px;
}
.kc__sk--lead {
    width: min(560px, 100%);
    height: 20px;
    margin-top: 20px;
}
.kc__sk--box {
    width: min(400px, 100%);
    height: 200px;
    margin-top: 32px;
    border-radius: var(--r-xl);
}

@media (max-width: 900px) {
    .kc {
        padding: 16px 16px 8px;
    }
    .kc__page {
        gap: 24px;
    }
    .kc__title {
        font-size: 36px;
        letter-spacing: -1.2px;
    }
    .kc__summary {
        margin-top: 12px;
        font-size: 17px;
    }
    .kc__body {
        font-size: 16px;
    }
}
</style>
