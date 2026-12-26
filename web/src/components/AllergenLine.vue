<script lang="ts" setup>
import { computed } from 'vue';

import { ALLERGY_NOTICE, type IAllergenSummary, presentLabels } from '@/shared/utils/allergens';

// One short line (cooking mode sheet, shopping list and its printout): what the chosen variant contains.
const props = defineProps<{ summary: IAllergenSummary }>();
const main = computed(() => presentLabels(props.summary.main));
const opt = computed(() => props.summary.optionalOnly.map((a) => a.label));
</script>

<template>
    <div class="alline">
        <p class="alline__main">
            <strong class="alline__label">Alergeny:</strong>
            {{ main.length ? main.join(' · ') : 'brak wpisanych alergenów' }}
        </p>
        <p
            v-if="opt.length"
            class="alline__opt"
        >
            Tylko w składnikach opcjonalnych: {{ opt.join(' · ') }}
        </p>
        <p class="alline__notice">{{ ALLERGY_NOTICE }}</p>
    </div>
</template>

<style scoped>
.alline p {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
}
.alline__main,
.alline__notice {
    color: var(--ink-dim);
}
.alline__label {
    color: var(--ink);
    font-weight: 600;
}
.alline__opt {
    color: var(--ink-muted);
}
</style>
