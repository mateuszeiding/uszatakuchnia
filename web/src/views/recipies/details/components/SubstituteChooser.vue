<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue';

import StatChange from './StatChange.vue';
import StatIcon from './StatIcon.vue';

import QtyText from '@/components/QtyText.vue';
import type { ISubChoice } from '@/composables/useCookingProgress';
import type {
    IRecipeSubstitute,
    RecipeIngredientDto,
} from '@/data/dtos/recipe/RecipeIngredientDto';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { type ISwapEffects, swapEffects } from '@/shared/stats/engine';
import { type ISwapWarning, swapWarnings } from '@/shared/traits/dish';
import { keepType } from '@/shared/utils/knowledge';
import {
    byRating,
    lowerFirst,
    optionAbout,
    optionName,
    ratingLabel,
    type SubsMap,
    variantAmount,
} from '@/shared/utils/substitutes';

// Every option says all of it at the moment of choosing: full name, rating in a word, what it is, amount.
// Teleported: the ingredient list scrolls inside the panel and must not clip the popover.
const props = defineProps<{
    ing: RecipeIngredientDto;
    selected: IRecipeSubstitute | null;
    units: IUnit[];
    /** Portion multiplier: each option's amount is shown already scaled. */
    ratio: number;
    /** The whole recipe with its other choices: warnings compare the dish, not the two ingredients. */
    rows: RecipeIngredientDto[];
    subs: SubsMap;
    anchor: HTMLElement | null;
    sheet: boolean;
}>();
const emit = defineEmits<{ select: [choice: ISubChoice | null]; close: [] }>();

const uid = useId();
const root = ref<HTMLElement>();
const pos = ref<{ left: number; top: number } | null>(null);

const options = computed(() => [null, ...byRating(props.ing.substitutes)]);
const isOn = (o: IRecipeSubstitute | null) =>
    o === null
        ? !props.selected
        : !!props.selected &&
          props.selected.ingredientId === o.ingredientId &&
          props.selected.mix === o.mix;

const warnings = computed(
    () =>
        new Map<IRecipeSubstitute | null, ISwapWarning[]>(
            props.ing.substitutes.map((s) => [
                s,
                swapWarnings(props.rows, props.subs, props.ing, s),
            ])
        )
);

/** This swap alone against the recipe as written, without the other choices. */
const effects = computed(
    () =>
        new Map<IRecipeSubstitute | null, ISwapEffects | null>(
            props.ing.substitutes.map((s) => [s, swapEffects(props.rows, props.ing, s)])
        )
);

/** The option's amount (substitutes.variantAmount): its own unit; half and half as two amounts. */
const amountOf = (o: IRecipeSubstitute | null) =>
    variantAmount(props.ing, o, props.units, props.ratio);

/** The word before the description; '' = the author hasn't rated it. */
const tag = (o: IRecipeSubstitute | null) => (o ? (ratingLabel(o.rating) ?? '') : 'w przepisie');
const noData = (o: IRecipeSubstitute | null) => !!o && !o.mix && !o.hasNutrition;

function place() {
    if (props.sheet || !props.anchor || !root.value) return;
    const r = props.anchor.getBoundingClientRect();
    const w = root.value.offsetWidth;
    const h = root.value.offsetHeight;
    const gap = 4;
    let left = r.right + gap;
    if (left + w > window.innerWidth - 8) left = Math.max(8, r.left - w - gap);
    const top = Math.min(Math.max(8, r.top), window.innerHeight - h - 8);
    pos.value = { left, top };
}

function trap(e: KeyboardEvent) {
    const list = [...(root.value?.querySelectorAll<HTMLElement>('button, input:checked') ?? [])];
    if (!list.length) return;
    const first = list[0]!;
    const last = list[list.length - 1]!;
    if (!root.value?.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
}

// Capture phase: Esc doesn't also close the modal underneath (cooking mode).
function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        emit('close');
    } else if (e.key === 'Tab') {
        e.stopPropagation();
        trap(e);
    }
}

function onDown(e: PointerEvent) {
    const t = e.target as Node;
    if (root.value?.contains(t)) return;
    // clicking the icon is handled by the row itself (toggles)
    if (props.anchor?.querySelector('.ing-swap')?.contains(t)) return;
    emit('close');
}

