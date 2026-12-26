<script lang="ts" setup>
import { ref, watch } from 'vue';

import { changeText, type IDishItem } from '@/shared/traits/dish';

// Tells a screen reader what a swap changed in allergens and diets (on screen the hero shows it with ⇄).
const props = defineProps<{ items: IDishItem[] }>();
const text = ref('');
watch(
    () => props.items,
    (now, before) => {
        text.value = changeText(before, now);
    }
);
</script>

<template>
    <p
        class="sr-only"
        role="status"
    >
        {{ text }}
    </p>
</template>
