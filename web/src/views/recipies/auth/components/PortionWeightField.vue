<script lang="ts" setup>
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';

import type { IPortionForm } from '../portionForm';
import type { IIngItem } from '../recipeForm';

import UFieldError from '@/components/form/UFieldError.vue';
import { fetchRawWeight } from '@/data/api/recipe/fetch';
import type { IUnit } from '@/data/dtos/taxonomy/DictionariesDto';
import { fmtWeight, rawPerField } from '@/shared/utils/portionWeight';

// Podstawy: the cooked weight (optional). Next to it, what the raw ingredients weigh per the same unit — a hint
// only, since cooking loses water.
const weight = defineModel<string>({ required: true });
const props = defineProps<{
    portion: IPortionForm;
    servings: string;
    ingredients: IIngItem[];
    units: IUnit[];
    error?: string;
}>();

const id = useId();
const mode = computed(() => props.portion.mode);
const label = computed(() => {
    if (mode.value === 'form') return 'Waga całej gotowej formy';
    if (mode.value === 'sized') {
        const one =
            props.units.find((u) => u.id === props.portion.pieceUnitId)?.forms?.[0] ?? 'sztuki';
        const base = props.portion.sizes.find((s) => s.base)?.d.trim();
        // the unit has no genitive ("placka"), so the piece goes in brackets in the nominative
        return `Waga gotowej sztuki (${one}${base ? ` ${base} cm` : ''}, w przepisie)`;
    }
    return 'Waga gotowej porcji';
});
const after = computed(() =>
    mode.value === 'sized'
        ? ' Dla innych rozmiarów policzymy z masy ciasta.'
        : mode.value === 'form'
          ? ' Na kawałek policzymy z liczby kawałków.'
          : ''
);

// The hint follows the ingredient rows (debounced); a failed request just hides it.
const raw = ref<{ grams: { min: number; max: number } | null; missing: string[] } | null>(null);
const lines = computed(() =>
    props.ingredients
        .filter((i) => i.ingredientId > 0)
        .map((i) => ({
            ingredientId: i.ingredientId,
            quantity: i.qty.trim() || null,
            unitId: i.unitId,
            optional: i.optional,
        }))
);
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;
watch(
    () => JSON.stringify(lines.value),
    () => {
        // an edit makes the shown estimate and any answer still on the way stale ("Użyj" must not copy it)
        clearTimeout(timer);
        const mine = ++seq;
        raw.value = null;
        timer = setTimeout(async () => {
            if (!lines.value.length) return;
            try {
                const res = await fetchRawWeight(lines.value);
                if (mine === seq) raw.value = res;
            } catch {
                if (mine === seq) raw.value = null;
            }
        }, 600);
    },
    { immediate: true }
);
onBeforeUnmount(() => clearTimeout(timer));

const rawG = computed(() =>
    rawPerField(raw.value?.grams ?? null, mode.value, Number.parseInt(props.servings, 10) || 0)
);
const rawText = computed(() => {
    if (!rawG.value) return '';
    const per =
        mode.value === 'servings' ? ' na porcję' : mode.value === 'sized' ? ' na sztukę' : '';
    return `ok. ${fmtWeight(rawG.value)}${per}`;
});
// to 10 g like the hint, never below the 10 g it shows
const use = () => (weight.value = String(Math.max(10, Math.round(rawG.value! / 10) * 10)));
</script>

<template>
    <div
        id="f-weight"
        class="pw"
    >
        <label
            :for="id"
            class="field-label"
        >
            {{ label }}
            <span class="pw__opt">(opcjonalnie)</span>
        </label>
        <div class="pw__row">
            <span class="pw__field">
                <input
                    :id="id"
                    v-model="weight"
                    class="input input--mono pw__input"
                    :class="{ 'is-invalid': error }"
                    inputmode="numeric"
                    placeholder="np. 350"
                    :aria-invalid="!!error || undefined"
                    :aria-describedby="`${id}-hint`"
                />
                <span
                    class="pw__unit"
                    aria-hidden="true"
                >
                    g
                </span>
            </span>
            <template v-if="rawText">
                <span class="pw__raw">
                    Z surowych składników:
                    <b class="pw__raw-num">{{ rawText }}</b>
                </span>
                <button
                    type="button"
                    class="btn btn--secondary btn--sm pw__use"
                    @click="use"
                >
                    Użyj
                </button>
            </template>
        </div>
        <UFieldError v-if="error">{{ error }}</UFieldError>
        <p
            :id="`${id}-hint`"
            class="field-hint pw__hint"
        >
            Gotowe danie zwykle waży mniej — przy duszeniu, smażeniu i pieczeniu odparowuje woda.
            Najlepiej zważ gotowe i podziel.{{ after }}
        </p>
        <p
            v-if="raw?.missing.length"
            class="pw__missing"
        >
            <span aria-hidden="true">⚠</span>
            <span>
                Bez przelicznika na gramy:
                <b>{{ raw.missing.join(', ') }}</b>
                — nie wliczone w podpowiedź.
            </span>
        </p>
    </div>
</template>

<style scoped>
.pw {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 18px;
    padding-top: 18px;
    border-top: 1px solid var(--rule);
}
.pw__opt {
    font-weight: 400;
    color: var(--ink-muted);
    text-transform: none;
    letter-spacing: 0;
}
.pw__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
}
.pw__field {
    position: relative;
    width: 150px;
}
.pw__input {
    padding-right: 30px;
}
.pw__unit {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 14px;
    color: var(--ink-muted);
    pointer-events: none;
}
.pw__raw {
    font-size: 13px;
    color: var(--ink-dim);
}
.pw__raw-num {
    font-family: var(--font-mono);
    font-weight: 600;
    color: var(--ink);
}
.pw__hint {
    margin: 0;
    line-height: 1.5;
}
.pw__missing {
    margin: 0;
    display: flex;
    gap: 6px;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--prep);
}
</style>
