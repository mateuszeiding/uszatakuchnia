<script lang="ts" setup>
import MisePlan from './MisePlan.vue';

import type { IMiseTile } from '@/shared/utils/mise';
import type { IPlanRecipe } from '@/shared/utils/misePlan';

// The switch stays in one place above the steps; turned off, it hides the plan, the notes and the cooking screens.
defineProps<{ on: boolean; recipe: IPlanRecipe<IMiseTile>; done: string[] }>();
const emit = defineEmits<{ 'update:on': [on: boolean]; toggle: [key: string] }>();
</script>

<template>
    <section
        class="mise"
        aria-labelledby="h-mise"
    >
        <div class="mise__head">
            <h3
                id="h-mise"
                class="mise__title"
            >
                Mise en place
            </h3>
            <button
                type="button"
                role="switch"
                class="mise__switch"
                :aria-checked="on"
                aria-labelledby="h-mise"
                @click="emit('update:on', !on)"
            >
                <span
                    class="mise__track"
                    :class="{ 'is-on': on }"
                    aria-hidden="true"
                />
            </button>
        </div>
        <MisePlan
            v-if="on"
            class="mise__plan"
            :recipe="recipe"
            :done="done"
            @toggle="emit('toggle', $event)"
        />
    </section>
</template>

<style scoped>
.mise {
    margin-bottom: 12px;
    padding: 6px 18px;
    background: var(--bg);
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-2xl);
}
.mise__head {
    position: relative;
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}
.mise__title {
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.2px;
}
.mise__switch {
    width: 52px;
    height: 44px;
    flex-shrink: 0;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    background: none;
    border: none;
    cursor: pointer;
}
/* the whole row is the switch, up to the card's edges: a closed card opens wherever you click it */
.mise__switch::before {
    content: '';
    position: absolute;
    inset: -6px -18px;
}
@media (hover: hover) {
    .mise__head:hover .mise__title {
        color: var(--accent);
    }
}
.mise__track {
    position: relative;
    width: 46px;
    height: 28px;
    border-radius: var(--r-pill);
    background: var(--ink-faint);
    transition: background 0.18s;
}
.mise__track::after {
    content: '';
    position: absolute;
    top: 3px;
    left: 3px;
    width: 22px;
    height: 22px;
    border-radius: var(--r-pill);
    background: var(--on-accent);
    transition: left 0.18s;
}
.mise__track.is-on {
    background: var(--accent-fill);
}
.mise__track.is-on::after {
    left: 21px;
}
.mise__plan {
    margin: 6px 0 14px;
}

@media (max-width: 900px) {
    .mise {
        padding: 4px 12px;
    }
    .mise__switch::before {
        inset: -4px -12px;
    }
    .mise__plan {
        margin: 4px 0 10px;
    }
}
</style>
