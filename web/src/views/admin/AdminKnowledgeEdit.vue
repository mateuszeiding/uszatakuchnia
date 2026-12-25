<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router';

import DeleteKnowledgeModal from './components/DeleteKnowledgeModal.vue';
import KnowledgeBasics from './components/KnowledgeBasics.vue';
import KnowledgeFactsEditor from './components/KnowledgeFactsEditor.vue';
import KnowledgePhoto from './components/KnowledgePhoto.vue';
import KnowledgeTermsPicker from './components/KnowledgeTermsPicker.vue';
import {
    copyForm,
    formFromCard,
    type IKnowledgeForm,
    length,
    LIMITS,
    mapServerErrors,
    mergeSaved,
    snapshot,
    toPayload,
    validateForm,
} from './knowledgeForm';

import BusyLabel from '@/components/BusyLabel.vue';
import UFieldError from '@/components/form/UFieldError.vue';
import ULinkField from '@/components/form/ULinkField.vue';
import USpinner from '@/components/USpinner.vue';
import { confirmAction } from '@/composables/useConfirm';
import { showToast } from '@/composables/useToast';
import { fetchGlossary, type IGlossaryTerm } from '@/data/api/glossary/fetch';
import { fetchIngredientsWithClient, invalidateIngredients } from '@/data/api/ingredients/fetch';
import {
    createKnowledgeCard,
    fetchAdminKnowledgeCard,
    fetchFactNames,
    fetchKnowledgeTopics,
    invalidateKnowledge,
    updateKnowledgeCard,
} from '@/data/api/knowledge/fetch';
import { invalidateRecipes } from '@/data/api/recipe/fetch';
import type {
    IKnowledgeCard,
    IKnowledgeFactName,
    IKnowledgeTopic,
} from '@/data/dtos/knowledge/KnowledgeDto';
import { plural } from '@/shared/utils/challenges';

const props = defineProps<{ id?: string }>();
const LIST = '/admin/knowledge';

const qc = useQueryClient();
const router = useRouter();

const card = ref<IKnowledgeCard>();
const topics = ref<IKnowledgeTopic[]>([]);
const terms = ref<IGlossaryTerm[]>([]);
const ingredients = ref<{ id: number; label: string; hint?: string }[]>([]);
const factNames = ref<IKnowledgeFactName[]>([]);
const loading = ref(true);
const state = ref<'ok' | 'missing' | 'failed'>('ok');
const form = ref<IKnowledgeForm>(formFromCard());
const saved = ref(snapshot(form.value));
const errors = ref<Record<string, string>>({});
const serverError = ref('');
const saving = ref(false);
const removing = ref(false);
let leaving = false;

const cardId = computed(() => (props.id ? Number(props.id) : null));

function show(c?: IKnowledgeCard) {
    card.value = c;
    form.value = formFromCard(c, topics.value.length === 1 ? topics.value[0]!.id : null);
    saved.value = snapshot(form.value);
    errors.value = {};
    serverError.value = '';
}

async function load() {
    leaving = false;
    // just created here: the answer to the save is already on the screen
    if (cardId.value != null && card.value?.id === cardId.value) return;
    loading.value = true;
    state.value = 'ok';
    try {
        const [t, g, ing, c] = await Promise.all([
            fetchKnowledgeTopics(),
            fetchGlossary(),
            fetchIngredientsWithClient(qc),
            cardId.value != null ? fetchAdminKnowledgeCard(cardId.value) : undefined,
        ]);
        topics.value = t;
        terms.value = g;
        ingredients.value = ing.map((i) => ({
            id: i.id,
            label: i.name,
            hint: `${i.usedIn} ${plural(i.usedIn, 'przepis', 'przepisy', 'przepisów')}`,
        }));
        show(c);
    } catch (e) {
        const status = (e as { response?: { status?: number } }).response?.status;
        state.value = status === 404 ? 'missing' : 'failed';
    }
    loading.value = false;
}
watch(cardId, load, { immediate: true });

