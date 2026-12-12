<script lang="ts" setup>
import type { SourceRelation } from '@/data/dtos/recipe/RecipeDto';

// "Na podstawie | Inspiracja" in a source row. Keyboard as in a radio group: Tab lands on the chosen one,
// arrows switch (with two options any arrow goes to the other one).
const relation = defineModel<SourceRelation>({ required: true });

const OPTIONS: { value: SourceRelation; label: string }[] = [
    { value: 'based_on', label: 'Na podstawie' },
    { value: 'inspiration', label: 'Inspiracja' },
];

function onKey(e: KeyboardEvent, i: number) {
    if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const next = (i + 1) % OPTIONS.length;
    relation.value = OPTIONS[next]!.value;
    const group = (e.currentTarget as HTMLElement).parentElement;
    (group?.children[next] as HTMLElement | undefined)?.focus();
}
</script>

<template>
    <div
        role="radiogroup"
        aria-label="Rodzaj źródła"
        class="rel-seg"
    >
        <button
            v-for="(o, i) in OPTIONS"
            :key="o.value"
            type="button"
            role="radio"
            class="rel-seg__opt"
            :class="{ 'is-on': relation === o.value }"
            :aria-checked="relation === o.value"
            :tabindex="relation === o.value ? 0 : -1"
            @click="relation = o.value"
            @keydown="onKey($event, i)"
        >
            {{ o.label }}
        </button>
    </div>
</template>

<style scoped>
.rel-seg {
    display: flex;
    gap: 2px;
    margin-top: 2px;
    padding: 2px;
    border: 1px solid var(--rule);
    border-radius: var(--r-md);
    background: var(--bg);
}
.rel-seg__opt {
    flex: 1;
    height: 32px;
    padding: 0 8px;
    border: none;
    border-radius: var(--r-sm);
    background: transparent;
    font-family: var(--font-sans);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    color: var(--ink-muted);
    cursor: pointer;
}
.rel-seg__opt:hover {
    color: var(--ink);
}
.rel-seg__opt.is-on {
    background: var(--bg-alt);
    box-shadow: 0 0 0 1px var(--rule-strong);
    font-weight: 600;
    color: var(--ink);
}
.rel-seg__opt:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
}
</style>
