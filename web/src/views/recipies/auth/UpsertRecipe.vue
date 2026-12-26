<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';

import EquipmentEditor from './components/EquipmentEditor.vue';
import FormActionBar, { type BusyAction } from './components/FormActionBar.vue';
import FormSection from './components/FormSection.vue';
import IngredientsEditor from './components/IngredientsEditor.vue';
import MiseEditor from './components/MiseEditor.vue';
import PhotoField from './components/PhotoField.vue';
import PortionFields from './components/PortionFields.vue';
import PortionWeightField from './components/PortionWeightField.vue';
import RecipeDiets from './components/RecipeDiets.vue';
import SourcesEditor from './components/SourcesEditor.vue';
import StepsEditor from './components/StepsEditor.vue';
import StrainedNotice from './components/StrainedNotice.vue';
import TaxonomyField from './components/TaxonomyField.vue';
import TimeField from './components/TimeField.vue';
import TipMove from './components/TipMove.vue';
import { miseIssues } from './miseForm';
import {
    brokenSteps,
    ERROR_ORDER,
    type FormErrors,
    fromRecipe,
    type IIngItem,
    type IRecipeForm,
    missingTermSteps,
    newForm,
    PREP_LEADS,
    toRequest,
    validate,
} from './recipeForm';
import { formRefContext, overusedKeys, refRows } from './stepRefsForm';
import { useRawWeight } from './useRawWeight';

import CautionsEditor from '@/components/CautionsEditor.vue';
import UFieldError from '@/components/form/UFieldError.vue';
import IngredientModal from '@/components/IngredientModal.vue';
import USpinner from '@/components/USpinner.vue';
import { confirmRecipeDelete } from '@/composables/confirmRecipeDelete';
import { confirmAction } from '@/composables/useConfirm';
import { showToast } from '@/composables/useToast';
import { fetchGlossary } from '@/data/api/glossary/fetch';
import { fetchIngredientsWithClient, invalidateIngredients } from '@/data/api/ingredients/fetch';
import { invalidateKnowledge } from '@/data/api/knowledge/fetch';
import {
    createRecipe,
    deleteRecipe,
    fetchRecipesWithClient,
    invalidateRecipes,
    updateRecipe,
} from '@/data/api/recipe/fetch';
import { fetchDictionaries } from '@/data/api/taxonomy/fetch';
import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import {
    type IFieldError,
    type RecipeBaseDto,
    type RecipeStatus,
    STATUS_LABEL,
} from '@/data/dtos/recipe/RecipeDto';
import type { IDictionaries, IEquipment } from '@/data/dtos/taxonomy/DictionariesDto';
import { LOADING_DICTIONARIES } from '@/data/dtos/taxonomy/loadingDictionaries';
import { miseContext } from '@/shared/utils/mise';
import type { ITerm } from '@/shared/utils/stepRefs';

const props = defineProps<{ id?: string | number }>();
const router = useRouter();
const qc = useQueryClient();

const PANEL = '/admin/recipes';
const SIDEBAR_AXES_LAST = ['diet', 'practical'];

const loading = ref(true);
const recipeId = ref<number | null>(props.id ? Number(props.id) : null);
const isNew = computed(() => recipeId.value == null);
const form = ref<IRecipeForm>(newForm());
// raw ingredients from the API: the portion weight hint and the "niemiarodajne" notice under Składniki
const raw = useRawWeight(() => form.value.ingGroups.flatMap((g) => g.items));
const saved = ref(JSON.stringify(form.value));
const status = ref<RecipeStatus>('draft');
const lastSaved = ref<Date | null>(null);
const busy = ref<BusyAction>(null);
const showErrors = ref<'draft' | 'full' | null>(null);
const serverError = ref('');
const dicts = ref<IDictionaries>();
const ingredients = ref<IngredientDto[]>([]);
/** All recipes (drafts too), for picking a link in ingredients. */
const recipes = ref<RecipeBaseDto[]>([]);
const addIng = ref<{ name: string; item: IIngItem } | null>(null);
/** The glossary, for marking terms in steps and hints; undefined while it loads or when loading failed
 *  (marks then aren't checked here — the API still checks them on save). */
