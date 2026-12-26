<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onMounted, ref } from 'vue';

import AddVarietiesModal from './components/AddVarietiesModal.vue';

import UIcon from '@/components/UIcon.vue';
import UModal from '@/components/UModal.vue';
import USpinner from '@/components/USpinner.vue';
import { confirmAction } from '@/composables/useConfirm';
import { showToast } from '@/composables/useToast';
import {
    deleteIngredient,
    fetchIngredientsWithClient,
    invalidateIngredients,
} from '@/data/api/ingredients/fetch';
import { invalidateKnowledge } from '@/data/api/knowledge/fetch';
import { invalidateRecipes } from '@/data/api/recipe/fetch';
import { fetchDictionariesWithClient } from '@/data/api/taxonomy/fetch';
import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { IDictionaries } from '@/data/dtos/taxonomy/DictionariesDto';
import { allergenLabel, ALLERGENS } from '@/shared/traits/rules';
import { plural } from '@/shared/utils/challenges';
import { MAX_DEPTH, treeRows } from '@/shared/utils/ingredientTree';
import { normalize } from '@/shared/utils/search';

// The ingredient tree as an indented table, closed at first; a search opens the branches with a hit and shows the way to
// it. An ingredient in use can't be deleted.
const qc = useQueryClient();
const ingredients = ref<IngredientDto[]>([]);
const dicts = ref<IDictionaries>();
const loading = ref(true);
const search = ref('');
const onlyAllergens = ref(false);
const opened = ref(new Set<number>());
const addingTo = ref<IngredientDto | null>(null);
const blocked = ref<IngredientDto | null>(null);

onMounted(async () => {
    [ingredients.value, dicts.value] = await Promise.all([
        fetchIngredientsWithClient(qc),
        fetchDictionariesWithClient(qc),
    ]);
    loading.value = false;
});

/** What isn't certain, in words: an empty cell would read as "none". */
function allergenNote(i: IngredientDto): string {
    const states = ALLERGENS.map((a) => i.traits.allergens[a.code] ?? 'unknown');
    const may = ALLERGENS.filter((_, k) => states[k] === 'may').map((a) => a.label);
    const unknown = states.filter((s) => s === 'unknown').length;
    const parts = [
        may.length ? `może: ${may.join(', ')}` : '',
        unknown === ALLERGENS.length
            ? 'nie wiadomo'
            : unknown
              ? `nie\u00a0wiadomo:\u00a0${unknown}`
              : '',
    ].filter(Boolean);
    return parts.join(' · ') || (i.allergens.length ? '' : 'żadnego');
}

const q = computed(() => normalize(search.value.trim()));
const rows = computed(() =>
    treeRows(
        ingredients.value,
        opened.value,
        q.value || onlyAllergens.value
            ? (i) =>
                  normalize(`${i.name} ${i.type?.name ?? ''}`).includes(q.value) &&
                  (!onlyAllergens.value || i.allergens.length > 0)
            : null
    )
);
const named = (i: IngredientDto) => !!q.value && normalize(i.name).includes(q.value);

function toggle(id: number) {
    const next = new Set(opened.value);
    if (!next.delete(id)) next.add(id);
    opened.value = next;
}

async function onVarieties(count: number) {
    if (addingTo.value) opened.value = new Set([...opened.value, addingTo.value.id]);
    addingTo.value = null;
    showToast(`Dodane odmiany: ${count}`);
    await invalidateIngredients(qc);
    invalidateRecipes(qc);
    invalidateKnowledge(qc);
    ingredients.value = await fetchIngredientsWithClient(qc);
}

const inRecipes = (n: number) => (n === 1 ? 'przepisie' : 'przepisach');

async function remove(ing: IngredientDto) {
    if (ing.usedIn > 0) {
        blocked.value = ing;
        return;
    }
    const inside = ingredients.value.filter((i) => i.parentId === ing.id).length;
    const ok = await confirmAction({
        title: `Usunąć „${ing.name}”?`,
        body:
            'Składnik nie jest używany w żadnym przepisie.' +
            (inside
                ? ` Ma pod sobą ${inside} ${plural(inside, 'składnik, który zostanie', 'składniki, które zostaną', 'składników, które zostaną')} w bazie bez składnika nadrzędnego.`
                : ''),
        confirmLabel: 'Usuń',
        danger: true,
    });
    if (!ok) return;
    try {
        await deleteIngredient(ing.id);
        ingredients.value = ingredients.value
            .filter((i) => i.id !== ing.id)
            .map((i) => (i.parentId === ing.id ? { ...i, parentId: null } : i));
        invalidateIngredients(qc);
        invalidateKnowledge(qc);
        showToast('Składnik usunięty');
    } catch {
        showToast('Nie udało się usunąć składnika');
    }
}
</script>

