<script lang="ts" setup>
import { isAxiosError } from 'axios';
import { onMounted, ref, useId, watch } from 'vue';
import { onBeforeRouteLeave, RouterLink, useRouter } from 'vue-router';

import DeleteIdeaModal from './components/DeleteIdeaModal.vue';
import IdeaNotes from './components/IdeaNotes.vue';
import IdeaRecipe from './components/IdeaRecipe.vue';

import USpinner from '@/components/USpinner.vue';
import { showToast } from '@/composables/useToast';
import {
    deleteIdea,
    fetchIdea,
    ideaDraft,
    type IIdea,
    type IIdeaPatch,
    patchIdea,
} from '@/data/api/ideas/fetch';
import { ideaDate } from '@/shared/utils/ideas';
import { serialQueue } from '@/shared/utils/serialQueue';
import { setTitle } from '@/shared/utils/title';

const props = defineProps<{ id: string }>();
const router = useRouter();
const titleId = useId();

const idea = ref<IIdea | null>(null);
const state = ref<'loading' | 'missing' | 'error' | 'ok'>('loading');
const title = ref('');
const notes = ref<InstanceType<typeof IdeaNotes>>();
const busy = ref(false);
const deleting = ref(false);
const askDelete = ref(false);

async function load() {
    state.value = 'loading';
    try {
        idea.value = await fetchIdea(Number(props.id));
        title.value = idea.value.title;
        state.value = 'ok';
    } catch (e) {
        state.value = isAxiosError(e) && e.response?.status === 404 ? 'missing' : 'error';
    }
}
onMounted(load);
watch(
    () => idea.value?.title,
    (t) => setTitle(t ? `${t} · Pomysły` : 'Pomysły')
);

// leaving the view saves pending notes first, so the list shows them
onBeforeRouteLeave(async () => {
    await notes.value?.flush();
});

// Changes go out one at a time, in the order they were made, so answers can't arrive reversed; each answer
// updates only the fields its request changed. True when the change was saved.
const inOrder = serialQueue();

// make: the change, worked out when its turn comes (a toggle reads the status the previous answer left)
function patch(make: IIdeaPatch | (() => IIdeaPatch), fail: string): Promise<boolean> {
    return inOrder(async () => {
        if (!idea.value) return false;
        const body = typeof make === 'function' ? make() : make;
        busy.value = true;
        try {
            const res = await patchIdea(idea.value.id, body);
            const cur = idea.value;
            if (!cur || cur.id !== res.id) return false;
            idea.value = {
                ...cur,
                ...(body.title !== undefined ? { title: res.title } : {}),
                ...(body.status !== undefined ? { status: res.status, doneAt: res.doneAt } : {}),
                ...(body.recipeId !== undefined ? { recipe: res.recipe } : {}),
                updatedAt: res.updatedAt,
            };
            return true;
        } catch {
            showToast(fail);
            return false;
        } finally {
            busy.value = false;
        }
    });
}

// Title edited in place: saved on blur / Enter; empty or unchanged goes back to the saved one.
// A failed save keeps the typed title, so it can be saved again.
// The title a queued save will leave; "unchanged" is judged against it, so going back to the stored title while
// another title is still on its way saves it again.
let queuedTitle: string | null = null;

async function saveTitle() {
    const typed = title.value;
    const t = typed.trim().replace(/\s+/g, ' ');
    const current = queuedTitle ?? idea.value?.title ?? '';
    if (!idea.value || !t || t === current) {
        title.value = current;
        return;
    }
    queuedTitle = t;
    const ok = await patch({ title: t }, 'Nie udało się zapisać tytułu — spróbuj ponownie.');
    if (queuedTitle === t) queuedTitle = null;
    // typed on during the request: keep it for its own save
    if (ok && title.value === typed && idea.value) title.value = idea.value.title;
}

// each click toggles the status the previous click's answer left, not the one shown when it was clicked
const toggleDone = () =>
    patch(
        () => ({ status: idea.value?.status === 'done' ? 'todo' : 'done' }),
        'Nie udało się zmienić statusu — spróbuj ponownie.'
    );

const link = (recipeId: number | null) =>
    patch(
        { recipeId },
        recipeId ? 'Nie udało się powiązać przepisu.' : 'Nie udało się odłączyć przepisu.'
    );

// The window opens inside the click (a later window.open is blocked as a popup); the form URL comes after the API.
async function makeDraft() {
    if (!idea.value || busy.value) return;
    const win = window.open('', '_blank');
    busy.value = true;
    try {
        const updated = await ideaDraft(idea.value.id);
        idea.value = { ...updated, notes: idea.value.notes };
        const url = `/recipes/${updated.recipe!.id}/edit`;
        if (win) {
            win.opener = null;
            win.location.href = url;
        } else {
            showToast('Szkic gotowy.', {
                action: { label: 'Otwórz', run: () => router.push(url) },
            });
        }
    } catch (e) {
        win?.close();
        // 409: an earlier attempt did make the draft (its answer got lost) — show the link it left
        if (isAxiosError(e) && e.response?.status === 409) {
            const fresh = await fetchIdea(Number(props.id)).catch(() => null);
            if (fresh && idea.value) idea.value = { ...fresh, notes: idea.value.notes };
            showToast('Ten pomysł ma już szkic — link jest niżej.');
            return;
        }
        showToast('Nie udało się zrobić szkicu — spróbuj ponownie.');
    } finally {
        busy.value = false;
    }
}

