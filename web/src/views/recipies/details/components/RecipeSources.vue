<script lang="ts" setup>
import { computed } from 'vue';

import SourceKindIcon from '@/components/SourceKindIcon.vue';
import type { IRecipeSource } from '@/data/dtos/recipe/RecipeDto';
import { inspirationTitle, sourceGroups, sourceView } from '@/shared/utils/sources';

// Sources under the steps: "Na podstawie", then "Inspiracja/Inspiracje", each group with its own heading and in
// the author's order; an empty group isn't shown. A row with a link is a link as a whole (new tab); hover and
// focus colour the name only, nothing moves. The kind icon and the domain come from the URL. A row whose
// address isn't http(s) is shown without a link (sourceView).
const props = defineProps<{ sources: IRecipeSource[] }>();

const groups = computed(() => {
    const rows = props.sources.map((s, i) => ({ key: i, ...sourceView(s) }));
    const { basedOn, inspiration } = sourceGroups(rows);
    return [
        { id: 'zrodla-na-podstawie', title: 'Na podstawie', rows: basedOn },
        { id: 'zrodla-inspiracje', title: inspirationTitle(inspiration.length), rows: inspiration },
    ].filter((g) => g.rows.length);
});
</script>

<template>
    <section
        v-if="sources.length"
        id="zrodla"
        class="srcs"
        tabindex="-1"
        aria-label="Źródła"
    >
        <!-- the list was #na-podstawie until 12.12; old links still land here -->
        <span
            id="na-podstawie"
            class="srcs__old-anchor"
            aria-hidden="true"
        />
        <div
            v-for="g in groups"
            :key="g.id"
            class="srcs__group"
            role="group"
            :aria-labelledby="g.id"
        >
            <h2
                :id="g.id"
                class="srcs__title"
            >
                {{ g.title }}
            </h2>
            <ul class="srcs__list">
                <li
                    v-for="s in g.rows"
                    :key="s.key"
                >
                    <component
                        :is="s.url ? 'a' : 'div'"
                        class="srcs__row"
                        :class="{ 'srcs__row--link': s.url }"
                        v-bind="s.url ? { href: s.url, target: '_blank', rel: 'noopener' } : {}"
                    >
                        <span
                            class="srcs__icon"
                            :class="{ 'srcs__icon--link': s.url }"
                            aria-hidden="true"
                        >
                            <SourceKindIcon :kind="s.kind" />
                        </span>
                        <span class="srcs__body">
                            <span class="srcs__name">{{ s.name }}</span>
                            <span
                                v-if="s.note"
                                class="srcs__note"
                            >
                                {{ s.note }}
                            </span>
                            <span
                                v-if="s.url"
                                class="srcs__where"
                            >
                                <span class="srcs__domain">{{ s.domain }}</span>
                                <span
                                    v-if="s.start"
                                    class="srcs__start"
                                >
                                    · od {{ s.start }}
                                </span>
                                <svg
                                    class="srcs__ext"
                                    width="12"
                                    height="12"
                                    viewBox="0 0 12 12"
                                    fill="none"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M5 2H2.5A.5.5 0 002 2.5v7a.5.5 0 00.5.5h7a.5.5 0 00.5-.5V7M7 2h3v3M10 2L5.5 6.5"
                                        stroke="currentColor"
                                        stroke-width="1.3"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                            </span>
                            <span class="sr-only">{{ s.srText }}</span>
                        </span>
                    </component>
                </li>
            </ul>
        </div>
    </section>
</template>

<style scoped>
.srcs {
    scroll-margin-top: 100px;
}
.srcs:focus {
    outline: none;
}
.srcs__old-anchor {
    scroll-margin-top: 100px;
    display: block;
}
.srcs__group + .srcs__group {
    margin-top: 24px;
}
.srcs__title {
    margin: 0;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule-strong);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink);
}
.srcs__list {
    list-style: none;
    margin: 0;
    padding: 0;
}
.srcs__row {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    min-height: 48px;
    padding: 12px 0;
    border-bottom: 1px solid var(--rule);
    color: inherit;
    text-decoration: none;
}
.srcs__row--link:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
    border-radius: var(--r-md);
}
.srcs__icon {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border-radius: var(--r-lg);
    border: 1px solid var(--rule);
    background: var(--bg);
    color: var(--ink-muted);
}
.srcs__icon--link {
    color: var(--accent);
}
.srcs__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding-top: 5px;
}
.srcs__name {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--ink);
    overflow-wrap: anywhere;
    transition: color 120ms;
}
.srcs__row--link:focus-visible .srcs__name {
    color: var(--accent);
}
@media (hover: hover) {
    .srcs__row--link:hover .srcs__name {
        color: var(--accent);
    }
}
.srcs__note {
    font-size: 13px;
    line-height: 1.4;
    color: var(--ink-dim);
}
.srcs__where {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
}
.srcs__domain {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.srcs__start,
.srcs__ext {
    flex-shrink: 0;
}

@media (max-width: 900px) {
    .srcs__row {
        min-height: 56px;
        padding: 14px 0;
    }
}
</style>
