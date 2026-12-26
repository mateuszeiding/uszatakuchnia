<script lang="ts" setup>
import type { IMiseTile } from '@/shared/utils/mise';

// Things to prepare as tiles; the whole tile is the checkbox. The amount is the largest, "how" the smallest, so it
// doesn't read as another ingredient list. The plan, cooking mode and the form's preview show the same tiles.
withDefaults(
    defineProps<{
        items: IMiseTile[];
        /** Keys of ticked items. */
        done: string[];
        label: string;
        cols: number;
        /** Tile width in px; missing = equal columns. */
        tile?: number | null;
        /** Rows shared with the window next to it (subgrid): all tiles are equally high. */
        rows?: number;
        /** Cooking mode on a phone. */
        big?: boolean;
    }>(),
    { tile: null, rows: 0, big: false }
);
const emit = defineEmits<{ toggle: [key: string] }>();
</script>

<template>
    <div
        role="group"
        class="tiles"
        :class="{ 'tiles--big': big, 'tiles--shared': rows }"
        :aria-label="label"
        :style="{
            '--cols': cols,
            '--tile': tile ? `${tile}px` : '1fr',
            '--rows': rows || undefined,
        }"
    >
        <button
            v-for="m in items"
            :key="m.key"
            type="button"
            role="checkbox"
            class="tile"
            :class="{
                'is-done': done.includes(m.key),
                'is-fresh': m.when === 'fresh',
                'is-wide': m.wide,
            }"
            :aria-checked="done.includes(m.key)"
            @click="emit('toggle', m.key)"
        >
            <span
                class="tile__box"
                aria-hidden="true"
            >
                <svg
                    v-if="done.includes(m.key)"
                    width="13"
                    height="13"
                    viewBox="0 0 22 22"
                    fill="none"
                >
                    <path
                        d="M5 11.5L9.5 16L17 7"
                        stroke="currentColor"
                        stroke-width="3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </span>
            <span
                v-if="!m.wide && m.parts[0]?.qty"
                class="tile__qty"
            >
                <template
                    v-for="(q, i) in m.parts[0].qty.split(' + ')"
                    :key="i"
                >
                    <template v-if="i">{{ ' + ' }}</template>
                    <span class="tile__amount">{{ q }}</span>
                </template>
            </span>
            <span
                v-if="m.name || m.optional"
                class="tile__name"
                :class="{ 'is-first': m.wide || !m.parts[0]?.qty }"
            >
                {{ m.name }}
                <span
                    v-if="m.optional"
                    class="tile__opt"
                >
                    opcjonalnie
                </span>
            </span>
            <span
                v-if="m.wide && m.parts.length"
                class="tile__parts"
                :class="{ 'is-first': !m.name && !m.optional }"
            >
                <template
                    v-for="(p, i) in m.parts"
                    :key="i"
                >
                    <template v-if="i">{{ ', ' }}</template>
                    <template v-if="p.qty">
                        <b>{{ p.qty }}</b>
                        {{ ' ' }}
                    </template>
                    <span>{{ p.name }}</span>
                </template>
            </span>
            <span
                v-if="m.swap"
                class="tile__swap"
            >
                {{ m.swap }}
            </span>
            <span
                v-if="m.how"
                class="tile__how"
            >
                {{ m.how }}
            </span>
        </button>
    </div>
</template>

<style scoped>
.tiles {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, var(--tile)));
    align-content: start;
    gap: 7px;
}
/* the gap below a row is the tile's margin: a row gap would make the rows of a subgrid unequal */
.tiles--shared {
    grid-row: span var(--rows);
    grid-template-rows: subgrid;
    align-content: stretch;
    row-gap: 0;
}
.tiles--shared .tile {
    margin-bottom: 7px;
}
/* font sizes and paddings are also in useMiseMeasure.ts, which decides how many tiles fit */
.tile {
    position: relative;
    min-height: 44px;
    padding: 9px 11px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-lg);
    color: var(--ink);
    font: inherit;
    text-align: left;
    overflow-wrap: break-word;
    cursor: pointer;
}
.tile.is-wide {
    grid-column: 1 / -1;
}
.tile.is-fresh {
    border: 1px dashed var(--prep);
}
.tile.is-done {
    background: transparent;
    color: var(--ink-muted);
}
.tile__box {
    position: absolute;
    top: 8px;
    right: 7px;
    width: 20px;
    height: 20px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1.5px solid var(--ink-faint);
    border-radius: 5px;
    color: var(--on-accent);
}
.is-done .tile__box {
    background: var(--accent-fill);
    border-color: var(--accent-fill);
}
.tile__qty {
    padding-right: 22px;
    font-family: var(--font-mono);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.6px;
    line-height: 1.3;
}
.tile__amount {
    white-space: nowrap;
}
.tile__name {
    font-size: 15.5px;
    font-weight: 600;
    line-height: 1.3;
}
.is-first {
    padding-right: 22px;
}
.is-done .tile__qty,
.is-done .tile__name {
    text-decoration: line-through;
}
.tile__opt {
    font-size: 13px;
    font-weight: 400;
    color: var(--ink-muted);
}
.tile__parts {
    margin-top: 2px;
    font-size: 13.5px;
    line-height: 1.45;
}
.tile__parts b {
    font-weight: 600;
    white-space: nowrap;
}
.tile__swap {
    font-size: 12.5px;
    color: var(--ink-muted);
}
.tile__how {
    margin-top: 1px;
    font-size: 13px;
    line-height: 1.35;
    color: var(--ink-dim);
}
.is-done .tile__how {
    color: var(--ink-muted);
}
.tiles--big .tile {
    padding: 11px 12px;
}
.tiles--big .tile__qty {
    font-size: 19px;
}
.tiles--big .tile__name {
    font-size: 17px;
}
</style>
