<script lang="ts" setup>
import { computed } from 'vue';

import UModal from '@/components/UModal.vue';
import type { IImpact } from '@/shared/traits/impact';
import { pluralPL } from '@/shared/utils/quantity';

// Before saving a general ingredient: what its new traits change in the varieties and in the recipes.
const props = defineProps<{ name: string; impact: IImpact }>();
const emit = defineEmits<{ save: []; close: [] }>();

const groups = computed(() => {
    const { varieties, kept, recipes } = props.impact;
    const [v, r] = [varieties.length, recipes.length];
    return [
        {
            title: `Zmieni się w ${v} ${pluralPL(v, 'odmianie', 'odmianach', 'odmianach')}`,
            rows: varieties,
        },
        { title: 'Bez zmian, mają własną wartość', rows: kept, muted: true },
        {
            title: `Zmieni się w ${r} ${pluralPL(r, 'przepisie', 'przepisach', 'przepisach')}`,
            rows: recipes,
        },
    ].filter((g) => g.rows.length);
});
</script>

<template>
    <UModal
        title="Ta zmiana przejdzie dalej"
        :width="600"
        @close="emit('close')"
    >
        <ul class="impact__list impact__changes">
            <li
                v-for="c in impact.changes"
                :key="c.trait"
            >
                {{ name }}, {{ c.trait }}:
                <span class="sr-only">było</span>
                <s>{{ c.from }}</s>
                <span aria-hidden="true">→</span>
                <span class="sr-only">będzie</span>
                <strong>{{ c.to }}</strong>
            </li>
        </ul>
        <section
            v-for="g in groups"
            :key="g.title"
        >
            <h3 class="impact__title">{{ g.title }}</h3>
            <ul class="impact__list">
                <li
                    v-for="row in g.rows"
                    :key="row.name"
                    class="impact__row"
                    :class="{ 'is-muted': g.muted }"
                >
                    <span class="impact__name">{{ row.name }}</span>
                    <span>{{ row.text }}</span>
                </li>
            </ul>
        </section>
        <template #footer>
            <button
                type="button"
                class="btn btn--secondary"
                autofocus
                @click="emit('close')"
            >
                Wróć do edycji
            </button>
            <button
                type="button"
                class="btn btn--accent"
                @click="emit('save')"
            >
                Zapisz zmianę
            </button>
        </template>
    </UModal>
</template>

<style scoped>
.impact__list {
    margin: 0;
    padding: 0;
    list-style: none;
}
.impact__changes {
    margin-top: -8px;
    font-size: 14.5px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.impact__changes [aria-hidden] {
    margin: 0 5px;
}
.impact__changes strong {
    font-weight: 600;
    color: var(--ink);
}
.impact__title {
    margin-bottom: 4px;
    font-size: 14.5px;
    font-weight: 600;
}
.impact__row {
    display: grid;
    grid-template-columns: 190px minmax(0, 1fr);
    gap: 12px;
    padding: 8px 0;
    border-top: 1px solid var(--rule);
    font-size: 14px;
    line-height: 1.45;
}
.impact__name {
    font-weight: 500;
    overflow-wrap: anywhere;
}
.is-muted span + span {
    color: var(--ink-muted);
}
@media (max-width: 480px) {
    .impact__row {
        grid-template-columns: minmax(0, 1fr);
        gap: 0;
    }
}
</style>
