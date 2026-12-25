<script lang="ts" setup>
import type { IKnowledgeVariety } from '@/data/dtos/knowledge/KnowledgeDto';
import { capitalize, keepType } from '@/shared/utils/knowledge';
import { varietyPlace } from '@/shared/utils/knowledgeTree';

// Names from a package ("Bryza") without their own card: they lead to the closest card above, with the variety marked.
defineProps<{ varieties: IKnowledgeVariety[] }>();
</script>

<template>
    <section
        class="kh"
        aria-labelledby="k-hits"
    >
        <h2
            id="k-hits"
            class="kh__head"
        >
            Odmiany
        </h2>
        <ul class="kh__list">
            <li
                v-for="v in varieties"
                :key="v.id"
            >
                <RouterLink
                    :to="{ path: `/wiedza/${v.card.slug}`, query: { odmiana: v.id } }"
                    class="kh__row"
                >
                    <span class="kh__body">
                        <span class="kh__name">{{ keepType(capitalize(v.name)) }}</span>
                        <span class="kh__place">{{ keepType(varietyPlace(v)) }}</span>
                        <span
                            v-if="v.about"
                            class="kh__about"
                        >
                            {{ v.about }}
                        </span>
                    </span>
                    <span
                        class="kh__arrow"
                        aria-hidden="true"
                    >
                        →
                    </span>
                </RouterLink>
            </li>
        </ul>
    </section>
</template>

<style scoped>
.kh {
    max-width: 680px;
    margin-top: 22px;
}
.kh__head {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--rule-strong);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    line-height: 1.6;
    text-transform: uppercase;
}
.kh__list {
    list-style: none;
    margin: 0;
    padding: 0;
}
.kh__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 12px;
    align-items: center;
    padding: 14px 0;
    border-bottom: 1px solid var(--rule);
    color: var(--ink);
    text-decoration: none;
    overflow-wrap: anywhere;
}
.kh__name,
.kh__place,
.kh__about {
    display: block;
}
.kh__name {
    font-size: 19px;
    font-weight: 600;
    transition: color var(--dur-fast);
}
.kh__row:hover .kh__name {
    color: var(--accent);
}
.kh__place,
.kh__about {
    margin-top: 3px;
    font-size: 15px;
    line-height: 1.45;
}
.kh__about {
    color: var(--ink-dim);
}
.kh__arrow {
    font-size: 18px;
    color: var(--ink-muted);
}

@media (max-width: 900px) {
    .kh__name {
        font-size: 18px;
    }
}
</style>
