<script lang="ts" setup>
import MiseList from './MiseList.vue';

import type { IMiseItem } from '@/shared/utils/mise';
import type { IRefContext } from '@/shared/utils/stepRefs';

// The reminder right above a step: the same items as in the plan at the top.
defineProps<{ step: number; items: IMiseItem[]; refs: IRefContext; done: string[] }>();
const emit = defineEmits<{ toggle: [key: string] }>();
</script>

<template>
    <div class="mise-note">
        <p
            class="mise-note__title"
            aria-hidden="true"
        >
            Przygotuj przed krokiem {{ step }}
        </p>
        <MiseList
            :items="items"
            :refs="refs"
            :done="done"
            :label="`Przygotuj przed krokiem ${step}`"
            @toggle="emit('toggle', $event)"
        />
    </div>
</template>

<style scoped>
.mise-note {
    margin-bottom: 12px;
    padding: 14px 20px 4px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-xl);
}
.mise-note__title {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
}

@media (max-width: 900px) {
    .mise-note {
        padding: 12px 16px 4px;
    }
}
</style>
