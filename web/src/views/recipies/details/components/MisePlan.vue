<script lang="ts" setup>
import { computed, ref } from 'vue';

import { useMiseMeasure } from '../useMiseMeasure';

import MiseTiles from './MiseTiles.vue';
import MiseTrack from './MiseTrack.vue';

import type { IMiseTile } from '@/shared/utils/mise';
import {
    sideBySide,
    stackedScale,
    tileColumns,
    tileRows,
    TRACK_WIDTH,
    WIDE_FROM,
} from '@/shared/utils/miseLayout';
import {
    cellUnit,
    type IPlanRecipe,
    isShort,
    legend,
    plan,
    windowFoot,
    windowLength,
    windowTitle,
} from '@/shared/utils/misePlan';

// What to prepare before the start, what can wait and for how long, and what can't be done ahead. The length of a
// bar is time. The layout follows the width of the card: windows stand side by side only when nothing breaks inside.
const props = withDefaults(
    defineProps<{
        recipe: IPlanRecipe<IMiseTile>;
        /** Keys of ticked items. */
        done: string[];
        /** Cooking mode on a phone. */
        big?: boolean;
    }>(),
    { big: false }
);
const emit = defineEmits<{ toggle: [key: string] }>();

const root = ref<HTMLElement>();
const { width, measure } = useMiseMeasure(root, () => props.big);
const wide = computed(() => width.value >= WIDE_FROM);
const START_PAD = computed(() => (wide.value ? 28 : 24));

const parts = computed(() => plan(props.recipe));
const windows = computed(() => parts.value.windows);
const unit = computed(() => cellUnit(windows.value));
const note = computed(() => legend(windows.value));
const hasTrack = computed(() => windows.value.some((w) => !isShort(w)));

/** Runs of items with the same heading: steps done ahead by "when", things not to do ahead by step. */
function groupBy(items: IMiseTile[], label: (t: IMiseTile) => string) {
    const out: { label: string; items: IMiseTile[] }[] = [];
    for (const t of items) {
        const group = out.find((g) => g.label === label(t));
        if (group) group.items.push(t);
        else out.push({ label: label(t), items: [t] });
    }
    return out;
}
const day = computed(() => groupBy(parts.value.day, (t) => props.recipe.prep?.[t.before] ?? ''));
const fresh = computed(() =>
    groupBy(parts.value.fresh, (t) => `Dopiero przed krokiem ${t.before}.`)
);

const columns = (items: IMiseTile[], inset = 0) =>
    tileColumns(items, width.value - inset, wide.value, measure.value);

const side = computed(() => sideBySide(windows.value, width.value, measure.value));
const stacked = computed(() => {
    const cols = windows.value.map((w) => columns(w.items, TRACK_WIDTH));
    const px = stackedScale(
        windows.value,
        windows.value.map((w, i) => tileRows(w.items, cols[i]!)),
        props.big ? 100 : 92
    );
    return windows.value.map((w, i) => ({
        cols: cols[i]!,
        height: isShort(w) ? 0 : Math.round(windowLength(w) * px),
    }));
});
</script>

