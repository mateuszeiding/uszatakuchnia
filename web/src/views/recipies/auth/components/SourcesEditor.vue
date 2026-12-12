<script lang="ts" setup>
import { computed, nextTick } from 'vue';

import SourceRelationSeg from './SourceRelationSeg.vue';

import UFieldError from '@/components/form/UFieldError.vue';
import SourceKindIcon from '@/components/SourceKindIcon.vue';
import { useListDnd } from '@/composables/useListDnd';
import {
    blankSource,
    type ISourceRow,
    isValidSourceUrl,
    MAX_SOURCE_NAME_LEN,
    MAX_SOURCE_NOTE_LEN,
    SOURCE_KIND_LABEL,
    sourceKind,
    sourceMention,
    sourceStartTime,
} from '@/shared/utils/sources';

// Sources: relation ("Na podstawie" by default | "Inspiracja"), name *, link (kind icon recognised live),
// "co stąd jest"; ✕ without confirmation (nothing is saved until "Zapisz"); a blank row is skipped. Order by
// dragging the handle or with ↑ ↓ on it. Under the list: what the recipe header will say, live.
const items = defineModel<ISourceRow[]>({ required: true });
defineProps<{
    /** Field errors `sources[i].name` / `.url` / `.note`; empty until a save was attempted. */
    errors: Record<string, string>;
}>();

// useListDnd works on groups; sources are a single list.
const dnd = useListDnd(computed(() => [{ id: 0, items: items.value }]));

const kindOf = (it: ISourceRow) => sourceKind(it.url);

// rows without a name can't be saved (validation), so they don't count in the preview
const PREVIEW_NAME_MAX = 34;
const preview = computed(() => {
    const m = sourceMention(
        items.value
            .map((r) => ({ name: r.name.trim(), relation: r.relation }))
            .filter((r) => r.name)
    );
    if (!m) return null;
    const main =
        m.main.length > PREVIEW_NAME_MAX ? `${m.main.slice(0, PREVIEW_NAME_MAX)}…` : m.main;
    return `${m.label} ${main}${m.extra ? ` · ${m.extra}` : ''}`;
});
function urlHint(it: ISourceRow): string {
    if (!isValidSourceUrl(it.url)) return '';
    const t = sourceStartTime(it.url);
    return SOURCE_KIND_LABEL[kindOf(it)] + (t ? ` · od ${t}` : '');
}

async function addRow() {
    const row = blankSource();
    items.value.push(row);
    await nextTick();
    document.getElementById(`src-name-${row.id}`)?.focus();
}

function removeRow(it: ISourceRow) {
    items.value.splice(items.value.indexOf(it), 1);
}
</script>

