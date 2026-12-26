<script lang="ts" setup>
import { computed, ref, watch } from 'vue';

import type { RecipeIngredientDto } from '@/data/dtos/recipe/RecipeIngredientDto';
import { dishStats, statsChangeText } from '@/shared/stats/engine';
import type { SubsMap } from '@/shared/utils/substitutes';

// Tells a screen reader what a swap changed in the dish stats; goes after TraitsLive, allergens come first.
const props = defineProps<{ items: RecipeIngredientDto[]; subs: SubsMap }>();
const text = ref('');
const dish = computed(() => dishStats(props.items, props.subs));
watch(dish, (now, before) => {
    text.value = statsChangeText(before, now);
});
</script>

<template>
    <p
        class="sr-only"
        role="status"
    >
        {{ text }}
    </p>
</template>