<template>
    <div
        ref="root"
        class="plan"
        :class="{ 'plan--big': big, 'plan--wide': wide }"
    >
        <template v-if="width">
            <div
                v-for="g in day"
                :key="g.label"
                class="plan__day"
            >
                <h4 class="plan__title">{{ g.label }}</h4>
                <MiseTiles
                    class="plan__tiles"
                    :items="g.items"
                    :done="done"
                    :label="g.label"
                    :cols="columns(g.items)"
                    :big="big"
                    @toggle="emit('toggle', $event)"
                />
            </div>

            <div
                v-if="parts.start.length"
                class="plan__start"
            >
                <h4 class="plan__title">Przygotuj przed startem</h4>
                <MiseTiles
                    class="plan__tiles"
                    :items="parts.start"
                    :done="done"
                    label="Przygotuj przed startem"
                    :cols="columns(parts.start, START_PAD)"
                    :big="big"
                    @toggle="emit('toggle', $event)"
                />
            </div>

            <div
                v-if="windows.length"
                class="plan__wait"
            >
                <h4 class="plan__title">Może poczekać</h4>
                <p
                    v-if="hasTrack"
                    class="plan__zero"
                >
                    Start
                </p>
                <div
                    class="plan__windows"
                    :class="side ? 'plan__windows--side' : 'plan__windows--stacked'"
                    :style="
                        side
                            ? {
                                  '--windows': side.widths
                                      .map((w) =>
                                          windows.length === 1
                                              ? `minmax(0, ${w}px)`
                                              : `minmax(0, ${w}fr)`
                                      )
                                      .join(' '),
                                  '--rows': side.rows,
                              }
                            : undefined
                    "
                >
                    <section
                        v-for="(w, i) in windows"
                        :key="w.before"
                        class="window"
                        :style="side ? undefined : { minHeight: `${stacked[i]!.height}px` }"
                    >
                        <MiseTrack
                            v-if="!isShort(w)"
                            :window="w"
                            :unit="unit"
                            :vertical="!side"
                        />
                        <span
                            v-else
                            aria-hidden="true"
                        />
                        <div class="window__body">
                            <p class="window__title">{{ windowTitle(w) }}</p>
                            <MiseTiles
                                :items="w.items"
                                :done="done"
                                :label="windowTitle(w)"
                                :cols="side ? side.cols[i]! : stacked[i]!.cols"
                                :tile="side ? side.tiles[i] : null"
                                :rows="side ? side.rows : 0"
                                :big="big"
                                @toggle="emit('toggle', $event)"
                            />
                            <p class="window__foot">
                                <span
                                    v-for="f in windowFoot(w)"
                                    :key="f"
                                    class="window__part"
                                >
                                    {{ f }}
                                </span>
                            </p>
                        </div>
                    </section>
                </div>
                <p
                    v-if="note"
                    class="plan__legend"
                >
                    {{ note }}
                </p>
            </div>

            <div
                v-if="fresh.length"
                class="plan__fresh"
            >
                <h4 class="plan__title plan__title--fresh">Tego nie rób wcześniej</h4>
                <template
                    v-for="g in fresh"
                    :key="g.label"
                >
                    <p class="plan__only">{{ g.label }}</p>
                    <MiseTiles
                        :items="g.items"
                        :done="done"
                        :label="`Tego nie rób wcześniej. ${g.label}`"
                        :cols="wide ? 2 : 1"
                        :big="big"
                        @toggle="emit('toggle', $event)"
                    />
                </template>
            </div>
        </template>
    </div>
</template>

<style scoped>
.plan__title {
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -0.3px;
    line-height: 1.3;
}
.plan--big .plan__title {
    font-size: 21px;
}
.plan__title--fresh {
    color: var(--prep);
}
.plan__tiles {
    margin-top: 9px;
}
.plan__day {
    margin-bottom: 14px;
}
.plan__start {
    padding: 12px;
    background: var(--accent-soft);
    border-radius: var(--r-xl);
}
.plan--wide .plan__start {
    padding: 14px;
}
.plan__wait,
.plan__fresh {
    margin-top: 16px;
}
.plan__zero {
    margin: 12px 0 -7px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-muted);
}
.plan__windows {
    margin-top: 14px;
}
/* bar, title, tiles and foot share their rows in all windows */
.plan__windows--side {
    display: grid;
    grid-template-columns: var(--windows);
    grid-template-rows: auto auto repeat(var(--rows), 1fr) auto;
    column-gap: 14px;
}
.plan__windows--side .window {
    display: grid;
    grid-row: 1 / -1;
    grid-template-rows: subgrid;
    grid-template-columns: minmax(0, 1fr);
}
.plan__windows--side .window__body {
    display: contents;
}
.plan__windows--side .window__title {
    margin: 9px 0 8px;
}
.plan__windows--side .window__foot {
    margin-top: 1px;
}
.plan__windows--stacked .window {
    display: grid;
    grid-template-columns: 16px minmax(0, 1fr);
    column-gap: 12px;
}
.plan__windows--stacked .window + .window {
    margin-top: 14px;
}
.plan__windows--stacked .window__title {
    margin: 0 0 7px;
}
.window__title {
    font-size: 17.5px;
    font-weight: 600;
    letter-spacing: -0.3px;
    line-height: 1.3;
}
.plan--big .window__title {
    font-size: 20px;
}
.window__foot {
    margin: 8px 0 0;
    font-size: 13.5px;
    line-height: 1.4;
    color: var(--ink-dim);
}
.window__foot:empty {
    display: none;
}
/* the line wraps only between its parts */
.window__part {
    display: inline-block;
    margin-right: 12px;
}
.plan__legend {
    margin: 12px 0 0;
    font-size: 12.5px;
    line-height: 1.4;
    color: var(--ink-muted);
}
.plan__only {
    margin: 2px 0 8px;
    font-size: 14px;
    line-height: 1.45;
    color: var(--ink-dim);
}
.tiles + .plan__only {
    margin-top: 12px;
}
</style>
