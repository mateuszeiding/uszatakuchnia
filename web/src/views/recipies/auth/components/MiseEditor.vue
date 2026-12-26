<script lang="ts" setup>
import { computed, nextTick } from 'vue';

import { autoWhen, blankMise, type IMiseIssue, type IMiseRow, MISE_WARN_LEN } from '../miseForm';
import type { IStepItem } from '../recipeForm';
import type { IRefRow } from '../stepRefsForm';

import MiseAdd from './MiseAdd.vue';
import StepTextEditor from './StepTextEditor.vue';

import WarnIcon from '@/components/WarnIcon.vue';
import { useListDnd } from '@/composables/useListDnd';
import { type IMiseTile, MAX_HOW_LEN } from '@/shared/utils/mise';
import type { IPlanRecipe, MiseWhen } from '@/shared/utils/misePlan';
import { pluralPL } from '@/shared/utils/quantity';
import { type IRefContext, refToken, stepRefs, visibleLength } from '@/shared/utils/stepRefs';
import MiseCard from '@/views/recipies/details/components/MiseCard.vue';

// "Mise en place": what, how, for which step and when, with the reader's card below. A row points at a step, not at
// a number, so the numbers follow when steps are reordered. ✕ without confirmation (nothing is saved until "Zapisz");
// blank rows are skipped.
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
    /** The plan as the reader will see it. */
    plan: IPlanRecipe<IMiseTile>;
    /** Why it can't be saved or published; shown after an attempt. */
    error?: string;
}>();

const dnd = useListDnd(computed(() => [{ id: 0, items: items.value }]));

/** Id of the step shown as chosen; '' = the step was removed. */
const stepOf = (m: IMiseRow) => {
    const id = m.before ?? props.steps[0]?.id;
    return props.steps.some((s) => s.id === id) ? String(id) : '';
};

const badMoment = (i: number) =>
    !!props.issues[i]?.some((x) => x.kind === 'step' || x.kind === 'blank-step');
const badText = (i: number) =>
    !!props.issues[i]?.some((x) => ['ing', 'long', 'no-text'].includes(x.kind));
const len = (m: IMiseRow) => visibleLength(m.text, props.refCtx);
const overusedIn = (m: IMiseRow) =>
    [...new Set(stepRefs(m.text).map((r) => r.key))]
        .filter((k) => props.overused.has(k))
        .map((k) => props.rows.find((r) => r.key === k)?.name)
        .filter(Boolean);

/** key: the ingredient, needed for the first step that mentions it; null = something outside the ingredients. */
async function addRow(key: string | null) {
    const step =
        props.steps.find((s) => stepRefs(s.text).some((r) => r.key === key)) ?? props.steps[0];
    const row: IMiseRow = {
        ...blankMise(),
        text: key ? refToken(key, null) : '',
        before: step?.id ?? null,
    };
    items.value.push(row);
    await nextTick();
    document.getElementById(`mise-${key ? 'how' : 'text'}-${row.id}`)?.focus();
}
</script>

