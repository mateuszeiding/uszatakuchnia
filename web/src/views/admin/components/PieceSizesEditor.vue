<script lang="ts" setup>
import { computed, nextTick, useId } from 'vue';

import {
    addSizeRow,
    type IRangeInput,
    type ISizeRow,
    MAX_SIZE_FORM_LEN,
    pieceFromForm,
    removeSizeRow,
    setDefaultSize,
} from '../ingredientForm';

import UFieldError from '@/components/form/UFieldError.vue';
import { useListDnd } from '@/composables/useListDnd';
import { pieces, piecesText } from '@/shared/utils/pieces';

// Named sizes of one piece under the "sztuka" conversion: three forms of the name, weight, one default. Row order
// (handle or ↑ ↓ on it) = the order the page tries them in, after the default. The preview runs the page's own rule.
const props = defineProps<{
    /** The "sztuka" row. */
    conv: IRangeInput;
    /** Keys `pieceSizes[i].forms[k]` / `.gramsMin` / `.gramsMax`; `pieceSizes` = the whole list. */
    errors: Record<string, string>;
}>();
const sizes = defineModel<ISizeRow[]>({ required: true });

const FORMS = ['1', '2–4', '5+'];
const uid = useId();

// useListDnd works on groups; sizes are a single list.
const dnd = useListDnd(computed(() => [{ id: 0, items: sizes.value }]));

const preview = computed(() => {
    const piece = pieceFromForm(props.conv, sizes.value);
    if (!piece) return '';
    return (sizes.value.length ? [40, 75, 150, 400] : [400, 800])
        .map((g) => `${g} g → ${piecesText(pieces(piece, 'page', g)) || 'bez dopisku'}`)
        .join(' · ');
});

const err = (i: number, field: string) => props.errors[`pieceSizes[${i}].${field}`];
const rowErrors = (i: number) => [
    ...new Set(
        ['forms[0]', 'forms[1]', 'forms[2]', 'gramsMin', 'gramsMax']
            .map((f) => err(i, f))
            .filter((x) => !!x)
    ),
];
const errId = (i: number) => (rowErrors(i).length ? `${uid}-${sizes.value[i]!.id}-err` : undefined);

async function add() {
    // the model reads the new list only after the parent re-renders
    const next = addSizeRow(sizes.value);
    const { id } = next[next.length - 1]!;
    sizes.value = next;
    await nextTick();
    document.getElementById(`${uid}-${id}-f0`)?.focus();
}
</script>

