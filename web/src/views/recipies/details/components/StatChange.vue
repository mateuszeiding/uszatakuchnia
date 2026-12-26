<script lang="ts" setup>
import { changeWord, type IStatChange } from '@/shared/stats/engine';
import type { IStatFeature } from '@/shared/stats/features';

// "▲ ostrzej": the direction and the word
defineProps<{ feature: IStatFeature; change: IStatChange }>();
</script>

<template>
    <span class="change">
        <svg
            class="change__arrow"
            viewBox="0 0 10 10"
            aria-hidden="true"
        >
            <path :d="change.by > 0 ? 'M5 1.2 9.3 8.6H.7z' : 'M5 8.8.7 1.4h8.6z'" />
        </svg>
        {{ changeWord(feature, change) }}
    </span>
</template>

<style scoped>
.change {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-weight: 600;
    white-space: nowrap;
    color: var(--ink);
}
.change__arrow {
    flex-shrink: 0;
    width: 9px;
    height: 9px;
    fill: currentColor;
}
</style>
