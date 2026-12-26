<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router';

import AddVarietiesModal from './components/AddVarietiesModal.vue';
import ConversionsTable from './components/ConversionsTable.vue';
import IngredientBasics from './components/IngredientBasics.vue';
import IngredientStats from './components/IngredientStats.vue';
import IngredientTraits from './components/IngredientTraits.vue';
import NutritionStateNote from './components/NutritionStateNote.vue';
import NutritionTable from './components/NutritionTable.vue';
import TraitImpactModal from './components/TraitImpactModal.vue';
import {
    convertibleUnits,
    formFromIngredient,
    type IIngredientForm,
    inheritedFromChildren,
    mapServerErrors,
    rowState,
    selfAndDescendants,
    toPayload,
    validateForm,
} from './ingredientForm';

import BusyLabel from '@/components/BusyLabel.vue';
import USpinner from '@/components/USpinner.vue';
import { confirmAction } from '@/composables/useConfirm';
import { showToast } from '@/composables/useToast';
import {
    createIngredient,
    fetchIngredientsWithClient,
    invalidateIngredients,
    updateIngredient,
} from '@/data/api/ingredients/fetch';
import { invalidateKnowledge } from '@/data/api/knowledge/fetch';
import { fetchRecipesWithClient, invalidateRecipes } from '@/data/api/recipe/fetch';
import { fetchDictionariesWithClient } from '@/data/api/taxonomy/fetch';
import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { IDictionaries } from '@/data/dtos/taxonomy/DictionariesDto';
import { LOADING_DICTIONARIES } from '@/data/dtos/taxonomy/loadingDictionaries';
import { type IImpact, reachesFurther, traitImpact } from '@/shared/traits/impact';
import { byId, chainOf, type ITraitNode } from '@/shared/traits/inherit';
import { childrenOf, MAX_DEPTH, pathLabel, pathOf } from '@/shared/utils/ingredientTree';
import { shortName } from '@/shared/utils/knowledgeTree';
import { NUTRIENTS } from '@/shared/utils/nutrition';
import { PIECE_UNIT } from '@/shared/utils/pieces';

const props = defineProps<{ id?: string }>();
const LIST = '/admin/ingredients';

const qc = useQueryClient();
const router = useRouter();

const all = ref<IngredientDto[]>([]);
const dicts = ref<IDictionaries>();
const loading = ref(true);
const notFound = ref(false);
const form = ref<IIngredientForm>(formFromIngredient());
const saved = ref('');
const errors = ref<Record<string, string>>({});
const serverError = ref('');
const saving = ref(false);
let leaving = false;

const ingredientId = computed(() => (props.id ? Number(props.id) : null));
const current = computed(() => all.value.find((i) => i.id === ingredientId.value));

// Moving between ingredients (breadcrumbs, banner) stays on the same route, so reload when the id changes.
async function load() {
    loading.value = true;
    [all.value, dicts.value] = await Promise.all([
        fetchIngredientsWithClient(qc),
        fetchDictionariesWithClient(qc),
    ]);
    notFound.value = ingredientId.value != null && !current.value;
    form.value = formFromIngredient(current.value);
    saved.value = JSON.stringify(form.value);
    errors.value = {};
    serverError.value = '';
    loading.value = false;
}
watch(ingredientId, load, { immediate: true });

const dirty = computed(() => !loading.value && JSON.stringify(form.value) !== saved.value);

const children = computed(() =>
    ingredientId.value == null ? [] : all.value.filter((i) => i.parentId === ingredientId.value)
);
/** Kinds and varieties, each with the names under it. */
const kids = computed(() => {
    if (ingredientId.value == null) return [];
    const root = pathOf(ingredientId.value, all.value)[0]?.name ?? '';
    return childrenOf(ingredientId.value, all.value).map((ing) => ({
        ing,
        inside: childrenOf(ing.id, all.value)
            .map((i) => shortName(i.name, root))
            .join(', '),
    }));
});
const canAdd = computed(
    () => !!current.value && pathOf(current.value.id, all.value).length < MAX_DEPTH
);
const adding = ref(false);
// the form keeps what is typed; only the list around it is new
async function onVarieties(count: number) {
    adding.value = false;
    showToast(`Dodane odmiany: ${count}`);
    await invalidateIngredients(qc);
    invalidateRecipes(qc);
    invalidateKnowledge(qc);
    all.value = await fetchIngredientsWithClient(qc);
}