// suggestions only: without them the names are typed by hand
watch(
    () => [form.value.topicId, form.value.ingredientId] as const,
    async ([id, ingredient]) => {
        const names = id ? await fetchFactNames(id, ingredient).catch(() => []) : [];
        if (id === form.value.topicId && ingredient === form.value.ingredientId)
            factNames.value = names;
    }
);

const dirty = computed(
    () => !loading.value && state.value === 'ok' && snapshot(form.value) !== saved.value
);

// ingredient rows and popovers in recipes carry the card too
const afterChange = () =>
    Promise.all([invalidateKnowledge(qc), invalidateRecipes(qc), invalidateIngredients(qc)]);

async function save() {
    errors.value = validateForm(form.value);
    serverError.value = '';
    if (Object.keys(errors.value).length) {
        serverError.value = 'Popraw zaznaczone pola.';
        return;
    }
    saving.value = true;
    const id = cardId.value;
    // the fields stay editable while the request is on its way
    const sent = copyForm(form.value);
    try {
        const payload = toPayload(sent);
        const c =
            id != null
                ? await updateKnowledgeCard(id, payload)
                : await createKnowledgeCard(payload);
        await afterChange();
        const server = formFromCard(c);
        card.value = c;
        form.value = mergeSaved(sent, form.value, server);
        saved.value = snapshot(server);
        showToast(id != null ? 'Karta zapisana' : 'Karta dodana');
        if (id == null) {
            leaving = true;
            await router.replace(`${LIST}/${c.id}`);
        }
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
            errors.value = mapServerErrors(res.data.fields, sent);
            serverError.value = 'Popraw zaznaczone pola.';
        } else {
            serverError.value = 'Nie udało się zapisać karty.';
        }
    } finally {
        saving.value = false;
    }
}

