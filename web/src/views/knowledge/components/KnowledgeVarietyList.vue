<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

import type { IKnowledgeFrom, IKnowledgeNode } from '@/data/dtos/knowledge/KnowledgeDto';
import { capitalize, keepType } from '@/shared/utils/knowledge';
import { recipeSays } from '@/shared/utils/knowledgeTree';

// Varieties by their full name ("Ziemniaki Bryza"), so it's clear what they are; without a description just the name.
// First the one searched for (mark), then what the recipe asks for and its substitutes.
const props = defineProps<{
    nodes: IKnowledgeNode[];
    mark: number | null;
    from: IKnowledgeFrom | null;
}>();

const FIRST = 8;
const all = ref(false);
const rows = computed(() =>
    props.nodes
        .map((node) => ({
            node,
            marked: node.id === props.mark,
            ...recipeSays(props.from, node.id === props.from?.ingredientId, node.id),
        }))
        .sort((a, b) => Number(b.marked) - Number(a.marked) || a.rank - b.rank)
);
const shown = computed(() => (all.value ? rows.value : rows.value.slice(0, FIRST)));

const list = ref<HTMLUListElement>();
// the button disappears, so the focus goes to the first row it revealed
async function showAll() {
    all.value = true;
    await nextTick();
    (list.value?.children[FIRST] as HTMLElement | undefined)?.focus();
}
</script>

<template>
    <ul
        ref="list"
        class="kv"
    >
        <li
            v-for="r in shown"
            :key="r.node.id"
            class="kv__row"
            :class="{ 'kv__row--mark': r.marked, 'kv__row--asked': r.rank === 0 }"
            tabindex="-1"
        >
            <span class="kv__name">
                <RouterLink
                    v-if="r.node.slug"
                    :to="`/wiedza/${r.node.slug}`"
                    class="kv__link"
                >
                    {{ keepType(capitalize(r.node.name)) }}
                </RouterLink>
                <template v-else>{{ keepType(capitalize(r.node.name)) }}</template>
            </span>
            <span
                v-if="r.words"
                class="kv__say"
            >
                {{ ' · ' + r.words }}
            </span>
            <span
                v-if="r.marked"
                class="kv__say"
            >
                {{ ' · tej szukasz' }}
            </span>
            <span
                v-if="r.node.about"
                class="kv__about"
            >
                {{ r.node.about }}
            </span>
        </li>
    </ul>
    <button
        v-if="!all && nodes.length > FIRST"
        type="button"
        class="kc-more"
        @click="showAll"
    >
        Pokaż wszystkie
    </button>
</template>

<style scoped>
.kv {
    list-style: none;
    margin: 0;
    padding: 0;
}
.kv__row {
    padding: 11px 0;
    border-bottom: 1px solid var(--rule);
    overflow-wrap: anywhere;
    outline: none;
}
.kv__row--mark,
.kv__row--asked {
    margin: 8px 0;
    padding: 11px 14px;
    border-bottom: none;
    border-radius: var(--r-lg);
}
.kv__row--mark {
    background: var(--accent-soft);
}
.kv__row--asked {
    border: 2px solid var(--accent);
    border-radius: var(--r-xl);
}
.kv__name {
    font-size: 16px;
    font-weight: 600;
}
.kv__link {
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 4px;
}
.kv__link:hover {
    color: var(--accent);
}
.kv__say {
    font-size: 13px;
    color: var(--ink-dim);
}
.kv__about {
    display: block;
    margin-top: 2px;
    font-size: 15px;
    line-height: 1.45;
    color: var(--ink-dim);
}
</style>
