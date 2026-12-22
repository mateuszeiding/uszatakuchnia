<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

import KnowledgeChip from './KnowledgeChip.vue';

import UCombobox, { type IComboOption } from '@/components/form/UCombobox.vue';
import type { IGlossaryTerm } from '@/data/api/glossary/fetch';

// Glossary terms whose popover leads to the card (the same link is in the term dialog).
const props = defineProps<{ terms: IGlossaryTerm[]; cardId: number | null }>();
const ids = defineModel<number[]>({ required: true });

const query = ref('');
const adding = ref(false);
const chosen = computed(() =>
    ids.value.map((id) => ({ id, name: props.terms.find((t) => t.id === id)?.name ?? '…' }))
);
const options = computed(() =>
    props.terms
        .filter((t) => !ids.value.includes(t.id))
        .map((t) => ({
            id: t.id,
            label: t.name,
            hint: t.cardId && t.cardId !== props.cardId ? 'przepnie z innej karty' : undefined,
        }))
);

async function open() {
    adding.value = true;
    query.value = '';
    await nextTick();
    document.getElementById('kn-term')?.focus();
}
async function pick(o: IComboOption) {
    ids.value = [...ids.value, o.id];
    adding.value = false;
    await nextTick();
    document.getElementById('kn-term')?.focus();
}
</script>

<template>
    <div class="tp">
        <KnowledgeChip
            v-for="t in chosen"
            :key="t.id"
            :label="t.name"
            @remove="ids = ids.filter((x) => x !== t.id)"
        />
        <UCombobox
            v-if="adding"
            id="kn-term"
            v-model="query"
            class="tp__input"
            placeholder="Szukaj pojęcia"
            list-label="Pojęcia słowniczka"
            :options="options"
            @pick="pick"
            @leave="adding = false"
        />
        <button
            v-else
            id="kn-term"
            type="button"
            class="add-link tp__add"
            @click="open"
        >
            + pojęcie
        </button>
    </div>
</template>

<style scoped>
.tp {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    min-height: 40px;
}
.tp__add {
    align-self: center;
}
</style>
