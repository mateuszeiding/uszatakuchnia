<script lang="ts" setup>
import MiseList from './MiseList.vue';

import type { IMiseGroup } from '@/shared/utils/mise';
import type { IRefContext } from '@/shared/utils/stepRefs';

// The switch stays in one place above the steps; turning it on unfolds the whole plan below it.
defineProps<{
    on: boolean;
    groups: IMiseGroup[];
    refs: IRefContext;
    done: string[];
}>();
const emit = defineEmits<{ 'update:on': [on: boolean]; toggle: [key: string] }>();
</script>

<template>
    <section
        class="mise"
        aria-labelledby="h-mise"
    >
        <div class="mise__head">
            <div class="mise__titles">
                <h3
                    id="h-mise"
                    class="mise__title"
                >
                    Mise en place
                </h3>
                <p
                    id="mise-sub"
                    class="mise__sub"
                >
                    Co przygotować i kiedy
                </p>
            </div>
            <button
                type="button"
                role="switch"
                class="mise__switch"
                :aria-checked="on"
                aria-labelledby="h-mise"
                aria-describedby="mise-sub"
                @click="emit('update:on', !on)"
            >
                <span
                    class="mise__track"
                    :class="{ 'is-on': on }"
                    aria-hidden="true"
                />
            </button>
        </div>
        <div
            v-if="on"
            class="mise__plan"
        >
            <div
                v-for="g in groups"
                :key="g.label"
                class="mise__group"
            >
                <h4 class="mise__moment">{{ g.label }}</h4>
                <MiseList
                    :items="g.items"
                    :refs="refs"
                    :done="done"
                    :label="g.label"
                    @toggle="emit('toggle', $event)"
                />
            </div>
        </div>
    </section>
</template>

<style scoped>
.mise {
    margin-bottom: 12px;
    padding: 10px 20px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-xl);
}
.mise__head {
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}
.mise__titles {
    padding: 4px 0;
}
.mise__title {
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.2px;
}
.mise__sub {
    margin: 1px 0 0;
    font-size: 14px;
    color: var(--ink-muted);
}
/* the 46 × 28 track sits in a 44 px touch target */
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
    margin-top: 8px;
    padding-bottom: 4px;
    border-top: 1px solid var(--rule);
}
.mise__group {
    padding-top: 16px;
}
.mise__moment {
    padding-bottom: 6px;
    border-bottom: 1px solid var(--rule-strong);
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
}

@media (max-width: 900px) {
    .mise {
        padding: 8px 16px;
    }
}
</style>
