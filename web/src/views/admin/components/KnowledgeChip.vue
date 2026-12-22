<script lang="ts" setup>
import UIcon from '@/components/UIcon.vue';

defineProps<{ label: string }>();
const emit = defineEmits<{ remove: [] }>();
</script>

<template>
    <span class="kchip">
        <span class="kchip__label">{{ label }}</span>
        <button
            type="button"
            class="kchip__x"
            :aria-label="`Usuń: ${label}`"
            title="Usuń"
            @click="emit('remove')"
        >
            <UIcon
                name="x"
                :size="11"
            />
        </button>
    </span>
</template>

<style scoped>
.kchip {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
    max-width: 100%;
    padding: 1px 4px 1px 10px;
    border-radius: var(--r-pill);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 13px;
    font-weight: 600;
}
.kchip__label {
    overflow-wrap: anywhere;
}
.kchip__x {
    width: 24px;
    height: 24px;
    padding: 0;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: none;
    color: inherit;
    cursor: pointer;
}
</style>
