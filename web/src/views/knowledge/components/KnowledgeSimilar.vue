<script lang="ts" setup>
import KnowledgeTile from './KnowledgeTile.vue';

import type { IKnowledgeListItem } from '@/data/dtos/knowledge/KnowledgeDto';

defineProps<{ group: string; cards: IKnowledgeListItem[] }>();
</script>

<template>
    <section aria-labelledby="k-similar">
        <h2
            id="k-similar"
            class="kc-label kc-label--plain"
        >
            Podobne · {{ group }}
        </h2>
        <ul class="ksim">
            <li
                v-for="c in cards"
                :key="c.id"
            >
                <KnowledgeTile
                    :card="c"
                    small
                    :media="cards.some((x) => x.image)"
                />
            </li>
        </ul>
    </section>
</template>

<style scoped>
.ksim {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 16px;
}

@media (max-width: 900px) {
    /* scrolled sideways, up to the screen edges; 40% shows that there is more */
    .ksim {
        grid-template-columns: none;
        grid-auto-flow: column;
        grid-auto-columns: 40%;
        gap: 10px;
        margin: 0 -16px;
        padding: 4px 16px;
        overflow-x: auto;
    }
}
</style>
