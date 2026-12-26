<script lang="ts" setup>
import { ALLERGY_NOTICE } from '@/shared/traits/rules';

// Always there, also when nothing was found. The size comes from the parent.
const cut = ALLERGY_NOTICE.indexOf('?') + 1;
</script>

<template>
    <p class="allergy-notice">
        <strong>{{ ALLERGY_NOTICE.slice(0, cut) }}</strong>
        {{ ALLERGY_NOTICE.slice(cut) }}
    </p>
</template>

<style scoped>
.allergy-notice {
    margin: 0;
    line-height: 1.5;
    color: var(--ink);
}
.allergy-notice strong {
    font-weight: 600;
}
</style>
