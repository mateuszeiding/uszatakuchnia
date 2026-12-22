<script lang="ts" setup>
import { ref } from 'vue';

import { LIMITS } from '../knowledgeForm';

import KnowledgeChip from './KnowledgeChip.vue';

import { normalize } from '@/shared/utils/search';

// Other names as chips: Enter (or leaving the field) adds, Backspace in an empty field takes the last one back to edit.
defineProps<{ id: string; invalid?: boolean }>();
const aliases = defineModel<string[]>({ required: true });
const text = ref('');

function add() {
    const t = text.value.trim();
    text.value = '';
    if (t && !aliases.value.some((a) => normalize(a) === normalize(t)))
        aliases.value = [...aliases.value, t];
}
function back(e: KeyboardEvent) {
    if (text.value || !aliases.value.length) return;
    e.preventDefault();
    text.value = aliases.value[aliases.value.length - 1]!;
    aliases.value = aliases.value.slice(0, -1);
}
</script>

<template>
    <div
        class="input ka"
        :class="{ 'is-invalid': invalid }"
    >
        <KnowledgeChip
            v-for="a in aliases"
            :key="a"
            :label="a"
            @remove="aliases = aliases.filter((x) => x !== a)"
        />
        <input
            :id="id"
            v-model="text"
            class="ka__input"
            placeholder="np. wstążki"
            autocomplete="off"
            :maxlength="LIMITS.alias"
            @keydown.enter.prevent="add"
            @keydown.backspace="back"
            @blur="add"
        />
    </div>
</template>

<style scoped>
.ka {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    height: auto;
    min-height: 40px;
    padding: 5px 8px;
}
.ka:focus-within {
    border-color: var(--accent);
    box-shadow: var(--focus-ring);
}
.ka__input {
    flex: 1;
    min-width: 90px;
    padding: 2px;
    border: none;
    outline: none;
    background: none;
    color: var(--ink);
    font: inherit;
}
.ka__input::placeholder {
    color: var(--ink-faint);
}
</style>
