<script lang="ts" setup>
import type { SourceKind } from '@/shared/utils/sources';

// Kind of a recipe source, from its URL: YouTube → screen with "play", Instagram / TikTok → phone with "play",
// other page → globe, no link → quotation marks (book, TV, a person).
withDefaults(defineProps<{ kind: SourceKind; size?: number }>(), { size: 16 });
</script>

<template>
    <svg
        :width="size"
        :height="size"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
    >
        <template v-if="kind === 'yt'">
            <rect
                x="2"
                y="3.5"
                width="12"
                height="9"
                rx="2.5"
                stroke="currentColor"
                stroke-width="1.3"
            />
            <path
                d="M7 6.2v3.6L10 8z"
                fill="currentColor"
            />
        </template>
        <template v-else-if="kind === 'short'">
            <rect
                x="4.5"
                y="1.5"
                width="7"
                height="13"
                rx="1.8"
                stroke="currentColor"
                stroke-width="1.3"
            />
            <path
                d="M7.2 6.3v3.4L10 8z"
                fill="currentColor"
            />
        </template>
        <template v-else-if="kind === 'web'">
            <circle
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                stroke-width="1.3"
            />
            <path
                d="M2 8h12M8 2c1.8 1.7 2.6 3.7 2.6 6S9.8 12.3 8 14M8 2C6.2 3.7 5.4 5.7 5.4 8s.8 4.3 2.6 6"
                stroke="currentColor"
                stroke-width="1.2"
            />
        </template>
        <path
            v-else
            d="M3.5 10.5c0-3 1.2-4.8 3.3-5.6M9 10.5c0-3 1.2-4.8 3.3-5.6M3.5 10.5a1.6 1.6 0 103.2 0 1.6 1.6 0 00-3.2 0zM9 10.5a1.6 1.6 0 103.2 0 1.6 1.6 0 00-3.2 0z"
            stroke="currentColor"
            stroke-width="1.3"
            stroke-linecap="round"
        />
    </svg>
</template>
