<script lang="ts" setup>
import { computed, ref, useId } from 'vue';

import BusyLabel from '@/components/BusyLabel.vue';
import UFieldError from '@/components/form/UFieldError.vue';
import UModal from '@/components/UModal.vue';
import { addVarieties } from '@/data/api/ingredients/fetch';
import type { IngredientDto } from '@/data/dtos/ingredients/IngredientDto';
import type { IFieldError } from '@/data/dtos/recipe/RecipeDto';
import { plural } from '@/shared/utils/challenges';
import {
    type IVarietyLine,
    MAX_SUMMARY,
    parseVarieties,
    pathOf,
} from '@/shared/utils/ingredientTree';
import { keepType } from '@/shared/utils/knowledge';

// Many varieties at once: one per line, with a preview of the full names. Nothing is saved before "Zapisz", and then
// all of them or none.
const props = defineProps<{ parent: IngredientDto; all: IngredientDto[] }>();
const emit = defineEmits<{ saved: [count: number]; close: [] }>();

const uid = useId();
const text = ref('');
const prefix = ref(true);
/** Existing ingredients to move here; off by default, because it changes them. */
const moved = ref<number[]>([]);
const saving = ref(false);
const error = ref('');

const root = computed(() => pathOf(props.parent.id, props.all)[0]?.name ?? props.parent.name);
const lines = computed(() => parseVarieties(text.value, props.parent, props.all, prefix.value));
const added = computed(() => lines.value.filter((l) => l.state === 'new'));
const moving = computed(() =>
    lines.value.filter((l) => l.state === 'loose' && moved.value.includes(l.existing!.id))
);
const total = computed(() => added.value.length + moving.value.length);
const tooLong = computed(() => [...added.value, ...moving.value].some((l) => l.tooLong));

const skipped = (l: IVarietyLine) => l.state !== 'new' && l.state !== 'loose';
function say(l: IVarietyLine): string {
    switch (l.state) {
        case 'repeated':
            return 'powtórzona, pomijam';
        case 'here':
            return 'już tu jest, pomijam';
        case 'elsewhere':
            return `jest już pod: ${l.under}, pomijam`;
        case 'above':
            return 'to składnik wyżej, pomijam';
        case 'deep':
            return 'ma już własne odmiany, pomijam';
        default:
            return 'nowa';
    }
}

