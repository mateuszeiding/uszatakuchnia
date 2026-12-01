<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';

import IdeaQuickAdd from './components/IdeaQuickAdd.vue';
import IdeaRow from './components/IdeaRow.vue';

import BulbIcon from '@/components/BulbIcon.vue';
import USpinner from '@/components/USpinner.vue';
import { showToast } from '@/composables/useToast';
import { fetchIdeas, type IIdea, patchIdea } from '@/data/api/ideas/fetch';
import { todoCount } from '@/shared/utils/ideas';
import { setTitle } from '@/shared/utils/title';

const ideas = ref<IIdea[] | null>(null);
const failed = ref(false);
// Sections are fixed when the list loads: a ticked idea stays where it is (struck through) until the owner
// leaves the view, so a mis-tap is easy to undo.
const topIds = ref(new Set<number>());
const doneOpen = ref(false);

// Quick add works while the list loads: those ideas are merged into the response, not lost.
const addedHere: IIdea[] = [];

async function load() {
    failed.value = false;
    try {
        const fetched = await fetchIdeas();
        const known = new Set(fetched.map((i) => i.id));
        const list = [...addedHere.filter((i) => !known.has(i.id)), ...fetched];
        topIds.value = new Set([
            ...list.filter((i) => i.status === 'todo').map((i) => i.id),
            ...addedHere.map((i) => i.id),
        ]);
        ideas.value = list;
    } catch {
        failed.value = true;
    }
}
onMounted(() => {
    setTitle('Pomysły');
    load();
});

const top = computed(() => (ideas.value ?? []).filter((i) => topIds.value.has(i.id)));
const done = computed(() => (ideas.value ?? []).filter((i) => !topIds.value.has(i.id)));
const todoN = computed(() => (ideas.value ?? []).filter((i) => i.status === 'todo').length);

function onAdded(idea: IIdea) {
    addedHere.push(idea);
    topIds.value.add(idea.id);
    if (ideas.value) ideas.value = [idea, ...ideas.value];
}

// One status request per idea at a time: a second tap waits out the first, so answers can't land out of order.
const pending = ref(new Set<number>());

async function toggle(idea: IIdea) {
    if (pending.value.has(idea.id)) return;
    pending.value.add(idea.id);
    const prev = idea.status;
    idea.status = prev === 'done' ? 'todo' : 'done';
    try {
        Object.assign(idea, await patchIdea(idea.id, { status: idea.status }));
    } catch {
        idea.status = prev;
        showToast('Nie udało się zmienić statusu — spróbuj ponownie.');
    } finally {
        pending.value.delete(idea.id);
    }
}
</script>

<template>
    <div class="ideas">
        <div class="ideas__head">
            <h1 class="ideas__title">Pomysły</h1>
            <span
                v-if="ideas?.length"
                class="ideas__count"
            >
                {{ todoCount(todoN) }}
            </span>
        </div>

        <IdeaQuickAdd @added="onAdded" />

        <div
            v-if="failed"
            class="ideas__error"
            role="alert"
        >
            Nie udało się wczytać pomysłów.
            <button
                type="button"
                class="btn btn--secondary btn--sm"
                @click="load"
            >
                Spróbuj ponownie
            </button>
        </div>
        <div
            v-else-if="!ideas"
            class="ideas__loading"
            role="status"
        >
            <USpinner :size="18" />
            ładowanie…
        </div>
        <div
            v-else-if="!ideas.length"
            class="ideas__empty"
        >
            <span class="ideas__empty-icon"><BulbIcon :size="24" /></span>
            <strong class="ideas__empty-title">Na razie pusto</strong>
            Wpisz, co chcesz ugotować, przećwiczyć albo kupić na próbę. Notatki dopiszesz potem.
        </div>
        <template v-else>
            <ul
                v-if="top.length"
                class="ideas__list"
                aria-label="Do zrobienia"
            >
                <IdeaRow
                    v-for="i in top"
                    :key="i.id"
                    :idea="i"
                    :busy="pending.has(i.id)"
                    @toggle="toggle(i)"
                />
            </ul>
            <section v-if="done.length">
                <button
                    type="button"
                    class="ideas__done-btn"
                    :aria-expanded="doneOpen"
                    aria-controls="ideas-done"
                    @click="doneOpen = !doneOpen"
                >
                    Zrobione ({{ done.length }})
                    <svg
                        class="ideas__chev"
                        :class="{ 'is-open': doneOpen }"
                        width="11"
                        height="11"
                        viewBox="0 0 12 12"
                        fill="none"
                        aria-hidden="true"
                    >
                        <path
                            d="M3 4.5L6 7.5 9 4.5"
                            stroke="currentColor"
                            stroke-width="1.6"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                        />
                    </svg>
                </button>
                <ul
                    v-show="doneOpen"
                    id="ideas-done"
                    class="ideas__list"
                    aria-label="Zrobione"
                >
                    <IdeaRow
                        v-for="i in done"
                        :key="i.id"
                        :idea="i"
                        :busy="pending.has(i.id)"
                        @toggle="toggle(i)"
                    />
                </ul>
            </section>
        </template>
    </div>
</template>

<style scoped>
.ideas {
    max-width: 720px;
    display: flex;
    flex-direction: column;
    gap: 16px;
}
.ideas__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
}
.ideas__title {
    margin: 0;
    font-size: 28px;
    font-weight: 500;
    letter-spacing: -0.8px;
}
.ideas__count {
    font-size: 13px;
    color: var(--ink-muted);
}
.ideas__list {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--rule);
}
.ideas__done-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0;
    background: none;
    border: none;
    color: var(--ink-dim);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}
.ideas__done-btn:hover {
    color: var(--ink);
}
.ideas__chev.is-open {
    transform: rotate(180deg);
}
.ideas__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 40px 20px;
    border: 1px dashed var(--rule-strong);
    border-radius: var(--r-xl);
    text-align: center;
    color: var(--ink-muted);
    font-size: 15px;
    line-height: 1.5;
}
.ideas__empty-icon {
    display: inline-flex;
    margin-bottom: 4px;
    color: var(--accent);
}
.ideas__empty-title {
    color: var(--ink);
    font-size: 17px;
    font-weight: 600;
}
.ideas__loading,
.ideas__error {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    color: var(--ink-muted);
}
@media (max-width: 900px) {
    .ideas__title {
        font-size: 30px;
    }
}
</style>
