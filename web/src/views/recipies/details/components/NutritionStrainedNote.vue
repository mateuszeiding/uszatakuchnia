<script lang="ts" setup>
import { computed } from 'vue';

import SieveIcon from '@/components/SieveIcon.vue';
import type { ITaxonomyValue } from '@/data/dtos/taxonomy/DictionariesDto';
import { fatGoesTo, strainedNames, upperFirst } from '@/shared/utils/eaten';
import type { IRecipeNutrition } from '@/shared/utils/nutrition';

// Under the macro table: which rows aren't counted because they're strained, and which count in part.
// "Nie wliczono" stays for missing data only.
const props = defineProps<{ nutrition: IRecipeNutrition; dish?: ITaxonomyValue[] }>();

const strained = computed(() => strainedNames(props.nutrition));
const partial = computed(() => props.nutrition.partial ?? []);
const fat = computed(() => fatGoesTo(props.dish));
</script>

<template>
    <p
        v-if="strained.length || partial.length"
        class="strained"
    >
        <SieveIcon class="strained__icon" />
        <span>
            <template v-if="strained.length">
                <b class="strained__b">Bez odcedzanych:</b>
                {{ strained.join(', ') }}.
                {{
                    fat.soup
                        ? 'Część tłuszczu i żelatyny przechodzi do wywaru'
                        : `Część tłuszczu przechodzi do ${fat.where}`
                }}, więc realnie jest trochę więcej.
            </template>
            <template
                v-for="p in partial"
                :key="p.name"
            >
                {{ ' ' }}
                <b class="strained__b">{{ upperFirst(p.name) }}</b>
                liczony w {{ p.pct }}%.
            </template>
        </span>
    </p>
</template>

<style scoped>
.strained {
    margin: 0;
    display: flex;
    gap: 8px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--ink-muted);
}
.strained__icon {
    flex-shrink: 0;
    margin-top: 3px;
}
.strained__b {
    font-weight: 600;
    color: var(--ink-dim);
}
</style>
