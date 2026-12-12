import { computed, onBeforeUnmount, ref, watch } from 'vue';

import type { IIngItem } from './recipeForm';

import { fetchRawWeight, type IRawWeight } from '@/data/api/recipe/fetch';

/**
 * The raw ingredients as the API counts them (POST /api/recipes/raw-weight, debounced): grams for the portion weight
 * hint and the strained share of kcal for the notice under Składniki. Null while an edit waits or a request fails —
 * a stale answer must never show ("Użyj" would copy it).
 */
export function useRawWeight(items: () => IIngItem[]) {
    const raw = ref<IRawWeight | null>(null);
    const lines = computed(() =>
        items()
            .filter((i) => i.ingredientId > 0)
            .map((i) => ({
                ingredientId: i.ingredientId,
                quantity: i.qty.trim() || null,
                unitId: i.unitId,
                optional: i.optional,
                eatenPct: i.eatenPct,
            }))
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    let seq = 0;
    watch(
        () => JSON.stringify(lines.value),
        () => {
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
    return raw;
}
