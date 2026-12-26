<script lang="ts" setup>
import { computed, ref } from 'vue';

import { useMiseMeasure } from '../useMiseMeasure';

import MiseTiles from './MiseTiles.vue';
import MiseTrack from './MiseTrack.vue';

import type { IMiseTile } from '@/shared/utils/mise';
import { tileColumns, WIDE_FROM } from '@/shared/utils/miseLayout';
import { cellUnit, type IAhead, type IPlanRecipe, plan } from '@/shared/utils/misePlan';

// Under a step in cooking mode: the nearest thing that isn't ready and how much time is left for it. No clock runs;
// the time is counted from the start of the step on the screen.
const props = defineProps<{ ahead: IAhead<IMiseTile>; recipe: IPlanRecipe<IMiseTile> }>();
const emit = defineEmits<{ toggle: [key: string] }>();

const root = ref<HTMLElement>();
const { width, measure } = useMiseMeasure(root, () => false);
const unit = computed(() => cellUnit(plan(props.recipe).windows));
const cols = computed(() =>
    tileColumns(props.ahead.items, width.value, width.value >= WIDE_FROM, measure.value)
);
</script>

<template>
    <div class="mise-ahead">
        <div
            ref="root"
            class="mise-ahead__box"
        >
            <MiseTrack
                v-if="ahead.known && ahead.window"
                class="mise-ahead__track"
                :window="ahead.window"
                :unit="unit"
                :left="ahead.left"
            />
            <p class="mise-ahead__title">{{ ahead.title }}</p>
            <p
                v-if="ahead.known"
                class="mise-ahead__step"
            >
                do kroku {{ ahead.before }}
            </p>
            <MiseTiles
                class="mise-ahead__tiles"
                :items="ahead.items"
                :done="[]"
                :label="ahead.title"
                :cols="cols"
                @toggle="emit('toggle', $event)"
            />
        </div>
    </div>
</template>

<style scoped>
.mise-ahead__box {
    padding-top: 12px;
    border-top: 1px solid var(--rule-strong);
}
.mise-ahead__track {
    margin-bottom: 9px;
}
.mise-ahead__title {
    line-height: 1.3;
    font-size: 19px;
    font-weight: 600;
    letter-spacing: -0.3px;
}
.mise-ahead__step {
    line-height: 1.4;
    margin-top: 1px;
    font-size: 14px;
    color: var(--ink-dim);
}
.mise-ahead__tiles {
    margin-top: 9px;
}
</style>
