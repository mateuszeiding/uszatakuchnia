<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import KnowledgeSearch from './components/KnowledgeSearch.vue';
import KnowledgeTopicSection from './components/KnowledgeTopicSection.vue';
import KnowledgeVarietyHits from './components/KnowledgeVarietyHits.vue';

import {
    fetchKnowledgeVarietiesWithClient,
    fetchKnowledgeWithClient,
} from '@/data/api/knowledge/fetch';
import type { IKnowledgeListItem, IKnowledgeVariety } from '@/data/dtos/knowledge/KnowledgeDto';
import { plural } from '@/shared/utils/challenges';
import { knowledgeSections } from '@/shared/utils/knowledge';
import { findVarieties } from '@/shared/utils/knowledgeTree';

// Knowledge base: every published card, grouped by topic and group. The search stays in the URL (?q=).
const route = useRoute();
const router = useRouter();
const qc = useQueryClient();

const items = ref<IKnowledgeListItem[]>([]);
const varieties = ref<IKnowledgeVariety[]>([]);
const loading = ref(true);
const failed = ref(false);

onMounted(async () => {
    try {
        [items.value, varieties.value] = await Promise.all([
            fetchKnowledgeWithClient(qc),
            // without them the search still finds cards
            fetchKnowledgeVarietiesWithClient(qc).catch(() => []),
        ]);
    } catch {
        failed.value = true;
    } finally {
        loading.value = false;
    }
});

const fromUrl = () => {
    const q = route.query.q;
    return (Array.isArray(q) ? q[0] : q) ?? '';
};
const query = ref(fromUrl());
// replace, so typing doesn't fill the history
watch(query, (q) => {
    if (q.trim() !== fromUrl().trim()) router.replace({ query: q.trim() ? { q: q.trim() } : {} });
});
// back / forward and the "Wiedza" link in the menu
watch(fromUrl, (q) => {
    if (route.path === '/wiedza' && q !== query.value.trim()) query.value = q;
});

const q = computed(() => query.value.trim());
const sections = computed(() => knowledgeSections(items.value, q.value));
const hits = computed(() => findVarieties(varieties.value, q.value));
const found = computed(() => sections.value.reduce((n, s) => n + s.count, 0) + hits.value.length);
const topics = computed(() => [...new Set(items.value.map((c) => c.topic.name))]);
const status = computed(() =>
    q.value
        ? `${found.value} ${plural(found.value, 'wynik', 'wyniki', 'wyników')} dla „${q.value}”`
        : `${found.value} ${plural(found.value, 'karta', 'karty', 'kart')}`
);
</script>

<template>
    <div class="kl">
        <h1 class="kl__title">Wiedza</h1>
        <p class="kl__lead">Krótkie karty: jak coś wygląda i czym się różni od podobnych.</p>

        <p
            v-if="failed"
            class="kl__state"
            role="status"
        >
            Nie udało się wczytać kart.
        </p>
        <div
            v-else-if="!loading && !items.length"
            class="kl__none"
        >
            <p class="kl__none-title">Jeszcze nie ma kart.</p>
            <p class="kl__none-text">Pierwsze pojawią się wkrótce.</p>
        </div>
        <template v-else>
            <KnowledgeSearch
                v-model="query"
                class="kl__search"
                placeholder="Szukaj, np. tagliatelle albo wstążki"
            />
            <span
                :class="q && !loading && found ? 'kl__count' : 'sr-only'"
                role="status"
            >
                {{ loading ? 'Wczytywanie…' : status }}
            </span>

            <div
                v-if="loading"
                class="kl__skeleton"
                aria-hidden="true"
            >
                <span
                    v-for="n in 8"
                    :key="n"
                    class="sk kl__skeleton-tile"
                />
            </div>
            <div
                v-else-if="!found"
                class="kl__none"
            >
                <p class="kl__none-title">Nie ma „{{ q }}”.</p>
                <p class="kl__none-text">
                    Szukamy w nazwach kart i odmian. Sprawdź pisownię albo przejrzyj wszystkie
                    {{ topics.length === 1 ? topics[0]!.toLowerCase() : 'karty' }}.
                </p>
                <button
                    type="button"
                    class="btn btn--secondary kl__all"
                    @click="query = ''"
                >
                    Pokaż wszystkie
                </button>
            </div>
            <template v-else>
                <KnowledgeVarietyHits
                    v-if="hits.length"
                    :varieties="hits"
                />
                <KnowledgeTopicSection
                    v-for="s in sections"
                    :key="s.topic.id"
                    :section="s"
                    :query="q"
                />
            </template>
        </template>
    </div>
</template>

<style scoped>
.kl {
    max-width: 1280px;
    margin: 0 auto;
    padding: 32px 56px 48px;
}
.kl__title {
    font-size: 44px;
    font-weight: 500;
    letter-spacing: -1.6px;
}
.kl__lead {
    margin-top: 6px;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.kl__search {
    margin-top: 22px;
}
.kl__state {
    margin-top: 28px;
    color: var(--ink-muted);
}
.kl__none {
    max-width: 480px;
    padding: 40px 0;
}
.kl__none-title {
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;
}
.kl__none-text {
    margin-top: 6px;
    font-size: 15px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.kl__all {
    min-height: 44px;
    margin-top: 14px;
    padding: 0 18px;
    font-size: 15px;
}
.kl__skeleton {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 16px;
    margin-top: 28px;
}
.kl__skeleton-tile {
    height: 180px;
    border-radius: var(--r-xl);
}

@media (max-width: 900px) {
    .kl {
        padding: 20px 16px 8px;
    }
    .kl__title {
        font-size: 32px;
        letter-spacing: -1px;
    }
    .kl__lead {
        font-size: 15px;
    }
    .kl__search {
        margin-top: 16px;
    }
    .kl__none {
        padding: 28px 0;
    }
    .kl__skeleton {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
        margin-top: 22px;
    }
    .kl__skeleton-tile {
        height: 150px;
    }
}
.kl__count {
    display: block;
    margin-top: 16px;
    font-family: var(--font-mono);
    font-size: 12.5px;
    color: var(--ink-muted);
}
</style>
