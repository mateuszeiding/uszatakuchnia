<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

import UCombobox, { type IComboOption } from './UCombobox.vue';

import UIcon from '@/components/UIcon.vue';

// One optional link picked from a list: the picked name with ✕, or a search when there's none.
const props = defineProps<{
    id: string;
    options: IComboOption[];
    listLabel: string;
    invalid?: boolean;
    placeholder?: string;
}>();
const value = defineModel<number | null>({ required: true });

const query = ref('');
const clearBtn = ref<HTMLButtonElement>();
const picked = computed(() => props.options.find((o) => o.id === value.value));

async function pick(o: IComboOption) {
    value.value = o.id;
    await nextTick();
    clearBtn.value?.focus();
}
async function clear() {
    value.value = null;
    await nextTick();
    document.getElementById(props.id)?.focus();
}
</script>

<template>
    <div
        v-if="value != null"
        class="input lf"
        :class="{ 'is-invalid': invalid }"
    >
        <span class="lf__name">{{ picked?.label ?? '…' }}</span>
        <span
            v-if="picked?.hint"
            class="lf__hint"
        >
            {{ picked.hint }}
        </span>
        <button
            :id="id"
            ref="clearBtn"
            type="button"
            class="lf__clear"
            :aria-label="`Odepnij: ${picked?.label ?? ''}`"
            title="Odepnij"
            @click="clear"
        >
            <UIcon
                name="x"
                :size="12"
            />
        </button>
    </div>
    <UCombobox
        v-else
        :id="id"
        v-model="query"
        :options="options"
        :list-label="listLabel"
        :invalid="invalid"
        :placeholder="placeholder"
        @pick="pick"
    />
</template>

<style scoped>
.lf {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-right: 4px;
}
.lf__name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}
.lf__hint {
    font-size: 12px;
    color: var(--ink-muted);
    white-space: nowrap;
}
.lf__clear {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    margin: -6px 0;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: none;
    color: var(--ink-muted);
    cursor: pointer;
}
.lf__clear:hover {
    color: var(--danger);
}
</style>
