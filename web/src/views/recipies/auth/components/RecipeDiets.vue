<script lang="ts" setup>
import { computed, onBeforeUnmount, onMounted } from 'vue';

import TaxonomyField from './TaxonomyField.vue';

import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { ITaxonomyAxis } from '@/data/dtos/taxonomy/DictionariesDto';
import { dishAllergens, dishDiets, VERDICT_LABEL, whyText } from '@/shared/traits/rules';

// Four diets follow from the ingredients (the same rules as on the page) and can't be picked; the rest is picked by hand.
const props = defineProps<{
    axis: ITaxonomyAxis;
    /** Rows of the form; one without a picked ingredient isn't counted. */
    rows: { ingredientId: number | null; optional: boolean }[];
    ingredients: IngredientDto[];
}>();
const emit = defineEmits<{ refresh: [] }>();
const selected = defineModel<number[]>({ required: true });

const items = computed(() =>
    props.rows.flatMap(({ ingredientId, optional }) => {
        const ing = props.ingredients.find((i) => i.id === ingredientId);
        return ing ? [{ id: ing.id, name: ing.name, optional, traits: ing.traits }] : [];
    })
);
const diets = computed(() => dishDiets(items.value));
const missing = computed(() =>
    dishAllergens(items.value).unknown.map((u) => ({
        name: u.name,
        id: items.value.find((i) => i.name === u.name)!.id,
    }))
);
const manual = computed(() => ({
    ...props.axis,
    label: 'Zaznacz ręcznie',
    values: props.axis.values.filter((v) => !v.code),
}));

// "Uzupełnij" opens the ingredient in a new tab; the results follow once the author is back
let away = false;
const leave = () => (away = true);
const onFocus = () => {
    if (!away) return;
    away = false;
    emit('refresh');
};
onMounted(() => window.addEventListener('focus', onFocus));
onBeforeUnmount(() => window.removeEventListener('focus', onFocus));
</script>

<template>
    <section
        class="rd"
        aria-labelledby="rd-title"
    >
        <h3
            id="rd-title"
            class="field-label"
        >
            {{ axis.label }}
        </h3>
        <p class="rd__hint">Te cztery wynikają ze składników.</p>
        <ul class="rd__list">
            <li
                v-for="d in diets"
                :key="d.code"
            >
                <span class="rd__row">
                    <span>{{ d.label }}</span>
                    <span>{{ items.length ? VERDICT_LABEL[d.verdict] : '—' }}</span>
                </span>
                <span
                    v-if="d.why.length"
                    class="rd__why"
                >
                    {{ whyText(d) }}
                </span>
            </li>
        </ul>
        <div
            v-if="missing.length"
            class="rd__missing"
        >
            <p class="rd__missing-title">Bez pełnych danych: {{ missing.length }}</p>
            <p
                v-for="m in missing"
                :key="m.id"
            >
                {{ m.name }} ·
                <a
                    :href="`/admin/ingredients/${m.id}`"
                    target="_blank"
                    rel="noopener"
                    :aria-label="`Uzupełnij: ${m.name} (nowa karta)`"
                    @click="leave"
                >
                    Uzupełnij
                </a>
            </p>
        </div>
        <TaxonomyField
            v-if="manual.values.length"
            v-model="selected"
            class="rd__manual"
            :axis="manual"
            strong
        />
    </section>
</template>

<style scoped>
.rd__hint {
    margin: 4px 0 10px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.rd__list {
    margin: 0;
    padding: 0;
    list-style: none;
}
.rd__list li {
    padding: 9px 0;
    border-top: 1px solid var(--rule);
    font-size: 14px;
    line-height: 1.45;
}
.rd__row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    font-weight: 600;
}
.rd__why {
    display: block;
    font-size: 13px;
    color: var(--ink-dim);
}
.rd__missing {
    margin-top: 10px;
    padding: 2px 0 2px 12px;
    border-left: 3px solid var(--prep);
    font-size: 14px;
}
.rd__missing p {
    margin: 2px 0 0;
}
.rd__missing .rd__missing-title {
    margin: 0;
    font-weight: 600;
}
.rd__missing a {
    color: var(--ink);
    text-underline-offset: 3px;
}
.rd__manual {
    margin-top: 18px;
}
</style>
