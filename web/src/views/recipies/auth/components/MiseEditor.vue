<script lang="ts" setup>
import { computed, nextTick } from 'vue';

import { blankMise, type IMiseIssue, type IMiseRow, MISE_WARN_LEN, stepExcerpt } from '../miseForm';
import type { IStepItem } from '../recipeForm';
import type { IRefRow } from '../stepRefsForm';

import StepTextEditor from './StepTextEditor.vue';

import WarnIcon from '@/components/WarnIcon.vue';
import { useListDnd } from '@/composables/useListDnd';
import { pluralPL } from '@/shared/utils/quantity';
import { type IRefContext, stepRefs, visibleLength } from '@/shared/utils/stepRefs';

// "Mise en place": one action per row and its moment. The moment points at a step, not at a number, so the numbers
// follow when steps are reordered. ✕ without confirmation (nothing is saved until "Zapisz"); blank rows are skipped.
const items = defineModel<IMiseRow[]>({ required: true });
const props = defineProps<{
    /** Steps in editor order (continuous numbering). */
    steps: IStepItem[];
    /** Ingredient rows a ref can point to. */
    rows: IRefRow[];
    /** For the length counter and "reszta": refs as shown at the default servings. */
    refCtx: IRefContext;
    /** Errors per row. */
    issues: IMiseIssue[][];
    /** Ingredient rows whose fractions here add up to more than the whole. */
    overused: Set<string>;
    /** Why it can't be saved or published; shown after an attempt. */
    error?: string;
}>();

const dnd = useListDnd(computed(() => [{ id: 0, items: items.value }]));

const options = computed(() =>
    props.steps.map((s, i) => ({ id: s.id, text: s.text.trim(), n: i + 1 }))
);
const known = (id: number | null) => id === null || props.steps.some((s) => s.id === id);

function setMoment(m: IMiseRow, value: string) {
    m.before = value === 'start' ? null : Number(value);
}

const badMoment = (i: number) =>
    !!props.issues[i]?.some((x) => x.kind === 'step' || x.kind === 'blank-step');
const badText = (i: number) =>
    !!props.issues[i]?.some((x) => x.kind === 'ing' || x.kind === 'long');
const len = (m: IMiseRow) => visibleLength(m.text, props.refCtx);
const overusedIn = (m: IMiseRow) =>
    [...new Set(stepRefs(m.text).map((r) => r.key))]
        .filter((k) => props.overused.has(k))
        .map((k) => props.rows.find((r) => r.key === k)?.name)
        .filter(Boolean);

/** A new row starts with the previous row's moment. */
async function addRow() {
    const prev = items.value[items.value.length - 1];
    const row = { ...blankMise(), before: prev && known(prev.before) ? prev.before : null };
    items.value.push(row);
    await nextTick();
    document.getElementById(`mise-text-${row.id}`)?.focus();
}
</script>

