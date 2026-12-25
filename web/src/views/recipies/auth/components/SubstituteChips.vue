<script lang="ts" setup>
import { computed, nextTick, ref, useId } from 'vue';

import { type IIngItem, type ISubItem, subAmountError, subHasOwn } from '../recipeForm';

import UFieldError from '@/components/form/UFieldError.vue';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { parseQty, scaleQuantity, unitLabel } from '@/shared/utils/quantity';
import { lowerFirst, ratingLabel, SUB_RATINGS } from '@/shared/utils/substitutes';

// The "Zamienniki:" line under an ingredient row: one chip per substitute. A chip without its own amount has a quiet
// "ilość i ocena"; with one, the amount sits in the chip ("0,5 sztuki") and a click edits it. The editor below the chips
// takes the rating (at once) and quantity + unit together ("Gotowe"), or clears both ("Jak oryginał", the rating stays).
// Nothing is saved until "Zapisz".
const props = defineProps<{ item: IIngItem; units: IUnit[] }>();
const emit = defineEmits<{ remove: [s: ISubItem] }>();

const uid = useId();
const editing = ref<ISubItem | null>(null);
const qty = ref('');
const unitId = ref<number | null>(null);
const error = ref('');

const qtyUnits = computed(() => props.units.filter((u) => !u.noQty));
const unitDef = (id: number | null) => props.units.find((u) => u.id === id);
const chipKey = (s: ISubItem) => `${s.ingredientId}-${s.mix ? 'm' : 's'}`;
const label = (s: ISubItem) => (s.mix ? `pół na pół z: ${s.name}` : s.name);

/** "0,5 sztuki" as typed (the dictionary's inflection, like the row's preview). */
function amountLabel(q: string, id: number | null): string {
    const p = parseQty(q);
    const u = unitDef(id);
    return `${q.trim()} ${unitLabel(u, u?.name ?? null, p.ok && !p.empty ? p.max : null)}`.trim();
}

/** Half and half: what each half comes to, from the row and the amount being typed. */
const halves = computed(() => {
    const s = editing.value;
    if (!s?.mix || subAmountError(qty.value, unitId.value, props.units) || !qty.value.trim())
        return null;
    const rowUnit = unitDef(props.item.unitId);
    const main = scaleQuantity(props.item.qty || null, rowUnit?.name ?? null, rowUnit, 0.5);
    const sub = scaleQuantity(
        qty.value,
        unitDef(unitId.value)?.name ?? null,
        unitDef(unitId.value),
        0.5
    );
    if (!main.qty) return null;
    return `${main.qty} ${main.unit} ${lowerFirst(props.item.name)} + ${sub.qty} ${sub.unit} ${lowerFirst(s.name)}`;
});

async function focusAmountBtn(s: ISubItem) {
    await nextTick();
    document.getElementById(`${uid}-${chipKey(s)}`)?.focus();
}

async function open(s: ISubItem) {
    if (editing.value === s) {
        close();
        return;
    }
    editing.value = s;
    qty.value = subHasOwn(s) ? s.qty : '';
    unitId.value = subHasOwn(s) ? s.unitId : null;
    error.value = '';
    await nextTick();
    // on the chosen rating, or the first one
    const ratings = [...document.querySelectorAll<HTMLInputElement>(`input[name="${uid}-rating"]`)];
    (ratings.find((r) => r.checked) ?? ratings[0])?.focus();
}

function close() {
    const s = editing.value;
    editing.value = null;
    error.value = '';
    if (s) focusAmountBtn(s);
}

function done() {
    const s = editing.value;
    if (!s) return;
    const err = subAmountError(qty.value, unitId.value, props.units);
    if (err) {
        error.value = err;
        return;
    }
    // both empty = like the original
    s.qty = qty.value.trim();
    s.unitId = s.qty ? unitId.value : null;
    close();
}

function asOriginal() {
    const s = editing.value;
    if (!s) return;
    s.qty = '';
    s.unitId = null;
    close();
}

function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
    } else if (e.key === 'Enter') {
        e.preventDefault();
        done();
    }
}

function remove(s: ISubItem) {
    if (editing.value === s) editing.value = null;
    emit('remove', s);
}
</script>

