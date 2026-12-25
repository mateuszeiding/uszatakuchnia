<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { computed, onMounted, ref } from 'vue';

import DeleteKnowledgeModal from './components/DeleteKnowledgeModal.vue';

import UIcon from '@/components/UIcon.vue';
import USpinner from '@/components/USpinner.vue';
import { showToast } from '@/composables/useToast';
import { API } from '@/data/api/API';
import { invalidateIngredients } from '@/data/api/ingredients/fetch';
import {
    fetchAdminKnowledge,
    fetchKnowledgeTopics,
    invalidateKnowledge,
} from '@/data/api/knowledge/fetch';
import { invalidateRecipes } from '@/data/api/recipe/fetch';
import type { IKnowledgeListItem, IKnowledgeTopic } from '@/data/dtos/knowledge/KnowledgeDto';
import { matchCard } from '@/shared/utils/knowledge';

const qc = useQueryClient();
const items = ref<IKnowledgeListItem[]>([]);
const topics = ref<IKnowledgeTopic[]>([]);
const loading = ref(true);
const search = ref('');
const topicId = ref<number | ''>('');
const removing = ref<IKnowledgeListItem | null>(null);

async function load() {
    try {
        [items.value, topics.value] = await Promise.all([
            fetchAdminKnowledge(),
            fetchKnowledgeTopics(),
        ]);
        // one topic: nothing to choose
        if (topicId.value === '' && topics.value.length === 1) topicId.value = topics.value[0]!.id;
    } catch {
        showToast('Nie udało się wczytać kart');
    } finally {
        loading.value = false;
    }
}
onMounted(load);

const filtered = computed(() =>
    items.value
        .filter(
            (c) =>
                (topicId.value === '' || c.topic.id === topicId.value) && matchCard(c, search.value)
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
);

const date = (c: IKnowledgeListItem) =>
    c.links
        ? new Date(c.links.updatedAt).toLocaleDateString('pl-PL', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
          })
        : '';

function changed(message: string) {
    removing.value = null;
    void invalidateKnowledge(qc);
    void invalidateRecipes(qc);
    void invalidateIngredients(qc);
    showToast(message);
    void load();
}
</script>

