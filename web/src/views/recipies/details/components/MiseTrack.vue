<script lang="ts" setup>
import { computed } from 'vue';

import { cells, type ISpan } from '@/shared/utils/misePlan';

// A window of time as a bar: full cell = certain, light = possible, dashed at the front = a step without a time.
const props = withDefaults(
    defineProps<{
        window: ISpan;
        /** Minutes in one cell. */
        unit: number;
        vertical?: boolean;
        /** Cooking mode: minutes to go; the cells before are greyed out. */
        left?: number;
    }>(),
    { vertical: false, left: undefined }
);
const list = computed(() => cells(props.window, props.unit, props.left));
</script>

<template>
    <div
        class="mise-track"
        :class="{ 'mise-track--vertical': vertical }"
        aria-hidden="true"
    >
        <span
            v-if="window.gap"
            class="mise-track__gap"
        />
        <span
            v-for="(c, i) in list"
            :key="i"
            class="mise-track__cell"
            :class="`is-${c}`"
        />
    </div>
</template>

<style scoped>
.mise-track {
    display: flex;
    gap: 3px;
    height: 16px;
}
.mise-track--vertical {
    flex-direction: column;
    width: 16px;
    height: 100%;
}
.mise-track__gap {
    flex: 0 0 26px;
    border: 1.5px dashed var(--ink-faint);
    border-radius: var(--r-sm);
}
.mise-track__cell {
    flex: 1;
    border: 1.5px solid var(--accent);
    border-radius: var(--r-sm);
    background: var(--accent-soft);
}
.mise-track__cell.is-sure {
    background: var(--accent-fill);
}
.mise-track__cell.is-past {
    background: var(--rule);
    border-color: var(--rule);
}
</style>
