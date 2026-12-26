<script lang="ts" setup>
import type { StatCode } from '@/data/dtos/ingredients/StatsDto';

// One degree of a trait. lost = empty with a dashed outline (what a swap took away).
// Drawn for 15 px on a 16 × 16 grid; a new trait = one more branch and its colours.
defineProps<{ code: StatCode; lost?: boolean }>();
</script>

<template>
    <svg
        class="ico"
        :class="[`ico--${code}`, { 'is-lost': lost }]"
        viewBox="0 0 16 16"
        aria-hidden="true"
    >
        <template v-if="code === 'heat'">
            <path
                class="ico__body"
                d="M8 15c-2.7 0-4.6-1.9-4.6-4.5 0-2 1.1-3.3 2.1-4.3.2 1.2.7 2 1.5 2.4C6.8 6 7.5 3.3 9.4 1.2c.3 2.4 1.6 3.6 2.6 5 .8 1.2 1.3 2.5 1.3 4C13.3 13 11.1 15 8 15z"
            />
            <path
                v-if="!lost"
                class="ico__flame"
                d="M8 13.6c-1.2 0-2-.9-2-2 0-1 .6-1.6 1.1-2.2.1.6.4 1 .8 1.2.2-1 .7-1.8 1.4-2.4.2 1 .8 1.6 1.1 2.3.2.4.3.8.3 1.2 0 1.1-1.2 1.9-2.7 1.9z"
            />
        </template>
        <template v-else-if="code === 'salt'">
            <path
                class="ico__body"
                d="M4.6 6.4 3.3 13.2a1.6 1.6 0 0 0 1.6 1.9h6.2a1.6 1.6 0 0 0 1.6-1.9L11.4 6.4z"
            />
            <path
                class="ico__body"
                d="M4.3 5.3C4.3 2.7 5.9 1 8 1s3.7 1.7 3.7 4.3z"
            />
            <template v-if="!lost">
                <circle
                    class="ico__hole"
                    cx="6.3"
                    cy="3.8"
                    r=".6"
                />
                <circle
                    class="ico__hole"
                    cx="8"
                    cy="2.7"
                    r=".6"
                />
                <circle
                    class="ico__hole"
                    cx="9.7"
                    cy="3.8"
                    r=".6"
                />
            </template>
        </template>
        <g
            v-else-if="code === 'acid'"
            transform="rotate(-18 8 8)"
        >
            <path
                class="ico__body"
                d="M1 4.6h14a7 7 0 0 1-14 0z"
            />
            <template v-if="!lost">
                <path
                    class="ico__pulp"
                    d="M3 5.5h10a5 5 0 0 1-10 0z"
                />
                <path
                    v-for="r in [-60, 0, 60]"
                    :key="r"
                    class="ico__segment"
                    d="M8 6.2 6.5 9.5a3.6 3.6 0 0 0 3 0z"
                    :transform="`rotate(${r} 8 5.5)`"
                />
            </template>
        </g>
        <template v-else-if="code === 'smoke'">
            <path
                class="ico__logs"
                d="M2 14.5 14 11.1M14 14.5 2 11.1"
            />
            <path
                class="ico__wisp"
                d="M5.2 9.6C3.5 7.9 6.9 6.3 5.2 4.3 4.4 3.3 4.6 2 5.5 1.1M10.5 9.6c-1.7-1.7 1.7-3.3 0-5.3-.8-1-.6-2.3.3-3.2"
                transform="translate(0 -.4)"
            />
        </template>
        <template v-else-if="code === 'sweet'">
            <path
                class="ico__body"
                d="M4.7 6.4 1.3 4.3v7.4l3.4-2.1M11.3 6.4l3.4-2.1v7.4l-3.4-2.1"
            />
            <circle
                class="ico__body"
                cx="8"
                cy="8"
                r="4"
            />
            <path
                v-if="!lost"
                class="ico__shine ico__shine--candy"
                d="M6 9.2c.4-1.8 1.6-2.9 3.5-3"
            />
        </template>
        <template v-else-if="code === 'umami'">
            <path
                class="ico__body ico__stem"
                d="M6 8.3h4l.5 5a1.4 1.4 0 0 1-1.4 1.5H6.9a1.4 1.4 0 0 1-1.4-1.5z"
            />
            <path
                class="ico__body"
                d="M1.4 8.3C1.4 4.4 4.3 1.6 8 1.6s6.6 2.8 6.6 6.7z"
            />
            <template v-if="!lost">
                <circle
                    class="ico__hole"
                    cx="5.6"
                    cy="5.4"
                    r="1"
                />
                <circle
                    class="ico__hole"
                    cx="9.8"
                    cy="4.5"
                    r="1.2"
                />
            </template>
        </template>
        <template v-else-if="code === 'fat'">
            <path
                class="ico__body"
                d="M8 1.2c2.5 3.2 4.7 5.7 4.7 8.7a4.7 4.7 0 0 1-9.4 0C3.3 6.9 5.5 4.4 8 1.2z"
            />
            <path
                v-if="!lost"
                class="ico__shine"
                d="M5.5 10.3a2.6 2.6 0 0 0 2 2.3"
            />
        </template>
    </svg>
</template>

<style scoped>
.ico {
    display: block;
    flex-shrink: 0;
    width: 15px;
    height: 15px;
}
.ico--heat {
    --fill: var(--danger);
    --line: var(--danger);
}
.ico--salt {
    --fill: var(--ink-dim);
    --line: var(--ink-dim);
}
.ico--acid,
.ico--fat {
    --fill: var(--warning);
    --line: var(--prep);
}
.ico--smoke,
.ico--umami {
    --fill: var(--prep);
    --line: var(--prep);
}
.ico--sweet {
    --fill: var(--sweet);
    --line: var(--sweet);
}
.ico__body {
    fill: var(--fill);
    stroke: var(--line);
    stroke-width: 1.1;
    stroke-linejoin: round;
}
.ico__stem,
.ico__hole {
    fill: var(--bg-alt);
}
.ico__flame {
    fill: rgba(255, 255, 255, 0.55);
}
.ico__pulp {
    fill: #fff3cf;
}
.ico__segment {
    fill: var(--fill);
}
.ico__logs,
.ico__wisp,
.ico__shine {
    fill: none;
    stroke-linecap: round;
}
.ico__logs {
    stroke: var(--line);
    stroke-width: 2.4;
}
.ico__wisp {
    stroke: var(--ink-muted);
    stroke-width: 1.9;
}
.ico__shine {
    stroke: rgba(255, 255, 255, 0.8);
    stroke-width: 1.3;
}
.ico__shine--candy {
    stroke: rgba(255, 255, 255, 0.75);
    stroke-width: 1.2;
}
.is-lost .ico__body,
.is-lost .ico__logs,
.is-lost .ico__wisp {
    fill: none;
    stroke: var(--ink-muted);
    stroke-width: 1.2;
    stroke-dasharray: 2 1.5;
}
</style>
