<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue';

import { matches, prepareQuery } from '@/shared/utils/search';

// Text field with a list of suggestions. free: any text is a valid value and the list only helps (nothing is
// highlighted until an arrow key), otherwise typing is a search and only a pick counts.
export interface IComboOption {
    id: number;
    label: string;
    hint?: string;
}
const props = defineProps<{
    id: string;
    options: IComboOption[];
    free?: boolean;
    invalid?: boolean;
    /** Name of the list for a screen reader. */
    listLabel: string;
    placeholder?: string;
    /** Instead of a <label for>. */
    label?: string;
    maxlength?: number;
}>();
const text = defineModel<string>({ required: true });
const emit = defineEmits<{ pick: [o: IComboOption]; leave: [] }>();

const MAX = 50;
const open = ref(false);
const start = computed(() => (props.free ? -1 : 0));
const hi = ref(start.value);
const listId = computed(() => `${props.id}-list`);

const results = computed(() => {
    const q = prepareQuery(text.value);
    const list = q ? props.options.filter((o) => matches(q, o.label)) : props.options;
    // the exact value alone is no suggestion
    if (props.free && list.length === 1 && list[0]!.label === text.value.trim()) return [];
    return list.slice(0, MAX);
});
const shown = computed(() => open.value && (results.value.length > 0 || !props.free));
watch(text, () => (hi.value = start.value));

function show() {
    open.value = true;
    hi.value = start.value;
}
function choose(o: IComboOption | undefined) {
    if (!o) return;
    text.value = props.free ? o.label : '';
    open.value = false;
    emit('pick', o);
}
async function move(step: number) {
    const n = results.value.length;
    if (!shown.value) show();
    else if (n) hi.value = (Math.max(hi.value, step > 0 ? -1 : 0) + step + n) % n;
    await nextTick();
    document.getElementById(`${listId.value}-${hi.value}`)?.scrollIntoView({ block: 'nearest' });
}
function leave() {
    open.value = false;
    emit('leave');
}
function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        void move(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter') {
        // never submits the form by accident
        e.preventDefault();
        if (shown.value) choose(results.value[hi.value]);
    } else if (e.key === 'Escape' && shown.value) {
        e.preventDefault();
        e.stopPropagation();
        open.value = false;
    }
}
</script>

<template>
    <div class="combo">
        <input
            :id="id"
            v-model="text"
            class="input combo__input"
            :class="{ 'is-invalid': invalid }"
            role="combobox"
            aria-autocomplete="list"
            autocomplete="off"
            :aria-expanded="shown"
            :aria-controls="listId"
            :aria-activedescendant="shown && results[hi] ? `${listId}-${hi}` : undefined"
            :placeholder="placeholder"
            :aria-label="label"
            :maxlength="maxlength"
            @focus="show"
            @click="show"
            @input="open = true"
            @blur="leave"
            @keydown="onKey"
        />
        <ul
            v-show="shown"
            :id="listId"
            role="listbox"
            class="combo__list"
            :aria-label="listLabel"
            @mousedown.prevent
        >
            <li
                v-for="(o, i) in results"
                :id="`${listId}-${i}`"
                :key="o.id"
                role="option"
                class="combo__opt"
                :class="{ 'is-hi': i === hi }"
                :aria-selected="i === hi"
                @mouseenter="hi = i"
                @click="choose(o)"
            >
                <span class="combo__name">{{ o.label }}</span>
                <span
                    v-if="o.hint"
                    class="combo__hint"
                >
                    {{ o.hint }}
                </span>
            </li>
            <li
                v-if="!results.length"
                class="combo__empty"
            >
                Nic nie pasuje.
            </li>
        </ul>
    </div>
</template>

<style scoped>
.combo {
    position: relative;
    min-width: 0;
}
.combo__input {
    width: 100%;
}
.combo__list {
    position: absolute;
    left: 0;
    top: calc(100% + 4px);
    z-index: var(--z-dropdown);
    width: 100%;
    min-width: 260px;
    max-height: 240px;
    margin: 0;
    padding: 6px;
    overflow: auto;
    list-style: none;
    background: var(--bg-alt);
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-lg);
    box-shadow: var(--shadow-menu);
}
.combo__opt {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 10px;
    border-radius: var(--r-md);
    font-size: 14px;
    color: var(--ink);
    cursor: pointer;
}
.combo__opt.is-hi {
    background: var(--accent-soft);
}
.combo__name {
    overflow-wrap: anywhere;
}
.combo__hint {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--ink-muted);
}
.combo__empty {
    padding: 8px 10px;
    font-size: 13px;
    color: var(--ink-muted);
}
</style>
