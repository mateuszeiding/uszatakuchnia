<script lang="ts" setup>
import { useRouter } from 'vue-router';

import KnowledgeTile from './KnowledgeTile.vue';

import { plural } from '@/shared/utils/challenges';
import { capitalize, type IKnowledgeSection } from '@/shared/utils/knowledge';

// One topic of the list: heading with the count, shortcuts to groups (only without a search), groups with tiles.
const props = defineProps<{ section: IKnowledgeSection; query: string }>();

const router = useRouter();
const groupName = (g: IKnowledgeSection['groups'][number]) =>
    g.group ? capitalize(g.group.name) : 'Pozostałe';
// a topic without groups (e.g. techniques) needs no heading over its only list
const named = () => props.section.groups.some((g) => g.group);

// The router doesn't scroll within one page (filters live in the query), so the anchor scrolls here.
function jump(id: string) {
    void router.push({ hash: `#${id}` });
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
}
</script>

<template>
    <section class="kt">
        <div class="kt__head">
            <h2 class="kt__title">{{ section.topic.name }}</h2>
            <span class="kt__count">
                <template v-if="query">
                    {{ section.count }}
                    {{ plural(section.count, 'wynik', 'wyniki', 'wyników') }} dla „{{ query }}”
                </template>
                <template v-else>
                    {{ section.count }} {{ plural(section.count, 'karta', 'karty', 'kart') }}
                </template>
            </span>
        </div>
        <nav
            v-if="!query && named()"
            class="kt__pills"
            :aria-label="`Grupy: ${section.topic.name}`"
        >
            <a
                v-for="g in section.groups"
                :key="g.id"
                class="kt__pill"
                :href="`#${g.id}`"
                @click.prevent="jump(g.id)"
            >
                {{ groupName(g) }}
                <span class="kt__pill-count">{{ g.cards.length }}</span>
            </a>
        </nav>
        <section
            v-for="g in section.groups"
            :id="g.id"
            :key="g.id"
            class="kt__group"
        >
            <h3
                v-if="named()"
                class="kt__group-name"
            >
                {{ groupName(g) }}
            </h3>
            <ul class="kt__grid">
                <li
                    v-for="c in g.cards"
                    :key="c.card.id"
                >
                    <KnowledgeTile
                        :card="c.card"
                        :alias="c.alias"
                    />
                </li>
            </ul>
        </section>
    </section>
</template>

<style scoped>
.kt {
    margin-top: 28px;
}
.kt + .kt {
    margin-top: 48px;
}
.kt__head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--rule-strong);
}
.kt__title {
    font-size: 26px;
    font-weight: 500;
    letter-spacing: -0.6px;
}
.kt__count {
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink-muted);
    overflow-wrap: anywhere;
}
.kt__pills {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
}
.kt__pill {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 34px;
    padding: 0 12px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-pill);
    color: var(--ink-dim);
    font-size: 14px;
    font-weight: 500;
    text-decoration: none;
}
.kt__pill:hover {
    border-color: var(--ink);
}
.kt__pill:focus-visible {
    border-radius: var(--r-pill);
}
.kt__pill-count {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
}
.kt__group {
    margin-top: 28px;
    /* under the sticky top bar */
    scroll-margin-top: 76px;
}
.kt__group-name {
    margin: 0 0 10px;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    line-height: 1.6;
    text-transform: uppercase;
}
.kt__grid {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 16px;
}

@media (max-width: 900px) {
    .kt {
        margin-top: 22px;
    }
    .kt__title {
        font-size: 22px;
    }
    /* one line scrolled sideways, up to the screen edges; vertical padding keeps the focus ring visible */
    .kt__pills {
        flex-wrap: nowrap;
        margin: 8px -16px 0;
        padding: 4px 16px;
        overflow-x: auto;
        scrollbar-width: none;
    }
    .kt__pills::-webkit-scrollbar {
        display: none;
    }
    .kt__pill {
        min-height: 40px;
    }
    .kt__group {
        margin-top: 22px;
    }
    .kt__grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
    }
}
</style>