async function remove() {
    if (!idea.value) return;
    deleting.value = true;
    notes.value?.cancel();
    try {
        await deleteIdea(idea.value.id);
    } catch {
        showToast('Nie udało się usunąć — spróbuj ponownie.');
        notes.value?.resume();
        deleting.value = false;
        askDelete.value = false;
        return;
    }
    notes.value?.forget();
    await router.push('/admin/ideas');
}
</script>

<template>
    <div class="idea">
        <RouterLink
            to="/admin/ideas"
            class="idea__back"
        >
            ← Pomysły
        </RouterLink>

        <div
            v-if="state === 'loading'"
            class="idea__msg"
            role="status"
        >
            <USpinner :size="18" />
            ładowanie…
        </div>
        <p
            v-else-if="state === 'missing'"
            class="idea__msg"
        >
            Nie ma takiego pomysłu — może został usunięty.
        </p>
        <div
            v-else-if="state === 'error'"
            class="idea__msg"
            role="alert"
        >
            Nie udało się wczytać pomysłu.
            <button
                type="button"
                class="btn btn--secondary btn--sm"
                @click="load"
            >
                Spróbuj ponownie
            </button>
        </div>
        <template v-else-if="idea">
            <h1 class="sr-only">{{ idea.title }}</h1>
            <label
                :for="titleId"
                class="sr-only"
            >
                Tytuł
            </label>
            <!-- a textarea so a long title wraps on a phone; Enter saves, it never adds a line -->
            <textarea
                :id="titleId"
                v-model="title"
                v-autosize
                class="idea__title"
                rows="1"
                maxlength="120"
                v-bind="{ enterkeyhint: 'done' }"
                @blur="saveTitle"
                @keydown.enter.prevent="($event.target as HTMLTextAreaElement).blur()"
            />
            <div class="idea__row">
                <button
                    type="button"
                    role="checkbox"
                    class="idea__done"
                    :class="{ 'is-done': idea.status === 'done' }"
                    :aria-checked="idea.status === 'done'"
                    @click="toggleDone"
                >
                    <span
                        class="idea__done-circle"
                        aria-hidden="true"
                    >
                        <svg
                            v-if="idea.status === 'done'"
                            width="10"
                            height="10"
                            viewBox="0 0 10 10"
                            fill="none"
                        >
                            <path
                                d="M2 5.2L4.2 7.4L8 3.4"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                            />
                        </svg>
                    </span>
                    {{ idea.status === 'done' ? 'Zrobione' : 'Oznacz jako zrobione' }}
                </button>
                <span class="idea__date">dodane {{ ideaDate(idea.createdAt) }}</span>
            </div>

            <IdeaNotes
                ref="notes"
                :key="idea.id"
                :idea="idea"
            />

            <IdeaRecipe
                :idea="idea"
                :busy="busy"
                @link="link"
                @draft="makeDraft"
            />

            <button
                type="button"
                class="idea__delete"
                @click="askDelete = true"
            >
                Usuń pomysł…
            </button>
        </template>

        <DeleteIdeaModal
            v-if="askDelete && idea"
            :title="idea.title"
            :busy="deleting"
            @confirm="remove"
            @close="askDelete = false"
        />
    </div>
</template>

<style scoped>
.idea {
    max-width: 760px;
    display: flex;
    flex-direction: column;
    gap: 16px;
}
.idea__back {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-bottom: -8px;
    font-size: 13px;
    color: var(--ink-muted);
    text-decoration: none;
}
.idea__back:hover {
    color: var(--ink);
}
.idea__msg {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 14px;
    color: var(--ink-muted);
}
.idea__title {
    width: 100%;
    padding: 4px 0;
    background: transparent;
    border: 1px solid transparent;
    border-radius: var(--r-md);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 28px;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: -0.6px;
    resize: none;
    overflow: hidden;
    outline: none;
    transition:
        border-color var(--dur-fast),
        box-shadow var(--dur-fast);
}
.idea__title:hover {
    border-bottom-color: var(--rule-strong);
}
.idea__title:focus {
    padding: 4px 8px;
    margin: 0 -8px;
    width: calc(100% + 16px);
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-soft);
}
.idea__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
}
.idea__done {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 0 14px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-pill);
    background: var(--bg-alt);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}
.idea__done:hover {
    border-color: var(--accent);
}
.idea__done-circle {
    width: 16px;
    height: 16px;
    border-radius: var(--r-pill);
    border: 1.5px solid var(--rule-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--on-accent);
}
.idea__done.is-done .idea__done-circle {
    background: var(--accent-fill);
    border-color: var(--accent-fill);
}
.idea__date {
    font-family: var(--font-mono);
    font-size: 13px;
    color: var(--ink-muted);
}
.idea__delete {
    align-self: flex-start;
    min-height: 44px;
    padding: 0;
    background: none;
    border: none;
    color: var(--danger);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}
.idea__delete:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
}
@media (max-width: 900px) {
    .idea__title {
        font-size: 26px;
    }
    .idea__done {
        min-height: 44px;
    }
}
</style>
