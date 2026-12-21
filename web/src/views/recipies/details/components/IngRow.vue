<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

import { publicLink } from '../recipeView';

import SubstituteChooser from './SubstituteChooser.vue';

import BookIcon from '@/components/BookIcon.vue';
import QtyText from '@/components/QtyText.vue';
import SwapIcon from '@/components/SwapIcon.vue';
import type { ISubChoice } from '@/composables/useCookingProgress';
import { useNarrow } from '@/composables/useNarrow';
import type {
    IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { eatenTag } from '@/shared/utils/eaten';
import {
    hasOwnAmount,
    optionName,
    partAmount,
    partPieces,
    variantParts,
} from '@/shared/utils/substitutes';

// After checking, only the quantity and name are struck through, so the note stays readable.
// Icons (⇄ substitutes, book = recipe link) are SIBLINGS of the button (not inside it): clicking an icon doesn't check the row,
// and Tab reaches them separately. The recipe link always opens a new tab, so the current recipe stays.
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
const fmt = (a: { qty: string; unit: string }) => [a.qty, a.unit].filter(Boolean).join(' ');

// "zamiast: …": the last word stays on one line with " · {amount}", so a narrow row never starts with "·"
const mainWords = computed(() => {
    const words = props.ing.ingredientName.toLowerCase().split(' ');
    return { head: words.slice(0, -1).join(' '), last: words[words.length - 1] ?? '' };
});
// "(odcedzany)" / "(wchłania się ok. 15%)"; a substitute inherits the row's setting
const eaten = computed(() => eatenTag(props.ing.eatenPct));

const narrow = useNarrow();
const open = ref(false);
const li = ref<HTMLElement>();
const swapBtn = ref<HTMLButtonElement>();

const swapLabel = computed(
    () =>
        `${props.ing.ingredientName}: zamienniki (${props.ing.substitutes.length})` +
        (swapped.value ? `, wybrany: ${name.value}` : '')
);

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
        <button
            type="button"
            role="checkbox"
            class="ing-item"
            :class="{ 'is-done': checked, 'ing-item--roomy': roomy, 'ing-item--two': twoLines }"
            :aria-checked="checked"
            @click="emit('toggle')"
        >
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
                <span class="ing-item__strike">{{ twoLines ? parts[0]!.name : name }}</span>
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
                    <template v-if="swapped.mix">pół na pół</template>
                    <template v-else>
                        <template v-if="own">
                            zamiast: {{ mainWords.head }}
                            <span class="ing-item__nowrap">
                                {{ mainWords.last }}
                                <span class="ing-item__was">· {{ fmt(mainAmount) }}</span>
                            </span>
                        </template>
                        <template v-else>zamiast: {{ ing.ingredientName.toLowerCase() }}</template>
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
                    <span class="ing-item__strike">{{ parts[1]!.name }}</span>
                </span>
                <span aria-hidden="true" />
                <span aria-hidden="true" />
                <span class="ing-item__mix">pół na pół</span>
            </template>
        </button>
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
                @click="open ? close() : (open = true)"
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
    grid-template-columns: 18px 92px minmax(0, 1fr);
    gap: 10px;
    align-items: baseline;
    background: transparent;
    border: none;
    padding: 8px 0;
    cursor: pointer;
    text-align: left;
    color: var(--ink);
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
.ing-item.is-done .ing-item__strike {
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
