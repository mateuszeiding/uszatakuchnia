<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue';

import { publicLink } from '../recipeView';

import SubstituteChooser from './SubstituteChooser.vue';

import BookIcon from '@/components/BookIcon.vue';
import QtyText from '@/components/QtyText.vue';
import SwapIcon from '@/components/SwapIcon.vue';
import TermMark from '@/components/TermMark.vue';
import type { ISubChoice } from '@/composables/useCookingProgress';
import { useNarrow } from '@/composables/useNarrow';
import { closeTerm, openTerm } from '@/composables/useTermExplain';
import type { IKnowledgeCardRef } from '@/data/dtos/knowledge/KnowledgeDto';
import type {
    IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { eatenTag } from '@/shared/utils/eaten';
import { recipeQuery } from '@/shared/utils/knowledgeTree';
import {
    hasOwnAmount,
    lowerFirst,
    nameParts,
    optionName,
    partAmount,
    partPieces,
    variantParts,
} from '@/shared/utils/substitutes';

// After checking, only the quantity and name are struck through, so the note stays readable.
// Icons (⇄ substitutes, book = recipe link) are SIBLINGS of the button (not inside it): clicking an icon doesn't check the row,
// and Tab reaches them separately. The same goes for the name of an ingredient with a knowledge card: it opens the
// explanation, so in such a row the checkbox is an empty button stretched under the content (.ing-check).
// The recipe link always opens a new tab, so the current recipe stays.
const props = defineProps<{
    ing: RecipeIngredientDto;
    units: IUnit[];
    /** Portion multiplier (servings / size / form). */
    ratio: number;
    checked: boolean;
    sub?: IRecipeSubstitute | null;
    allergenLabel?: (code: string) => string;
    /** Recipe allergens (for "zawiera: …" in the substitute chooser). */
    recipeAllergens?: string[];
    roomy?: boolean;
    /** The card opened from the row says what to buy for this recipe. */
    recipeId?: number;
}>();
const emit = defineEmits<{ toggle: []; sub: [choice: ISubChoice | null] }>();

const link = computed(() => publicLink(props.ing));
const hasSubs = computed(() => props.ing.substitutes.length > 0);
const swapped = computed(() => props.sub ?? null);
const name = computed(() => optionName(props.ing, swapped.value));
// Quantities come from the chosen variant's parts (substitutes.variantParts), like everywhere else.
const parts = computed(() =>
    variantParts(props.ing, swapped.value).map((p) => ({
        ...p,
        amount: partAmount(p, props.units, props.ratio),
        pieces: partPieces(p, props.units, props.ratio),
    }))
);
const mainAmount = computed(() =>
    partAmount(variantParts(props.ing, null)[0]!, props.units, props.ratio)
);
const own = computed(() => hasOwnAmount(swapped.value));
/** Half and half with an own amount: two "amount | name" lines (each part in its own unit). */
const twoLines = computed(() => parts.value.length === 2 && own.value);
/** One-line row: a substitute's amount; the main one's for no choice and for half and half without an own amount. */
const amount = computed(() =>
    swapped.value && !swapped.value.mix ? parts.value[0]!.amount : mainAmount.value
);
/** Approximate pieces under the first amount. A one-line half and half shows one amount for two ingredients: no hint. */
const firstPieces = computed(() =>
    parts.value.length === 2 && !twoLines.value ? null : parts.value[0]!.pieces
);
// names with a knowledge card open its explanation (like a term in a step)
// ("Więcej" goes to the general ingredient's card when there is one; from a specific kind it carries the recipe along)
const term = (c: IKnowledgeCardRef) => ({
    id: 0,
    name: c.name,
    explanation: c.summary,
    card: {
        ...(c.overview ?? { slug: c.slug, name: c.name }),
        query:
            props.recipeId && props.ing.hasParent
                ? recipeQuery(props.recipeId, props.ing.ingredientId)
                : undefined,
    },
});
/** The name on the first line, in pieces that have their own card or none. */
const names = computed(() => {
    const all = nameParts(props.ing, swapped.value);
    return twoLines.value ? [all[0]!] : all;
});
const secondName = computed(() => nameParts(props.ing, swapped.value)[1] ?? names.value[0]!);
const hasCard = computed(() => nameParts(props.ing, swapped.value).some((n) => n.card));
const fmt = (a: { qty: string; unit: string }) => [a.qty, a.unit].filter(Boolean).join(' ');

// "zamiast: …": the last word stays on one line with " · {amount}", so a narrow row never starts with "·"
const mainWords = computed(() => {
    const words = lowerFirst(props.ing.ingredientName).split(' ');
    return { head: words.slice(0, -1).join(' '), last: words[words.length - 1] ?? '' };
});
/** A fallback says so in the second line; the other ratings only in the chooser. */
const fallback = computed(() => (swapped.value?.rating === 'fallback' ? 'awaryjnie ' : ''));
// "(odcedzany)" / "(wchłania się ok. 15%)"; a substitute inherits the row's setting
const eaten = computed(() => eatenTag(props.ing.eatenPct));

// What the checkbox says in a row with a card, where the text isn't its content: the same words in the same order.
const label = computed(() => {
    const p = parts.value;
    const hint = (x: (typeof p)[number]) => x.pieces && `ok. ${x.pieces.qty} ${x.pieces.form}`;
    const first = [
        fmt(twoLines.value ? p[0]!.amount : amount.value),
        firstPieces.value && hint(p[0]!),
        props.ing.note,
        twoLines.value ? p[0]!.name : name.value,
        props.ing.optional && '(opcjonalnie)',
        eaten.value,
    ];
    const rest = twoLines.value
        ? [fmt(p[1]!.amount), hint(p[1]!), p[1]!.name, `${fallback.value}pół na pół`]
        : !swapped.value
          ? []
          : swapped.value.mix
            ? [`${fallback.value}pół na pół`]
            : [
                  `${fallback.value}zamiast: ${lowerFirst(props.ing.ingredientName)}`,
                  own.value && `· ${fmt(mainAmount.value)}`,
              ];
    return [...first, ...rest].filter(Boolean).join(' ');
});

const narrow = useNarrow();
const open = ref(false);
const li = ref<HTMLElement>();
const swapBtn = ref<HTMLButtonElement>();

const swapLabel = computed(
    () =>
        `${props.ing.ingredientName}: zamienniki (${props.ing.substitutes.length})` +
        (swapped.value ? `, wybrany: ${name.value}` : '')
);

const onClick = () => emit('toggle');

// one thing open at a time: the explanation of the name or the chooser
function openChooser() {
    closeTerm();
    open.value = true;
}
watch(openTerm, (t) => {
    if (t) open.value = false;
});

async function close() {
    open.value = false;
    await nextTick();
    swapBtn.value?.focus();
}
</script>

<template>
    <li
        ref="li"
        class="ing-li"
        :class="{ 'has-icons': link || hasSubs }"
    >
        <component
            :is="hasCard ? 'div' : 'button'"
            class="ing-item"
            :class="{ 'is-done': checked, 'ing-item--roomy': roomy, 'ing-item--two': twoLines }"
            v-bind="
                hasCard
                    ? {}
                    : { type: 'button', role: 'checkbox', 'aria-checked': checked, onClick }
            "
        >
            <button
                v-if="hasCard"
                type="button"
                role="checkbox"
                class="ing-check"
                :aria-checked="checked"
                :aria-label="label"
                @click="onClick"
            />
            <span
                class="ing-item__box"
                aria-hidden="true"
            >
                <svg
                    v-if="checked"
                    width="9"
                    height="9"
                    viewBox="0 0 10 10"
                >
                    <path
                        d="M2 5.2L4.2 7.4L8 3.4"
                        stroke="#fff"
                        stroke-width="1.8"
                        stroke-linecap="round"
                    />
                </svg>
            </span>
            <span class="ing-item__qty">
                <span class="ing-item__strike">
                    <QtyText :text="twoLines ? parts[0]!.amount.qty : amount.qty" />
                    {{ twoLines ? parts[0]!.amount.unit : amount.unit }}
                </span>
                <span
                    v-if="firstPieces"
                    class="ing-pieces"
                >
                    <QtyText :text="`ok. ${firstPieces.qty}`" />
                    {{ firstPieces.form }}
                </span>
                <span
                    v-if="ing.note"
                    class="ing-item__note"
                >
                    {{ ing.note }}
                </span>
            </span>
            <span class="ing-item__name">
                <span class="ing-item__strike">
                    <template
                        v-for="(n, i) in names"
                        :key="i"
                    >
                        <template v-if="i">{{ ' + ' }}</template>
                        <TermMark
                            v-if="n.card"
                            class="ing-item__term"
                            :term="term(n.card)"
                            :word="n.text"
                        />
                        <template v-else>{{ n.text }}</template>
                    </template>
                </span>
                <em
                    v-if="ing.optional"
                    class="ing-item__opt"
                >
                    {{ ' (opcjonalnie)' }}
                </em>
                <em
                    v-if="eaten"
                    class="ing-item__opt"
                >
                    {{ ` ${eaten}` }}
                </em>
                <span
                    v-if="swapped && !twoLines"
                    class="ing-item__instead"
                >
                    <template v-if="swapped.mix">{{ fallback }}pół na pół</template>
                    <template v-else>
                        <template v-if="own">
                            {{ fallback }}zamiast: {{ mainWords.head }}
                            <span class="ing-item__nowrap">
                                {{ mainWords.last }}
                                <span class="ing-item__was">· {{ fmt(mainAmount) }}</span>
                            </span>
                        </template>
                        <template v-else>
                            {{ fallback }}zamiast: {{ lowerFirst(ing.ingredientName) }}
                        </template>
                    </template>
                </span>
            </span>
            <template v-if="twoLines">
                <span aria-hidden="true" />
                <span class="ing-item__qty">
                    <span class="ing-item__strike">
                        <QtyText :text="parts[1]!.amount.qty" />
                        {{ parts[1]!.amount.unit }}
                    </span>
                    <span
                        v-if="parts[1]!.pieces"
                        class="ing-pieces"
                    >
                        <QtyText :text="`ok. ${parts[1]!.pieces.qty}`" />
                        {{ parts[1]!.pieces.form }}
                    </span>
                </span>
                <span class="ing-item__name">
                    <span class="ing-item__strike">
                        <TermMark
                            v-if="secondName.card"
                            class="ing-item__term"
                            :term="term(secondName.card)"
                            :word="parts[1]!.name"
                        />
                        <template v-else>{{ parts[1]!.name }}</template>
                    </span>
                </span>
                <span aria-hidden="true" />
                <span aria-hidden="true" />
                <span class="ing-item__mix">{{ fallback }}pół na pół</span>
            </template>
        </component>
        <span
            v-if="link || hasSubs"
            class="ing-icons"
        >
            <button
                v-if="hasSubs"
                ref="swapBtn"
                type="button"
                class="ing-icon ing-swap"
                :class="{ 'ing-icon--roomy': roomy, 'is-active': swapped || open }"
                aria-haspopup="dialog"
                :aria-expanded="open"
                :aria-label="swapLabel"
                :title="`Zamienniki: ${ing.substitutes.length}`"
                @click="open ? close() : openChooser()"
            >
                <span class="ing-icon__sq">
                    <SwapIcon />
                </span>
            </button>
            <RouterLink
                v-if="link"
                :to="`/recipes/${link.id}`"
                class="ing-icon ing-link"
                :class="{ 'ing-icon--roomy': roomy }"
                :title="`Przepis: ${link.title}`"
                :aria-label="`Przepis: ${link.title} (otwiera się w nowej karcie)`"
                target="_blank"
                rel="noopener"
            >
                <span class="ing-icon__sq">
                    <BookIcon
                        external
                        :size="14"
                    />
                </span>
            </RouterLink>
        </span>
        <SubstituteChooser
            v-if="open"
            :ing="ing"
            :selected="swapped"
            :units="units"
            :ratio="ratio"
            :allergen-label="allergenLabel ?? ((c: string) => c)"
            :recipe-allergens="recipeAllergens"
            :anchor="li ?? null"
            :sheet="narrow"
            @select="emit('sub', $event)"
            @close="close"
        />
    </li>
</template>

<style scoped>
.ing-li {
    border-bottom: 1px solid var(--rule);
}
.ing-li.has-icons {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 8px;
    align-items: start;
}
.ing-item {
    width: 100%;
    display: grid;
    grid-template-columns: 18px 104px minmax(0, 1fr);
    gap: 10px;
    align-items: baseline;
    background: transparent;
    border: none;
    padding: 8px 0;
    cursor: pointer;
    text-align: left;
    color: var(--ink);
}
/* the checkbox of a row with a card: covers the whole row, so a click anywhere but the name checks it */
div.ing-item {
    position: relative;
}
.ing-check {
    position: absolute;
    inset: 0;
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
}
.ing-item__term {
    position: relative;
    z-index: 1;
    /* a wrapped button takes its last line as the baseline; the amount belongs next to the first */
    vertical-align: top;
}
.ing-item--roomy {
    padding: 11px 0;
}
.ing-item__box {
    width: 16px;
    height: 16px;
    border-radius: var(--r-sm);
    border: 1.5px solid var(--rule-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    /* at the first text line (name 15 px × 1.4 = 21 px), not centered on a row with a note */
    align-self: start;
    margin-top: 2.5px;
}
.ing-item.is-done .ing-item__box {
    background: var(--accent);
    border-color: var(--accent);
}
.ing-item__qty {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
}
/* computed pieces: the quantity's typeface, clearly weaker than the grams; may wrap, the column keeps its width */
.ing-pieces {
    display: block;
    margin-top: 1px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.35;
    color: var(--ink-muted);
    overflow-wrap: anywhere;
}
.ing-pieces + .ing-item__note {
    margin-top: 3px;
}
.ing-item__note {
    display: block;
    font-family: var(--font-sans);
    font-size: 12px;
    font-weight: 400;
    color: var(--ink-muted);
}
.ing-item__name {
    font-size: 15px;
    line-height: 1.4;
    color: var(--ink-dim);
}
.ing-item__opt {
    color: var(--ink-muted);
}
.ing-item__instead {
    display: block;
    font-size: 12px;
    color: var(--ink-muted);
}
.ing-item__nowrap {
    white-space: nowrap;
}
.ing-item__was {
    font-family: var(--font-mono);
}
/* half and half with an own amount: two "amount | name" lines in the same grid, then "pół na pół" */
.ing-item--two {
    row-gap: 2px;
}
.ing-item__mix {
    font-size: 12px;
    color: var(--ink-muted);
}
/* with pieces under the amounts the two lines need more air; "pół na pół" stays close */
.ing-item--two:has(.ing-pieces) {
    row-gap: 6px;
}
.ing-item--two:has(.ing-pieces) .ing-item__mix {
    margin-top: -4px;
}
.ing-item.is-done .ing-item__qty,
.ing-item.is-done .ing-item__name {
    color: var(--ink-muted);
}
.ing-item.is-done .ing-item__strike,
.ing-item.is-done :deep(.term__word) {
    text-decoration: line-through;
}

/* bare icons: aligned to the first line of the name, 28 px hit area (44 px on a phone, without growing the row);
   background only on the inner 28 px square */
.ing-icons {
    display: inline-flex;
}
.ing-icon {
    width: 28px;
    height: 28px;
    /* no negative right margin: on desktop the panel scrolls internally (horizontal scrollbar) */
    margin: 4px 0 0;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--accent);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
}
.ing-icon--roomy {
    margin-top: 7px;
}
.ing-icon__sq {
    width: 28px;
    height: 28px;
    border-radius: var(--r-md);
    display: inline-flex;
    align-items: center;
    justify-content: center;
}
.ing-icon:hover .ing-icon__sq,
.ing-icon.is-active .ing-icon__sq {
    background: var(--accent-soft);
}
.ing-icon:focus-visible {
    outline: none;
}
.ing-icon:focus-visible .ing-icon__sq {
    background: var(--accent-soft);
    outline: 2px solid var(--accent);
    outline-offset: 0;
}

@media (max-width: 900px) {
    .ing-item {
        padding: 11px 0;
    }
    .ing-icon {
        width: 44px;
        height: 44px;
        margin: 0 0 -4px;
    }
    .ing-icons {
        margin-right: -12px;
    }
    /* cooking mode: the list in the modal scrolls, so nothing may stick out on the right */
    .ing-icon--roomy {
        margin-top: 0;
    }
    .ing-li:has(.ing-icon--roomy) .ing-icons {
        margin-right: 0;
    }
}
</style>
