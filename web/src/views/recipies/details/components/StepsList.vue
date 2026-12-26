<script lang="ts" setup>
import { computed, nextTick } from 'vue';

import { bySection, leadText } from '../recipeView';

import MiseCard from './MiseCard.vue';
import MiseNote from './MiseNote.vue';
import StepHints from './StepHints.vue';

import BulbIcon from '@/components/BulbIcon.vue';
import StepText from '@/components/StepText.vue';
import type { RecipeDto } from '@/data/dtos/recipe/RecipeDto';
import { type IMiseTile, miseLeft } from '@/shared/utils/mise';
import type { IPlanRecipe } from '@/shared/utils/misePlan';
import { stepProgress } from '@/shared/utils/progress';
import type { IRefContext } from '@/shared/utils/stepRefs';

const props = defineProps<{
    /** null = loading. */
    recipe: RecipeDto | null;
    /** Quantities in step text; missing while loading. */
    refs?: IRefContext;
    done: number[];
    canReset: boolean;
    /** "Mise en place": the switch, the preparations and ticked keys. */
    miseOn?: boolean;
    mise?: IPlanRecipe<IMiseTile>;
    miseDone?: string[];
}>();
const emit = defineEmits<{
    toggle: [stepNo: number];
    cook: [];
    reset: [];
    'update:miseOn': [on: boolean];
    'toggle-mise': [key: string];
}>();

const sections = computed(() => bySection(props.recipe?.steps ?? []));
// "N z M": mandatory steps only, so the recipe is done without the optional ones
const progress = computed(() => stepProgress(props.recipe?.steps ?? [], props.done));
const total = computed(() => progress.value.total);
const hasSteps = computed(() => (props.recipe?.steps.length ?? 0) > 0);
// above a step: only what could wait; things from before the start don't come back
const miseNotes = computed(() =>
    props.miseOn && props.mise ? miseLeft(props.mise, props.miseDone ?? []) : []
);
const miseFor = (stepNo: number) => miseNotes.value.filter((m) => m.before === stepNo);
/** The note above the step is gone: the focus goes to the step itself. */
async function focusStep(stepNo: number) {
    await nextTick();
    document
        .querySelector<HTMLElement>(`#step-${stepNo} .step__check`)
        ?.focus({ preventScroll: true });
}
const oldTip = computed(() => props.recipe?.tip?.trim() ?? '');
const doneCount = computed(() => progress.value.done);
</script>