<template>
    <h1 class="admin-title">Składniki</h1>
    <div class="admin-toolbar">
        <input
            v-model="search"
            type="search"
            class="input admin-search"
            aria-label="Szukaj składnika"
            placeholder="Szukaj składnika…"
        />
        <button
            type="button"
            class="chip"
            :class="{ 'is-active': onlyAllergens }"
            :aria-pressed="onlyAllergens"
            @click="onlyAllergens = !onlyAllergens"
        >
            z alergenami
        </button>
        <RouterLink
            to="/admin/ingredients/new"
            class="btn btn--accent"
        >
            + Nowy składnik
        </RouterLink>
    </div>

    <div class="tbl-wrap">
        <div
            v-if="loading"
            class="tbl-loading"
            role="status"
            aria-label="Wczytywanie składników"
        >
            <USpinner :size="22" />
        </div>
        <table
            class="data-table"
            :aria-busy="loading"
        >
            <thead>
                <tr>
                    <th>Nazwa</th>
                    <th>Typ</th>
                    <th>Alergeny</th>
                    <th class="num">Użycia</th>
                    <th class="col-actions"><span class="sr-only">Akcje</span></th>
                </tr>
            </thead>
            <tbody
                v-if="loading"
                aria-hidden="true"
            >
                <tr
                    v-for="n in 12"
                    :key="n"
                >
                    <td class="cell-name"><span class="sk sk-cell" /></td>
                    <td class="cell-type"><span class="sk sk-cell" /></td>
                    <td><span class="muted">—</span></td>
                    <td class="num"><span class="sk sk-cell sk-cell--short" /></td>
                    <td>
                        <div class="actions">
                            <span class="tbl-btn sk-box"><span class="sk sk-fill" /></span>
                            <span class="tbl-btn sk-box"><span class="sk sk-fill" /></span>
                        </div>
                    </td>
                </tr>
            </tbody>
            <tbody v-else>
                <tr
                    v-for="{ ing, level, inside, open, forced } in rows"
                    :key="ing.id"
                >
                    <td class="cell-name">
                        <span
                            class="node"
                            :class="`node--${level}`"
                        >
                            <button
                                v-if="inside"
                                type="button"
                                class="node__toggle"
                                :aria-expanded="open"
                                :aria-label="`${open ? 'Zwiń' : 'Rozwiń'}: ${ing.name}`"
                                :disabled="forced"
                                @click="toggle(ing.id)"
                            >
                                <svg
                                    class="node__chevron"
                                    :class="{ 'is-open': open }"
                                    width="12"
                                    height="12"
                                    viewBox="0 0 12 12"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M4.5 3L7.5 6 4.5 9"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.6"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                            </button>
                            <span class="node__name">
                                <mark
                                    v-if="named(ing)"
                                    class="node__hit"
                                    v-text="ing.name"
                                />
                                <template v-else>{{ ing.name }}</template>
                                <span
                                    v-if="inside && !open"
                                    class="node__count"
                                >
                                    <span class="sr-only">w środku:</span>
                                    {{ inside }}
                                </span>
                            </span>
                        </span>
                    </td>
                    <td class="cell-type">{{ ing.type?.name }}</td>
                    <td>
                        <div
                            v-if="ing.allergens.length"
                            class="allergen-tags"
                        >
                            <span
                                v-for="a in ing.allergens"
                                :key="a"
                                class="allergen-tag"
                            >
                                {{ allergenLabel(a) }}
                            </span>
                        </div>
                        <span
                            v-if="allergenNote(ing)"
                            class="allergen-note"
                        >
                            {{ allergenNote(ing) }}
                        </span>
                    </td>
                    <td class="num">{{ ing.usedIn }}</td>
                    <td>
                        <div class="actions">
                            <button
                                v-if="level < MAX_DEPTH"
                                type="button"
                                class="add-btn"
                                :aria-label="`Dodaj odmiany: ${ing.name}`"
                                @click="addingTo = ing"
                            >
                                + Odmiany
                            </button>
                            <RouterLink
                                :to="`/admin/ingredients/${ing.id}`"
                                class="tbl-btn"
                                :aria-label="`Edytuj ${ing.name}`"
                                title="Edytuj"
                            >
                                <UIcon name="edit" />
                            </RouterLink>
                            <button
                                type="button"
                                class="tbl-btn tbl-btn--danger"
                                :aria-label="`Usuń ${ing.name}`"
                                title="Usuń"
                                @click="remove(ing)"
                            >
                                <UIcon name="trash" />
                            </button>
                        </div>
                    </td>
                </tr>
                <tr v-if="!rows.length">
                    <td
                        colspan="5"
                        class="empty-row"
                    >
                        Brak składników
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <AddVarietiesModal
        v-if="addingTo"
        :parent="addingTo"
        :all="ingredients"
        @saved="onVarieties"
        @close="addingTo = null"
    />

    <UModal
        v-if="blocked"
        :title="`Nie można usunąć „${blocked.name}”`"
        @close="blocked = null"
    >
        <p class="modal__text">
            Składnik jest używany w {{ blocked.usedIn }} {{ inRecipes(blocked.usedIn) }}. Najpierw
            usuń go z tych przepisów albo zmień jego nazwę, jeśli to duplikat.
        </p>
        <template #footer>
            <button
                type="button"
                class="btn btn--accent"
                autofocus
                @click="blocked = null"
            >
                Rozumiem
            </button>
        </template>
    </UModal>
