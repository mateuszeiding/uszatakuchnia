<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import KnowledgeSearch from './KnowledgeSearch.vue';

import { fetchKnowledgeWithClient } from '@/data/api/knowledge/fetch';
import type { IKnowledgeListItem } from '@/data/dtos/knowledge/KnowledgeDto';
import { nearestCard } from '@/shared/utils/knowledge';
import ErrorState from '@/views/errors/ErrorState.vue';

// A mistyped address, or a draft opened by a reader: the same page, so a draft doesn't give itself away.
const props = defineProps<{ slug: string }>();

const router = useRouter();
const qc = useQueryClient();
const query = ref(props.slug);
const cards = ref<IKnowledgeListItem[]>([]);
const nearest = computed(() => nearestCard(cards.value, props.slug));

onMounted(async () => {
    // without the list there's just no suggestion
    cards.value = await fetchKnowledgeWithClient(qc).catch(() => []);
});

const search = () =>
    router.push({ path: '/wiedza', query: query.value.trim() ? { q: query.value.trim() } : {} });
</script>

<template>
    <ErrorState
        class="knf"
        kicker="404"
        title="Nie ma takiej karty"
    >
        Pod adresem
        <code>/wiedza/{{ slug }}</code>
        nic nie ma. Może literówka w linku — poszukaj:
        <template #more>
            <form
                role="search"
                @submit.prevent="search"
            >
                <KnowledgeSearch
                    v-model="query"
                    placeholder="Szukaj, np. tagliatelle"
                />
            </form>
            <p
                v-if="nearest"
                class="knf__near"
            >
                Czy chodziło o:
                <RouterLink :to="`/wiedza/${nearest.slug}`">{{ nearest.name + '?' }}</RouterLink>
            </p>
            <RouterLink
                to="/wiedza"
                class="knf__all"
            >
                ← Wszystkie karty
            </RouterLink>
        </template>
    </ErrorState>
</template>

<style scoped>
.knf :deep(.err__title) {
    font-size: 40px;
    letter-spacing: -1px;
}
.knf :deep(.err__text) {
    font-size: 16px;
}
.knf :deep(.err__actions) {
    margin-top: 16px;
}
.knf__near {
    margin-top: 14px;
    font-size: 14px;
    color: var(--ink-dim);
}
.knf__near a {
    font-weight: 600;
}
.knf__all {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 6px;
    font-size: 15px;
    color: var(--ink-dim);
}

@media (max-width: 900px) {
    .knf :deep(.err__title) {
        font-size: 30px;
    }
}
</style>