<template>
    <section
        aria-labelledby="h-steps"
        :aria-busy="!recipe"
        :inert="!recipe"
    >
        <div class="steps-head">
            <div class="steps-head__row">
                <h2
                    id="h-steps"
                    class="steps-head__title"
                >
                    Kroki
                </h2>
                <div class="steps-head__actions">
                    <span
                        v-if="!recipe"
                        class="steps-head__count"
                    >
                        <span class="sk steps-sk__count" />
                    </span>
                    <span
                        v-else
                        class="steps-head__count"
                    >
                        {{ doneCount }} z {{ total }}
                    </span>
                    <button
                        v-if="hasSteps || !recipe"
                        type="button"
                        class="btn btn--accent"
                        @click="emit('cook')"
                    >
                        Tryb gotowania
                    </button>
                </div>
            </div>
            <div
                class="steps-progress"
                role="progressbar"
                aria-label="Postęp kroków"
                aria-valuemin="0"
                :aria-valuemax="total"
                :aria-valuenow="doneCount"
            >
                <div
                    class="steps-progress__fill"
                    :style="{ width: `${total ? (doneCount / total) * 100 : 0}%` }"
                />
            </div>
        </div>

        <aside
            v-if="oldTip"
            class="before"
            aria-labelledby="h-before"
        >
            <h3
                id="h-before"
                class="steps__group"
            >
                Zanim zaczniesz
            </h3>
            <p class="before__row">
                <span class="before__icon"><BulbIcon /></span>
                <span class="before__text">{{ oldTip }}</span>
            </p>
        </aside>

        <MiseCard
            v-if="mise?.items.length"
            :class="{ 'mise-gap': sections[0]?.label }"
            :on="!!miseOn"
            :recipe="mise"
            :done="miseDone ?? []"
            @update:on="emit('update:miseOn', $event)"
            @toggle="emit('toggle-mise', $event)"
        />

        <div class="steps">
            <ol
                v-if="!recipe"
                class="steps__list"
                aria-hidden="true"
            >
                <li
                    v-for="n in 3"
                    :key="n"
                    class="step"
                >
                    <span class="step__check">{{ n }}</span>
                    <div class="step__body">
                        <p class="step__text">
                            <span class="sk steps-sk__line" />
                            <span class="sk steps-sk__line steps-sk__line--short" />
                        </p>
                    </div>
                </li>
            </ol>
            <div
                v-for="(sec, si) in sections"
                :key="si"
            >
                <h3
                    v-if="sec.label"
                    class="steps__group"
                >
                    {{ sec.label }}
                </h3>
                <ol class="steps__list">
                    <li
                        v-for="s in sec.items"
                        :key="s.stepNo"
                    >
                        <div
                            :id="`step-${s.stepNo}`"
                            class="step"
                            :class="{
                                'is-done': done.includes(s.stepNo),
                                'is-prep': s.prep,
                                'is-optional': s.optional,
                            }"
                        >
                            <MiseNote
                                v-if="miseFor(s.stepNo).length"
                                class="step__mise"
                                :step="s.stepNo"
                                :items="miseFor(s.stepNo)"
                                @toggle="emit('toggle-mise', $event)"
                                @empty="focusStep(s.stepNo)"
                            />
                            <button
                                type="button"
                                role="checkbox"
                                class="step__check"
                                :aria-checked="done.includes(s.stepNo)"
                                :aria-label="`Krok ${s.stepNo}${s.optional ? ' (opcjonalny)' : ''}: oznacz jako zrobiony`"
                                @click="emit('toggle', s.stepNo)"
                            >
                                <svg
                                    v-if="done.includes(s.stepNo)"
                                    width="20"
                                    height="20"
                                    viewBox="0 0 22 22"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M5 11.5L9.5 16L17 7"
                                        stroke="#fff"
                                        stroke-width="2.4"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                                <template v-else>{{ s.stepNo }}</template>
                            </button>
                            <div class="step__body">
                                <div
                                    v-if="s.prep || s.optional"
                                    class="step__labels"
                                >
                                    <em
                                        v-if="s.optional"
                                        class="step__opt"
                                    >
                                        (opcjonalnie)
                                    </em>
                                    <span
                                        v-if="s.prep"
                                        class="step__prep"
                                    >
                                        Przygotuj wcześniej{{
                                            s.prepLead ? ` · ${leadText(s)}` : ''
                                        }}
                                    </span>
                                </div>
                                <p class="step__text">
                                    <StepText
                                        v-if="refs"
                                        :text="s.text"
                                        :ctx="refs"
                                    />
                                </p>
                                <StepHints
                                    :hints="s.hints"
                                    :refs="refs"
                                    :done="done.includes(s.stepNo)"
                                />
                            </div>
                        </div>
                    </li>
                </ol>
            </div>
        </div>

        <!-- "Odznacz wszystko" at the end of the steps: no confirmation, "Cofnij" in the toast -->
        <div
            v-if="recipe && hasSteps"
            class="uncheck"
        >
            <button
                type="button"
                class="btn btn--secondary uncheck__btn"
                :disabled="!canReset"
                aria-describedby="uncheck-note"
                @click="emit('reset')"
            >
                <svg
                    width="15"
                    height="15"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M3.5 6.5h6.2a3.3 3.3 0 010 6.6H6.5M6 3.8L3.3 6.5 6 9.2"
                        stroke="currentColor"
                        stroke-width="1.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
                Odznacz wszystko
            </button>
            <span
                id="uncheck-note"
                class="uncheck__note"
            >
                {{
                    mise?.items.length
                        ? 'Odznacza składniki, kroki i przygotowania.'
                        : 'Odznacza składniki i kroki.'
                }}
                Porcje i zamienniki zostają.
            </span>
        </div>
    </section>
