<script lang="ts" setup>
import { computed } from 'vue';

import SwapIcon from '@/components/SwapIcon.vue';
import { ALLERGY_NOTICE, type IAllergenSummary, presentLabels } from '@/shared/utils/allergens';

// Hero: allergens right under the meta line, before Uwagi. "skąd ↓" leads to the list with sources at the bottom of
// the ingredients panel (#alergeny).
const props = defineProps<{ summary: IAllergenSummary; subsCount: number }>();
const emit = defineEmits<{ restore: [] }>();

// the list with sources shows only allergens that are in (removed ones aren't), so the link needs one of those
const hasSources = computed(
    () => presentLabels(props.summary.main).length > 0 || props.summary.optionalOnly.length > 0
);

function toSources(e: MouseEvent) {
    const el = document.getElementById('alergeny');
    if (!el) return;
    e.preventDefault();
    // also scrolls the ingredients panel's own list on desktop
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.focus({ preventScroll: true });
}
</script>

<template>
    <div class="alg">
        <div class="alg__row">
            <span class="alg__label">Alergeny</span>
            <span
                v-if="!summary.main.length"
                class="alg__none"
            >
                brak wpisanych alergenów
            </span>
            <span
                v-else
                class="alg__names"
            >
                <template
                    v-for="(a, i) in summary.main"
                    :key="a.code"
                >
                    <span
                        v-if="i > 0"
                        class="alg__sep"
                        aria-hidden="true"
                    >
                        ·
                    </span>
                    <span
                        v-if="a.state === 'added'"
                        class="alg__item alg__item--added"
                        :title="`dodany przez zamiennik: ${a.by}`"
                    >
                        <SwapIcon :size="12" />
                        {{ a.label }}
                        <span class="sr-only">(dodany przez zamiennik: {{ a.by }})</span>
                    </span>
                    <span
                        v-else-if="a.state === 'removed'"
                        class="alg__item alg__item--removed"
                        :title="`usunięty przez zamiennik: ${a.by}`"
                    >
                        <SwapIcon :size="12" />
                        <s>{{ a.label }}</s>
                        <span class="sr-only">(usunięty przez zamiennik: {{ a.by }})</span>
                    </span>
                    <span
                        v-else
                        class="alg__item"
                    >
                        {{ a.label }}
                    </span>
                </template>
            </span>
            <a
                v-if="hasSources"
                href="#alergeny"
                class="alg__from"
                @click="toSources"
            >
                skąd ↓
            </a>
        </div>
        <p
            v-if="summary.optionalOnly.length"
            class="alg__opt"
        >
            Tylko w składnikach opcjonalnych:
            <span class="alg__opt-names">
                {{ summary.optionalOnly.map((a) => a.label).join(' · ') }}
            </span>
        </p>
        <p class="alg__notice">{{ ALLERGY_NOTICE }}</p>
        <div
            v-if="subsCount"
            class="alg__variant"
        >
            <SwapIcon :size="13" />
            Z zamiennikami: {{ subsCount }} ·
            <button
                type="button"
                class="alg__restore"
                @click="emit('restore')"
            >
                Przywróć przepis
            </button>
        </div>
    </div>
</template>

<style scoped>
.alg {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px solid var(--rule);
}
.alg__row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 14px;
}
.alg__label {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.alg__names {
    font-size: 15px;
    font-weight: 600;
    line-height: 1.6;
}
.alg__none {
    font-size: 15px;
    color: var(--ink-dim);
}
.alg__sep {
    margin: 0 6px;
    font-weight: 400;
    color: var(--ink-faint);
}
.alg__item {
    white-space: nowrap;
}
/* the global reset makes svg a block */
.alg__item svg {
    display: inline-block;
    margin-right: 3px;
    vertical-align: -0.05em;
}
.alg__item--added {
    color: var(--accent);
}
.alg__item--removed {
    color: var(--ink-muted);
    font-weight: 500;
}
.alg__from {
    font-size: 13px;
    color: var(--ink-muted);
    text-underline-offset: 3px;
}
.alg__from:hover {
    color: var(--ink);
}
.alg__opt {
    margin: 2px 0 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-muted);
}
.alg__opt-names {
    font-weight: 500;
}
.alg__notice {
    margin: 4px 0 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.alg__variant {
    margin-top: 6px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--ink-dim);
}
.alg__variant svg {
    color: var(--accent);
}
.alg__restore {
    padding: 6px 0;
    border: none;
    background: none;
    color: var(--ink-dim);
    font: inherit;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.alg__restore:hover {
    color: var(--ink);
}
@media (max-width: 900px) {
    .alg__row {
        column-gap: 10px;
    }
}
</style>