const parents = computed(() => {
    const blocked =
        ingredientId.value == null
            ? new Set<number>()
            : selfAndDescendants(ingredientId.value, all.value);
    return all.value
        .filter((i) => !blocked.has(i.id))
        .map((i) => ({ id: i.id, label: pathLabel(pathOf(i.id, all.value)) }))
        .sort((a, b) => a.label.localeCompare(b.label, 'pl'));
});
const parent = computed(() => all.value.find((i) => i.id === form.value.parentId));
const inherited = computed(() => inheritedFromChildren(children.value));
const ownKeys = computed(() =>
    NUTRIENTS.filter(({ key }) => !('empty' in rowState(form.value.nutrition[key]))).map(
        (n) => n.key
    )
);
const ownCount = computed(() => ownKeys.value.length);
const units = computed(() => convertibleUnits(dicts.value?.units ?? []));
const pieceUnitId = computed(
    () => dicts.value?.units.find((u) => u.name === PIECE_UNIT)?.id ?? null
);
const inheritedConversions = computed(() =>
    (parent.value?.conversions ?? []).map((c) => ({ ...c, inherited: true }))
);

// ─── Allergens and diets ───
/** The tree with this ingredient as it is in the form (0 = not saved yet). */
const edited = computed<ITraitNode>(() => ({
    id: ingredientId.value ?? 0,
    parentId: form.value.parentId,
    name: form.value.name.trim() || 'Nowy składnik',
    ownTraits: form.value.traits,
}));
const nodes = computed(() => byId<ITraitNode>([...all.value, edited.value]));

// ─── Dish stats ───
const statsAbove = computed(() => chainOf(byId(all.value), form.value.parentId));
const fatFromMacros = computed(() => ownKeys.value.includes('fat') || !!inherited.value?.fat);

/** A change that goes further than this ingredient waits here for "Zapisz zmianę". */
const impact = ref<IImpact | null>(null);
async function findImpact(): Promise<IImpact | null> {
    if (!children.value.length) return null;
    const recipes = await fetchRecipesWithClient(qc, 'list', true);
    const found = traitImpact(all.value, edited.value, recipes);
    return reachesFurther(found) ? found : null;
}

async function save() {
    if (saving.value) return;
    errors.value = validateForm(form.value, pieceUnitId.value);
    serverError.value = '';
    if (Object.keys(errors.value).length) {
        serverError.value = 'Popraw zaznaczone pola.';
        return;
    }
    saving.value = true;
    try {
        impact.value = await findImpact();
    } catch {
        serverError.value = 'Nie udało się sprawdzić, co zmieni się w odmianach i przepisach.';
        saving.value = false;
        return;
    }
    if (impact.value) saving.value = false;
    else await send();
}

async function send() {
    impact.value = null;
    saving.value = true;
    try {
        const payload = toPayload(form.value, pieceUnitId.value, !current.value?.card);
        if (ingredientId.value != null) await updateIngredient(ingredientId.value, payload);
        else await createIngredient(payload);
        await invalidateIngredients(qc);
        // ingredient macros change the kcal on recipe list cards (60 s cache)
        invalidateRecipes(qc);
        invalidateKnowledge(qc);
        showToast(ingredientId.value != null ? 'Składnik zapisany' : 'Składnik dodany');
        leaving = true;
        router.push(LIST);
    } catch (e) {
        const res = (
            e as {
                response?: {
                    status?: number;
                    data?: { fields?: { field: string; message: string }[] };
                };
            }
        ).response;
        if (res?.status === 422 && res.data?.fields) {
            errors.value = mapServerErrors(res.data.fields);
            serverError.value = 'Popraw zaznaczone pola.';
        } else {
            serverError.value =
                res?.status === 409
                    ? 'Taki składnik już jest w bazie.'
                    : 'Nie udało się zapisać składnika.';
        }
    } finally {
        saving.value = false;
    }
}