</template>

<style scoped>
/* skeleton: fills in the text lines (17 px × 1.6) */
.steps-sk__line {
    display: block;
    height: 27.2px;
    background-clip: content-box;
    padding: 7px 0;
    width: 88%;
}
.steps-sk__line--short {
    width: 52%;
}
.steps-sk__count {
    display: inline-block;
    width: 36px;
    height: 11px;
    vertical-align: middle;
}
.steps-head {
    margin-bottom: 22px;
}
.steps-head__row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
}
.steps-head__title {
    font-size: 32px;
    font-weight: 500;
    letter-spacing: -1px;
}
.steps-head__actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
}
.steps-head__count {
    font-size: 13px;
    color: var(--ink-muted);
}
.steps-progress {
    margin-top: 18px;
    height: 4px;
    background: var(--rule);
    border-radius: var(--r-pill);
    overflow: hidden;
}
.steps-progress__fill {
    height: 100%;
    background: var(--accent);
    transition: width 0.25s;
}
.steps {
    display: flex;
    flex-direction: column;
    gap: 28px;
}
.mise-gap {
    margin-bottom: 24px; /* a stage heading comes next */
}
.steps__group {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
    letter-spacing: 0.5px;
    text-transform: uppercase;
    font-weight: 600;
    margin-bottom: 12px;
}
.steps__list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.step {
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-xl);
    padding: 18px 20px;
    display: grid;
    grid-template-columns: 48px minmax(0, 1fr);
    gap: 18px;
    align-items: start;
}
.step.is-prep {
    border-color: var(--prep-line);
}
.step.is-done {
    background: var(--bg);
    border-color: var(--rule);
}
.step__check {
    width: 48px;
    height: 48px;
    border-radius: var(--r-xl);
    background: var(--bg);
    border: 1.5px solid var(--rule-strong);
    color: var(--accent);
    font-size: 20px;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
}
/* optional: dashed number square (checked looks as usual) */
.step.is-optional:not(.is-done) .step__check {
    border-style: dashed;
}
.step.is-done .step__check {
    background: var(--accent);
    border-color: var(--accent);
}
.step__body {
    padding-top: 4px;
}
/* in line with the step text */
.step__mise {
    grid-column: 2;
}
.step__labels {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;
    margin-bottom: 6px;
}
.step__opt {
    font-size: 13px;
    color: var(--ink-muted);
}
.step__prep {
    font-size: 12px;
    font-weight: 600;
    color: var(--prep);
}
.step__text {
    font-size: 17px;
    line-height: 1.6;
    text-wrap: pretty;
}
.step.is-done .step__text {
    color: var(--ink-muted);
    text-decoration: line-through;
}
.before {
    margin-bottom: 28px;
    padding: 18px 20px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-xl);
}
.before__row {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr);
    gap: 10px;
    align-items: start;
}
.before__icon {
    display: inline-flex;
    padding-top: 3px;
    color: var(--accent);
}
.before__text {
    font-size: 15px;
    line-height: 1.5;
    color: var(--ink-dim);
    text-wrap: pretty;
}

.uncheck {
    margin-top: 20px;
    padding-top: 16px;
    border-top: 1px solid var(--rule);
    display: flex;
    align-items: center;
    gap: 16px;
}
.uncheck__btn {
    min-height: 44px;
    font-size: 15px;
    gap: 8px;
}
.uncheck__btn:disabled,
.uncheck__btn:disabled:hover {
    opacity: 0.45;
    cursor: default;
    background: var(--bg-alt);
}
.uncheck__note {
    font-size: 13px;
    line-height: 1.45;
    color: var(--ink-muted);
}

@media (max-width: 900px) {
    .uncheck {
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
    }
    .steps-head__actions .btn--accent {
        padding: 12px 18px;
    }
    .step {
        padding: 16px;
        gap: 14px;
        grid-template-columns: 44px minmax(0, 1fr);
    }
    .step__check {
        width: 44px;
        height: 44px;
    }
}
</style>
