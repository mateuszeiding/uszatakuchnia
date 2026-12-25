<script lang="ts" setup>
import { computed } from 'vue';

import type { IKnowledgeFrom } from '@/data/dtos/knowledge/KnowledgeDto';
import { keepType } from '@/shared/utils/knowledge';
import { inlineName, substituteGroups } from '@/shared/utils/knowledgeTree';

// Opened from a recipe: what to buy for it, in one line. The recipe's name leads back.
const props = defineProps<{ from: IKnowledgeFrom; root: string }>();

const wanted = computed(() => keepType(inlineName(props.from.name, props.root)));
const rest = computed(() =>
    substituteGroups(props.from, props.root).reduce(
        (s, g) => `${s} ${g.title}: ${keepType(g.names)}.`,
        '.'
    )
);
</script>

<template>
    <!-- the punctuation sits in its own elements, so no space gets in front of it -->
    <p class="kfrom">
        Do przepisu
        <RouterLink
            :to="`/recipes/${from.recipe.id}`"
            class="kfrom__link"
        >
            {{ from.recipe.name }}
        </RouterLink>
        <span>{{ ': ' }}</span>
        <strong class="kfrom__name">{{ wanted }}</strong>
        <span>{{ rest }}</span>
    </p>
</template>

<style scoped>
.kfrom {
    margin-top: 14px;
    font-size: 16px;
    line-height: 1.5;
    overflow-wrap: anywhere;
}
.kfrom__link {
    color: var(--accent);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
}
.kfrom__name {
    font-weight: 600;
}
</style>