<template>
    <div
        v-if="!sizes.length"
        class="sizes-none"
    >
        <button
            type="button"
            class="add-link"
            @click="add"
        >
            + rozmiary (mała, średnia…)
        </button>
        <span
            v-if="preview"
            class="sizes__preview"
        >
            Na stronie: {{ preview }}
        </span>
    </div>
    <div
        v-else
        class="sizes"
        role="group"
        :aria-labelledby="`${uid}-title`"
    >
        <div class="sizes__head">
            <span
                :id="`${uid}-title`"
                class="sizes__title"
            >
                Rozmiary
            </span>
            <span class="sizes__opt">opcjonalne</span>
        </div>
        <p class="sizes__hint">
            Waga jednej sztuki jak w sklepie (ze skórką, łupiną). Nazwa w trzech formach: 1 · 2–4 ·
            5+. Strona dobiera rozmiar, przy którym wychodzą całe sztuki — zaczyna od domyślnego.
        </p>
        <div
            class="sizes__grid sizes__cols"
            aria-hidden="true"
        >
            <span />
            <span>1 (np. mała)</span>
            <span>2–4</span>
            <span>5+</span>
            <span>od g</span>
            <span>do g</span>
            <span>Domyślny</span>
            <span />
        </div>
        <div
            v-for="(s, i) in sizes"
            :key="s.id"
            v-bind="dnd.row(0, s.id)"
            class="sizes__row"
            :class="{ 'is-dragged': dnd.isDragged(s.id) }"
        >
            <span
                v-if="dnd.lineAt(0, s.id)"
                class="drop-line"
                :class="`drop-line--${dnd.lineAt(0, s.id)}`"
                aria-hidden="true"
            />
            <div class="sizes__grid">
                <button
                    type="button"
                    class="drag-handle"
                    aria-label="Zmień kolejność: przeciągnij albo użyj strzałek ↑ ↓"
                    title="Przeciągnij"
                    v-bind="dnd.handle(0, s.id)"
                >
                    <svg
                        width="10"
                        height="14"
                        viewBox="0 0 10 14"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <circle
                            v-for="(c, ci) in [
                                [3, 3],
                                [7, 3],
                                [3, 7],
                                [7, 7],
                                [3, 11],
                                [7, 11],
                            ]"
                            :key="ci"
                            :cx="c[0]"
                            :cy="c[1]"
                            r="1.2"
                        />
                    </svg>
                </button>
                <label
                    v-for="(name, k) in FORMS"
                    :key="k"
                    :for="`${uid}-${s.id}-f${k}`"
                >
                    <span class="sr-only">Rozmiar {{ i + 1 }}, forma {{ name }}</span>
                    <input
                        :id="`${uid}-${s.id}-f${k}`"
                        v-model="s.forms[k]"
                        class="input sizes__input"
                        :class="{ 'is-invalid': err(i, `forms[${k}]`) }"
                        :aria-invalid="!!err(i, `forms[${k}]`) || undefined"
                        :aria-describedby="err(i, `forms[${k}]`) ? errId(i) : undefined"
                        :maxlength="MAX_SIZE_FORM_LEN"
                        autocomplete="off"
                    />
                </label>
                <label :for="`${uid}-${s.id}-min`">
                    <span class="sr-only">Rozmiar {{ i + 1 }}, waga od (g)</span>
                    <input
                        :id="`${uid}-${s.id}-min`"
                        v-model="s.min"
                        class="input input--mono sizes__input"
                        :class="{ 'is-invalid': err(i, 'gramsMin') }"
                        :aria-invalid="!!err(i, 'gramsMin') || undefined"
                        :aria-describedby="err(i, 'gramsMin') ? errId(i) : undefined"
                        inputmode="decimal"
                        autocomplete="off"
                    />
                </label>
                <label :for="`${uid}-${s.id}-max`">
                    <span class="sr-only">Rozmiar {{ i + 1 }}, waga do (g)</span>
                    <input
                        :id="`${uid}-${s.id}-max`"
                        v-model="s.max"
                        class="input input--mono sizes__input"
                        :class="{ 'is-invalid': err(i, 'gramsMax') }"
                        :aria-invalid="!!err(i, 'gramsMax') || undefined"
                        :aria-describedby="err(i, 'gramsMax') ? errId(i) : undefined"
                        inputmode="decimal"
                        autocomplete="off"
                    />
                </label>
                <label
                    class="radio sizes__default"
                    :for="`${uid}-${s.id}-def`"
                >
                    <input
                        :id="`${uid}-${s.id}-def`"
                        type="radio"
                        :name="`${uid}-default`"
                        :checked="s.isDefault"
                        @change="setDefaultSize(sizes, s.id)"
                    />
                    <span
                        class="box"
                        aria-hidden="true"
                    />
                    <span :class="{ 'sr-only': !s.isDefault }">
                        domyślny
                        <span class="sr-only">: {{ s.forms[0] || `rozmiar ${i + 1}` }}</span>
                    </span>
                </label>
                <button
                    type="button"
                    class="row-icon-btn"
                    :aria-label="`Usuń rozmiar ${s.forms[0].trim() || i + 1}`"
                    title="Usuń rozmiar"
                    @click="sizes = removeSizeRow(sizes, s.id)"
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
                v-if="rowErrors(i).length"
                :id="errId(i)"
                class="sizes__errs"
            >
                <UFieldError
                    v-for="e in rowErrors(i)"
                    :key="e"
                >
                    {{ e }}
                </UFieldError>
            </div>
        </div>
        <div
            v-bind="dnd.groupEnd(0)"
            class="sizes__end"
        >
            <span
                v-if="dnd.endLine(0)"
                class="drop-line drop-line--after"
                aria-hidden="true"
            />
        </div>
        <UFieldError v-if="errors.pieceSizes">{{ errors.pieceSizes }}</UFieldError>
        <div class="sizes__foot">
            <button
                type="button"
                class="add-link"
                @click="add"
            >
                + rozmiar
            </button>
            <span
                v-if="preview"
                class="sizes__preview"
            >
                Na stronie:
                <span class="sizes__preview-list">{{ preview }}</span>
            </span>
        </div>
    </div>
</template>

<style scoped>
.sizes-none {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 0 16px;
}
.sizes-none .add-link {
    align-self: baseline;
}
.sizes {
    margin-bottom: 4px;
    padding: 12px 14px;
    background: var(--bg);
    border: 1px solid var(--rule);
    border-radius: var(--r-lg);
}
.sizes__head {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 4px;
}
.sizes__title {
    font-size: 14px;
    font-weight: 600;
}
.sizes__opt {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.sizes__hint {
    margin: 0 0 10px;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--ink-muted);
}
.sizes__grid {
    display: grid;
    grid-template-columns: 20px repeat(3, minmax(0, 1fr)) 78px 78px 92px 30px;
    gap: 8px;
    align-items: center;
}
.sizes__cols {
    padding-bottom: 4px;
    font-size: 12px;
    color: var(--ink-muted);
}
.sizes__row {
    position: relative;
    padding: 4px 0;
}
.sizes__row.is-dragged {
    opacity: 0.4;
}
.sizes__input {
    width: 100%;
    padding: 8px 10px;
    font-size: 14px;
    background: var(--bg-alt);
}
.sizes__default {
    gap: 6px;
    font-size: 13px;
}
.sizes__default:has(input:focus-visible) .box {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
.sizes__errs {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 16px;
    padding: 4px 0 4px 28px;
}
.sizes__end {
    position: relative;
    min-height: 2px;
}
.sizes__foot {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0 16px;
}
.sizes__preview {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--ink-muted);
}
.sizes__preview-list {
    font-family: var(--font-mono);
    color: var(--ink-dim);
}
</style>
