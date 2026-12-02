<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';

import { type IIdea, patchIdea, patchIdeaKeepalive } from '@/data/api/ideas/fetch';
import {
    notesKey,
    otherKey,
    planRestore,
    readBackup,
    removeBackup,
    writeBackup,
} from '@/data/api/ideas/notesBackup';

// Notes save themselves (unlike the recipe form): 1 s after the last keystroke, on leaving the view and when the
// tab goes away. Until a save succeeds the text also sits in localStorage, so a failed request loses nothing.
const props = defineProps<{ idea: IIdea }>();
const emit = defineEmits<{ saved: [idea: IIdea] }>();

const DELAY = 1000;
const key = notesKey(props.idea.id);
const id = useId();

const text = ref(props.idea.notes);
let saved = props.idea.notes;
const state = ref<'idle' | 'saving' | 'saved' | 'error'>('idle');
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;
let cancelled = false;

// Texts sent since the last confirmed save: one may have landed without an answer (see notesBackup.ts).
let sent: string[] = [];

function backup() {
    if (text.value === saved) removeBackup(key);
    else writeBackup(key, { text: text.value, base: saved, sent, at: Date.now() });
}

function markSent(t: string) {
    if (!sent.includes(t)) sent = [...sent, t];
    backup();
}

// The backup comes back on its own when the server notes are ones it was typed over (base, or a text it already
// sent): a save didn't make it or its answer got lost. If the notes changed elsewhere since, the server copy stays
// and the backup waits under its own key for the owner to insert or drop it.
const othersKey = otherKey(props.idea.id);
const other = ref<string | null>(null);

function restore() {
    const plan = planRestore(readBackup(key), readBackup(othersKey), saved);
    if (plan.other) writeBackup(othersKey, plan.other);
    else removeBackup(othersKey);
    other.value = plan.other?.text ?? null;
    if (plan.load !== null) {
        text.value = plan.load;
        schedule();
    } else removeBackup(key);
}

/** "Wstaw ją": the other version replaces the field and is saved like typing. */
function useOther() {
    if (other.value === null) return;
    text.value = other.value;
    dropOther();
}

function dropOther() {
    other.value = null;
    removeBackup(othersKey);
}

function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void save(), DELAY);
}

/** One request; true when it saved. */
async function send(sending: string): Promise<boolean> {
    markSent(sending);
    try {
        const idea = await patchIdea(props.idea.id, { notes: sending });
        saved = sending;
        sent = [];
        state.value = 'saved';
        backup();
        emit('saved', idea);
        return true;
    } catch {
        state.value = 'error';
        return false;
    }
}

async function save(): Promise<void> {
    clearTimeout(timer);
    // one request at a time: the next one sends whatever the field holds by then
    while (running) await running;
    if (cancelled) return;
    const sending = text.value;
    if (sending === saved) return;
    state.value = 'saving';
    const req = send(sending);
    running = req.then(() => undefined);
    const ok = await req;
    running = null;
    // typed during the request: save again, still debounced
    if (ok && text.value !== saved) schedule();
}

watch(text, () => {
    backup();
    schedule();
});

/** Saves now (leaving the view); resolves after the request, also when it fails. */
const flush = () => save();

/** The idea is being deleted: no more saves (the backup stays until the delete succeeds). */
function cancel() {
    cancelled = true;
    clearTimeout(timer);
}

/** The delete failed: save again, including what was typed meanwhile. */
function resume() {
    cancelled = false;
    backup();
    if (text.value !== saved) schedule();
}

/** The idea is gone: drop its backup. */
const forget = () => {
    removeBackup(key);
    removeBackup(othersKey);
};

// The tab closes or goes to the background (phone): a normal request may not finish, keepalive does.
function onHide() {
    if (cancelled || text.value === saved) return;
    clearTimeout(timer);
    markSent(text.value);
    patchIdeaKeepalive(props.idea.id, { notes: text.value });
}
const onVisibility = () => document.visibilityState === 'hidden' && onHide();

onMounted(() => {
    restore();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
    window.removeEventListener('pagehide', onHide);
    document.removeEventListener('visibilitychange', onVisibility);
    void save();
});

defineExpose({ flush, cancel, resume, forget });
</script>

<template>
    <div class="notes">
        <div class="notes__head">
            <label
                :for="id"
                class="notes__label"
            >
                Notatki
            </label>
            <span
                class="notes__state"
                :class="{ 'is-error': state === 'error' }"
                role="status"
            >
                <template v-if="state === 'saving'">Zapisuję…</template>
                <template v-else-if="state === 'saved'">Zapisano</template>
                <template v-else-if="state === 'error'">
                    Nie zapisano.
                    <button
                        type="button"
                        class="notes__retry"
                        @click="save"
                    >
                        Spróbuj ponownie
                    </button>
                </template>
            </span>
        </div>
        <textarea
            :id="id"
            v-model="text"
            class="textarea notes__field"
            rows="7"
            placeholder="Link, źródło, co zmienić następnym razem…"
        />
        <div
            v-if="other !== null"
            class="notes__other"
            role="status"
        >
            <p class="notes__other-text">
                W tej przeglądarce jest inna, niezapisana wersja notatek. Notatki zmieniły się w
                innym miejscu, więc nie wstawiamy jej sami.
            </p>
            <details class="notes__other-preview">
                <summary>Pokaż tę wersję</summary>
                <p class="notes__other-body">{{ other }}</p>
            </details>
            <div class="notes__other-actions">
                <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    @click="useOther"
                >
                    Wstaw ją
                </button>
                <button
                    type="button"
                    class="btn btn--ghost btn--sm"
                    @click="dropOther"
                >
                    Odrzuć
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.notes__other {
    margin-top: 8px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    border: 1px solid var(--prep-line);
    border-radius: var(--r-md);
    background: var(--prep-soft);
    font-size: 13px;
    line-height: 1.5;
    color: var(--ink);
}
.notes__other-text {
    margin: 0;
}
.notes__other-preview summary {
    cursor: pointer;
    color: var(--ink-dim);
}
.notes__other-body {
    margin: 6px 0 0;
    white-space: pre-wrap;
    color: var(--ink-dim);
}
.notes__other-actions {
    display: flex;
    gap: 8px;
}
.notes__other-actions .btn {
    min-height: 36px;
}
@media (max-width: 900px) {
    .notes__other-actions .btn {
        min-height: 44px;
    }
}
.notes__head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 6px;
}
.notes__label {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.notes__state {
    font-size: 12px;
    color: var(--ink-muted);
}
.notes__state.is-error {
    color: var(--danger);
}
.notes__retry {
    padding: 0;
    background: none;
    border: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.notes__field {
    font-size: 15px;
    line-height: 1.55;
    min-height: 150px;
}
@media (max-width: 900px) {
    .notes__field {
        font-size: 17px;
        min-height: 190px;
    }
}
</style>