const glossary = ref<ITerm[]>();
/** Terms added from this form; kept when the glossary response arrives later than they were created. */
const createdTerms = ref<ITerm[]>([]);
const knownTerms = computed(() => glossary.value ?? createdTerms.value);
function loadGlossary() {
    fetchGlossary()
        .then((g) => {
            const ids = new Set(g.map((t) => t.id));
            glossary.value = [...g, ...createdTerms.value.filter((t) => !ids.has(t.id))];
        })
        .catch(() =>
            showToast('Nie udało się wczytać słowniczka.', {
                action: { label: 'Spróbuj ponownie', run: loadGlossary },
            })
        );
}
let leaving = false;

const dirty = computed(() => JSON.stringify(form.value) !== saved.value);

onMounted(async () => {
    const [d, ings, list] = await Promise.all([
        fetchDictionaries(),
        fetchIngredientsWithClient(qc),
        fetchRecipesWithClient(qc, 'list', true),
    ]);
    dicts.value = d;
    ingredients.value = ings;
    // not awaited with the rest: the form works without it, only marking terms waits
    loadGlossary();
    recipes.value = list;
    if (recipeId.value) {
        const r = await fetchRecipesWithClient(qc, recipeId.value);
        form.value = fromRecipe(r);
        status.value = r.status;
    }
    saved.value = JSON.stringify(form.value);
    loading.value = false;
});

const validation = computed(() => validate(form.value, dicts.value, glossary.value));

// Ingredient refs in steps: rows to pick, the length counter, removed rows and fractions over the whole.
const units = computed(() => dicts.value?.units ?? []);
/** Equipment capacity is for the base portion: "2 porcji"; pieces and forms scale from the recipe's own amounts. */
const capacityBasis = computed(() => {
    const n = parseInt(form.value.servings, 10);
    return form.value.portion.mode === 'servings' && n > 0 ? `${n} porcji` : 'ilości z przepisu';
});
const stepRefRows = computed(() => refRows(form.value, units.value));
const stepRefCtx = computed(() => formRefContext(form.value, units.value));
const stepsBroken = computed(() => brokenSteps(form.value));
const stepsMissingTerms = computed(() =>
    glossary.value ? missingTermSteps(form.value, glossary.value) : []
);
function addTerm(t: ITerm) {
    createdTerms.value = [...createdTerms.value, t];
    if (glossary.value) glossary.value = [...glossary.value, t];
}
const stepsOverused = computed(() => overusedKeys(form.value));
const stepTexts = computed(() => form.value.stepGroups.flatMap((g) => g.items.map((s) => s.text)));
// "Mise en place": like the steps, but parts and "reszta" are counted within the preparations.
const steps = computed(() => form.value.stepGroups.flatMap((g) => g.items));
const miseTexts = computed(() => form.value.mise.map((m) => m.text));
const miseRefCtx = computed(() => miseContext(stepRefCtx.value, form.value.mise));
const miseProblems = computed(() => miseIssues(form.value));
const miseOverused = computed(() => overusedKeys(form.value, miseTexts.value));
const errors = computed<FormErrors>(() => {
    if (showErrors.value === 'full') return validation.value.errors;
    if (showErrors.value === 'draft') return draftErrors.value;
    return {};
});
// A draft needs a name and valid data: sources with a link but no name or a bad address block it too,
// and so does a preparation over the length limit.
const draftErrors = computed<FormErrors>(() => {
    const { name, sources, mise } = validation.value.errors;
    return {
        ...(name && { name }),
        ...(sources && { sources }),
        ...(mise && validation.value.miseBlocksDraft && { mise }),
    };
});
const sourceErrors = computed(() => (showErrors.value ? validation.value.sources : {}));
const rowErrors = computed(() => (showErrors.value ? validation.value.rows : {}));
const errorCount = computed(() =>
    showErrors.value === 'full' ? Object.keys(validation.value.errors).length : 0
);

async function scrollToFirstError() {
    await nextTick();
    const hit = ERROR_ORDER.find(([k]) => errors.value[k as keyof FormErrors]);
    const el = hit && document.getElementById(hit[1]);
    if (!el) return;
    window.scrollTo({
        top: el.getBoundingClientRect().top + window.scrollY - 110,
        behavior: 'smooth',
    });
    setTimeout(
        () =>
            (
                el.querySelector<HTMLElement>('[aria-invalid="true"]') ??
                el.querySelector<HTMLElement>('input,textarea,select,button')
            )?.focus({ preventScroll: true }),
        350
    );
}

