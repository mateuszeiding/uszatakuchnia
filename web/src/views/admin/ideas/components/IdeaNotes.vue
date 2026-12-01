<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';

import { type IIdea, patchIdea, patchIdeaKeepalive } from '@/data/api/ideas/fetch';
import { notesKey } from '@/data/api/ideas/notesBackup';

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

function backup() {
    try {
        if (text.value === saved) localStorage.removeItem(key);
        // base: the server notes this edit started from (restore() tells from it whether they changed since)
        else
            localStorage.setItem(
                key,
                JSON.stringify({ text: text.value, base: saved, at: Date.now() })
            );
    } catch {
        /* private window: the field itself still holds the text */
    }
}

// The backup wins when the server notes are still the ones it was typed over: a save didn't make it. Compared by
// the notes, not updatedAt, which any change of the idea (a title) moves. If the notes changed elsewhere since,
// the server copy stays.
function restore() {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const b = JSON.parse(raw) as { text: string; base?: string; at: number };
        const untouched =
            b.base !== undefined ? b.base === saved : b.at > Date.parse(props.idea.updatedAt);
        if (b.text !== saved && untouched) {
            text.value = b.text;
            schedule();
        } else localStorage.removeItem(key);
    } catch {
        /* a broken backup is ignored */
    }
}

function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void save(), DELAY);
}

/** One request; true when it saved. */
async function send(sending: string): Promise<boolean> {
    try {
        const idea = await patchIdea(props.idea.id, { notes: sending });
        saved = sending;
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
function forget() {
    try {
        localStorage.removeItem(key);
    } catch {
        /* nothing to clean */
    }
}

// The tab closes or goes to the background (phone): a normal request may not finish, keepalive does.
function onHide() {
    if (cancelled || text.value === saved) return;
    clearTimeout(timer);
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
    </div>
</template>

<style scoped>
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