<template>
    <div class="mise-editor">
        <div
            v-if="items.length"
            class="mise-editor__head"
            aria-hidden="true"
        >
            <span>Składnik</span>
            <span>Jak, krótko</span>
        </div>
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
            <StepTextEditor
                v-model="m.text"
                :rows="rows"
                :terms="[]"
                :term-marks="false"
                :field-id="`mise-text-${m.id}`"
                :label="`Przygotowanie ${i + 1}: składnik`"
                :describedby="`mise-msg-${m.id}`"
                placeholder="@składnik"
                :warn="len(m) > MISE_WARN_LEN"
                :broken="badText(i)"
            />
            <label class="mise-item__how">
                <span class="sr-only">Przygotowanie {{ i + 1 }}: jak, krótko</span>
                <input
                    :id="`mise-how-${m.id}`"
                    v-model="m.how"
                    class="input mise-item__input"
                    :maxlength="MAX_HOW_LEN"
                />
            </label>
            <div class="mise-item__second">
                <span aria-hidden="true">Potrzebne do</span>
                <select
                    class="select mise-item__input mise-item__step"
                    :aria-label="`Przygotowanie ${i + 1}: do którego kroku`"
                    :class="{ 'is-invalid': badMoment(i) }"
                    :value="stepOf(m)"
                    :aria-invalid="badMoment(i) || undefined"
                    :aria-describedby="issues[i]?.length ? `mise-msg-${m.id}` : undefined"
                    @change="m.before = Number(($event.target as HTMLSelectElement).value)"
                >
                    <option
                        v-if="!stepOf(m)"
                        value=""
                        disabled
                    >
                        wybierz
                    </option>
                    <option
                        v-for="(s, n) in steps"
                        :key="s.id"
                        :value="String(s.id)"
                    >
                        krok {{ n + 1 }}
                    </option>
                </select>
                <span aria-hidden="true">Kiedy przygotować</span>
                <select
                    class="select mise-item__input mise-item__when"
                    :aria-label="`Przygotowanie ${i + 1}: kiedy przygotować`"
                    :class="{ 'is-chosen': m.when }"
                    :value="m.when ?? ''"
                    @change="
                        m.when = (($event.target as HTMLSelectElement).value ||
                            null) as MiseWhen | null
                    "
                >
                    <option value="">{{ autoWhen(plan, m.key) }}</option>
                    <option value="start">zawsze przed startem</option>
                    <option value="later">zawsze może poczekać</option>
                    <option value="fresh">nie da się wcześniej</option>
                </select>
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
        <MiseAdd
            class="mise-editor__add"
            :rows="rows"
            @pick="addRow"
        />
        <div
            v-if="error"
            class="mise-editor__alert"
            role="alert"
        >
            <WarnIcon class="mise-editor__warn" />
            <span>{{ error }}</span>
        </div>
        <template v-if="plan.items.length">
            <h3 class="mise-editor__preview-title">Tak zobaczy to czytelnik</h3>
            <div
                class="mise-editor__preview"
                inert
            >
                <MiseCard
                    on
                    :recipe="plan"
                    :done="[]"
                />
            </div>
        </template>
    </div>
</template>

<style scoped>
.mise-editor {
    display: flex;
    flex-direction: column;
}
.mise-editor__head,
.mise-item {
    display: grid;
    grid-template-columns: 16px minmax(0, 1.2fr) minmax(0, 1fr) 30px;
    gap: 6px 8px;
    align-items: start;
}
.mise-editor__head {
    margin-bottom: 4px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-dim);
}
.mise-editor__head span:first-child {
    grid-column: 2;
}
.mise-item {
    position: relative;
    padding: 10px 0;
    border-top: 1px solid var(--rule);
}
/* the form column is too narrow for four fields in one line: a chip or "może poczekać, ok. 20–25 min" got cut */
.mise-item__second {
    grid-column: 2 / -2;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-dim);
    white-space: nowrap;
}
.mise-item__second .mise-item__step {
    width: 100px;
    margin-right: 8px;
}
.mise-item__second .mise-item__when {
    flex: 1;
    min-width: 0;
}
.mise-item__msgs {
    grid-column: 2 / -2;
}
.mise-item.is-dragged {
    opacity: 0.4;
}
.mise-item__handle,
.mise-item__del {
    margin-top: 5px;
}
.mise-item__input {
    width: 100%;
    height: 40px;
    padding-left: 10px;
    font-size: 14px;
    text-overflow: ellipsis;
}
.mise-item__input.is-invalid {
    border-color: var(--danger);
    color: var(--danger);
}
.mise-item__input.is-chosen {
    border-color: var(--accent);
}
/* one line high until the text wraps */
.mise-item :deep(.step-editor__field) {
    min-height: 40px;
    padding: 7px 10px;
    font-size: 14.5px;
    line-height: 1.6;
}
.mise-item :deep(.step-editor__ph) {
    top: 8px;
    left: 11px;
    font-size: 14.5px;
    line-height: 1.6;
}
.mise-item__del {
    grid-area: 1 / 4;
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
    margin-top: 8px;
}
.mise-editor__preview-title {
    margin: 18px 0 8px;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-dim);
}
.mise-editor__preview {
    max-width: 660px;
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
