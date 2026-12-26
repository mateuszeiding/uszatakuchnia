<script lang="ts" setup>
import { computed } from 'vue';

import AllergyNotice from '@/components/AllergyNotice.vue';
import SwapIcon from '@/components/SwapIcon.vue';
import { addedAllergens, type IDishItem, swapNote } from '@/shared/traits/dish';
import {
    allergenLabel,
    allergenNames,
    dishAllergens,
    groupByCodes,
    isClean,
} from '@/shared/traits/rules';

// Hero: the only framed block, right under the meta line. Three rows told apart by words and place, not by color:
// contains, may contain, not known. "skąd ↓" leads to the list with sources at the bottom of the ingredients panel.
const props = defineProps<{
    /** The chosen variant. */
    items: IDishItem[];
    /** The recipe as written. */
    base: IDishItem[];
    subsCount: number;
}>();
const emit = defineEmits<{ restore: [] }>();

const MANY = 3;
const now = computed(() => dishAllergens(props.items));
const clean = computed(() => isClean(props.items));
const before = computed(() => dishAllergens(props.base));

const added = computed(() => addedAllergens(before.value, now.value));
const isNew = (code: string) => added.value.includes(code);
const required = computed(() => now.value.contains.filter((x) => !x.optional));
const optional = computed(() => now.value.contains.filter((x) => x.optional));
const gone = computed(() =>
    before.value.contains.filter((x) => !now.value.contains.some((y) => y.code === x.code))
);
const hasSources = computed(
    () => now.value.contains.length + now.value.may.length + now.value.unknown.length > 0
);
const swaps = computed(() =>
    gone.value.length || added.value.length ? props.items.filter((i) => i.was).map(swapNote) : []
);
const may = computed(() =>
    groupByCodes(now.value.may).map((g) => ({
        codes: allergenNames(g.codes!),
        names: g.names.join(', '),
        swapped: g.names.some((n) => !before.value.may.some((m) => m.name === n)),
    }))
);

function toSources(e: MouseEvent) {
    const el = document.getElementById('alergeny');
    if (!el) return;
    e.preventDefault();
    // also scrolls the ingredients panel's own list on desktop
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
}
</script>

<template>
    <section
        class="alg"
        aria-labelledby="h-alg"
    >
        <div class="alg__head">
            <h2
                id="h-alg"
                class="alg__title"
            >
                Alergeny
            </h2>
            <a
                v-if="hasSources"
                href="#alergeny"
                class="alg__from"
                @click="toSources"
            >
                skąd ↓
            </a>
        </div>
        <p
            v-if="clean"
            class="alg__none"
        >
            W składnikach nie znaleźliśmy żadnego z 14 głównych alergenów.
        </p>
        <dl
            v-if="hasSources || gone.length"
            class="alg__rows"
        >
            <div
                v-if="now.contains.length || gone.length"
                class="alg__row"
            >
                <dt>Zawiera</dt>
                <dd>
                    <ul
                        v-if="required.length || gone.length"
                        class="alg__sure"
                    >
                        <li
                            v-for="a in required"
                            :key="a.code"
                            :class="{ 'is-new': isNew(a.code) }"
                        >
                            <SwapIcon
                                v-if="isNew(a.code)"
                                :size="13"
                            />
                            {{ allergenLabel(a.code) }}
                            <span
                                v-if="isNew(a.code)"
                                class="sr-only"
                            >
                                (z zamiennika)
                            </span>
                        </li>
                        <li
                            v-for="a in gone"
                            :key="a.code"
                            class="is-gone"
                        >
                            <SwapIcon :size="13" />
                            <s>{{ allergenLabel(a.code) }}</s>
                            <span class="sr-only">(już nie, po zamianie)</span>
                        </li>
                    </ul>
                    <p
                        v-for="a in optional"
                        :key="a.code"
                    >
                        <strong :class="{ 'is-new': isNew(a.code) }">
                            <SwapIcon
                                v-if="isNew(a.code)"
                                :size="13"
                            />
                            {{ allergenLabel(a.code) }}:
                        </strong>
                        tylko w składniku opcjonalnym ({{ a.sources.join(', ') }})
                    </p>
                    <p
                        v-if="swaps.length"
                        class="alg__swap"
                    >
                        zamiana: {{ swaps.join(', ') }}
                    </p>
                </dd>
            </div>
            <div
                v-if="may.length"
                class="alg__row"
            >
                <dt>Może zawierać</dt>
                <dd>
                    <p
                        v-for="m in may"
                        :key="m.codes"
                    >
                        <span class="alg__may">{{ m.codes }}:</span>
                        <SwapIcon
                            v-if="m.swapped"
                            class="alg__icon"
                            :size="13"
                        />
                        {{ m.names }}
                    </p>
                    <p>Zależy od producenta, sprawdź etykietę.</p>
                </dd>
            </div>
            <div
                v-if="now.unknown.length"
                class="alg__row"
            >
                <dt>Nie wiadomo</dt>
                <dd v-if="now.unknown.length > MANY">
                    {{ now.unknown.length }} składników nie ma jeszcze pełnych danych.
                    <a
                        href="#alergeny"
                        class="alg__which"
                        @click="toSources"
                    >
                        Zobacz które
                    </a>
                </dd>
                <dd v-else>
                    <p
                        v-for="u in now.unknown"
                        :key="u.name"
                    >
                        <span class="alg__may">{{ u.name }}:</span>
                        {{
                            u.codes
                                ? `nie sprawdziliśmy: ${allergenNames(u.codes)}`
                                : 'brak danych, sprawdź etykietę'
                        }}
                    </p>
                </dd>
            </div>
        </dl>
        <AllergyNotice class="alg__notice" />
        <div
            v-if="subsCount"
            class="alg__variant"
        >
            <SwapIcon :size="13" />
            Z zamiennikami: {{ subsCount }} ·
            <button
                type="button"
                class="alg__restore"
                @click="emit('restore')"
            >
                Przywróć przepis
            </button>
        </div>
    </section>
