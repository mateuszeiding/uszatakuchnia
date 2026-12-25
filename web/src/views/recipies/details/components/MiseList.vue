<script lang="ts" setup>
import StepText from '@/components/StepText.vue';
import type { IMiseItem } from '@/shared/utils/mise';
import type { IRefContext } from '@/shared/utils/stepRefs';

// Preparations to tick off; the whole row is the checkbox. The list above the steps, the note before a step and
// cooking mode show the same items with the same state. A ticked row stays in place.
withDefaults(
    defineProps<{
        items: IMiseItem[];
        refs: IRefContext;
        /** Keys of ticked items. */
        done: string[];
        label: string;
        /** Cooking mode: 19 px text, 28 px box. */
        large?: boolean;
    }>(),
    { large: false }
);
const emit = defineEmits<{ toggle: [key: string] }>();
</script>

<template>
    <ul
        class="mise-list"
        :class="{ 'mise-list--large': large }"
        :aria-label="label"
    >
        <li
            v-for="m in items"
            :key="m.key"
            class="mise-list__item"
        >
            <button
                type="button"
                role="checkbox"
                class="mise-row"
                :class="{ 'is-done': done.includes(m.key) }"
                :aria-checked="done.includes(m.key)"
                @click="emit('toggle', m.key)"
            >
                <span
                    class="mise-row__box"
                    aria-hidden="true"
                >
                    <svg
                        v-if="done.includes(m.key)"
                        class="mise-row__tick"
                        viewBox="0 0 22 22"
                        fill="none"
                    >
                        <path
                            d="M5 11.5L9.5 16L17 7"
                            stroke="currentColor"
                            stroke-width="2.6"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                </span>
                <span class="mise-row__text">
                    <StepText
                        :text="m.text"
                        :ctx="refs"
                    />
                </span>
            </button>
        </li>
    </ul>
</template>

<style scoped>
.mise-list {
    --box: 20px;
    list-style: none;
    margin: 0;
    padding: 0;
}
.mise-list--large {
    --box: 28px;
}
.mise-list__item + .mise-list__item {
    border-top: 1px solid var(--rule);
}
.mise-row {
    width: 100%;
    min-height: 44px;
    display: grid;
    grid-template-columns: var(--box) minmax(0, 1fr);
    gap: 12px;
    align-items: start;
    padding: 10px 0;
    background: none;
    border: none;
    color: var(--ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
}
.mise-row.is-done {
    color: var(--ink-muted);
}
.mise-row__box {
    width: var(--box);
    height: var(--box);
    margin-top: 2px;
    border: 1.5px solid var(--ink-faint);
    border-radius: 5px;
    background: var(--bg-alt);
    color: var(--on-accent);
    display: inline-flex;
    align-items: center;
    justify-content: center;
}
.mise-row.is-done .mise-row__box {
    background: var(--accent-fill);
    border-color: var(--accent-fill);
}
.mise-row__tick {
    width: 15px;
    height: 15px;
}
.mise-row__text {
    font-size: 16px;
    line-height: 1.5;
    text-wrap: pretty;
    overflow-wrap: anywhere;
}
.mise-list--large .mise-row {
    gap: 14px;
}
.mise-list--large .mise-row__box {
    margin-top: 0;
    border-radius: 7px;
}
.mise-list--large .mise-row__tick {
    width: 20px;
    height: 20px;
}
.mise-list--large .mise-row__text {
    font-size: 19px;
    line-height: 1.45;
    font-weight: 500;
}
</style>
