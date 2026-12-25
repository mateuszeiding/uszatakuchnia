<script lang="ts" setup>
import { computed, ref, useId } from 'vue';

import KnowledgeVarietyList from './KnowledgeVarietyList.vue';

import type {
    IKnowledgeFrom,
    IKnowledgeNode,
    IKnowledgeTree,
} from '@/data/dtos/knowledge/KnowledgeDto';
import { capitalize, keepType } from '@/shared/utils/knowledge';
import {
    comparedFacts,
    holds,
    recipeSays,
    shortName,
    sortKinds,
    usedFor,
    varietyNames,
} from '@/shared/utils/knowledgeTree';

// Kinds (sub-ingredients with something below them) to compare, with their varieties; without kinds just the varieties.
// The compared facts come from the kinds' own cards, so nothing is written twice. Opened from a recipe, the kind it
// asks for is first and framed, its substitutes follow.
const props = defineProps<{
    tree: IKnowledgeTree;
    /** The variety the reader searched for. */
    mark: number | null;
    from: IKnowledgeFrom | null;
}>();

const NAMES = 6;
const uid = useId();

const kinds = computed(() => sortKinds(props.tree.children.filter((n) => n.children.length)));
const loose = computed(() => sortKinds(props.tree.children.filter((n) => !n.children.length)));
const compared = computed(() => comparedFacts(kinds.value));
const hasFilter = computed(() => kinds.value.length >= 2);

/** The kind whose varieties are open; the searched variety opens its own. */
const picked = ref<number | null>(kinds.value.find((k) => holds(k, props.mark))?.id ?? null);
const pickedKind = computed(() => kinds.value.find((k) => k.id === picked.value) ?? null);

const shown = computed(() =>
    kinds.value
        .filter((k) => !hasFilter.value || !pickedKind.value || k === pickedKind.value)
        .map((kind) => {
            const asked = holds(kind, props.from?.ingredientId ?? null);
            // the variety the recipe asks for stands first among its kind's
            const varieties = sortKinds(kind.children).sort(
                (a, b) =>
                    Number(b.id === props.from?.ingredientId) -
                    Number(a.id === props.from?.ingredientId)
            );
            return {
                kind,
                asked,
                ...recipeSays(props.from, asked, kind.id),
                facts: compared.value.flatMap((n) => kind.facts.find((f) => f.name === n) ?? []),
                names: varietyNames(varieties, props.tree.root, asked ? Infinity : NAMES),
            };
        })
        .sort((a, b) => a.rank - b.rank)
);

const short = (n: IKnowledgeNode) => keepType(shortName(n.name, props.tree.root));
const option = (n: IKnowledgeNode) => [short(n), usedFor(n)].filter(Boolean).join(': ');
</script>

