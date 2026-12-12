<script lang="ts" setup>
import { computed } from 'vue';

import type { IRecipeSource } from '@/data/dtos/recipe/RecipeDto';
import { sourceMention } from '@/shared/utils/sources';

// Hero: a "label + value" row like "Alergeny", under the tagline, before the meta line. Based-on sources take
// precedence ("NA PODSTAWIE  Kenji… · + 2 inspiracje ↓"); the value leads to the sources under the steps.
// The name truncates, the inspiration count never does. Hover colours the name only, nothing moves.
const props = defineProps<{ sources: IRecipeSource[] }>();

const m = computed(() => sourceMention(props.sources));

function toList(e: MouseEvent) {
    const el = document.getElementById('zrodla');
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
}
</script>

<template>
    <div
        v-if="m"
        class="src-mention"
    >
        <span class="src-mention__label">{{ m.label }}</span>
        <a
            href="#zrodla"
            class="src-mention__link"
            @click="toList"
        >
            <span
                class="src-mention__main"
                :class="{ 'is-strong': m.strong }"
            >
                {{ m.main }}
            </span>
            <span
                v-if="m.extra"
                class="src-mention__extra"
            >
                · {{ m.extra }}
            </span>
            <span
                class="src-mention__arrow"
                aria-hidden="true"
            >
                ↓
            </span>
        </a>
    </div>
</template>

<style scoped>
.src-mention {
    display: flex;
    align-items: baseline;
    gap: 14px;
    min-width: 0;
    margin-top: 18px;
}
.src-mention__label {
    flex-shrink: 0;
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.src-mention__link {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
    font-size: 15px;
    line-height: 1.5;
    text-decoration: none;
    border-radius: var(--r-sm);
}
.src-mention__link:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
.src-mention__main {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    color: var(--ink-dim);
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 3px;
    transition:
        color 120ms,
        text-decoration-color 120ms;
}
.src-mention__main.is-strong {
    font-weight: 600;
    color: var(--ink);
}
.src-mention__extra,
.src-mention__arrow {
    flex-shrink: 0;
    white-space: nowrap;
    color: var(--ink-muted);
}
.src-mention__extra {
    font-weight: 500;
}
@media (hover: hover) {
    .src-mention__link:hover .src-mention__main {
        color: var(--accent);
        text-decoration-color: var(--accent);
    }
}

@media (max-width: 900px) {
    .src-mention {
        gap: 10px;
        margin-top: 14px;
    }
}
</style>
