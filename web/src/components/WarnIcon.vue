<script lang="ts" setup>
withDefaults(defineProps<{ size?: number }>(), { size: 14 });
</script>

<template>
    <svg
        class="warn-icon"
        :width="size"
        :height="size"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
    >
        <path
            d="M8 2.2L14.4 13.3H1.6L8 2.2z"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linejoin="round"
        />
        <path
            d="M8 6.4v3.3M8 11.6v.1"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
        />
    </svg>
</template>

<style scoped>
.warn-icon {
    flex-shrink: 0;
}
</style>