<template>
    <div class="mise-editor">
        <div
            v-for="(m, i) in items"
            :key="m.id"
            v-bind="dnd.row(0, m.id)"
            class="mise-item"
            :class="{ 'is-dragged': dnd.isDragged(m.id) }"
        >
            <span
                v-if="dnd.lineAt(0, m.id)"
                class="drop-line"
                :class="`drop-line--${dnd.lineAt(0, m.id)}`"
                aria-hidden="true"
            />
            <button
                type="button"
                class="drag-handle mise-item__handle"
                aria-label="Zmień kolejność: przeciągnij albo użyj strzałek ↑ ↓"
                title="Przeciągnij"
                v-bind="dnd.handle(0, m.id)"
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
            <div class="mise-item__when">
                <label
                    :for="`mise-when-${m.id}`"
                    class="sr-only"
                >
                    Przygotowanie {{ i + 1 }}: kiedy
                </label>
                <select
                    :id="`mise-when-${m.id}`"
                    class="select mise-item__select"
                    :class="{ 'is-invalid': badMoment(i) }"
                    :value="m.before === null ? 'start' : known(m.before) ? String(m.before) : ''"
                    :aria-invalid="badMoment(i) || undefined"
                    :aria-describedby="issues[i]?.length ? `mise-msg-${m.id}` : undefined"
                    @change="setMoment(m, ($event.target as HTMLSelectElement).value)"
                >
                    <option
                        v-if="!known(m.before)"
                        value=""
                        disabled
                    >
                        Wybierz moment
                    </option>
                    <option value="start">Na start</option>
                    <option
                        v-for="o in options"
                        :key="o.id"
                        :value="String(o.id)"
                        :disabled="!o.text"
                    >
                        Przed krokiem {{ o.n }} · {{ stepExcerpt(o.text) || '(bez treści)' }}
                    </option>
                </select>
            </div>
            <div class="mise-item__body">
                <StepTextEditor
                    v-model="m.text"
                    :rows="rows"
                    :terms="[]"
                    :term-marks="false"
                    :field-id="`mise-text-${m.id}`"
                    :label="`Przygotowanie ${i + 1}: co zrobić`"
                    :describedby="`mise-msg-${m.id}`"
                    placeholder="Cebulę pokrój w grubą kostkę"
                    :warn="len(m) > MISE_WARN_LEN"
                    :broken="badText(i)"
                />
                <div
                    :id="`mise-msg-${m.id}`"
                    class="mise-item__msgs"
                >
                    <p
                        v-for="x in issues[i]"
                        :key="x.kind"
                        class="mise-item__msg is-error"
                    >
                        <WarnIcon :size="14" />
                        <span>{{ x.text }}</span>
                    </p>
                    <p
                        v-if="len(m) > MISE_WARN_LEN && !issues[i]?.some((x) => x.kind === 'long')"
                        class="mise-item__msg"
                    >
                        Długie: {{ len(m) }} {{ pluralPL(len(m), 'znak', 'znaki', 'znaków') }},
                        najlepiej do {{ MISE_WARN_LEN }}. Podziel na dwa przygotowania albo zostaw
                        szczegóły w kroku.
                    </p>
                    <p
                        v-if="overusedIn(m).length"
                        class="mise-item__msg"
                    >
                        Części składnika „{{ overusedIn(m).join('”, „') }}” w przygotowaniach dają
                        więcej niż całość albo nie zostawiają nic na „resztę”.
                    </p>
                </div>
            </div>
            <button
                type="button"
                class="row-icon-btn mise-item__del"
                :aria-label="`Usuń przygotowanie ${i + 1}`"
                :title="`Usuń przygotowanie ${i + 1}`"
                @click="items.splice(i, 1)"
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
            v-bind="dnd.groupEnd(0)"
            class="mise-editor__end"
        >
            <span
                v-if="dnd.endLine(0)"
                class="drop-line drop-line--after"
                aria-hidden="true"
            />
        </div>
        <button
            type="button"
            class="btn btn--secondary mise-editor__add"
            @click="addRow"
        >
            + Przygotowanie
        </button>
        <div
            v-if="error"
            class="mise-editor__alert"
            role="alert"
        >
            <WarnIcon class="mise-editor__warn" />
            <span>{{ error }}</span>
        </div>
    </div>
</template>

<style scoped>
.mise-editor {
    display: flex;
    flex-direction: column;
}
.mise-item {
    position: relative;
    display: grid;
    grid-template-columns: 20px 210px minmax(0, 1fr) 30px;
    gap: 10px;
    align-items: start;
    padding: 10px 0;
    border-bottom: 1px solid var(--rule);
}
.mise-item.is-dragged {
    opacity: 0.4;
}
.mise-item__handle,
.mise-item__del {
    margin-top: 6px;
}
.mise-item__select {
    width: 100%;
    height: 43px;
    font-size: 14px;
    text-overflow: ellipsis;
}
.mise-item__select.is-invalid {
    border-color: var(--danger);
    color: var(--danger);
}
/* one line high until the text wraps */
.mise-item :deep(.step-editor__field) {
    min-height: 43px;
    padding: 8px 12px;
    line-height: 1.65;
}
.mise-item :deep(.step-editor__ph) {
    top: 9px;
    line-height: 1.65;
}
.mise-item__msg {
    display: flex;
    gap: 6px;
    margin: 6px 0 0;
    font-size: 13px;
    line-height: 1.45;
    color: var(--prep);
}
.mise-item__msg.is-error {
    color: var(--danger);
}
.mise-editor__end {
    position: relative;
    min-height: 2px;
}
.mise-editor__add {
    align-self: flex-start;
    margin-top: 12px;
}
.mise-editor__alert {
    display: flex;
    gap: 10px;
    margin-top: 18px;
    padding: 10px 12px;
    border: 1px solid var(--danger);
    border-radius: var(--r-lg);
    background: var(--danger-soft);
    font-size: 14px;
    line-height: 1.5;
}
.mise-editor__warn {
    margin-top: 3px;
    color: var(--danger);
}
</style>