<template>
    <section :aria-labelledby="`${uid}-h`">
        <h2
            :id="`${uid}-h`"
            class="kc-label"
        >
            {{ kinds.length ? 'Rodzaje i odmiany' : 'Odmiany' }}
        </h2>
        <div
            v-if="hasFilter"
            class="ktree__filter"
        >
            <label :for="`${uid}-f`">Pokaż</label>
            <select
                :id="`${uid}-f`"
                v-model="picked"
                class="select ktree__select"
            >
                <option :value="null">wszystkie rodzaje</option>
                <option
                    v-for="k in kinds"
                    :key="k.id"
                    :value="k.id"
                >
                    {{ option(k) }}
                </option>
            </select>
        </div>
        <ul
            v-if="shown.length"
            class="ktree"
        >
            <li
                v-for="k in shown"
                :key="k.kind.id"
                class="ktree__kind"
                :class="{ 'is-asked': k.asked, 'is-open': k.kind === pickedKind }"
            >
                <h3 class="ktree__name">
                    <RouterLink
                        v-if="k.kind.slug"
                        :to="`/wiedza/${k.kind.slug}`"
                        class="ktree__link"
                    >
                        {{ capitalize(short(k.kind)) }}
                    </RouterLink>
                    <template v-else>{{ capitalize(short(k.kind)) }}</template>
                    <span
                        v-if="k.words"
                        class="ktree__say"
                    >
                        {{ ' · ' + k.words }}
                    </span>
                    <span
                        v-if="k.kind.id === mark"
                        class="ktree__say"
                    >
                        {{ ' · tego szukasz' }}
                    </span>
                </h3>
                <dl
                    v-if="k.facts.length"
                    class="ktree__facts"
                    :class="`ktree__facts--${k.facts.length}`"
                >
                    <template
                        v-for="f in k.facts"
                        :key="f.name"
                    >
                        <dt>{{ f.name }}</dt>
                        <dd>{{ f.value }}</dd>
                    </template>
                </dl>
                <p
                    v-else-if="k.kind.about"
                    class="ktree__about"
                >
                    {{ k.kind.about }}
                </p>
                <p
                    v-if="k.kind !== pickedKind"
                    class="ktree__names"
                >
                    <span class="ktree__muted">odmiany:</span>
                    {{ k.names }}
                </p>
            </li>
        </ul>
        <template v-if="pickedKind">
            <h3 class="ktree__sub">Odmiany</h3>
            <KnowledgeVarietyList
                :key="pickedKind.id"
                :nodes="sortKinds(pickedKind.children)"
                :mark="mark"
                :from="from"
            />
        </template>
        <KnowledgeVarietyList
            v-if="loose.length && !(hasFilter && pickedKind)"
            :nodes="loose"
            :mark="mark"
            :from="from"
        />
    </section>
</template>

<style scoped>
.ktree {
    list-style: none;
    margin: 0;
    padding: 0;
}
.ktree__filter {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 0 2px;
    font-size: 14px;
    color: var(--ink-muted);
}
.ktree__select {
    flex: 1 1 auto;
    min-width: 0;
    max-width: 460px;
    min-height: 38px;
    font-size: 14px;
    text-overflow: ellipsis;
}
.ktree__kind {
    padding: 14px 0;
    border-bottom: 1px solid var(--rule);
    overflow-wrap: anywhere;
}
.ktree__kind.is-open {
    border-bottom: none;
}
.ktree__kind.is-asked {
    margin: 14px 0 4px;
    padding: 12px 14px 14px;
    border: 2px solid var(--accent);
    border-radius: var(--r-xl);
}
.ktree__name {
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -0.3px;
    line-height: 1.35;
}
.ktree__link {
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 4px;
}
.ktree__link:hover {
    color: var(--accent);
}
.ktree__say {
    font-size: 14px;
    font-weight: 400;
    letter-spacing: 0;
    color: var(--ink-muted);
}
.is-asked .ktree__say {
    font-weight: 600;
    color: var(--ink);
}
.ktree__facts {
    display: grid;
    gap: 3px 12px;
    margin: 5px 0 0;
    font-size: 15px;
    line-height: 1.45;
}
.ktree__facts--1 {
    grid-template-columns: max-content minmax(0, 1fr);
}
.ktree__facts--2 {
    grid-template-columns: repeat(2, max-content minmax(0, 1fr));
}
.ktree__facts--3 {
    grid-template-columns: repeat(3, max-content minmax(0, 1fr));
}
.ktree__facts dt,
.ktree__muted {
    color: var(--ink-muted);
}
.ktree__facts dd {
    margin: 0;
}
.ktree__about,
.ktree__names {
    margin-top: 5px;
    font-size: 15px;
    line-height: 1.45;
}
.ktree__about {
    color: var(--ink-dim);
}
.ktree__sub {
    margin-top: 6px;
    font-size: 15px;
    font-weight: 600;
}

@media (max-width: 900px) {
    .ktree__select {
        min-height: 44px;
        font-size: 16px;
    }
    .ktree__facts {
        grid-template-columns: 112px minmax(0, 1fr);
    }
}
</style>