function cancel() {
    router.push(LIST);
}

const onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (!dirty.value) return;
    e.preventDefault();
    e.returnValue = '';
};
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));

const guard = () => {
    if (leaving || !dirty.value) return true;
    return confirmAction({
        title: 'Wyjść bez zapisywania?',
        body: 'Zmiany w składniku przepadną.',
        confirmLabel: 'Wyjdź',
        danger: true,
    });
};
onBeforeRouteLeave(guard);
onBeforeRouteUpdate(guard);
</script>

<template>
    <nav
        class="crumbs"
        aria-label="Ścieżka"
    >
        <RouterLink :to="LIST">Składniki</RouterLink>
        <span aria-hidden="true">/</span>
        <template v-if="parent">
            <RouterLink :to="`${LIST}/${parent.id}`">{{ parent.name }}</RouterLink>
            <span aria-hidden="true">/</span>
        </template>
        <span class="crumbs__current">
            <span
                v-if="loading && ingredientId != null"
                class="sk crumbs__sk"
            />
            {{ ingredientId != null ? current?.name : 'Nowy składnik' }}
        </span>
    </nav>
    <h1 class="admin-title">{{ ingredientId != null ? 'Edytuj składnik' : 'Nowy składnik' }}</h1>

    <p
        v-if="!loading && notFound"
        class="edit__missing"
    >
        Nie ma takiego składnika.
        <RouterLink :to="LIST">Wróć do listy</RouterLink>
    </p>
    <form
        v-else-if="dicts || loading"
        class="edit"
        :class="{ 'is-loading': loading }"
        :inert="loading"
        :aria-busy="loading"
        novalidate
        @submit.prevent="save"
    >
        <div
            v-if="loading"
            class="edit__loading"
            role="status"
            aria-label="Wczytywanie składnika"
        >
            <USpinner :size="22" />
        </div>
        <section class="edit__section">
            <div class="edit__head">
                <span class="edit__no">01</span>
                <h2 class="edit__title">Podstawowe</h2>
            </div>
            <IngredientBasics
                v-model="form"
                :dicts="dicts ?? LOADING_DICTIONARIES"
                :parents="parents"
                :children="kids"
                :can-add="canAdd"
                :card="current?.card ?? null"
                :errors="errors"
                @add-varieties="adding = true"
            />
        </section>

        <section class="edit__section">
            <div class="edit__head">
                <span class="edit__no">02</span>
                <h2 class="edit__title">Alergeny i diety</h2>
            </div>
            <IngredientTraits
                v-model="form.traits"
                :nodes="nodes"
                :node="edited"
                :errors="errors"
            />
        </section>

        <section class="edit__section">
            <div class="edit__head">
                <span class="edit__no">03</span>
                <h2 class="edit__title">Wartości odżywcze na 100 g</h2>
                <span
                    v-if="inherited"
                    class="badge-attr edit__aside"
                >
                    {{ ownCount ? `${ownCount} z 5 własne` : 'dziedziczy' }}
                </span>
            </div>
            <p class="edit__hint">
                {{
                    inherited
                        ? 'Wartości kursywą w polach są odziedziczone. Wpisz własne, by nadpisać wiersz; max puste = jedna wartość.'
                        : 'Wpisz zakres, jeśli marki się różnią. Max puste = jedna wartość. Liczby z przecinkiem lub kropką.'
                }}
            </p>
            <NutritionStateNote
                :children="children"
                :own="ownKeys"
                :name="form.name"
                :link-base="LIST"
            />
            <NutritionTable
                v-model="form.nutrition"
                :inherited="inherited"
                :errors="errors"
            />
        </section>

        <section class="edit__section">
            <div class="edit__head">
                <span class="edit__no">04</span>
                <h2 class="edit__title">Przeliczniki jednostek</h2>
            </div>
            <p class="edit__hint">
                Ile gramów waży 1 jednostka tego składnika. Dzięki temu „2 szklanki” w przepisie
                wliczają się do makro. Gramy i kilogramy liczymy automatycznie, mililitry jako 1 ml
                = 1 g, jeśli nie podasz przelicznika. Przelicznik „sztuka” dodatkowo dopisuje na
                stronie orientacyjne sztuki przy gramach.
            </p>
            <ConversionsTable
                v-model="form.conversions"
                v-model:sizes="form.pieceSizes"
                :units="units"
                :piece-unit-id="pieceUnitId"
                :inherited="inheritedConversions"
                :inherited-piece="parent?.piece ?? null"
                :name="form.name"
                :errors="errors"
            />
        </section>

        <section class="edit__section">
            <div class="edit__head">
                <span class="edit__no">05</span>
                <h2 class="edit__title">Statystyki dania</h2>
            </div>
            <IngredientStats
                v-model="form.stats"
                :above="statsAbove"
                :fat-from-macros="fatFromMacros"
                :errors="errors"
            />
        </section>

        <div class="edit__bar">
            <span
                v-if="serverError"
                class="edit__bar-error"
                role="alert"
            >
                {{ serverError }}
            </span>
            <button
                type="button"
                class="btn btn--ghost"
                @click="cancel"
            >
                Anuluj
            </button>
            <button
                type="submit"
                class="btn btn--accent"
                :class="{ 'btn--saving': saving }"
                :disabled="saving"
            >
                <BusyLabel
                    :busy="saving"
                    label="Zapisz składnik"
                    busy-label="Zapisywanie…"
                    spinner-color="#fff"
                />
            </button>
        </div>
    </form>
    <TraitImpactModal
        v-if="impact"
        :name="form.name"
        :impact="impact"
        @save="send"
        @close="impact = null"
    />
    <AddVarietiesModal
        v-if="adding && current"
        :parent="current"
        :all="all"
        @saved="onVarieties"
        @close="adding = false"
    />
