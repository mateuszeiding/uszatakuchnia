<script lang="ts" setup>
import { computed, useId } from 'vue';

import { stepTimeError } from '../stepTimeForm';

// "ok. [od] – [do] min" and "chwila" at a step; both empty = no time given.
defineProps<{ stepNo: number }>();
const from = defineModel<string>('from', { required: true });
const to = defineModel<string>('to', { required: true });
const moment = defineModel<boolean>('moment', { required: true });

const id = useId();
const error = computed(() =>
    stepTimeError({ timeFrom: from.value, timeTo: to.value, moment: moment.value })
);
</script>

<template>
    <div class="step-time">
        <div class="step-time__row">
            <template v-if="!moment">
                <span class="step-time__word">ok.</span>
                <input
                    v-model="from"
                    class="input input--mono step-time__input"
                    :class="{ 'is-invalid': error }"
                    inputmode="numeric"
                    :aria-label="`Krok ${stepNo}: czas od, w minutach`"
                    :aria-invalid="!!error || undefined"
                    :aria-describedby="error ? id : undefined"
                />
                <span aria-hidden="true">–</span>
                <input
                    v-model="to"
                    class="input input--mono step-time__input"
                    :class="{ 'is-invalid': error }"
                    inputmode="numeric"
                    placeholder="do"
                    :aria-label="`Krok ${stepNo}: czas do, w minutach, opcjonalnie`"
                    :aria-invalid="!!error || undefined"
                    :aria-describedby="error ? id : undefined"
                />
                <span class="step-time__word">min</span>
            </template>
            <button
                type="button"
                class="step-time__moment"
                :class="{ 'is-active': moment }"
                :aria-pressed="moment"
                :aria-label="`Krok ${stepNo}: chwila`"
                @click="moment = !moment"
            >
                chwila
            </button>
        </div>
        <p
            v-if="error"
            :id="id"
            class="step-time__error"
            role="alert"
        >
            {{ error }}
        </p>
    </div>
</template>

<style scoped>
.step-time__row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
}
.step-time__word {
    font-size: 13.5px;
    color: var(--ink-muted);
}
.step-time__input {
    width: 52px;
    height: 32px;
    padding: 0 6px;
    font-size: 14px;
    text-align: center;
}
.step-time__moment {
    height: 30px;
    padding: 0 12px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-pill);
    background: transparent;
    color: var(--ink-dim);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}
.step-time__moment.is-active {
    border-color: var(--ink);
    background: var(--ink);
    color: var(--bg);
}
.step-time__error {
    margin: 5px 0 0;
    font-size: 13px;
    color: var(--danger);
    text-align: right;
}
</style>
