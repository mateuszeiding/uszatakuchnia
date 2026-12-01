<script lang="ts" setup>
import UModal from '@/components/UModal.vue';

defineProps<{ title: string; busy?: boolean }>();
const emit = defineEmits<{ confirm: []; close: [] }>();
</script>

<template>
    <UModal
        :title="`Usunąć „${title}”?`"
        :width="360"
        @close="emit('close')"
    >
        <p class="del__text">Razem z notatkami. Tego nie da się cofnąć.</p>
        <template #footer>
            <button
                type="button"
                class="btn btn--secondary del__btn"
                autofocus
                @click="emit('close')"
            >
                Anuluj
            </button>
            <button
                type="button"
                class="btn btn--danger-fill del__btn"
                :class="{ 'btn--saving': busy }"
                @click="emit('confirm')"
            >
                Usuń
            </button>
        </template>
    </UModal>
</template>

<style scoped>
.del__text {
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.del__btn {
    flex: 1;
    min-height: 44px;
}
</style>