</template>

<style scoped>
.crumbs {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 13px;
    color: var(--ink-muted);
}
.crumbs a {
    color: var(--ink-muted);
}
.crumbs__current {
    color: var(--ink);
    font-weight: 600;
}
.admin-title {
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.8px;
    margin: 10px 0 22px;
}
.crumbs__sk {
    display: inline-block;
    width: 90px;
    height: 11px;
    vertical-align: middle;
}
.edit__loading {
    position: absolute;
    left: 0;
    right: 0;
    top: 120px;
    z-index: 1;
    display: flex;
    justify-content: center;
    pointer-events: none;
}
.edit.is-loading :deep(.chip) {
    color: transparent;
}
.edit {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-width: 860px;
}
.edit__section {
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-lg);
    padding: 28px;
}
.edit__head {
    display: flex;
    align-items: baseline;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 20px;
}
.edit__head:has(+ .edit__hint) {
    margin-bottom: 6px;
}
.edit__no {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
}
.edit__title {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    letter-spacing: -0.5px;
}
.edit__aside {
    margin-left: auto;
}
.edit__hint {
    margin: 0 0 20px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--ink-muted);
}
.edit__missing {
    color: var(--ink-muted);
}
.edit__bar {
    position: sticky;
    bottom: 0;
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 10px;
    padding: 12px 0;
    background: var(--bg);
    border-top: 1px solid var(--rule);
}
.edit__bar-error {
    margin-right: auto;
    font-size: 13px;
    font-weight: 500;
    color: var(--danger);
}
</style>