<template>
    <div class="subs-line">
        <div class="subs-line__chips">
            <span
                v-for="s in item.substitutes"
                :key="chipKey(s)"
                class="subs-chip"
                :class="{ 'is-editing': editing === s }"
            >
                <span class="subs-chip__title">{{ label(s) }}</span>
                <span class="subs-chip__rating">· {{ ratingLabel(s.rating) ?? 'bez oceny' }}</span>
                <button
                    :id="`${uid}-${chipKey(s)}`"
                    type="button"
                    class="subs-chip__amount"
                    :class="{ 'is-own': subHasOwn(s) }"
                    :aria-expanded="editing === s"
                    :aria-controls="editing === s ? `${uid}-editor` : undefined"
                    :aria-label="
                        subHasOwn(s)
                            ? `${amountLabel(s.qty, s.unitId)}, ilość i ocena: ${label(s)}`
                            : `Ilość i ocena: ${label(s)}`
                    "
                    @click="open(s)"
                >
                    {{ subHasOwn(s) ? amountLabel(s.qty, s.unitId) : 'ilość i ocena' }}
                </button>
                <button
                    type="button"
                    class="subs-chip__x"
                    :aria-label="`Usuń zamiennik ${label(s)}`"
                    @click="remove(s)"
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
            </span>
        </div>

        <div
            v-if="editing"
            :id="`${uid}-editor`"
            class="subs-editor"
            role="group"
            :aria-label="`Ilość i ocena: ${label(editing)}`"
            @keydown="onKey"
        >
            <fieldset class="subs-editor__ratings">
                <legend class="subs-editor__title">
                    Ocena
                    <span
                        v-if="!editing.rating"
                        class="subs-editor__unrated"
                    >
                        · jeszcze bez oceny, czytelnik zobaczy zamiennik bez etykiety
                    </span>
                </legend>
                <label
                    v-for="r in SUB_RATINGS"
                    :key="r.value"
                    class="subs-editor__rating"
                >
                    <input
                        v-model="editing.rating"
                        type="radio"
                        :name="`${uid}-rating`"
                        :value="r.value"
                    />
                    <span>
                        <strong>{{ r.label }}</strong>
                        — {{ r.hint }}
                    </span>
                </label>
            </fieldset>
            <p class="subs-editor__title">
                Ilość przy całym przepisie: {{ lowerFirst(editing.name) }}
            </p>
            <div class="subs-editor__fields">
                <label class="subs-editor__field">
                    <span class="sr-only">Ilość zamiennika</span>
                    <input
                        :id="`${uid}-qty`"
                        v-model="qty"
                        class="input input--mono subs-editor__qty"
                        :class="{ 'is-invalid': error }"
                        inputmode="decimal"
                        autocomplete="off"
                        placeholder="0,5"
                        @input="error = ''"
                    />
                </label>
                <label class="subs-editor__field">
                    <span class="sr-only">Jednostka zamiennika</span>
                    <select
                        :value="unitId ?? ''"
                        class="select subs-editor__unit"
                        @change="
                            unitId = ($event.target as HTMLSelectElement).value
                                ? Number(($event.target as HTMLSelectElement).value)
                                : null;
                            error = '';
                        "
                    >
                        <option value="">jednostka</option>
                        <option
                            v-for="u in qtyUnits"
                            :key="u.id"
                            :value="u.id"
                        >
                            {{ u.name }}
                        </option>
                    </select>
                </label>
                <button
                    type="button"
                    class="btn btn--accent btn--sm"
                    @click="done"
                >
                    Gotowe
                </button>
                <button
                    type="button"
                    class="subs-editor__reset"
                    @click="asOriginal"
                >
                    Jak oryginał
                </button>
            </div>
            <UFieldError
                v-if="error"
                class="subs-editor__err"
            >
                {{ error }}
            </UFieldError>
            <p
                v-if="editing.mix"
                class="subs-editor__hint"
            >
                Wpisz pełną ilość, jak przy zamianie całości. „Pół na pół” bierze połowę{{
                    halves ? ':' : '.'
                }}
                <span
                    v-if="halves"
                    class="subs-editor__half"
                >
                    {{ halves }}.
                </span>
            </p>
        </div>
    </div>
</template>

<style scoped>
.subs-line {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    min-width: 0;
}
.subs-line__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
.subs-chip {
    max-width: 100%;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 4px 6px 4px 10px;
    border-radius: var(--r-pill);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 13px;
    font-weight: 600;
}
.subs-chip.is-editing {
    box-shadow: 0 0 0 2px var(--accent);
}
.subs-chip__title {
    min-width: 0;
    max-width: 320px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.subs-chip__rating {
    font-weight: 400;
    white-space: nowrap;
    color: var(--ink-dim);
}
.subs-chip__amount {
    margin-left: 4px;
    padding: 2px 4px;
    border: none;
    border-radius: var(--r-sm);
    background: transparent;
    color: var(--ink-muted);
    font-family: var(--font-sans);
    font-size: 12.5px;
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
    white-space: nowrap;
    cursor: pointer;
}
.subs-chip__amount.is-own {
    color: var(--accent);
    font-family: var(--font-mono);
    font-weight: 600;
    text-decoration: none;
}
.subs-chip__amount:hover {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
}
.subs-chip__x {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    border-radius: var(--r-pill);
    border: none;
    background: transparent;
    color: var(--accent);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
}
.subs-chip__x:hover {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
}

.subs-editor {
    max-width: 540px;
    padding: 16px;
    background: var(--bg);
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-lg);
}
.subs-editor__title {
    margin: 0 0 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
}
.subs-editor__ratings {
    min-width: 0;
    margin: 0 0 14px;
    padding: 0;
    border: none;
}
.subs-editor__ratings .subs-editor__title {
    margin-bottom: 4px;
    padding: 0;
}
.subs-editor__unrated {
    font-weight: 400;
    color: var(--ink-dim);
}
.subs-editor__rating {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 32px;
    font-size: 14px;
    color: var(--ink-dim);
    cursor: pointer;
}
.subs-editor__rating strong {
    font-weight: 600;
    color: var(--ink);
}
.subs-editor__rating input {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--accent-fill);
}
.subs-editor__fields {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
}
.subs-editor__field {
    display: block;
}
.subs-editor__qty {
    width: 72px;
    padding: 8px 10px;
    font-size: 13px;
    background: var(--bg-alt);
}
.subs-editor__unit {
    width: 124px;
    padding: 8px 10px;
    font-size: 13px;
    background-color: var(--bg-alt);
}
.subs-editor__reset {
    border: none;
    background: none;
    padding: 0;
    color: var(--ink-dim);
    font-size: 13px;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.subs-editor__err {
    margin-top: 6px;
}
.subs-editor__hint {
    margin: 8px 0 0;
    font-size: 12px;
    line-height: 1.45;
    color: var(--ink-muted);
}
.subs-editor__half {
    font-family: var(--font-mono);
    font-weight: 600;
    color: var(--ink-dim);
}
</style>