async function submit(
    kind: Exclude<BusyAction, null>,
    nextStatus: RecipeStatus,
    toast: string
): Promise<boolean> {
    busy.value = kind;
    serverError.value = '';
    // the state sent to the server: edits made while saving stay "unsaved" (dirty)
    const snapshot = JSON.stringify(form.value);
    try {
        const body = toRequest(form.value, nextStatus);
        const res = recipeId.value
            ? await updateRecipe(recipeId.value, body)
            : await createRecipe(body);
        const created = recipeId.value == null;
        recipeId.value = res.id;
        status.value = nextStatus;
        saved.value = snapshot;
        lastSaved.value = new Date();
        showErrors.value = null;
        invalidateRecipes(qc);
        invalidateKnowledge(qc);
        showToast(toast);
        if (created) router.replace({ name: 'recipe-edit', params: { id: res.id } });
        return true;
    } catch (e) {
        const data = (e as { response?: { data?: { fields?: IFieldError[] } } }).response?.data;
        serverError.value = data?.fields?.length
            ? data.fields.map((f) => f.message).join(' ')
            : 'Nie udało się zapisać. Spróbuj ponownie.';
        return false;
    } finally {
        busy.value = null;
    }
}

function saveDraft() {
    if (Object.keys(draftErrors.value).length) {
        showErrors.value = 'draft';
        scrollToFirstError();
        return;
    }
    submit('draft', 'draft', 'Szkic zapisany');
}

/**
 * "Podgląd" (drafts only): saves the draft like "Zapisz szkic" (without publish validation)
 * and opens the recipe page in a new tab; the form stays. A new recipe is created as a draft first.
 */
async function preview() {
    if (Object.keys(draftErrors.value).length) {
        showErrors.value = 'draft';
        scrollToFirstError();
        return;
    }
    // the tab is opened right away, in the click handler: after awaiting the save, the browser blocks popups
    const tab = window.open('', '_blank');
    if (tab) tab.opener = null;
    const ok =
        dirty.value || isNew.value ? await submit('preview', 'draft', 'Szkic zapisany') : true;
    if (!ok || !recipeId.value) {
        tab?.close();
        return;
    }
    const href = router.resolve({ name: 'recipe-details', params: { id: recipeId.value } }).href;
    if (tab) tab.location.href = href;
    else window.open(href, '_blank', 'noopener');
}

function requireComplete(): boolean {
    if (!Object.keys(validation.value.errors).length) return true;
    showErrors.value = 'full';
    scrollToFirstError();
    return false;
}

function publish() {
    if (requireComplete()) submit('publish', 'published', 'Przepis opublikowany');
}

function saveChanges() {
    if (requireComplete()) submit('save', 'published', 'Zmiany zapisane');
}

async function unpublish() {
    const ok = await confirmAction({
        title: 'Cofnąć publikację?',
        body: 'Przepis zniknie z publicznej listy i wróci do szkiców. Niezapisane zmiany też zostaną zapisane.',
        confirmLabel: 'Cofnij publikację',
    });
    if (ok) submit('unpublish', 'draft', 'Przepis przeniesiony do szkiców');
}

async function cancel() {
    if (dirty.value) {
        const ok = await confirmAction({
            title: 'Odrzucić niezapisane zmiany?',
            body: 'Zmiany od ostatniego zapisu przepadną.',
            confirmLabel: 'Odrzuć i wyjdź',
            danger: true,
        });
        if (!ok) return;
    }
    leaving = true;
    router.push(PANEL);
}

async function removeRecipe() {
    if (!recipeId.value) return;
    const ok = await confirmRecipeDelete({
        id: recipeId.value,
        name: form.value.name,
        status: status.value,
    });
    if (!ok) return;
    await deleteRecipe(recipeId.value);
    invalidateRecipes(qc);
    invalidateKnowledge(qc);
    showToast('Przepis usunięty');
    leaving = true;
    router.push(PANEL);
}

const onBeforeUnload = (e: BeforeUnloadEvent) => {
    if (!dirty.value) return;
    e.preventDefault();
    e.returnValue = '';
};
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));

onBeforeRouteLeave((to) => {
    if (leaving || !dirty.value) return true;
    // /recipes/new → /recipes/:id/edit after the first save
    if (to.name === 'recipe-edit' && Number(to.params.id) === recipeId.value) return true;
    return confirmAction({
        title: 'Wyjść bez zapisywania?',
        body: 'Zmiany od ostatniego zapisu przepadną.',
        confirmLabel: 'Wyjdź',
        danger: true,
    });
});