</template>

<style scoped>
.admin-title {
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.8px;
    margin-bottom: 22px;
}
.admin-toolbar {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-bottom: 16px;
}
.admin-search {
    flex: 1;
    height: 40px;
    background: var(--bg-alt);
}
.tbl-wrap {
    position: relative;
}
.tbl-loading {
    position: absolute;
    left: 0;
    right: 0;
    top: 56px;
    display: flex;
    justify-content: center;
    pointer-events: none;
}
.sk-cell {
    display: inline-block;
    width: 120px;
    height: 12px;
    vertical-align: middle;
}
.sk-cell--wide {
    width: 220px;
}
.sk-cell--short {
    width: 28px;
}
.sk-box {
    position: relative;
    border-color: transparent;
    background: transparent;
}
.sk-fill {
    position: absolute;
    inset: 0;
    border-radius: inherit;
}
.col-actions {
    width: 176px;
}
.cell-name {
    font-weight: 600;
}
.node {
    display: flex;
    align-items: center;
    gap: 4px;
    /* names without a toggle line up with the ones that have it */
    padding-left: 32px;
}
.node:has(.node__toggle) {
    padding-left: 0;
}
.node--2 {
    margin-left: 26px;
    font-weight: 500;
}
.node--3 {
    margin-left: 52px;
    font-weight: 500;
}
.node__toggle {
    width: 28px;
    height: 28px;
    padding: 0;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: var(--r-md);
    background: none;
    color: var(--ink-dim);
    cursor: pointer;
}
.node__toggle:disabled {
    cursor: default;
}
.node__chevron.is-open {
    transform: rotate(90deg);
}
.node__name {
    min-width: 0;
    overflow-wrap: anywhere;
}
.node__hit {
    border-radius: 3px;
    background: var(--accent-soft);
    color: var(--ink);
}
.node__count {
    margin-left: 6px;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 400;
    color: var(--ink-muted);
}
.add-btn {
    margin-right: 6px;
    padding: 6px 0;
    border: none;
    background: none;
    color: var(--ink-dim);
    font-size: 13px;
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 3px;
    white-space: nowrap;
    cursor: pointer;
}
.add-btn:hover {
    color: var(--accent);
}
.cell-type,
.muted {
    font-size: 13px;
    color: var(--ink-muted);
}
.allergen-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}
.allergen-note {
    font-size: 13px;
    line-height: 1.4;
    color: var(--ink-dim);
}
.allergen-tag {
    font-size: 12px;
    font-weight: 600;
    color: var(--danger);
    background: var(--danger-soft);
    padding: 2px 8px;
    border-radius: var(--r-pill);
}
</style>
