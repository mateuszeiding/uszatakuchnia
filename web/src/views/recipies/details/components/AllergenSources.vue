<script lang="ts" setup>
import { computed } from 'vue';

import {
    allergenLabel,
    allergenNames,
    dishAllergens,
    type ITraitItem,
} from '@/shared/traits/rules';

// Bottom of the ingredients panel, target of "skąd ↓" and "Zobacz które": the hero's three groups, each with its source.
const props = defineProps<{ items: ITraitItem[] }>();

const all = computed(() => dishAllergens(props.items));
const mark = (optional: boolean) => (optional ? ' (opcjonalny)' : '');
const groups = computed(() =>
    [
        {
            title: 'Zawiera',
            rows: all.value.contains.map((c) => ({
                name: allergenLabel(c.code),
                text: c.sources.join(', ') + mark(c.optional),
            })),
        },
        {
            title: 'Może zawierać',
            rows: all.value.may.map((m) => ({
                name: m.name + mark(m.optional),
                text: allergenNames(m.codes),
            })),
        },
        {
            title: 'Nie wiadomo',
            rows: all.value.unknown.map((u) => ({
                name: u.name + mark(u.optional),
                text: u.codes ? allergenNames(u.codes) : 'brak danych',
            })),
        },
    ].filter((g) => g.rows.length)
);
</script>

<template>
    <div
        v-if="groups.length"
        id="alergeny"
        class="als"
        tabindex="-1"
    >
        <h3 class="als__title">Skąd alergeny</h3>
        <template
            v-for="g in groups"
            :key="g.title"
        >
            <h4 class="als__group">{{ g.title }}</h4>
            <ul class="als__list">
                <li
                    v-for="r in g.rows"
                    :key="r.name"
                >
                    <strong>{{ r.name }}:</strong>
                    {{ r.text }}
                </li>
            </ul>
        </template>
    </div>
</template>

<style scoped>
.als__title {
    font-size: 15px;
    font-weight: 600;
}
.als__group {
    margin-top: 8px;
    font-size: 13.5px;
    font-weight: 600;
}
.als__list {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--ink-dim);
}
.als__list strong {
    font-weight: 500;
    color: var(--ink);
}
</style>