function onIngredientCreated(ing: IngredientDto) {
    ingredients.value = [...ingredients.value, ing];
    if (addIng.value) {
        addIng.value.item.ingredientId = ing.id;
        addIng.value.item.name = ing.name;
    }
    invalidateIngredients(qc);
    showToast(`„${ing.name}” dodany do bazy`);
    addIng.value = null;
}

/** Back from another tab, where an ingredient got its data. */
async function reloadIngredients() {
    await invalidateIngredients(qc);
    ingredients.value = await fetchIngredientsWithClient(qc);
}

function onEquipmentCreated(e: IEquipment) {
    if (dicts.value) dicts.value = { ...dicts.value, equipment: [...dicts.value.equipment, e] };
}

// While loading, the axes come from the skeleton (same value counts), so the form has its final layout.
const axesView = computed(() => (dicts.value ?? LOADING_DICTIONARIES).axes);
const classificationAxes = computed(() =>
    axesView.value.filter((a) => !SIDEBAR_AXES_LAST.includes(a.code))
);
const dietAxis = computed(() => axesView.value.find((a) => a.code === 'diet'));
const practicalAxis = computed(() => axesView.value.find((a) => a.code === 'practical'));

const axisModel = (code: string) => form.value.taxonomy[code] ?? [];
function setAxis(code: string, ids: number[]) {
    form.value.taxonomy = { ...form.value.taxonomy, [code]: ids };
}

const prepSummary = computed(() => {
    const prepSteps = form.value.stepGroups.flatMap((g) => g.items).filter((s) => s.prep);
    const maxLead = prepSteps.reduce((m, s) => Math.max(m, PREP_LEADS.indexOf(s.prepLead)), -1);
    return { count: prepSteps.length, lead: maxLead >= 0 ? PREP_LEADS[maxLead] : null };
});
</script>

