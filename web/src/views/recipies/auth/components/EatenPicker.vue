<script lang="ts" setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';

import {
    EATEN_ALL,
    EATEN_QUICK,
    EATEN_STRAINED,
    isPart,
    isStrained,
    parsePart,
} from '@/shared/utils/eaten';

// "Ile z tego zjadamy?" for one ingredient row: all / strained / a part in %. A choice applies at once; "Część"
// applies once the percent is valid (typed or a quick pick). Esc or a click outside closes.
const pct = defineModel<number>('pct', { required: true });
const props = defineProps<{
    id: string;
    /** The button that opens it: a mousedown there is the toggle, not "outside". */
    triggerId: string;
    /** The row's group, for the "whole group" shortcut; null = an unnamed group (no shortcut). */
    group: { label: string; count: number } | null;
}>();
const emit = defineEmits<{ close: []; group: [] }>();

type Choice = 'all' | 'strained' | 'part';
const choice = ref<Choice>(isStrained(pct.value) ? 'strained' : isPart(pct.value) ? 'part' : 'all');
const partText = ref(isPart(pct.value) ? String(pct.value) : '');
const partValue = computed(() => parsePart(partText.value));
const partInvalid = computed(
    () => choice.value === 'part' && !!partText.value.trim() && !partValue.value
);

const root = ref<HTMLElement>();
const partInput = ref<HTMLInputElement>();

async function pick(c: Choice) {
    choice.value = c;
    if (c === 'all') pct.value = EATEN_ALL;
    else if (c === 'strained') pct.value = EATEN_STRAINED;
    else {
        if (partValue.value) pct.value = partValue.value;
        await nextTick();
        partInput.value?.focus();
    }
}
function onPart() {
    choice.value = 'part';
    if (partValue.value) pct.value = partValue.value;
}
function quick(v: number) {
    choice.value = 'part';
    partText.value = String(v);
    pct.value = v;
}

function onKey(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    emit('close');
}
const onDocDown = (e: MouseEvent) => {
    const t = e.target as Node;
    if (document.getElementById(props.triggerId)?.contains(t)) return;
    if (root.value && !root.value.contains(t)) emit('close');
};
onMounted(() => {
    root.value?.querySelector<HTMLInputElement>('input[type="radio"]:checked')?.focus();
    document.addEventListener('mousedown', onDocDown);
});
onBeforeUnmount(() => document.removeEventListener('mousedown', onDocDown));
</script>

<template>
    <div
        :id="id"
        ref="root"
        class="eat"
        role="dialog"
        aria-label="Ile z tego zjadamy"
        @keydown="onKey"
    >
        <p class="eat__title">Ile z tego zjadamy?</p>
        <p class="eat__lead">
            Zmienia tylko wartości odżywcze i podpowiedź wagi porcji. Lista zakupów i alergeny bez
            zmian.
        </p>
        <label class="eat__opt">
            <input
                type="radio"
                :name="`${id}-eat`"
                :checked="choice === 'all'"
                class="eat__radio"
                @change="pick('all')"
            />
            <span>
                <span class="eat__opt-title">Całość</span>
                <span class="eat__opt-sub">jak dziś — wliczamy w całości</span>
            </span>
        </label>
        <label class="eat__opt">
            <input
                type="radio"
                :name="`${id}-eat`"
                :checked="choice === 'strained'"
                class="eat__radio"
                @change="pick('strained')"
            />
            <span>
                <span class="eat__opt-title">Odcedzany</span>
                <span class="eat__opt-sub">
                    kości, liść laurowy, kombu, skórka z parmezanu — nie wliczamy
                </span>
            </span>
        </label>
        <div>
            <label class="eat__opt">
                <input
                    type="radio"
                    :name="`${id}-eat`"
                    :checked="choice === 'part'"
                    class="eat__radio"
                    @change="pick('part')"
                />
                <span>
                    <span class="eat__opt-title">Część</span>
                    <span class="eat__opt-sub">np. olej do smażenia w głębokim tłuszczu</span>
                </span>
            </label>
            <div class="eat__part">
                <label
                    :for="`${id}-pct`"
                    class="sr-only"
                >
                    Ile procent zjadamy (od 1 do 99)
                </label>
                <input
                    :id="`${id}-pct`"
                    ref="partInput"
                    v-model="partText"
                    class="input input--mono eat__pct"
                    :class="{ 'is-invalid': partInvalid }"
                    inputmode="numeric"
                    maxlength="3"
                    :aria-invalid="partInvalid || undefined"
                    :aria-describedby="`${id}-hint`"
                    @input="onPart"
                    @focus="choice = 'part'"
                />
                <span
                    class="eat__pct-unit"
                    aria-hidden="true"
                >
                    %
                </span>
                <span class="eat__quick-label">szybko:</span>
                <button
                    v-for="v in EATEN_QUICK"
                    :key="v"
                    type="button"
                    class="eat__quick"
                    :class="{ 'is-on': choice === 'part' && pct === v }"
                    :aria-pressed="choice === 'part' && pct === v"
                    @click="quick(v)"
                >
                    {{ v }}%
                </button>
            </div>
            <p
                :id="`${id}-hint`"
                class="eat__hint"
            >
                <template v-if="partInvalid">Wpisz pełne procenty od 1 do 99.</template>
                <template v-else>Olej do smażenia: panierka wchłania zwykle 10–20%.</template>
            </p>
        </div>
        <button
            v-if="group"
            type="button"
            class="eat__group"
            @click="emit('group')"
        >
            Ustaw „odcedzany” dla całej grupy „{{ group.label }}” ({{ group.count }})
        </button>
    </div>
</template>

<style scoped>
.eat {
    position: absolute;
    right: 0;
    top: calc(100% - 6px);
    z-index: var(--z-dropdown);
    width: 360px;
    padding: 12px;
    background: var(--bg-alt);
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-xl);
    box-shadow: var(--shadow-menu);
}
.eat__title {
    margin: 0 0 4px;
    font-size: 15px;
    font-weight: 600;
    color: var(--ink);
}
.eat__lead {
    margin: 0 0 4px;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--ink-muted);
}
.eat__opt {
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr);
    gap: 10px;
    padding: 9px 4px;
    border-top: 1px solid var(--rule);
    cursor: pointer;
}
.eat__radio {
    margin: 3px 0 0;
    accent-color: var(--accent-fill);
}
.eat__opt-title {
    display: block;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
}
.eat__opt-sub {
    display: block;
    margin-top: 2px;
    font-size: 12.5px;
    color: var(--ink-muted);
}
.eat__part {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    padding: 0 0 8px 34px;
}
.eat__pct {
    width: 70px;
    padding: 6px 10px;
    font-size: 14px;
}
.eat__pct-unit {
    font-size: 14px;
    color: var(--ink);
}
.eat__quick-label {
    font-size: 12px;
    color: var(--ink-muted);
}
.eat__quick {
    padding: 3px 9px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-pill);
    background: transparent;
    color: var(--ink);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
}
.eat__quick:hover,
.eat__quick.is-on {
    border-color: var(--accent);
    color: var(--accent);
}
.eat__hint {
    margin: 0;
    padding: 0 0 6px 34px;
    font-size: 12px;
    color: var(--ink-muted);
}
.eat__group {
    width: 100%;
    margin-top: 6px;
    padding: 8px 10px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-md);
    background: var(--bg);
    color: var(--ink);
    font-size: 13px;
    font-weight: 600;
    text-align: left;
    cursor: pointer;
}
.eat__group:hover {
    border-color: var(--accent);
}
</style>
