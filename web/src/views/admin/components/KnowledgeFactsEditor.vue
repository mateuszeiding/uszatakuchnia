<script lang="ts" setup>
import { computed, nextTick } from 'vue';

import { blankFact, type IFactRow, LIMITS } from '../knowledgeForm';

import UCombobox from '@/components/form/UCombobox.vue';
import UFieldError from '@/components/form/UFieldError.vue';
import UIcon from '@/components/UIcon.vue';
import { useListDnd } from '@/composables/useListDnd';
import type { IKnowledgeFactName } from '@/data/dtos/knowledge/KnowledgeDto';

// Facts of a card. Names used in the topic are suggested, so the same feature is called the same on every card.
const props = defineProps<{ names: IKnowledgeFactName[]; errors: Record<string, string> }>();
const rows = defineModel<IFactRow[]>({ required: true });

const dnd = useListDnd(computed(() => [{ id: 0, items: rows.value }]));
const inCards = (n: number) => `w ${n} ${n === 1 ? 'karcie' : 'kartach'}`;
const options = computed(() =>
    props.names.map((n, i) => ({ id: i, label: n.name, hint: inCards(n.cards) }))
);

async function addRow() {
    const row = blankFact();
    rows.value.push(row);
    await nextTick();
    document.getElementById(`kfact-${row.id}`)?.focus();
}
const removeRow = (r: IFactRow) => rows.value.splice(rows.value.indexOf(r), 1);
</script>

<template>
    <div class="fe">
        <div
            v-if="rows.length"
            class="fe__grid fe__head"
            aria-hidden="true"
        >
            <span />
            <span>Cecha</span>
            <span>Wartość</span>
            <span>Dopisek</span>
            <span />
        </div>
        <div
            v-for="r in rows"
            :key="r.id"
            v-bind="dnd.row(0, r.id)"
            class="fe__row"
            :class="{ 'is-dragged': dnd.isDragged(r.id) }"
        >
            <span
                v-if="dnd.lineAt(0, r.id)"
                class="drop-line"
                :class="`drop-line--${dnd.lineAt(0, r.id)}`"
                aria-hidden="true"
            />
            <div class="fe__grid">
                <button
                    type="button"
                    class="drag-handle"
                    aria-label="Zmień kolejność: przeciągnij albo użyj strzałek ↑ ↓"
                    title="Przeciągnij"
                    v-bind="dnd.handle(0, r.id)"
                >
                    <svg
                        width="10"
                        height="14"
                        viewBox="0 0 10 14"
                        aria-hidden="true"
                    >
                        <circle
                            v-for="n in 6"
                            :key="n"
                            :cx="n % 2 ? 3 : 7"
                            :cy="3 + 4 * Math.floor((n - 1) / 2)"
                            r="1.2"
                            fill="currentColor"
                        />
                    </svg>
                </button>
                <UCombobox
                    :id="`kfact-${r.id}`"
                    v-model="r.name"
                    free
                    label="Cecha"
                    placeholder="np. szerokość"
                    list-label="Cechy użyte w temacie"
                    :options="options"
                    :invalid="!!errors[`fact-${r.id}`] && !r.name.trim()"
                    :maxlength="LIMITS.factName"
                />
                <input
                    v-model="r.value"
                    class="input"
                    :class="{ 'is-invalid': errors[`fact-${r.id}`] && !r.value.trim() }"
                    aria-label="Wartość"
                    placeholder="np. ok. 6 mm"
                    :maxlength="LIMITS.factValue"
                />
                <input
                    v-model="r.note"
                    class="input fe__note"
                    aria-label="Dopisek"
                    placeholder="dopisek"
                    :maxlength="LIMITS.factNote"
                />
                <button
                    type="button"
                    class="row-icon-btn"
                    :aria-label="`Usuń: ${r.name || 'pusty wiersz'}`"
                    title="Usuń cechę"
                    @click="removeRow(r)"
                >
                    <UIcon
                        name="x"
                        :size="11"
                    />
                </button>
            </div>
            <UFieldError
                v-if="errors[`fact-${r.id}`]"
                class="fe__err"
            >
                {{ errors[`fact-${r.id}`] }}
            </UFieldError>
        </div>
        <div
            v-bind="dnd.groupEnd(0)"
            class="fe__end"
        >
            <span
                v-if="dnd.endLine(0)"
                class="drop-line drop-line--after"
                aria-hidden="true"
            />
        </div>
        <button
            type="button"
            class="add-link"
            @click="addRow"
        >
            + cecha
        </button>
    </div>
</template>

<style scoped>
.fe {
    display: flex;
    flex-direction: column;
}
.fe__grid {
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr) 30px;
    gap: 8px;
    align-items: center;
}
.fe__head {
    padding-bottom: 4px;
    font-size: 12px;
    color: var(--ink-muted);
}
.fe__row {
    position: relative;
    padding: 4px 0;
}
.fe__row.is-dragged {
    opacity: 0.4;
}
.fe__err {
    margin: 6px 0 0 28px;
}
.fe__end {
    position: relative;
    min-height: 2px;
}

@media (max-width: 900px) {
    /* the note goes under the name and the value */
    .fe__head {
        display: none;
    }
    .fe__grid {
        grid-template-columns: 20px minmax(0, 1fr) minmax(0, 1fr) 30px;
    }
    .fe__note {
        grid-area: 2 / 2 / 3 / 4;
    }
}
</style>
