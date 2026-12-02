<script lang="ts" setup>
import { ref, useId } from 'vue';

import { createIdea, type IIdea } from '@/data/api/ideas/fetch';

// One field: Enter / "Dodaj" saves the title; the field empties and keeps focus for the next idea.
const emit = defineEmits<{ added: [idea: IIdea] }>();

const id = useId();
const title = ref('');
const input = ref<HTMLInputElement>();
const busy = ref(false);
const status = ref<{ text: string; error?: boolean } | null>(null);

async function add() {
    const typed = title.value;
    const t = typed.trim();
    if (!t || busy.value) return;
    busy.value = true;
    try {
        const idea = await createIdea(t);
        emit('added', idea);
        // the field stays editable during the request: keep what was typed after Enter
        if (title.value === typed) title.value = '';
        status.value = { text: `Dodano „${idea.title}” — pole gotowe na kolejny.` };
    } catch {
        status.value = { text: 'Nie udało się dodać — spróbuj ponownie.', error: true };
    } finally {
        busy.value = false;
        input.value?.focus();
    }
}
</script>

<template>
    <form
        class="qa"
        @submit.prevent="add"
    >
        <label
            :for="id"
            class="sr-only"
        >
            Nowy pomysł
        </label>
        <input
            :id="id"
            ref="input"
            v-model="title"
            class="input qa__input"
            placeholder="Nowy pomysł…"
            enterKeyHint="done"
            maxlength="120"
            autocomplete="off"
        />
        <button
            type="submit"
            class="btn btn--accent qa__btn"
            :class="{ 'btn--saving': busy }"
        >
            Dodaj
        </button>
    </form>
    <p
        class="qa__status"
        :class="{ 'is-error': status?.error }"
        role="status"
    >
        {{ status?.text }}
    </p>
</template>

<style scoped>
.qa {
    display: flex;
    gap: 8px;
}
.qa__input {
    height: 44px;
    font-size: 15px;
}
.qa__btn {
    height: 44px;
    padding: 0 16px;
    font-size: 15px;
    white-space: nowrap;
}
.qa__status {
    margin: 0;
    min-height: 0;
    font-size: 13px;
    color: var(--success);
}
.qa__status:empty {
    display: none;
}
.qa__status.is-error {
    color: var(--danger);
}
@media (max-width: 900px) {
    .qa__input {
        height: 48px;
        font-size: 17px;
    }
    .qa__btn {
        height: 48px;
    }
}
</style>