<template>
    <div class="src-editor">
        <p
            v-if="!items.length"
            class="src-editor__empty"
        >
            Brak źródeł — na stronie przepisu nic się nie pokaże.
        </p>
        <div
            v-else
            class="src-grid src-editor__head"
            aria-hidden="true"
        >
            <span />
            <span>Rodzaj</span>
            <span>Nazwa *</span>
            <span>Link</span>
            <span>Co stąd jest</span>
            <span />
        </div>
        <div
            v-for="(it, i) in items"
            :key="it.id"
            v-bind="dnd.row(0, it.id)"
            class="src-row"
            :class="{ 'is-dragged': dnd.isDragged(it.id) }"
        >
            <span
                v-if="dnd.lineAt(0, it.id)"
                class="drop-line"
                :class="`drop-line--${dnd.lineAt(0, it.id)}`"
                aria-hidden="true"
            />
            <div class="src-grid">
                <button
                    type="button"
                    class="drag-handle src-row__handle"
                    aria-label="Zmień kolejność: przeciągnij albo użyj strzałek ↑ ↓"
                    title="Przeciągnij"
                    v-bind="dnd.handle(0, it.id)"
                >
                    <svg
                        width="10"
                        height="14"
                        viewBox="0 0 10 14"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <circle
                            v-for="(c, ci) in [
                                [3, 3],
                                [7, 3],
                                [3, 7],
                                [7, 7],
                                [3, 11],
                                [7, 11],
                            ]"
                            :key="ci"
                            :cx="c[0]"
                            :cy="c[1]"
                            r="1.2"
                        />
                    </svg>
                </button>
                <SourceRelationSeg
                    v-model="it.relation"
                    class="src-row__rel"
                />
                <div class="src-row__cell">
                    <label
                        :for="`src-name-${it.id}`"
                        class="sr-only"
                    >
                        Nazwa źródła
                    </label>
                    <input
                        :id="`src-name-${it.id}`"
                        v-model="it.name"
                        class="input src-row__input"
                        :class="{ 'is-invalid': errors[`sources[${i}].name`] }"
                        :aria-invalid="!!errors[`sources[${i}].name`] || undefined"
                        placeholder="np. Kenji López-Alt — NY style pizza"
                        :maxlength="MAX_SOURCE_NAME_LEN"
                    />
                    <UFieldError
                        v-if="errors[`sources[${i}].name`]"
                        class="src-row__msg"
                    >
                        {{ errors[`sources[${i}].name`] }}
                    </UFieldError>
                </div>
                <div class="src-row__cell">
                    <label
                        :for="`src-url-${it.id}`"
                        class="sr-only"
                    >
                        Link (opcjonalnie)
                    </label>
                    <span class="src-row__url">
                        <span
                            class="src-row__kind"
                            :class="{ 'is-set': it.url.trim() }"
                            aria-hidden="true"
                        >
                            <SourceKindIcon
                                :kind="kindOf(it)"
                                :size="15"
                            />
                        </span>
                        <input
                            :id="`src-url-${it.id}`"
                            v-model="it.url"
                            class="input src-row__input src-row__input--url"
                            :class="{ 'is-invalid': errors[`sources[${i}].url`] }"
                            :aria-invalid="!!errors[`sources[${i}].url`] || undefined"
                            :aria-describedby="
                                !errors[`sources[${i}].url`] && urlHint(it)
                                    ? `src-url-msg-${it.id}`
                                    : undefined
                            "
                            type="url"
                            inputmode="url"
                            autocomplete="off"
                            spellcheck="false"
                            placeholder="link (opcjonalnie)"
                        />
                    </span>
                    <UFieldError
                        v-if="errors[`sources[${i}].url`]"
                        class="src-row__msg"
                    >
                        {{ errors[`sources[${i}].url`] }}
                    </UFieldError>
                    <span
                        v-else-if="urlHint(it)"
                        :id="`src-url-msg-${it.id}`"
                        class="src-row__hint"
                    >
                        {{ urlHint(it) }}
                    </span>
                </div>
                <div class="src-row__cell">
                    <label
                        :for="`src-note-${it.id}`"
                        class="sr-only"
                    >
                        Co stąd jest (opcjonalnie)
                    </label>
                    <input
                        :id="`src-note-${it.id}`"
                        v-model="it.note"
                        class="input src-row__input src-row__input--note"
                        :class="{ 'is-invalid': errors[`sources[${i}].note`] }"
                        placeholder="co stąd jest, np. metoda pieczenia"
                        :maxlength="MAX_SOURCE_NOTE_LEN"
                    />
                    <UFieldError
                        v-if="errors[`sources[${i}].note`]"
                        class="src-row__msg"
                    >
                        {{ errors[`sources[${i}].note`] }}
                    </UFieldError>
                </div>
                <button
                    type="button"
                    class="row-icon-btn src-row__remove"
                    :aria-label="`Usuń źródło ${it.name.trim() || '(pusty wiersz)'}`"
                    title="Usuń źródło"
                    @click="removeRow(it)"
                >
                    <svg
                        width="11"
                        height="11"
                        viewBox="0 0 11 11"
                        aria-hidden="true"
                    >
                        <path
                            d="M2 2l7 7M9 2L2 9"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                        />
                    </svg>
                </button>
            </div>
        </div>
        <div
            v-bind="dnd.groupEnd(0)"
            class="src-editor__end"
        >
            <span
                v-if="dnd.endLine(0)"
                class="drop-line drop-line--after"
                aria-hidden="true"
            />
        </div>
        <div class="src-editor__foot">
            <button
                type="button"
                class="add-link src-editor__add"
                @click="addRow"
            >
                + źródło
            </button>
            <span
                v-if="preview"
                class="src-editor__preview"
            >
                W nagłówku:
                <span class="src-editor__preview-text">{{ preview }}</span>
            </span>
        </div>
    </div>
</template>

<style scoped>
.src-editor {
    display: flex;
    flex-direction: column;
}
.src-editor__empty {
    margin: 0;
    padding: 10px 0;
    font-size: 14px;
    color: var(--ink-muted);
}
.src-grid {
    display: grid;
    grid-template-columns: 20px 196px minmax(0, 1.3fr) minmax(0, 1.1fr) minmax(0, 1fr) 30px;
    gap: 8px;
    align-items: start;
}
.src-editor__head {
    padding-bottom: 6px;
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.src-row {
    position: relative;
    padding: 10px 0;
    border-bottom: 1px solid var(--rule);
}
.src-row.is-dragged {
    opacity: 0.4;
}
.src-row__handle {
    margin-top: 10px;
}
.src-row__cell {
    min-width: 0;
    display: flex;
    flex-direction: column;
}
.src-row__input {
    padding: 8px 10px;
    font-size: 14px;
}
.src-row__input--note {
    font-size: 13px;
}
.src-row__url {
    position: relative;
    display: block;
}
.src-row__kind {
    position: absolute;
    left: 9px;
    top: 50%;
    transform: translateY(-50%);
    display: inline-flex;
    color: var(--ink-faint);
    pointer-events: none;
}
.src-row__kind.is-set {
    color: var(--accent);
}
.src-row__input--url {
    width: 100%;
    padding-left: 32px;
    font-family: var(--font-mono);
    font-size: 13px;
}
.src-row__msg {
    margin-top: 4px;
}
.src-row__hint {
    margin-top: 4px;
    font-size: 12px;
    color: var(--ink-muted);
}
.src-row__remove {
    margin-top: 4px;
}
.src-editor__end {
    position: relative;
    min-height: 2px;
}
.src-editor__foot {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 16px;
    margin-top: 8px;
}
.src-editor__add {
    flex-shrink: 0;
}
.src-editor__preview {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12.5px;
    color: var(--ink-muted);
}
.src-editor__preview-text {
    color: var(--ink-dim);
}

/* narrow panel: name, link and note one under another */
@media (max-width: 700px) {
    .src-editor__head {
        display: none;
    }
    .src-grid {
        grid-template-columns: 20px minmax(0, 1fr) 30px;
    }
    .src-row__rel,
    .src-row__cell {
        grid-column: 2;
    }
    .src-row__remove {
        grid-column: 3;
        grid-row: 1;
    }
}
</style>
