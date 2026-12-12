<script lang="ts" setup>
import InfoIcon from '@/components/InfoIcon.vue';

// Under Składniki: the recipe crosses the "niemiarodajne" threshold, so the author knows before publishing.
defineProps<{ pct: number }>();
</script>

<template>
    <p class="strained-notice">
        <InfoIcon class="strained-notice__icon" />
        <span>
            Odcedzane składniki to {{ pct }}% kalorii — na stronie przepisu wartości odżywcze pokażą
            się jako „niemiarodajne”.
        </span>
    </p>
</template>

<style scoped>
.strained-notice {
    margin: 14px 0 0;
    display: flex;
    gap: 8px;
    padding: 10px 12px;
    border-radius: var(--r-lg);
    background: var(--info-soft);
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.strained-notice__icon {
    flex-shrink: 0;
    margin-top: 2px;
    color: var(--info);
}
</style>