async function onDeleted() {
    removing.value = false;
    leaving = true;
    await afterChange();
    showToast('Karta usunięta');
    router.push(LIST);
}
// only the status was saved: other edits stay in the form, still unsaved
async function onDrafted() {
    removing.value = false;
    form.value.draft = true;
    card.value = { ...card.value!, status: 'draft' };
    saved.value = JSON.stringify({ ...JSON.parse(saved.value), status: 'draft' });
    await afterChange();
    showToast('Karta jest teraz szkicem');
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
        body: 'Zmiany w karcie przepadną.',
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
        <RouterLink :to="LIST">← Wiedza</RouterLink>
    </nav>
    <p
        v-if="!loading && state !== 'ok'"
        class="ke__missing"
    >
        {{ state === 'missing' ? 'Nie ma takiej karty.' : 'Nie udało się wczytać karty.' }}
        <RouterLink :to="LIST">Wróć do listy</RouterLink>
    </p>
    <form
        v-else
        class="ke"
        :inert="loading"
        :aria-busy="loading"
        novalidate
        @submit.prevent="save"
    >
        <div class="ke__top">
            <h1 class="ke__h1">{{ cardId != null ? card?.name : 'Nowa karta' }}</h1>
            <span
                v-if="card"
                :class="card.status === 'draft' ? 'ke__draft' : 'ke__status'"
            >
                {{ card.status === 'draft' ? 'Szkic' : 'Opublikowana' }}
            </span>
            <RouterLink
                v-if="card"
                :to="`/wiedza/${card.slug}`"
                target="_blank"
                rel="noopener"
                class="btn btn--secondary"
            >
                Podgląd
                <span class="sr-only">(otwiera się w nowej karcie)</span>
            </RouterLink>
            <button
                type="submit"
                class="btn btn--accent"
                :class="{ 'btn--saving': saving }"
                :disabled="saving"
            >
                <BusyLabel
                    :busy="saving"
                    label="Zapisz"
                    busy-label="Zapisywanie…"
                    spinner-color="#fff"
                />
            </button>
            <p
                v-if="serverError"
                class="ke__error"
                role="alert"
            >
                {{ serverError }}
            </p>
        </div>
        <div
            v-if="loading"
            class="ke__loading"
            role="status"
            aria-label="Wczytywanie karty"
        >
            <USpinner :size="22" />
        </div>

        <section class="ke__section">
            <div class="ke__head">
                <span class="ke__no">01</span>
                <h2 class="ke__title">Podstawowe</h2>
            </div>
            <KnowledgeBasics
                v-model="form"
                v-model:topics="topics"
                :errors="errors"
                :published="card?.status === 'published'"
            />
        </section>

        <section class="ke__section">
            <div class="ke__head">
                <span class="ke__no">02</span>
                <h2 class="ke__title">Opis</h2>
            </div>
            <div class="ke__stack">
                <div class="field">
                    <span class="ke__label-row">
                        <label
                            for="kn-summary"
                            class="field-label"
                        >
                            Krótki opis
                            <span
                                class="req"
                                aria-hidden="true"
                            >
                                *
                            </span>
                            — na liście, w dymku i pod nazwą
                        </label>
                        <span
                            id="kn-summary-count"
                            class="ke__count"
                            :class="{ 'is-over': length(form.summary) > LIMITS.summary }"
                        >
                            {{ length(form.summary) }} / {{ LIMITS.summary }}
                        </span>
                    </span>
                    <textarea
                        id="kn-summary"
                        v-model="form.summary"
                        v-autosize
                        class="textarea textarea--auto"
                        :class="{ 'is-invalid': errors.summary }"
                        rows="2"
                        required
                        aria-describedby="kn-summary-count"
                    />
                    <UFieldError v-if="errors.summary">{{ errors.summary }}</UFieldError>
                </div>
                <div class="field">
                    <label
                        for="kn-body"
                        class="field-label"
                    >
                        Opis — kilka zdań, także z czym się myli
                    </label>
                    <textarea
                        id="kn-body"
                        v-model="form.body"
                        v-autosize
                        class="textarea textarea--auto"
                        rows="4"
                        aria-describedby="kn-body-hint"
                    />
                    <span
                        id="kn-body-hint"
                        class="field-hint"
                    >
                        Akapity oddzielaj pustą linią.
                    </span>
                </div>
            </div>
        </section>

        <section class="ke__section">
            <div class="ke__head">
                <span class="ke__no">03</span>
                <h2 class="ke__title">Zdjęcie</h2>
                <span class="ke__opt">opcjonalne</span>
            </div>
            <KnowledgePhoto
                v-model="form.image"
                v-model:alt="form.alt"
                :errors="errors"
            />
        </section>

        <section class="ke__section">
            <div class="ke__head">
                <span class="ke__no">04</span>
                <h2 class="ke__title">Cechy</h2>
                <span class="ke__opt">opcjonalne</span>
            </div>
            <p class="ke__hint">
                Nazwy cech w temacie powinny się powtarzać — podpowiadamy te już użyte. Wymiary
                zawsze z „ok.”. Dopisek (opcjonalny) pokazuje się pod wartością, np. „zależy od
                producenta”.
            </p>
            <KnowledgeFactsEditor
                v-model="form.facts"
                :names="factNames"
                :errors="errors"
            />
        </section>

        <section class="ke__section">
            <div class="ke__head">
                <span class="ke__no">05</span>
                <h2 class="ke__title">Powiązania</h2>
                <span class="ke__opt">opcjonalne</span>
            </div>
            <div class="ke__links">
                <div class="field">
                    <label
                        for="kn-ingredient"
                        class="field-label"
                    >
                        Składnik z bazy — w przepisach jego nazwa prowadzi do karty
                    </label>
                    <ULinkField
                        id="kn-ingredient"
                        v-model="form.ingredientId"
                        :options="ingredients"
                        list-label="Składniki"
                        placeholder="Szukaj składnika"
                        :invalid="!!errors.ingredientId"
                    />
                    <UFieldError v-if="errors.ingredientId">{{ errors.ingredientId }}</UFieldError>
                </div>
                <div class="field">
                    <label
                        for="kn-term"
                        class="field-label"
                    >
                        Pojęcia słowniczka z linkiem „więcej” do tej karty
                    </label>
                    <KnowledgeTermsPicker
                        v-model="form.termIds"
                        :terms="terms"
                        :card-id="cardId"
                    />
                    <UFieldError v-if="errors.termIds">{{ errors.termIds }}</UFieldError>
                </div>
            </div>
        </section>

        <div class="ke__bottom">
            <label class="ke__check">
                <input
                    v-model="form.draft"
                    type="checkbox"
                    class="ke__box"
                />
                Szkic — widoczny tylko dla mnie
            </label>
            <button
                v-if="card"
                type="button"
                class="ke__delete"
                @click="removing = true"
            >
                Usuń kartę
            </button>
        </div>
    </form>

    <DeleteKnowledgeModal
        v-if="removing && card"
        :card="card"
        @deleted="onDeleted"
        @drafted="onDrafted"
        @close="removing = false"
    />
</template>

<style scoped>
.crumbs {
    margin-bottom: 12px;
    font-size: 13px;
}
.crumbs a {
    color: var(--ink-muted);
}
.ke {
    position: relative;
    max-width: 960px;
    padding: 0 28px 20px;
    background: var(--bg-alt);
    border: 1px solid var(--rule);
    border-radius: var(--r-lg);
}
/* stays in view: a long form with one save button */
.ke__top {
    position: sticky;
    top: 60px;
    z-index: var(--z-sticky, 5);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    padding: 16px 0;
    background: var(--bg-alt);
    border-bottom: 1px solid var(--rule);
}
.ke__h1 {
    flex: 1;
    min-width: 160px;
    font-size: 24px;
    font-weight: 500;
    letter-spacing: -0.6px;
    overflow-wrap: anywhere;
}
.ke__status {
    font-size: 13px;
    color: var(--ink-dim);
}
.ke__draft {
    padding: 2px 8px;
    border-radius: var(--r-pill);
    background: var(--prep-soft);
    color: var(--prep);
    font-size: 12px;
    font-weight: 600;
}
.ke__error {
    flex-basis: 100%;
    margin: 0;
    font-size: 13px;
    font-weight: 500;
    color: var(--danger);
}
.ke__loading {
    position: absolute;
    left: 0;
    right: 0;
    top: 160px;
    z-index: 1;
    display: flex;
    justify-content: center;
    pointer-events: none;
}
.ke__section {
    padding: 20px 0;
}
.ke__section + .ke__section {
    border-top: 1px solid var(--rule);
}
.ke__head {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 12px;
}
.ke__head:has(+ .ke__hint) {
    margin-bottom: 4px;
}
.ke__no {
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    color: var(--accent);
}
.ke__title {
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -0.4px;
}
.ke__opt {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.ke__hint {
    margin-bottom: 12px;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--ink-muted);
}
.ke__stack {
    display: flex;
    flex-direction: column;
    gap: 12px;
}
.ke__label-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
}
.ke__count {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--ink-muted);
    white-space: nowrap;
}
.ke__count.is-over {
    color: var(--danger);
}
.ke__links {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
}
.ke__links .field {
    justify-content: space-between;
}
.ke__bottom {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 16px;
    border-top: 1px solid var(--rule);
    font-size: 14px;
}
.ke__check {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--ink-dim);
    cursor: pointer;
}
.ke__box {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--accent-fill);
}
.ke__delete {
    padding: 6px 0;
    border: none;
    background: none;
    color: var(--danger);
    font-size: 14px;
    cursor: pointer;
}
.ke__missing {
    color: var(--ink-muted);
}

@media (max-width: 900px) {
    .ke {
        padding: 0 16px 16px;
    }
    .ke__top {
        position: static;
    }
    .ke__links {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