<template>
    <div class="container upsert-page">
        <header class="upsert-head">
            <nav
                class="breadcrumb"
                aria-label="Ścieżka"
            >
                <RouterLink to="/admin">Panel</RouterLink>
                <span
                    class="sep"
                    aria-hidden="true"
                >
                    /
                </span>
                <RouterLink :to="PANEL">Przepisy</RouterLink>
                <span
                    class="sep"
                    aria-hidden="true"
                >
                    /
                </span>
                <span class="current">{{ isNew ? 'Nowy' : 'Edycja' }}</span>
            </nav>
            <div class="upsert-head__row">
                <div class="upsert-head__title">
                    <h1 class="upsert-title">{{ isNew ? 'Nowy przepis' : 'Edytuj przepis' }}</h1>
                    <span
                        class="status-pill"
                        :class="`status-pill--${status}`"
                    >
                        <span
                            class="status-pill__dot"
                            aria-hidden="true"
                        />
                        {{ STATUS_LABEL[status] }}
                    </span>
                </div>
                <button
                    v-if="!isNew"
                    type="button"
                    class="btn btn--danger"
                    @click="removeRecipe"
                >
                    Usuń przepis
                </button>
            </div>
        </header>

        <div
            class="upsert-body"
            :class="{ 'is-loading': loading }"
            :inert="loading"
            :aria-busy="loading"
        >
            <div
                v-if="loading"
                class="upsert-loading"
                role="status"
                aria-label="Wczytywanie przepisu"
            >
                <USpinner :size="22" />
            </div>
            <div class="upsert-main">
                <FormSection
                    n="01"
                    title="Podstawy"
                >
                    <div class="basics">
                        <PhotoField v-model="form.photoUrl" />
                        <div class="basics__fields">
                            <div
                                id="f-name"
                                class="field"
                            >
                                <label
                                    for="in-name"
                                    class="field-label"
                                >
                                    Nazwa przepisu
                                    <span class="req">*</span>
                                </label>
                                <input
                                    id="in-name"
                                    v-model="form.name"
                                    class="input basics__name"
                                    :class="{ 'is-invalid': errors.name }"
                                    :aria-invalid="!!errors.name || undefined"
                                    placeholder="np. Pieczony dorsz z masłem cytrynowym"
                                />
                                <UFieldError v-if="errors.name">{{ errors.name }}</UFieldError>
                            </div>
                            <div class="field">
                                <label
                                    for="in-tagline"
                                    class="field-label"
                                >
                                    Krótki opis
                                </label>
                                <textarea
                                    id="in-tagline"
                                    v-model="form.tagline"
                                    class="textarea"
                                    v-autosize
                                    rows="3"
                                    placeholder="Maślany, lekko kwaśny, gotowy w 30 minut."
                                />
                                <span class="field-hint">Jedno, dwa zdania pod tytułem.</span>
                            </div>
                        </div>
                    </div>
                    <PortionFields
                        v-model="form.portion"
                        v-model:servings="form.servings"
                        :units="units"
                        :error="errors.portion"
                    />
                    <PortionWeightField
                        v-model="form.portionWeight"
                        :portion="form.portion"
                        :servings="form.servings"
                        :raw="raw"
                        :units="units"
                        :error="errors.portionWeight"
                    />
                </FormSection>

                <FormSection
                    id="f-cautions"
                    n="02"
                    title="Uwagi"
                    optional
                >
                    <CautionsEditor
                        v-model="form.cautions"
                        label="przepisie"
                    />
                </FormSection>

                <FormSection
                    id="f-ingredients"
                    n="03"
                    title="Składniki"
                    hint="Grupuj, jeśli przepis ma części (np. ciasto i krem). Kolejność zmienisz, przeciągając za uchwyt."
                    :error="errors.ingredients"
                >
                    <IngredientsEditor
                        v-model:groups="form.ingGroups"
                        :ingredients="ingredients"
                        :units="dicts?.units ?? []"
                        :row-errors="rowErrors"
                        :recipes="recipes"
                        :current-id="recipeId"
                        :step-texts="stepTexts"
                        :mise-texts="miseTexts"
                        @add-new="(name, item) => (addIng = { name, item })"
                    />
                    <StrainedNotice
                        v-if="raw?.unreliable"
                        :pct="raw.strainedKcalPct"
                    />
                </FormSection>

                <FormSection
                    id="f-equipment"
                    n="04"
                    title="Sprzęt"
                    optional
                    :hint="`To, czego może zabraknąć. Pojemność garnka, miski, słoika albo pojemnika wpisz w litrach dla ${capacityBasis} — przeskaluje się z porcjami. Średnic patelni i form nie skalujemy.`"
                    :error="errors.equipment"
                >
                    <EquipmentEditor
                        v-model="form.equipment"
                        :equipment="dicts?.equipment ?? []"
                        :row-errors="rowErrors"
                        :basis="capacityBasis"
                        @created="onEquipmentCreated"
                    />
                </FormSection>

                <FormSection
                    id="f-steps"
                    n="05"
                    title="Kroki"
                    hint="Jeśli krok trzeba zrobić dużo wcześniej (marynata, namaczanie, wyrastanie), zaznacz „Przygotuj wcześniej”. Przepis dostanie wtedy oznaczenie."
                    :error="errors.steps"
                >
                    <TipMove v-model:form="form" />
                    <StepsEditor
                        v-model:groups="form.stepGroups"
                        :rows="stepRefRows"
                        :ref-ctx="stepRefCtx"
                        :broken="stepsBroken"
                        :overused="stepsOverused"
                        :terms="knownTerms"
                        :missing-terms="stepsMissingTerms"
                        @term-created="addTerm"
                    />
                </FormSection>

                <FormSection
                    id="f-mise"
                    n="06"
                    title="Mise en place"
                    optional
                >
                    <template #hint>
                        <template v-if="form.mise.length">
                            Jedna czynność w wierszu. Wpisz
                            <code class="hint-key">@</code>
                            , żeby wstawić ilość składnika.
                        </template>
                        <template v-else>
                            Co pokroić, odmierzyć albo wymieszać i w którym momencie. Bez tego
                            przepis wygląda jak zwykle.
                        </template>
                    </template>
                    <MiseEditor
                        v-model="form.mise"
                        :steps="steps"
                        :rows="stepRefRows"
                        :ref-ctx="miseRefCtx"
                        :issues="miseProblems"
                        :overused="miseOverused"
                        :error="errors.mise"
                    />
                </FormSection>

                <FormSection
                    id="f-sources"
                    n="07"
                    title="Źródła"
                    optional
                    :error="errors.sources"
                >
                    <template #hint>
                        <strong class="hint-term">Na podstawie</strong>
                        — w praktyce ten sam przepis, z drobnymi zmianami.
                        <strong class="hint-term">Inspiracja</strong>
                        — wzięty pomysł, technika albo połączenie smaków; przepis jest własny.
                        Kolejność przeciąganiem.
                    </template>
                    <SourcesEditor
                        v-model="form.sources"
                        :errors="sourceErrors"
                    />
                </FormSection>
            </div>

            <aside class="upsert-side">
                <div class="side-card">
                    <h2 class="side-card__title">Klasyfikacja</h2>
                    <TaxonomyField
                        v-for="a in classificationAxes"
                        :key="a.id"
                        :axis="a"
                        :hint="
                            a.code === 'base'
                                ? 'Główne składniki, po których się szuka.'
                                : undefined
                        "
                        :error="errors[`taxonomy.${a.code}`]"
                        :model-value="axisModel(a.code)"
                        @update:model-value="setAxis(a.code, $event)"
                    />
                    <div
                        id="f-difficulty"
                        class="field"
                        role="group"
                        aria-labelledby="f-difficulty-label"
                    >
                        <span
                            id="f-difficulty-label"
                            class="field-label"
                        >
                            Trudność
                            <span
                                class="req"
                                aria-hidden="true"
                            >
                                *
                            </span>
                        </span>
                        <div class="diff-picker">
                            <button
                                v-for="(label, i) in ['łatwe', 'średnie', 'trudne']"
                                :key="label"
                                type="button"
                                class="diff-btn"
                                :class="{
                                    'is-active': form.difficulty === i + 1,
                                    'is-invalid': errors.difficulty,
                                }"
                                :aria-pressed="form.difficulty === i + 1"
                                @click="form.difficulty = i + 1"
                            >
                                <span
                                    class="diff-btn__dots"
                                    aria-hidden="true"
                                >
                                    <span
                                        v-for="k in 3"
                                        :key="k"
                                        class="diff-btn__dot"
                                        :class="{ 'is-on': k <= i + 1 }"
                                    />
                                </span>
                                {{ label }}
                            </button>
                        </div>
                        <UFieldError v-if="errors.difficulty">{{ errors.difficulty }}</UFieldError>
                    </div>
                </div>

                <div class="side-card">
                    <h2 class="side-card__title">
                        {{ form.portion.mode === 'servings' ? 'Czas i porcje' : 'Czas' }}
                    </h2>
                    <TimeField
                        v-model:time="form.time"
                        v-model:time-max="form.timeMax"
                        v-model:unit="form.timeUnit"
                        :error="errors.time"
                    />
                    <div
                        v-if="form.portion.mode === 'servings'"
                        class="side-card__two"
                    >
                        <div
                            id="f-servings"
                            class="field"
                        >
                            <label
                                for="in-servings"
                                class="field-label"
                            >
                                Porcje
                                <span class="req">*</span>
                            </label>
                            <input
                                id="in-servings"
                                v-model="form.servings"
                                class="input input--mono"
                                :class="{ 'is-invalid': errors.servings }"
                                :aria-invalid="!!errors.servings || undefined"
                                type="number"
                                min="1"
                            />
                        </div>
                    </div>
                    <UFieldError v-if="errors.servings">{{ errors.servings }}</UFieldError>
                </div>

                <div class="side-card">
                    <h2 class="side-card__title">Atrybuty</h2>
                    <RecipeDiets
                        v-if="dietAxis"
                        :axis="dietAxis"
                        :rows="form.ingGroups.flatMap((g) => g.items)"
                        :ingredients="ingredients"
                        :model-value="axisModel('diet')"
                        @update:model-value="setAxis('diet', $event)"
                        @refresh="reloadIngredients"
                    />
                    <TaxonomyField
                        v-if="practicalAxis"
                        :axis="practicalAxis"
                        :model-value="axisModel('practical')"
                        @update:model-value="setAxis('practical', $event)"
                    />
                    <div class="prep-summary">
                        <template v-if="prepSummary.count">
                            <span class="prep-badge">
                                wymaga przygotowania{{
                                    prepSummary.lead ? ` · ${prepSummary.lead}` : ''
                                }}
                            </span>
                            <span class="field-hint">
                                Wynika z
                                {{
                                    prepSummary.count === 1
                                        ? '1 kroku'
                                        : `${prepSummary.count} kroków`
                                }}
                                oznaczonych „Przygotuj wcześniej”.
                            </span>
                        </template>
                        <span
                            v-else
                            class="field-hint"
                        >
                            Oznaczenie „wymaga przygotowania” pojawi się, gdy zaznaczysz taki krok.
                        </span>
                    </div>
                </div>

                <UFieldError v-if="serverError">{{ serverError }}</UFieldError>
            </aside>
        </div>

        <FormActionBar
            :status="status"
            :is-new="isNew"
            :dirty="dirty"
            :last-saved="lastSaved"
            :busy="busy"
            :error-count="errorCount"
            :recipe-id="recipeId"
            @cancel="cancel"
            @preview="preview"
            @save-draft="saveDraft"
            @publish="publish"
            @save="saveChanges"
            @unpublish="unpublish"
            @show-errors="scrollToFirstError"
        />

        <IngredientModal
            v-if="addIng && dicts"
            :dicts="dicts"
            :initial-name="addIng.name"
            create-label="Dodaj i wstaw"
            @saved="onIngredientCreated"
            @close="addIng = null"
        />
    </div>
