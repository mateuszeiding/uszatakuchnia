<script lang="ts" setup>
import type { IRecipeSource } from '@/data/dtos/recipe/RecipeDto';

// Hero: one line under the tagline, before the meta line. Leads to the "Na podstawie" list under the steps.
defineProps<{ sources: IRecipeSource[] }>();

function toList(e: MouseEvent) {
    const el = document.getElementById('na-podstawie');
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
}
</script>

<template>
    <p
        v-if="sources.length"
        class="src-mention"
    >
        <a
            href="#na-podstawie"
            class="src-mention__link"
            @click="toList"
        >
            <template v-if="sources.length === 1">
                <span class="src-mention__lead">Na podstawie:</span>
                <span class="src-mention__name">{{ sources[0]!.name }}</span>
            </template>
            <span v-else>Na podstawie {{ sources.length }} źródeł</span>
            <span
                class="src-mention__arrow"
                aria-hidden="true"
            >
                ↓
            </span>
        </a>
    </p>
</template>

<style scoped>
.src-mention {
    display: flex;
    min-width: 0;
    margin: 12px 0 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-muted);
}
.src-mention__link {
    display: inline-flex;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
    color: var(--ink-muted);
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 3px;
}
.src-mention__lead,
.src-mention__arrow {
    flex-shrink: 0;
}
.src-mention__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ink-dim);
    font-weight: 500;
}
@media (hover: hover) {
    .src-mention__link:hover {
        color: var(--ink);
    }
}

@media (max-width: 900px) {
    .src-mention {
        margin-top: 10px;
    }
}
</style>
