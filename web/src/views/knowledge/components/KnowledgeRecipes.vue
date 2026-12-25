<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

import type { IKnowledgeRecipe } from '@/data/dtos/knowledge/KnowledgeDto';
import { keepType } from '@/shared/utils/knowledge';
import { inlineName } from '@/shared/utils/knowledgeTree';

// Recipes with the card's ingredient, then with something below it (its name quietly on the right): three, the rest on
// request. Same tab: this is ordinary navigation.
const props = defineProps<{ recipes: IKnowledgeRecipe[]; root: string }>();

const FIRST = 3;
const all = ref(false);
const shown = computed(() => (all.value ? props.recipes : props.recipes.slice(0, FIRST)));

const list = ref<HTMLUListElement>();
// the button disappears, so the focus goes to the first recipe it revealed
async function showAll() {
    all.value = true;
    await nextTick();
    list.value?.querySelectorAll('a')[FIRST]?.focus();
}
</script>

<template>
    <section aria-labelledby="k-recipes">
        <h2
            id="k-recipes"
            class="kc-label"
        >
            Przepisy
        </h2>
        <ul
            ref="list"
            class="kr"
        >
            <li
                v-for="r in shown"
                :key="r.id"
            >
                <RouterLink
                    :to="`/recipes/${r.id}`"
                    class="kr__row"
                >
                    <span>{{ r.name }}</span>
                    <span
                        v-if="r.ingredient"
                        class="kr__kind"
                    >
                        {{ keepType(inlineName(r.ingredient, root)) }}
                    </span>
                </RouterLink>
            </li>
        </ul>
        <button
            v-if="!all && recipes.length > FIRST"
            type="button"
            class="kc-more"
            @click="showAll"
        >
            Pokaż wszystkie
        </button>
    </section>
</template>

<style scoped>
.kr {
    list-style: none;
    margin: 0;
    padding: 0;
}
.kr__kind {
    font-size: 13px;
    font-weight: 400;
    color: var(--ink-muted);
    text-align: right;
}
.kr__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    padding: 6px 0;
    border-bottom: 1px solid var(--rule);
    color: var(--ink);
    font-size: 15px;
    font-weight: 500;
    line-height: 1.35;
    text-decoration: none;
    overflow-wrap: anywhere;
    transition: color var(--dur-fast);
}
.kr__row:hover {
    color: var(--accent);
}

@media (max-width: 900px) {
    .kr__row {
        min-height: 52px;
    }
}
</style>