</template>

<style scoped>
/* the two source relations named in the "07 Źródła" hint */
.hint-term {
    font-weight: 600;
    color: var(--ink-dim);
}
.hint-key {
    font-family: var(--font-mono);
    color: var(--ink);
}
.upsert-page {
    padding-top: 44px;
    padding-bottom: 120px;
}
.upsert-head .breadcrumb {
    margin-bottom: 14px;
}
.upsert-head__row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
}
.upsert-head__title {
    display: flex;
    align-items: center;
    gap: 16px;
}
.upsert-title {
    font-size: 52px;
    line-height: 1;
    letter-spacing: -2px;
    font-weight: 500;
}
.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin-top: 8px;
    padding: 5px 12px;
    border-radius: var(--r-pill);
    font-size: 13px;
    font-weight: 600;
}
.status-pill__dot {
    width: 7px;
    height: 7px;
    border-radius: var(--r-pill);
}
.status-pill--draft {
    background: var(--prep-soft);
    color: var(--prep);
}
.status-pill--draft .status-pill__dot {
    background: var(--c-mustard);
}
.status-pill--published {
    background: var(--success-soft);
    color: var(--success);
}
.status-pill--published .status-pill__dot {
    background: var(--success);
}
.upsert-loading {
    position: absolute;
    left: 0;
    right: 0;
    top: 120px;
    z-index: 1;
    display: flex;
    justify-content: center;
    pointer-events: none;
}
.upsert-body.is-loading :deep(.chip) {
    color: transparent;
}
.upsert-body.is-loading :deep(.chip__dot) {
    visibility: hidden;
}
.upsert-body {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
    gap: 40px;
    margin-top: 32px;
}
.upsert-main {
    display: flex;
    flex-direction: column;
    gap: 28px;
}
.basics {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    gap: 24px;
    align-items: start;
}
.basics__fields {
    display: flex;
    flex-direction: column;
    gap: 18px;
}
.basics__name {
    font-size: 22px;
    font-weight: 500;
    letter-spacing: -0.4px;
    padding: 12px 14px;
}
.upsert-side {
    position: sticky;
    top: 84px;
    align-self: start;
    display: flex;
    flex-direction: column;
    gap: 16px;
}
.side-card {
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-lg);
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 16px;
}
.side-card__title {
    font-size: 14px;
    font-weight: 600;
    letter-spacing: 0;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--rule);
}
.side-card__two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
}
.diff-picker {
    display: flex;
    gap: 6px;
}
.diff-btn {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 6px;
    border-radius: var(--r-md);
    border: 1px solid var(--rule-strong);
    background: transparent;
    color: var(--ink);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
}
.diff-btn.is-invalid {
    border-color: var(--danger);
}
.diff-btn.is-active {
    background: var(--accent-soft);
    border-color: var(--accent);
    font-weight: 600;
}
.diff-btn__dots {
    display: flex;
    gap: 3px;
}
.diff-btn__dot {
    width: 6px;
    height: 6px;
    border-radius: var(--r-pill);
    border: 1px solid var(--rule-strong);
}
.diff-btn__dot.is-on {
    background: var(--accent);
    border-color: var(--accent);
}
.prep-summary {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 14px;
    border-top: 1px solid var(--rule);
}
.prep-badge {
    align-self: flex-start;
    font-size: 12px;
    font-weight: 600;
    color: var(--prep);
    background: var(--prep-soft);
    border: 1px solid var(--prep-line);
    padding: 4px 10px;
    border-radius: var(--r-pill);
}
</style>
