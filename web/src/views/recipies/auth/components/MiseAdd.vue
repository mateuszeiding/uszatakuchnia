<script lang="ts" setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import type { IRefRow } from '../stepRefsForm';

// "+ Dodaj ze składników": a list of the recipe's ingredients, plus a row for something outside them (pasta to cook).
defineProps<{ rows: IRefRow[] }>();
const emit = defineEmits<{ pick: [key: string | null] }>();

const open = ref(false);
const root = ref<HTMLElement>();
const button = ref<HTMLElement>();

async function toggle() {
    open.value = !open.value;
    await nextTick();
    root.value?.querySelector<HTMLElement>('.mise-add__item')?.focus();
}
function close() {
    open.value = false;
    button.value?.focus();
}
function pick(key: string | null) {
    open.value = false;
    emit('pick', key);
}
/** Arrows move between the entries, as in the other lists of the form. */
function move(e: KeyboardEvent, by: 1 | -1) {
    const list = [...(root.value?.querySelectorAll<HTMLElement>('.mise-add__item') ?? [])];
    list[list.indexOf(e.target as HTMLElement) + by]?.focus();
}
const outside = (e: Event) => {
    if (!root.value?.contains(e.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('pointerdown', outside));
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside));
</script>

<template>
    <div
        ref="root"
        class="mise-add"
        @keydown.esc.stop="close"
    >
        <button
            ref="button"
            type="button"
            class="btn btn--secondary"
            :aria-expanded="open"
            @click="toggle"
        >
            + Dodaj ze składników
        </button>
        <ul
            v-if="open"
            class="mise-add__list"
            aria-label="Składniki przepisu"
            @keydown.down.prevent="move($event, 1)"
            @keydown.up.prevent="move($event, -1)"
        >
            <li
                v-for="r in rows"
                :key="r.key"
            >
                <button
                    type="button"
                    class="mise-add__item"
                    @click="pick(r.key)"
                >
                    <span>{{ r.name }}{{ r.group ? ` · ${r.group}` : '' }}</span>
                    <span class="mise-add__qty">{{ r.qty }}</span>
                </button>
            </li>
            <li>
                <button
                    type="button"
                    class="mise-add__item mise-add__item--other"
                    @click="pick(null)"
                >
                    Bez składnika
                </button>
            </li>
        </ul>
    </div>
</template>

<style scoped>
.mise-add {
    position: relative;
}
.mise-add__list {
    position: absolute;
    z-index: 20;
    top: calc(100% + 4px);
    left: 0;
    width: 320px;
    max-height: 300px;
    margin: 0;
    padding: 4px;
    overflow-y: auto;
    list-style: none;
    background: var(--bg-alt);
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-lg);
    box-shadow: 0 6px 18px rgba(10, 10, 15, 0.25);
}
.mise-add__item {
    width: 100%;
    min-height: 36px;
    padding: 6px 10px;
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    background: none;
    border: none;
    border-radius: var(--r-md);
    color: var(--ink);
    font: inherit;
    font-size: 14.5px;
    text-align: left;
    cursor: pointer;
}
.mise-add__item:hover,
.mise-add__item:focus-visible {
    background: var(--accent-soft);
}
.mise-add__item--other {
    color: var(--ink-dim);
}
.mise-add__qty {
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink-muted);
    white-space: nowrap;
}
</style>
