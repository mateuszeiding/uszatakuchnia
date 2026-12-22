<script lang="ts" setup>
import { nextTick, ref } from 'vue';

import UFieldError from '@/components/form/UFieldError.vue';

// A select whose last option adds a new value in place: a name field with "Dodaj" replaces the select for a moment.
const props = defineProps<{
    id: string;
    options: { id: number; name: string }[];
    /** First, empty option. */
    empty: string;
    newLabel: string;
    disabled?: boolean;
    invalid?: boolean;
    maxlength: number;
    /** Creates the value and returns its id; throws an error with a message to show. */
    create: (name: string) => Promise<number>;
}>();
const value = defineModel<number | null>({ required: true });

const NEW = 'new';
const adding = ref(false);
const name = ref('');
const error = ref('');
const busy = ref(false);

const focus = async () => {
    await nextTick();
    document.getElementById(props.id)?.focus();
};
function onChange(e: Event) {
    const el = e.target as HTMLSelectElement;
    if (el.value !== NEW) {
        value.value = el.value ? Number(el.value) : null;
        return;
    }
    el.value = value.value == null ? '' : String(value.value);
    adding.value = true;
    void focus();
}
function cancel() {
    adding.value = false;
    name.value = '';
    error.value = '';
    void focus();
}
async function add() {
    if (busy.value) return;
    if (!name.value.trim()) {
        error.value = 'Podaj nazwę';
        return;
    }
    busy.value = true;
    try {
        value.value = await props.create(name.value.trim());
        cancel();
    } catch (e) {
        error.value = (e as Error).message;
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <div v-if="adding">
        <div class="son">
            <input
                :id="id"
                v-model="name"
                class="input son__input"
                :class="{ 'is-invalid': error }"
                :placeholder="newLabel"
                :maxlength="maxlength"
                autocomplete="off"
                @keydown.enter.prevent="add"
                @keydown.esc.stop.prevent="cancel"
            />
            <button
                type="button"
                class="add-link"
                :disabled="busy"
                @click="add"
            >
                Dodaj
            </button>
            <button
                type="button"
                class="son__cancel"
                @click="cancel"
            >
                Anuluj
            </button>
        </div>
        <UFieldError v-if="error">{{ error }}</UFieldError>
    </div>
    <select
        v-else
        :id="id"
        class="select"
        :class="{ 'is-invalid': invalid }"
        :value="value ?? ''"
        :disabled="disabled"
        @change="onChange"
    >
        <option value="">{{ empty }}</option>
        <option
            v-for="o in options"
            :key="o.id"
            :value="o.id"
        >
            {{ o.name }}
        </option>
        <option :value="NEW">+ {{ newLabel }}…</option>
    </select>
</template>

<style scoped>
.son {
    display: flex;
    align-items: center;
    gap: 8px;
}
.son__input {
    flex: 1;
    min-width: 0;
}
.son__cancel {
    padding: 0;
    border: none;
    background: none;
    color: var(--ink-muted);
    font-size: 13px;
    cursor: pointer;
}
</style>
