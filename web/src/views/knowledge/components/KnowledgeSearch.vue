<script lang="ts" setup>
import { ref } from 'vue';

import UIcon from '@/components/UIcon.vue';

defineProps<{ placeholder: string }>();
const query = defineModel<string>({ required: true });

const input = ref<HTMLInputElement>();
function clear() {
    query.value = '';
    input.value?.focus();
}
</script>

<template>
    <div class="ks">
        <label
            class="sr-only"
            for="knowledge-search"
        >
            Szukaj w wiedzy
        </label>
        <svg
            class="ks__icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            aria-hidden="true"
        >
            <circle
                cx="7"
                cy="7"
                r="4.6"
                stroke="currentColor"
                stroke-width="1.5"
            />
            <path
                d="M10.5 10.5L14 14"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
            />
        </svg>
        <input
            id="knowledge-search"
            ref="input"
            v-model="query"
            class="ks__input"
            :class="{ 'is-on': query }"
            type="search"
            autocomplete="off"
            :placeholder="placeholder"
        />
        <button
            v-if="query"
            type="button"
            class="ks__clear"
            aria-label="Wyczyść"
            @click="clear"
        >
            <UIcon name="x" />
        </button>
    </div>
</template>

<style scoped>
.ks {
    position: relative;
    max-width: 560px;
}
.ks__icon {
    position: absolute;
    left: 14px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--ink-muted);
    pointer-events: none;
}
.ks__input {
    display: block;
    width: 100%;
    height: 44px;
    padding: 0 44px 0 40px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-lg);
    outline: none;
    background: var(--bg-alt);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 16px;
    appearance: none;
}
.ks__input::placeholder {
    color: var(--ink-faint);
}
.ks__input::-webkit-search-cancel-button {
    display: none;
}
.ks__input:focus,
.ks__input.is-on {
    border-color: var(--accent);
    box-shadow: var(--focus-ring);
}
.ks__clear {
    position: absolute;
    right: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 44px;
    height: 44px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: none;
    color: var(--ink-muted);
    cursor: pointer;
}
.ks__clear:hover {
    color: var(--ink);
}

@media (max-width: 900px) {
    .ks__input {
        height: 48px;
    }
}
</style>