async function save() {
    if (!total.value || saving.value) return;
    if (tooLong.value) {
        error.value = `Opis może mieć najwyżej ${MAX_SUMMARY} znaków.`;
        return;
    }
    saving.value = true;
    error.value = '';
    const count = total.value;
    try {
        await addVarieties(props.parent.id, {
            items: added.value.map((l) => ({ name: l.name, summary: l.summary || null })),
            move: moving.value.map((l) => ({ id: l.existing!.id, summary: l.summary || null })),
        });
        emit('saved', count);
    } catch (e) {
        const res = (e as { response?: { status?: number; data?: { fields?: IFieldError[] } } })
            .response;
        error.value =
            (res?.status === 422 && res.data?.fields?.[0]?.message) ||
            'Nie udało się zapisać. Nic nie zostało dodane.';
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <UModal
        :title="`Dodaj odmiany: ${keepType(parent.name)}`"
        :width="760"
        @close="emit('close')"
    >
        <div class="av">
            <div>
                <label
                    :for="`${uid}-t`"
                    class="av__label"
                >
                    Każda w nowej linii. Po myślniku: czym się różni i do czego
                </label>
                <textarea
                    :id="`${uid}-t`"
                    v-model="text"
                    class="input av__text"
                    rows="8"
                    autofocus
                    placeholder="biała - do sałatek&#10;czerwona"
                    @input="error = ''"
                />
                <label class="av__check">
                    <input
                        v-model="prefix"
                        type="checkbox"
                    />
                    Dopisz „{{ root }}” z przodu
                </label>
            </div>
            <div>
                <h3
                    :id="`${uid}-p`"
                    class="av__label"
                >
                    Podgląd
                </h3>
                <p
                    v-if="!lines.length"
                    class="av__empty"
                >
                    Tu zobaczysz pełne nazwy, zanim coś zapiszesz. Typ składnika przejdzie z „{{
                        keepType(parent.name)
                    }}”, resztę uzupełnisz później.
                </p>
                <ul
                    v-else
                    class="av__list"
                    :aria-labelledby="`${uid}-p`"
                >
                    <li
                        v-for="(l, i) in lines"
                        :key="i"
                        class="av__row"
                        :class="{ 'is-skipped': skipped(l) }"
                    >
                        <span class="av__name">
                            {{ l.name }}
                            <span
                                v-if="l.summary && !skipped(l)"
                                class="av__desc"
                            >
                                {{ l.summary }}
                            </span>
                            <span
                                v-if="l.tooLong && !skipped(l)"
                                class="av__long"
                            >
                                {{ [...l.summary].length }} znaków, może być {{ MAX_SUMMARY }}
                            </span>
                        </span>
                        <label
                            v-if="l.state === 'loose'"
                            class="av__check av__check--row"
                        >
                            <input
                                v-model="moved"
                                type="checkbox"
                                :value="l.existing!.id"
                                :aria-label="`${l.name}: jest osobno, przenieś tutaj`"
                            />
                            jest osobno, przenieś tutaj
                        </label>
                        <span
                            v-else
                            class="av__state"
                        >
                            {{ say(l) }}
                        </span>
                    </li>
                </ul>
            </div>
        </div>
        <UFieldError v-if="error">{{ error }}</UFieldError>
        <template #footer>
            <button
                type="button"
                class="btn btn--ghost"
                @click="emit('close')"
            >
                Anuluj
            </button>
            <button
                type="button"
                class="btn btn--accent"
                :disabled="!total || saving"
                @click="save"
            >
                <BusyLabel
                    :busy="saving"
                    :label="
                        total
                            ? `Zapisz ${total} ${plural(total, 'odmianę', 'odmiany', 'odmian')}`
                            : 'Zapisz'
                    "
                    busy-label="Zapisywanie…"
                    spinner-color="#fff"
                />
            </button>
        </template>
    </UModal>
</template>

<style scoped>
.av {
    display: grid;
    grid-template-columns: 280px minmax(0, 1fr);
    gap: 24px;
}
.av__label {
    display: block;
    margin: 0 0 6px;
    font-size: 13px;
    font-weight: 400;
    line-height: 1.35;
    color: var(--ink-muted);
}
.av__text {
    width: 100%;
    font-size: 15px;
    line-height: 1.6;
    resize: vertical;
}
.av__check {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    font-size: 14px;
    cursor: pointer;
}
.av__check input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--accent-fill);
}
.av__check--row {
    margin: 0;
    font-size: 13px;
    color: var(--ink-dim);
    white-space: nowrap;
}
.av__empty {
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.av__list {
    list-style: none;
    max-height: 340px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    border-top: 1px solid var(--rule);
}
.av__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 38px;
    border-bottom: 1px solid var(--rule);
    font-size: 14px;
}
.av__name {
    min-width: 0;
    padding: 7px 0;
    font-weight: 600;
    overflow-wrap: anywhere;
}
.is-skipped .av__name {
    font-weight: 400;
    color: var(--ink-muted);
}
.av__desc,
.av__long {
    display: block;
    font-size: 13px;
    font-weight: 400;
    color: var(--ink-dim);
}
.av__long {
    color: var(--danger);
}
.av__state {
    font-size: 13px;
    color: var(--ink-muted);
    text-align: right;
}

@media (max-width: 700px) {
    .av {
        grid-template-columns: minmax(0, 1fr);
        gap: 16px;
    }
}
</style>
