<script lang="ts" setup>
withDefaults(defineProps<{ size?: number }>(), { size: 14 });
</script>

<template>
    <svg
        :width="size"
        :height="size"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
    >
        <circle
            cx="8"
            cy="8"
            r="6.3"
            stroke="currentColor"
            stroke-width="1.3"
        />
        <path
            d="M8 7.2v4M8 4.9v.1"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
        />
    </svg>
</template>
