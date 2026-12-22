<script lang="ts" setup>
import type { IKnowledgeFact } from '@/data/dtos/knowledge/KnowledgeDto';

defineProps<{ facts: IKnowledgeFact[] }>();
</script>

<template>
    <section aria-labelledby="k-facts">
        <h2
            id="k-facts"
            class="kc-label"
        >
            Cechy
        </h2>
        <dl class="kf">
            <div
                v-for="(f, i) in facts"
                :key="i"
                class="kf__row"
            >
                <dt class="kf__name">{{ f.name }}</dt>
                <dd class="kf__value">
                    {{ f.value }}
                    <span
                        v-if="f.note"
                        class="kf__note"
                    >
                        {{ f.note }}
                    </span>
                </dd>
            </div>
        </dl>
    </section>
</template>

<style scoped>
.kf {
    margin: 0;
}
.kf__row {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--rule);
    overflow-wrap: anywhere;
}
.kf__name {
    font-size: 14px;
    color: var(--ink-muted);
}
.kf__value {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
}
.kf__note {
    display: block;
    margin-top: 2px;
    font-size: 12.5px;
    font-weight: 400;
    color: var(--ink-muted);
}
</style>
