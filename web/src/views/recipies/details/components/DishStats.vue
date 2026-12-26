<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

import DishStat from './DishStat.vue';

import { useNarrow } from '@/composables/useNarrow';
import type { RecipeIngredientDto } from '@/data/dtos/recipe/RecipeIngredientDto';
import { dishStats, topStats } from '@/shared/stats/engine';
import { lowerFirst, type SubsMap } from '@/shared/utils/substitutes';

// "Statystyki": what the dish tastes like, roughly, and what the chosen substitutes change in it.
const props = defineProps<{ items: RecipeIngredientDto[]; subs: SubsMap }>();

const narrow = useNarrow();
const all = ref(false);
const list = ref<HTMLElement>();
const dish = computed(() => dishStats(props.items, props.subs));
const shown = computed(() => {
    const stats = dish.value?.stats ?? [];
    return all.value ? stats : topStats(stats, narrow.value ? 6 : 8);
});

/** The button goes away, so the focus moves to the list. */
async function showAll() {
    all.value = true;
    await nextTick();
    list.value?.focus();
}
</script>

<template>
    <section
        v-if="dish"
        class="stats"
        aria-label="Statystyki dania, orientacyjnie"
    >
        <div
            class="stats__head"
            aria-hidden="true"
        >
            <span class="stats__title">Statystyki</span>
            <span class="stats__note">orientacyjnie</span>
        </div>
        <ul
            ref="list"
            class="stats__list"
            tabindex="-1"
        >
            <DishStat
                v-for="s in shown"
                :key="s.feature.code"
                :stat="s"
            />
        </ul>
        <button
            v-if="shown.length < dish.stats.length"
            type="button"
            class="stats__all"
            @click="showAll"
        >
            Pokaż wszystkie ({{ dish.stats.length }})
        </button>
        <p
            v-if="dish.skipped.length"
            class="stats__skipped"
        >
            Nie policzone: {{ dish.skipped.map(lowerFirst).join(', ') }}
        </p>
    </section>
</template>

<style scoped>
.stats__head {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 6px;
}
.stats__title {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.stats__note {
    font-size: 12.5px;
    color: var(--ink-muted);
}
.stats__list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(142px, 1fr));
    gap: 4px 14px;
    margin: 0;
    padding: 0;
    list-style: none;
    outline: none;
}
.stats__all {
    min-height: 32px;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--accent);
    cursor: pointer;
}
.stats__skipped {
    margin: 4px 0 0;
    font-size: 12.5px;
    line-height: 1.4;
    color: var(--ink-muted);
}
@media (max-width: 900px) {
    .stats__all {
        min-height: 44px;
    }
}
</style>
