<script lang="ts" setup>
import { nextTick, ref } from 'vue';

import type { IMiseTile } from '@/shared/utils/mise';

// The reminder above a step: only what could wait or couldn't be done ahead, and isn't ticked yet. A ticked item
// disappears (and the note with the last one), so the focus moves on instead of getting lost.
const props = defineProps<{ step: number; items: IMiseTile[] }>();
const emit = defineEmits<{ toggle: [key: string]; empty: [] }>();

const root = ref<HTMLElement>();
const nameOf = (m: IMiseTile) => m.name || m.parts.map((p) => p.name).join(', ');

async function tick(m: IMiseTile, i: number) {
    emit('toggle', m.key);
    if (props.items.length === 1) emit('empty');
    await nextTick();
    const rest = root.value?.querySelectorAll<HTMLElement>('button');
    if (rest?.length) rest[Math.min(i, rest.length - 1)]!.focus({ preventScroll: true });
}
</script>

<template>
    <div
        ref="root"
        class="mise-note"
        role="group"
        :aria-label="`Przygotuj przed krokiem ${step}`"
    >
        <p
            class="mise-note__title"
            aria-hidden="true"
        >
            Przygotuj przed krokiem {{ step }}
        </p>
        <div class="mise-note__items">
            <button
                v-for="(m, i) in items"
                :key="m.key"
                type="button"
                role="checkbox"
                aria-checked="false"
                class="mise-note__item"
                @click="tick(m, i)"
            >
                <span
                    class="mise-note__box"
                    aria-hidden="true"
                />
                <span>
                    <template v-if="!m.wide && m.parts[0]?.qty">
                        <b class="mise-note__qty">{{ m.parts[0].qty }}</b>
                        {{ ' ' }}
                    </template>
                    <span>{{ nameOf(m) }}</span>
                </span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.mise-note__title {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-muted);
}
.mise-note__items {
    display: flex;
    flex-wrap: wrap;
    column-gap: 18px;
}
.mise-note__item {
    min-height: 36px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0;
    background: none;
    border: none;
    color: var(--ink);
    font: inherit;
    font-size: 15px;
    text-align: left;
    cursor: pointer;
}
.mise-note__box {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border: 1.5px solid var(--ink-faint);
    border-radius: var(--r-sm);
}
.mise-note__qty {
    font-family: var(--font-mono);
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
}
</style>
