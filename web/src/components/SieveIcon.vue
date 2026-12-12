<script lang="ts" setup>
// Sieve: strained ingredients ("Zjadamy…" in the form, the note in the macro card).
withDefaults(defineProps<{ size?: number }>(), { size: 13 });
</script>

<template>
    <svg
        :width="size"
        :height="size"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
    >
        <path
            d="M2 6h10a5 5 0 01-10 0zM12 6.5l2.5-1.5M5 13.5v1M7 13.8v1M9 13.5v1"
            stroke="currentColor"
            stroke-width="1.3"
            stroke-linecap="round"
            stroke-linejoin="round"
        />
    </svg>
</template>
