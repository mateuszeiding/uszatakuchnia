<script lang="ts" setup>
import type { IIngredientForm } from '../ingredientForm';

import UFieldError from '@/components/form/UFieldError.vue';
import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { IKnowledgeCardRef } from '@/data/dtos/knowledge/KnowledgeDto';
import type { IDictionaries } from '@/data/dtos/taxonomy/DictionariesDto';
import { MAX_SUMMARY } from '@/shared/utils/ingredientTree';
import { keepType } from '@/shared/utils/knowledge';

defineProps<{
    dicts: IDictionaries;
    /** Allowed parents (excluding the ingredient itself and its descendants). */
    parents: { id: number; label: string }[];
    /** Kinds and varieties under it, each with its own. */
    children: { ing: IngredientDto; inside: string }[];
    /** Its place allows sub-ingredients (level 1 or 2) and it's already saved. */
    canAdd: boolean;
    /** Published card: its summary stands instead of the description. */
    card: IKnowledgeCardRef | null;
    errors: Record<string, string>;
}>();
const emit = defineEmits<{ 'add-varieties': [] }>();
const form = defineModel<IIngredientForm>({ required: true });

function toggleAllergen(code: string) {
    const a = form.value.allergens;
    form.value.allergens = a.includes(code) ? a.filter((x) => x !== code) : [...a, code];
}
</script>

<template>
    <div class="basics">
        <div class="basics__row">
            <div class="field">
                <label
                    for="ing-name"
                    class="field-label"
                >
                    Nazwa
                    <span class="req">*</span>
                </label>
                <input
                    id="ing-name"
                    v-model="form.name"
                    class="input"
                    :class="{ 'is-invalid': errors.name }"
                    :aria-invalid="!!errors.name || undefined"
                    placeholder="np. fusilli z czerwonej soczewicy"
                />
                <UFieldError v-if="errors.name">{{ errors.name }}</UFieldError>
            </div>
            <div class="field">
                <label
                    for="ing-parent"
                    class="field-label"
                >
                    Składnik nadrzędny
                </label>
                <select
                    id="ing-parent"
                    v-model="form.parentId"
                    class="select"
                    :class="{ 'is-invalid': errors.parentId }"
                    :aria-invalid="!!errors.parentId || undefined"
                    :aria-describedby="errors.parentId ? 'ing-parent-err' : undefined"
                >
                    <option :value="null">— brak</option>
                    <option
                        v-for="p in parents"
                        :key="p.id"
                        :value="p.id"
                    >
                        {{ p.label }}
                    </option>
                </select>
                <div
                    v-if="errors.parentId"
                    id="ing-parent-err"
                >
                    <UFieldError>{{ errors.parentId }}</UFieldError>
                </div>
            </div>
            <div class="field">
                <label
                    for="ing-type"
                    class="field-label"
                >
                    Typ
                    <span class="req">*</span>
                </label>
                <select
                    id="ing-type"
                    v-model="form.typeCode"
                    class="select"
                    :class="{ 'is-invalid': errors.typeCode }"
                    :aria-invalid="!!errors.typeCode || undefined"
                >
                    <option value="">Wybierz typ</option>
                    <option
                        v-for="t in dicts.ingredientTypes"
                        :key="t.code"
                        :value="t.code"
                    >
                        {{ t.name }}
                    </option>
                </select>
                <UFieldError v-if="errors.typeCode">{{ errors.typeCode }}</UFieldError>
            </div>
        </div>
        <div
            v-if="card"
            class="field"
        >
            <span class="field-label">Czym się różni i do czego</span>
            <p class="basics__card">
                {{ card.summary }}
                <span class="basics__source">
                    Z
                    <RouterLink :to="`/wiedza/${card.slug}`">karty w Wiedzy</RouterLink>
                    <span>{{ ', tam to zmienisz.' }}</span>
                </span>
            </p>
        </div>
        <div
            v-else
            class="field"
        >
            <label
                for="ing-summary"
                class="field-label"
            >
                Czym się różni i do czego
            </label>
            <input
                id="ing-summary"
                v-model="form.summary"
                class="input"
                :class="{ 'is-invalid': errors.summary }"
                :maxlength="MAX_SUMMARY"
                :aria-invalid="!!errors.summary || undefined"
                aria-describedby="ing-summary-hint"
                autocomplete="off"
            />
            <span
                id="ing-summary-hint"
                class="field-hint"
            >
                Opcjonalnie, do {{ MAX_SUMMARY }} znaków. Widać w Wiedzy i przy wyborze zamiennika.
            </span>
            <UFieldError v-if="errors.summary">{{ errors.summary }}</UFieldError>
        </div>
        <div
            v-if="children.length || canAdd"
            class="field"
        >
            <h3 class="field-label">Rodzaje i odmiany</h3>
            <ul
                v-if="children.length"
                class="basics__kids"
            >
                <li
                    v-for="c in children"
                    :key="c.ing.id"
                    class="basics__kid"
                >
                    <RouterLink
                        :to="`/admin/ingredients/${c.ing.id}`"
                        class="basics__kid-link"
                    >
                        {{ keepType(c.ing.name) }}
                    </RouterLink>
                    <span
                        v-if="c.inside"
                        class="basics__inside"
                    >
                        — {{ c.inside }}
                    </span>
                </li>
            </ul>
            <button
                v-if="canAdd"
                type="button"
                class="btn btn--secondary btn--sm basics__add"
                @click="emit('add-varieties')"
            >
                + Odmiany
            </button>
        </div>
        <div
            class="field"
            role="group"
            aria-labelledby="ing-allergens"
        >
            <span
                id="ing-allergens"
                class="field-label"
            >
                Alergeny
            </span>
            <div class="basics__chips">
                <button
                    v-for="a in dicts.allergens"
                    :key="a.code"
                    type="button"
                    class="chip"
                    :class="{ 'is-active': form.allergens.includes(a.code) }"
                    :aria-pressed="form.allergens.includes(a.code)"
                    @click="toggleAllergen(a.code)"
                >
                    {{ a.label }}
                </button>
            </div>
            <span class="field-hint">Pokazywane w przepisie. Zostaw puste, jeśli brak.</span>
        </div>
        <div class="field">
            <label
                class="switch"
                for="ing-skip-shopping"
            >
                <input
                    id="ing-skip-shopping"
                    v-model="form.skipShopping"
                    type="checkbox"
                    role="switch"
                    aria-describedby="ing-skip-shopping-hint"
                />
                <span class="track" />
                <span>Nie dodawaj do listy zakupów</span>
            </label>
            <span
                id="ing-skip-shopping-hint"
                class="field-hint"
            >
                np. woda — w przepisie zostaje, na liście zakupów się nie pojawi.
            </span>
        </div>
    </div>
</template>

<style scoped>
.basics {
    display: flex;
    flex-direction: column;
    gap: 20px;
}
.basics__row {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr);
    gap: 16px;
}
.basics__card {
    font-size: 14px;
    line-height: 1.5;
}
.basics__source,
.basics__source a {
    color: var(--ink-muted);
}
.basics__source a {
    text-decoration: underline;
    text-underline-offset: 3px;
}
.basics__kids {
    list-style: none;
    margin: 0;
    padding: 0;
}
.basics__kid {
    padding: 8px 0;
    border-top: 1px solid var(--rule);
    font-size: 14px;
    overflow-wrap: anywhere;
}
.basics__kid-link {
    font-weight: 600;
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--rule-strong);
    text-underline-offset: 3px;
}
.basics__inside {
    color: var(--ink-dim);
}
.basics__add {
    align-self: flex-start;
    margin-top: 6px;
}
.basics__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
</style>
