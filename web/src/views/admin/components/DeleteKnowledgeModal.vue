<script lang="ts" setup>
import { computed, ref } from 'vue';

import { deleteEffects } from '../knowledgeForm';

import UModal from '@/components/UModal.vue';
import { showToast } from '@/composables/useToast';
import { deleteKnowledgeCard, updateKnowledgeCard } from '@/data/api/knowledge/fetch';
import type { IKnowledgeListItem } from '@/data/dtos/knowledge/KnowledgeDto';

// Deleting a card: what stops leading to it, and "Zmień na szkic" when the point is only to hide it.
const props = defineProps<{ card: IKnowledgeListItem }>();
const emit = defineEmits<{ deleted: []; drafted: []; close: [] }>();

const effects = computed(() => deleteEffects(props.card.links));
const busy = ref(false);

async function run(action: () => Promise<unknown>, done: () => void, failed: string) {
    busy.value = true;
    try {
        await action();
        done();
    } catch {
        showToast(failed);
    } finally {
        busy.value = false;
    }
}
const remove = () =>
    run(
        () => deleteKnowledgeCard(props.card.id),
        () => emit('deleted'),
        'Nie udało się usunąć karty'
    );
const toDraft = () =>
    run(
        () => updateKnowledgeCard(props.card.id, { status: 'draft' }),
        () => emit('drafted'),
        'Nie udało się zmienić karty na szkic'
    );
</script>

<template>
    <UModal
        :title="`Usunąć kartę „${card.name}”?`"
        @close="emit('close')"
    >
        <template v-if="effects.length">
            <p class="modal__text">Prowadzą do niej:</p>
            <ul class="dk__list">
                <li
                    v-for="(e, i) in effects"
                    :key="i"
                >
                    {{ e.kind }}
                    <strong>{{ e.name }}</strong>
                    {{ e.effect }}{{ i < effects.length - 1 ? ',' : '.' }}
                </li>
            </ul>
        </template>
        <p
            v-else
            class="modal__text"
        >
            Nic do niej nie prowadzi. Tej operacji nie da się cofnąć.
        </p>
        <p
            v-if="effects.length && card.status === 'published'"
            class="dk__note"
        >
            Jeśli chcesz tylko ją schować, zmień ją na szkic — powiązania zostaną.
        </p>
        <template #footer>
            <button
                type="button"
                class="btn btn--ghost"
                autofocus
                @click="emit('close')"
            >
                Anuluj
            </button>
            <button
                v-if="effects.length && card.status === 'published'"
                type="button"
                class="btn btn--secondary"
                :disabled="busy"
                @click="toDraft"
            >
                Zmień na szkic
            </button>
            <button
                type="button"
                class="btn btn--danger-fill"
                :disabled="busy"
                @click="remove"
            >
                Usuń
            </button>
        </template>
    </UModal>
</template>

<style scoped>
.dk__list {
    margin: 0;
    padding-left: 18px;
    font-size: 14px;
    line-height: 1.6;
}
.dk__note {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--ink-muted);
}
</style>
