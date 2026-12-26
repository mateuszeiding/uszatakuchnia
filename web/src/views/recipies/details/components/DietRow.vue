<script lang="ts" setup>
import { computed, ref, useId } from 'vue';

import SwapIcon from '@/components/SwapIcon.vue';
import { dishDiets, type ITraitItem, VERDICT_LABEL, whyText } from '@/shared/traits/rules';

// Hero: a badge only for a certain "yes"; the button always says why for all four.
const props = defineProps<{
    /** The chosen variant. */
    items: ITraitItem[];
    /** The recipe as written. */
    base: ITraitItem[];
}>();

const id = useId();
const open = ref(false);
const diets = computed(() => {
    const before = dishDiets(props.base);
    return dishDiets(props.items).map((d, i) => ({ ...d, was: before[i]!.verdict === 'yes' }));
});
const met = computed(() => diets.value.filter((d) => d.verdict === 'yes'));
const lost = computed(() => diets.value.filter((d) => d.was && d.verdict !== 'yes'));
</script>

<template>
    <section
        class="diets"
        aria-label="Diety"
    >
        <div class="diets__row">
            <ul
                v-if="met.length"
                class="diets__met"
            >
                <li
                    v-for="d in met"
                    :key="d.code"
                    class="diets__tag"
                >
                    <SwapIcon
                        v-if="!d.was"
                        :size="13"
                    />
                    {{ d.label }}
                    <span
                        v-if="!d.was"
                        class="sr-only"
                    >
                        (po zamianie)
                    </span>
                </li>
            </ul>
            <button
                type="button"
                class="diets__toggle"
                :aria-expanded="open"
                :aria-controls="id"
                @click="open = !open"
            >
                {{ open ? 'Zwiń diety' : 'Sprawdź diety' }}
            </button>
        </div>
        <p
            v-for="d in lost"
            :key="d.code"
            class="diets__lost"
        >
            <SwapIcon :size="13" />
            <strong>Już nie {{ d.label }}:</strong>
            {{ whyText(d, 1) }}
        </p>
        <ul
            v-show="open"
            :id="id"
            class="diets__all"
        >
            <li
                v-for="d in diets"
                :key="d.code"
            >
                <span class="diets__name">{{ d.label }}</span>
                <span class="diets__why">
                    <strong>{{ VERDICT_LABEL[d.verdict] }}{{ d.why.length ? ':' : '' }}</strong>
                    {{ whyText(d) }}
                </span>
            </li>
        </ul>
    </section>
</template>

<style scoped>
.diets__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
}
.diets__met {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 8px;
    margin: 0;
    padding: 0;
    list-style: none;
}
.diets__tag {
    padding: 4px 12px;
    border-radius: var(--r-pill);
    background: var(--accent-soft);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
}
/* the global reset makes svg a block */
.diets svg {
    display: inline-block;
    vertical-align: -0.1em;
    color: var(--accent);
}
.diets__toggle {
    min-height: 32px;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    font-size: 14px;
    color: var(--ink-dim);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.diets__toggle:hover {
    color: var(--ink);
}
.diets__lost svg {
    margin-right: 6px;
}
.diets__lost {
    margin: 4px 0 0;
    font-size: 14.5px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.diets strong {
    font-weight: 600;
    color: var(--ink);
}
.diets__all {
    margin: 6px 0 0;
    padding: 0;
    border-top: 1px solid var(--rule);
    list-style: none;
}
.diets__all li {
    display: grid;
    grid-template-columns: 124px minmax(0, 1fr);
    gap: 12px;
    padding: 8px 0;
    border-bottom: 1px solid var(--rule);
    font-size: 14.5px;
    line-height: 1.5;
}
.diets__name {
    font-weight: 600;
}
.diets__why {
    color: var(--ink-dim);
}
@media (max-width: 900px) {
    .diets__toggle {
        min-height: 44px;
    }
    .diets__all li {
        grid-template-columns: minmax(0, 1fr);
        gap: 0;
    }
}
</style>
