<script lang="ts" setup>
import { computed } from 'vue';
import { RouterLink } from 'vue-router';

import type { IIdea } from '@/data/api/ideas/fetch';
import { firstLine, ideaDate } from '@/shared/utils/ideas';

// busy: its status request is still on the way (the tap is ignored, the list waits for the answer)
const props = defineProps<{ idea: IIdea; busy?: boolean }>();
const emit = defineEmits<{ toggle: [] }>();

const done = computed(() => props.idea.status === 'done');
const line = computed(() => firstLine(props.idea.notes));
</script>

<template>
    <li
        class="irow"
        :class="{ 'is-done': done }"
    >
        <button
            type="button"
            role="checkbox"
            class="irow__check"
            :aria-checked="done"
            :aria-disabled="busy || undefined"
            :aria-label="`Zrobione: ${idea.title}`"
            @click="emit('toggle')"
        >
            <span
                class="irow__circle"
                aria-hidden="true"
            >
                <svg
                    v-if="done"
                    width="11"
                    height="11"
                    viewBox="0 0 10 10"
                    fill="none"
                >
                    <path
                        d="M2 5.2L4.2 7.4L8 3.4"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                    />
                </svg>
            </span>
        </button>
        <RouterLink
            :to="`/admin/ideas/${idea.id}`"
            class="irow__link"
        >
            <span class="irow__title">{{ idea.title }}</span>
            <span class="irow__meta">
                <span
                    v-if="idea.recipe"
                    class="irow__recipe"
                >
                    → {{ idea.recipe.name }}
                </span>
                <span class="irow__notes">{{ line }}</span>
                <span class="irow__date">{{ ideaDate(idea.createdAt) }}</span>
            </span>
        </RouterLink>
    </li>
</template>

<style scoped>
.irow {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    align-items: start;
    border-bottom: 1px solid var(--rule);
}
.irow__check {
    width: 44px;
    height: 48px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: none;
    border: none;
    cursor: pointer;
}
.irow__circle {
    width: 20px;
    height: 20px;
    border-radius: var(--r-pill);
    border: 1.5px solid var(--rule-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--on-accent);
    transition: border-color var(--dur-fast);
}
.irow__check:hover .irow__circle {
    border-color: var(--accent);
}
.is-done .irow__circle {
    background: var(--accent-fill);
    border-color: var(--accent-fill);
}
.irow__link {
    display: block;
    min-width: 0;
    padding: 12px 12px 12px 0;
    color: var(--ink);
    text-decoration: none;
}
.irow__title {
    display: block;
    font-size: 15px;
    font-weight: 500;
    line-height: 1.35;
}
.irow__link:hover .irow__title {
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 3px;
}
.is-done .irow__link {
    color: var(--ink-muted);
}
.is-done .irow__title {
    text-decoration: line-through;
}
.irow__meta {
    display: flex;
    gap: 8px;
    margin-top: 3px;
    font-size: 13px;
    color: var(--ink-muted);
    white-space: nowrap;
    overflow: hidden;
}
.irow__recipe {
    flex-shrink: 0;
    max-width: 60%;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--accent);
    font-weight: 600;
}
.irow__notes {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
}
.irow__date {
    margin-left: auto;
    flex-shrink: 0;
    font-family: var(--font-mono);
    font-size: 12px;
}
@media (max-width: 900px) {
    .irow__check {
        height: 56px;
    }
    .irow__link {
        padding: 14px 12px 14px 0;
    }
    .irow__title {
        font-size: 17px;
    }
}
</style>