<template>
    <h1 class="admin-title">Wiedza</h1>
    <div class="admin-toolbar">
        <select
            v-model="topicId"
            class="select kn-topic"
            aria-label="Temat"
        >
            <option value="">Wszystkie tematy ({{ items.length }})</option>
            <option
                v-for="t in topics"
                :key="t.id"
                :value="t.id"
            >
                {{ t.name }} ({{ t.cards }})
            </option>
        </select>
        <input
            v-model="search"
            type="search"
            class="input admin-search"
            aria-label="Szukaj karty"
            placeholder="Szukaj karty…"
        />
        <RouterLink
            to="/admin/knowledge/new"
            class="btn btn--accent"
        >
            + Nowa karta
        </RouterLink>
    </div>

    <div class="tbl-wrap">
        <div
            v-if="loading"
            class="tbl-loading"
            role="status"
            aria-label="Wczytywanie kart"
        >
            <USpinner :size="22" />
        </div>
        <table
            class="data-table"
            :aria-busy="loading"
        >
            <thead>
                <tr>
                    <th class="col-img"><span class="sr-only">Zdjęcie</span></th>
                    <th>Nazwa</th>
                    <th>Grupa</th>
                    <th>Stan</th>
                    <th>Powiązania</th>
                    <th>Zmieniono</th>
                    <th class="col-actions"><span class="sr-only">Akcje</span></th>
                </tr>
            </thead>
            <tbody v-if="!loading">
                <tr
                    v-for="c in filtered"
                    :key="c.id"
                >
                    <td>
                        <img
                            v-if="c.image"
                            class="kn-thumb"
                            :src="API.resolveUrl(c.image.url)!"
                            alt=""
                            loading="lazy"
                        />
                        <span
                            v-else
                            class="cell-faint"
                            aria-hidden="true"
                        >
                            —
                        </span>
                    </td>
                    <td>
                        <span class="kn-name">{{ c.name }}</span>
                        <span
                            v-if="c.aliases.length"
                            class="kn-aka"
                        >
                            też: {{ c.aliases.join(', ') }}
                        </span>
                    </td>
                    <td class="cell-dim">
                        {{ c.group?.name ?? '—' }}
                        <span
                            v-if="topicId === '' && topics.length > 1"
                            class="kn-aka"
                        >
                            {{ c.topic.name }}
                        </span>
                    </td>
                    <td>
                        <span
                            v-if="c.status === 'draft'"
                            class="kn-draft"
                        >
                            Szkic
                        </span>
                        <span
                            v-else
                            class="cell-dim"
                        >
                            Opublikowana
                        </span>
                    </td>
                    <td class="cell-dim">
                        <template v-if="c.links?.ingredient">
                            składnik: {{ c.links.ingredient.name }}
                        </template>
                        <span
                            v-if="c.links?.terms.length"
                            class="kn-line"
                        >
                            pojęcia: {{ c.links.terms.length }}
                        </span>
                        <span
                            v-if="!c.links?.ingredient && !c.links?.terms.length"
                            class="cell-faint"
                        >
                            —
                        </span>
                    </td>
                    <td class="cell-date">{{ date(c) }}</td>
                    <td>
                        <div class="actions">
                            <RouterLink
                                :to="`/admin/knowledge/${c.id}`"
                                class="tbl-btn"
                                :aria-label="`Edytuj „${c.name}”`"
                                title="Edytuj"
                            >
                                <UIcon name="edit" />
                            </RouterLink>
                            <button
                                type="button"
                                class="tbl-btn tbl-btn--danger"
                                :aria-label="`Usuń „${c.name}”`"
                                title="Usuń"
                                @click="removing = c"
                            >
                                <UIcon name="trash" />
                            </button>
                        </div>
                    </td>
                </tr>
                <tr v-if="!filtered.length">
                    <td
                        colspan="7"
                        class="empty-row"
                    >
                        {{ items.length ? 'Nic nie pasuje' : 'Jeszcze nie ma kart' }}
                    </td>
                </tr>
            </tbody>
        </table>
    </div>

    <DeleteKnowledgeModal
        v-if="removing"
        :card="removing"
        @deleted="changed('Karta usunięta')"
        @drafted="changed('Karta jest teraz szkicem')"
        @close="removing = null"
    />
</template>

<style scoped>
.admin-title {
    font-size: 28px;
    font-weight: 600;
    letter-spacing: -0.8px;
    margin-bottom: 22px;
}
.admin-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    margin-bottom: 16px;
}
.kn-topic {
    width: 220px;
    height: 40px;
    background-color: var(--bg-alt);
}
.admin-search {
    flex: 1;
    min-width: 160px;
    max-width: 320px;
    height: 40px;
    background: var(--bg-alt);
}
.admin-toolbar .btn {
    margin-left: auto;
}
.tbl-wrap {
    position: relative;
    min-height: 120px;
}
.tbl-loading {
    position: absolute;
    left: 0;
    right: 0;
    top: 56px;
    display: flex;
    justify-content: center;
    pointer-events: none;
}
.col-img {
    width: 68px;
}
.col-actions {
    width: 84px;
}
.kn-thumb {
    display: block;
    width: 48px;
    height: 32px;
    object-fit: cover;
    border-radius: var(--r-sm);
}
.kn-name {
    font-weight: 600;
}
.kn-aka {
    display: block;
    font-size: 12px;
    color: var(--ink-muted);
}
.kn-line {
    display: block;
}
.kn-draft {
    padding: 2px 8px;
    border-radius: var(--r-pill);
    background: var(--prep-soft);
    color: var(--prep);
    font-size: 12px;
    font-weight: 600;
}
.cell-dim {
    font-size: 13px;
    color: var(--ink-dim);
}
.cell-faint {
    color: var(--ink-faint);
}
.cell-date {
    font-family: var(--font-mono);
    font-size: 12.5px;
    color: var(--ink-muted);
    white-space: nowrap;
}
</style>
