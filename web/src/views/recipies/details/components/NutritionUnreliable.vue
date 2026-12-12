<script lang="ts" setup>
import { computed } from 'vue';

import InfoIcon from '@/components/InfoIcon.vue';
import type { ITaxonomyValue } from '@/data/dtos/taxonomy/DictionariesDto';
import { fatGoesTo, topStrained } from '@/shared/utils/eaten';
import type { IRecipeNutrition } from '@/shared/utils/nutrition';

// "Niemiarodajne": most of the raw kcal is in strained rows, so no numbers — why, and what does count.
const props = defineProps<{
    nutrition: IRecipeNutrition;
    dish?: ITaxonomyValue[];
    /** Rows counted whole (eaten 100%, with data); none = the last line is left out. */
    whole: string[];
}>();

const top = computed(() => topStrained(props.nutrition, 3));
const fat = computed(() => fatGoesTo(props.dish));
</script>

<template>
    <div class="unrel">
        <div class="unrel__main">
            <InfoIcon class="unrel__icon" />
            <div>
                <p class="unrel__title">Nie liczymy — wynik byłby niemiarodajny</p>
                <p class="unrel__text">
                    Większość kalorii jest w składnikach, które odcedzasz: {{ top.join(', ') }}.
                    {{
                        fat.soup
                            ? 'Ile tłuszczu i żelatyny przejdzie do wywaru'
                            : `Ile tłuszczu przejdzie do ${fat.where}`
                    }}, zależy od gotowania, więc nie zgadujemy.
                </p>
            </div>
        </div>
        <p
            v-if="whole.length"
            class="unrel__whole"
        >
            Wliczają się tylko składniki do miski: {{ whole.join(', ') }}.
        </p>
    </div>
</template>

<style scoped>
.unrel {
    display: flex;
    flex-direction: column;
    gap: 10px;
}
.unrel__main {
    display: flex;
    gap: 10px;
    align-items: flex-start;
}
.unrel__icon {
    flex-shrink: 0;
    margin-top: 4px;
    color: var(--info);
}
.unrel__title {
    margin: 0 0 4px;
    font-size: 17px;
    font-weight: 600;
    color: var(--ink);
}
.unrel__text {
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
    color: var(--ink-dim);
}
.unrel__whole {
    margin: 0;
    padding-top: 10px;
    border-top: 1px solid var(--rule);
    font-size: 12.5px;
    color: var(--ink-muted);
}
</style>
