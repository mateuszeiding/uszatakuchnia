<script lang="ts" setup>
import { computed } from 'vue';

import StatChange from './StatChange.vue';
import StatIcon from './StatIcon.vue';

import { type IDishStat, MAX_DEGREE, statSentence } from '@/shared/stats/engine';

// One trait: its name (or the change) and the scale made of icons. Stayed = full, gained = full in a frame,
// lost = empty, the rest of the scale = dots. "do smaku" stands where the scale would end.
const props = defineProps<{ stat: IDishStat }>();

const low = computed(() => Math.min(props.stat.base, props.stat.now));
const high = computed(() => Math.max(props.stat.base, props.stat.now));
const gained = computed(() => props.stat.now > props.stat.base);
const cells = computed(() => (props.stat.taste ? high.value : MAX_DEGREE));
const taste = computed(() => (!high.value ? 'do smaku' : high.value > 5 ? '+' : '+ do smaku'));
</script>

<template>
    <li class="stat">
        <span class="sr-only">{{ statSentence(stat) }}</span>
        <div aria-hidden="true">
            <div class="stat__name">
                <StatChange
                    v-if="stat.change"
                    :feature="stat.feature"
                    :change="stat.change"
                />
                <template v-else>{{ stat.feature.name }}</template>
            </div>
            <div
                class="stat__scale"
                :style="{ '--from': low + 1, '--to': high + 1 }"
            >
                <span
                    v-if="gained"
                    class="stat__gained"
                />
                <span
                    v-for="i in cells"
                    :key="i"
                    class="stat__cell"
                >
                    <StatIcon
                        v-if="i <= high"
                        :code="stat.feature.code"
                        :lost="i > stat.now"
                    />
                    <span
                        v-else
                        class="stat__dot"
                    />
                </span>
                <span
                    v-if="stat.taste && high < MAX_DEGREE"
                    class="stat__taste"
                    :class="{ 'is-alone': !high }"
                >
                    {{ taste }}
                </span>
            </div>
        </div>
    </li>
</template>

<style scoped>
.stat {
    min-width: 0;
}
.stat__name {
    font-size: 12.5px;
    font-weight: 500;
    line-height: 17px;
    white-space: nowrap;
    color: var(--ink-muted);
}
.stat__scale {
    position: relative;
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    align-items: center;
    height: 21px;
    max-width: 164px;
}
/* out of the flow, so the icons keep their columns */
.stat__gained {
    position: absolute;
    inset: 0 -1px;
    grid-column: var(--from) / var(--to);
    border: 1.5px solid var(--accent);
    border-radius: 6px;
    background: var(--accent-soft);
}
.stat__cell {
    grid-row: 1;
    position: relative;
    display: flex;
    justify-content: center;
}
.stat__dot {
    width: 3px;
    height: 3px;
    border-radius: var(--r-pill);
    background: var(--ink-faint);
    opacity: 0.65;
}
.stat__taste {
    grid-row: 1;
    grid-column: var(--to) / 11;
    padding-left: 3px;
    font-size: 12.5px;
    white-space: nowrap;
    color: var(--ink-muted);
}
.stat__taste.is-alone {
    padding-left: 0;
}
</style>
