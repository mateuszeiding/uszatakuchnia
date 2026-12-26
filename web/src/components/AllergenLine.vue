<script lang="ts" setup>
import { computed } from 'vue';

import AllergyNotice from './AllergyNotice.vue';

import {
    allergenLabel,
    allergenNames,
    dishAllergens,
    dishDiets,
    groupByCodes,
    isClean,
    type ITraitItem,
} from '@/shared/traits/rules';

// Short version of the hero's block (cooking mode sheet, shopping list and its printout): one line per answer.
const props = defineProps<{ items: ITraitItem[] }>();

const allergens = computed(() => dishAllergens(props.items));
const lines = computed(() => {
    const { contains, may, unknown } = allergens.value;
    const required = contains.filter((c) => !c.optional).map((c) => allergenLabel(c.code));
    const optional = contains
        .filter((c) => c.optional)
        .map((c) => `${allergenLabel(c.code)} (opcjonalnie)`);
    const diets = dishDiets(props.items).filter((d) => d.verdict === 'yes');
    const both = (names: string[], codes: string[] | null) =>
        codes ? `${names.join(', ')} (${allergenNames(codes)})` : names.join(', ');
    return [
        { label: 'Zawiera', text: [...required, ...optional].join(' · '), strong: true },
        {
            label: 'Może zawierać',
            text: groupByCodes(may)
                .map((g) => `${allergenNames(g.codes!)} (${g.names.join(', ')})`)
                .join('; '),
        },
        {
            label: 'Nie wiadomo',
            text: groupByCodes(unknown)
                .map((g) => both(g.names, g.codes))
                .join('; '),
        },
        {
            label: 'Alergeny',
            text: isClean(props.items) ? 'nie znaleźliśmy żadnego z 14 głównych' : '',
        },
        { label: 'Diety', text: diets.map((d) => d.label).join(', ') },
    ].filter((l) => l.text);
});
</script>

<template>
    <section
        class="alline"
        aria-label="Alergeny i diety"
    >
        <p
            v-for="l in lines"
            :key="l.label"
            class="alline__row"
        >
            <strong class="alline__label">{{ l.label }}:</strong>
            {{ ' ' }}
            <span :class="{ alline__sure: l.strong }">{{ l.text }}</span>
        </p>
        <AllergyNotice class="alline__notice" />
    </section>
</template>

<style lang="scss" scoped>
@use '@/scss/mixins/media' as m;

.alline {
    font-size: 14px;
}
.alline__row {
    margin: 0 0 3px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.alline__label {
    font-weight: 600;
    color: var(--ink);
}
.alline__sure {
    font-weight: 700;
    color: var(--ink);
}
.alline__notice {
    margin-top: 5px;
}
@include m.print {
    .alline {
        font-size: 13px;
    }
}
</style>