</template>

<style scoped>
.alg {
    padding: 14px 18px;
    border: 1.5px solid var(--ink-faint);
    border-radius: var(--r-xl);
    background: var(--bg-alt);
}
.alg__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
}
.alg__title {
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -0.3px;
}
.alg__from {
    font-size: 13.5px;
    color: var(--ink-dim);
    text-underline-offset: 3px;
}
.alg__from:hover {
    color: var(--ink);
}
.alg__none {
    margin: 8px 0 12px;
    font-size: 15px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.alg__rows {
    margin: 2px 0 6px;
}
.alg__row {
    display: grid;
    grid-template-columns: 118px minmax(0, 1fr);
    gap: 12px;
    align-items: baseline;
    padding: 8px 0;
}
.alg__row dt {
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
}
.alg__row dd {
    margin: 0;
    font-size: 15px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.alg__row p {
    margin: 0;
}
.alg__row strong {
    font-weight: 700;
    color: var(--ink);
}
.alg__sure {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 17px;
    font-weight: 700;
    color: var(--ink);
}
.alg__sure li {
    display: inline;
    white-space: nowrap;
}
.alg__sure li + li::before {
    content: '·';
    /* an empty alternative: the dot isn't read out */
    content: '·' / '';
    margin: 0 7px;
    font-weight: 400;
    color: var(--ink-muted);
}
/* the global reset makes svg a block */
.alg__row svg {
    display: inline-block;
    vertical-align: -0.05em;
}
.alg__row .is-new,
.alg__icon {
    color: var(--accent);
}
.alg__sure .is-gone {
    font-weight: 500;
    color: var(--ink-muted);
}
.alg__row .alg__swap {
    font-size: 13.5px;
    color: var(--ink-muted);
}
.alg__may {
    font-weight: 500;
    color: var(--ink);
}
.alg__which {
    color: var(--ink);
    text-underline-offset: 3px;
}
.alg__notice {
    padding-top: 10px;
    border-top: 1px solid var(--rule-strong);
    font-size: 14px;
}
.alg__variant {
    margin-top: 4px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13.5px;
    color: var(--ink-dim);
}
.alg__variant svg {
    color: var(--accent);
}
.alg__restore {
    min-height: 28px;
    padding: 0;
    border: none;
    background: none;
    color: var(--ink-dim);
    font: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.alg__restore:hover {
    color: var(--ink);
}
@media (max-width: 900px) {
    .alg {
        padding: 12px 14px;
    }
    .alg__row {
        grid-template-columns: minmax(0, 1fr);
        gap: 1px;
    }
    .alg__restore {
        min-height: 44px;
    }
}
</style>