onMounted(async () => {
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    await nextTick();
    place();
    root.value?.querySelector<HTMLElement>('input:checked')?.focus();
});
onBeforeUnmount(() => {
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('resize', place);
    window.removeEventListener('scroll', place, true);
});
</script>

<template>
    <Teleport to="body">
        <div
            v-if="sheet"
            class="subs-scrim"
            aria-hidden="true"
        />
        <div
            ref="root"
            class="subs"
            :class="sheet ? 'subs--sheet' : 'subs--pop'"
            :style="!sheet && pos ? { left: `${pos.left}px`, top: `${pos.top}px` } : undefined"
            role="dialog"
            :aria-modal="sheet || undefined"
            :aria-labelledby="`${uid}-h`"
        >
            <div
                v-if="sheet"
                class="subs__grip"
                aria-hidden="true"
            />
            <div class="subs__head">
                <h3
                    :id="`${uid}-h`"
                    class="subs__title"
                >
                    Czym zastąpić: {{ keepType(lowerFirst(ing.ingredientName)) }}
                </h3>
                <button
                    v-if="sheet"
                    type="button"
                    class="subs__close"
                    aria-label="Zamknij"
                    @click="emit('close')"
                >
                    <svg
                        width="11"
                        height="11"
                        viewBox="0 0 11 11"
                        aria-hidden="true"
                    >
                        <path
                            d="M2 2l7 7M9 2L2 9"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                        />
                    </svg>
                </button>
            </div>
            <div
                role="radiogroup"
                class="subs__list"
                :aria-labelledby="`${uid}-h`"
            >
                <label
                    v-for="o in options"
                    :key="o ? `${o.ingredientId}-${o.mix}` : 'main'"
                    class="subs__opt"
                    :class="{ 'is-on': isOn(o) }"
                >
                    <input
                        type="radio"
                        :name="`${uid}-r`"
                        :checked="isOn(o)"
                        class="subs__radio"
                        @change="
                            emit('select', o ? { ingredientId: o.ingredientId, mix: o.mix } : null)
                        "
                    />
                    <span class="subs__body">
                        <span class="subs__name">{{ keepType(optionName(ing, o)) }}</span>
                        <span
                            v-if="tag(o) || optionAbout(ing, o)"
                            class="subs__desc"
                        >
                            <span
                                v-if="tag(o)"
                                class="subs__tag"
                                :class="`subs__tag--${o?.rating ?? 'recipe'}`"
                                v-text="tag(o)"
                            />
                            {{ optionAbout(ing, o) }}
                        </span>
                        <!-- inside the label, so it's part of the option's name -->
                        <span
                            v-if="warnings.get(o)?.length"
                            class="subs__warn"
                        >
                            <span
                                v-for="w in warnings.get(o)"
                                :key="w.title"
                                class="subs__warn-line"
                            >
                                <strong>{{ w.title }}:</strong>
                                {{ w.text }}
                            </span>
                        </span>
                        <span
                            v-if="effects.get(o)?.changes.length"
                            class="subs__effects"
                        >
                            <span
                                v-for="e in effects.get(o)!.changes"
                                :key="e.feature.code"
                                class="subs__effect"
                            >
                                <StatIcon
                                    class="subs__icon"
                                    :code="e.feature.code"
                                />
                                <StatChange v-bind="e" />
                            </span>
                        </span>
                        <span
                            v-if="effects.get(o)?.unknown"
                            class="subs__note"
                        >
                            brak danych o smaku
                        </span>
                        <span
                            v-if="noData(o)"
                            class="subs__note"
                        >
                            bez danych o wartościach odżywczych
                        </span>
                    </span>
                    <span class="subs__qty">
                        <template
                            v-for="(a, ai) in amountOf(o)"
                            :key="ai"
                        >
                            {{ ai ? ' + ' : '' }}
                            <QtyText :text="a.qty" />
                            {{ a.unit }}
                        </template>
                    </span>
                </label>
            </div>
            <p class="subs__foot">
                Wybór zmienia wartości odżywcze, alergeny i listę zakupów. Zapamiętany na tym
                urządzeniu.
            </p>
        </div>
    </Teleport>
