<script lang="ts" setup>
import { API } from '@/data/api/API';
import type { IKnowledgeListItem } from '@/data/dtos/knowledge/KnowledgeDto';

// A card on the list. Without an image the summary takes its place, so the grid looks finished either way.
// small: a tile under "Podobne", without the summary; with no image just the name, unless its neighbours have images
// (media).
defineProps<{
    card: IKnowledgeListItem;
    /** The other name the search hit, highlighted. */
    alias?: string | null;
    small?: boolean;
    media?: boolean;
}>();
</script>

<template>
    <RouterLink
        :to="`/wiedza/${card.slug}`"
        class="tile"
        :class="{ 'tile--small': small }"
    >
        <span
            v-if="card.image"
            class="tile__media"
        >
            <img
                class="tile__img"
                :src="API.resolveUrl(card.image.url)!"
                :alt="card.image.alt"
                loading="lazy"
                decoding="async"
            />
        </span>
        <span
            v-else-if="!small || media"
            class="tile__media tile__media--text"
        >
            <span class="tile__lead">{{ card.summary }}</span>
        </span>
        <span class="tile__body">
            <span class="tile__name">{{ card.name }}</span>
            <span
                v-if="card.aliases.length"
                class="tile__aka"
            >
                też:
                <template
                    v-for="(a, i) in card.aliases"
                    :key="a"
                >
                    <mark
                        v-if="a === alias"
                        class="tile__hit"
                        v-text="a"
                    />
                    <template v-else>{{ a }}</template>
                    <template v-if="i < card.aliases.length - 1">{{ ', ' }}</template>
                </template>
            </span>
            <span
                v-if="card.image && !small"
                class="tile__summary"
            >
                {{ card.summary }}
            </span>
        </span>
    </RouterLink>
</template>

<style scoped>
.tile {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-xl);
    overflow: hidden;
    color: inherit;
    text-decoration: none;
    transition: border-color var(--dur-fast);
}
.tile__media {
    display: flex;
    align-items: center;
    justify-content: center;
    aspect-ratio: 2 / 1;
    background: var(--bg);
    border-bottom: 1px solid var(--rule);
    overflow: hidden;
}
.tile__media--text {
    padding: 0 12px;
}
.tile__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.tile__lead,
.tile__summary {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    overflow: hidden;
    font-size: 13px;
    line-height: 1.4;
}
.tile__lead {
    width: 100%;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    color: var(--ink-muted);
}
.tile__summary {
    -webkit-line-clamp: 2;
    line-clamp: 2;
    margin-top: 3px;
    color: var(--ink-dim);
}
.tile__body {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 12px 14px 14px;
}
.tile__name {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    overflow-wrap: anywhere;
    transition: color var(--dur-fast);
}
.tile__aka {
    font-size: 12.5px;
    line-height: 1.35;
    color: var(--ink-muted);
    overflow-wrap: anywhere;
}
.tile__hit {
    padding: 0 2px;
    border-radius: 3px;
    background: var(--accent-soft);
    color: var(--ink);
}
.tile--small .tile__body {
    padding: 10px 12px 12px;
}
.tile:focus-visible {
    border-radius: var(--r-xl);
}
@media (hover: hover) {
    .tile:hover {
        border-color: var(--rule-strong);
    }
    .tile:hover .tile__name {
        color: var(--accent);
    }
}

@media (max-width: 900px) {
    .tile__body {
        padding: 10px 12px 12px;
    }
    .tile__summary {
        display: none;
    }
}
</style>