</template>

<style scoped>
.subs {
    z-index: calc(var(--z-modal) + 10);
    background: var(--bg-alt);
    border: 1px solid var(--rule-strong);
    color: var(--ink);
}
.subs--pop {
    position: fixed;
    width: 400px;
    max-width: calc(100vw - 16px);
    border-radius: var(--r-xl);
    padding: 14px 16px;
    max-height: calc(100vh - 16px);
    overflow-y: auto;
    box-shadow: 0 12px 32px rgba(10, 10, 15, 0.18);
}
.subs--sheet {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 92vh;
    max-height: 92dvh;
    overflow-y: auto;
    border-radius: 16px 16px 0 0;
    border-bottom: none;
    padding: 8px 16px calc(20px + env(safe-area-inset-bottom));
    box-shadow: 0 -12px 40px rgba(10, 10, 15, 0.25);
}
.subs-scrim {
    position: fixed;
    inset: 0;
    z-index: calc(var(--z-modal) + 9);
    background: rgba(10, 10, 15, 0.45);
}
.subs__grip {
    width: 36px;
    height: 4px;
    margin: 4px auto 12px;
    border-radius: var(--r-pill);
    background: var(--rule-strong);
}
.subs__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
}
.subs__title {
    min-width: 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
}
.subs--sheet .subs__title {
    font-size: 17px;
}
.subs__close {
    width: 44px;
    height: 44px;
    margin: -10px -10px -8px 0;
    border: none;
    background: none;
    color: var(--ink-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
}
.subs__list {
    display: flex;
    flex-direction: column;
}
.subs__opt {
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr) auto;
    gap: 10px;
    align-items: start;
    padding: 10px 4px;
    cursor: pointer;
}
.subs__opt + .subs__opt {
    border-top: 1px solid var(--rule);
}
.subs--sheet .subs__opt {
    min-height: 52px;
    padding: 11px 4px;
}
.subs__radio {
    width: 16px;
    height: 16px;
    margin: 3px 0 0;
    accent-color: var(--accent-fill);
}
.subs__body {
    min-width: 0;
}
.subs__name {
    display: block;
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.4;
    overflow-wrap: anywhere;
}
.subs--sheet .subs__name {
    font-size: 16px;
}
.subs__desc {
    display: block;
    margin-top: 3px;
    font-size: 13.5px;
    line-height: 1.45;
    color: var(--ink-dim);
}
.subs--sheet .subs__desc {
    font-size: 14.5px;
}
/* the word says the rating; the look only helps */
.subs__tag {
    display: inline-block;
    margin-right: 5px;
    padding: 0 7px;
    border: 1px solid transparent;
    border-radius: var(--r-pill);
    vertical-align: 1px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 19px;
    white-space: nowrap;
    color: var(--ink);
}
.subs__tag--recipe {
    border-color: var(--rule);
    color: var(--ink-muted);
}
.subs__tag--good {
    background: var(--accent-soft);
}
.subs__tag--medium {
    border-color: var(--rule-strong);
}
.subs__tag--fallback {
    border-color: var(--ink-faint);
}
.subs__note {
    display: block;
    margin-top: 4px;
    font-size: 12.5px;
    color: var(--ink-muted);
}
.subs__effects {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    margin-top: 5px;
    font-size: 13.5px;
    line-height: 20px;
}
.subs__effect {
    display: inline-flex;
    align-items: center;
    gap: 5px;
}
.subs__icon {
    width: 16px;
    height: 16px;
}
.subs__warn {
    display: block;
    margin-top: 7px;
    padding: 2px 0 2px 10px;
    border-left: 3px solid var(--prep);
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink);
}
.subs__warn-line {
    display: block;
}
.subs__warn strong {
    font-weight: 600;
}
.subs__qty {
    padding-top: 2px;
    text-align: right;
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-dim);
    white-space: nowrap;
}
.subs__foot {
    margin: 6px 0 0;
    padding-top: 8px;
    border-top: 1px solid var(--rule);
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--ink-muted);
}
</style>
