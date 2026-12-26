<script lang="ts" setup>
import { computed, ref, useId, watch } from 'vue';

// One trait of an ingredient: a choice, where its value comes from and the way back to the inherited one.
// Weakening what the parent says ("contains milk" → "no") asks first, in the same row.
const props = defineProps<{
    name: string;
    options: { value: string; label: string }[];
    /** The nearest value above; null = nobody says anything. */
    inherited: { value: string; from: string } | null;
    /** undefined = inherited. */
    own: string | undefined;
    error?: string;
}>();
const emit = defineEmits<{ set: [value: string | undefined] }>();

const FULL: Record<string, string> = {
    contains: 'zawiera',
    yes: 'zawiera',
    may: 'może zawierać',
    traces: 'śladowe ilości',
    no: 'nie zawiera',
    unknown: 'nie wiadomo',
};
const strength = (v: string) => ({ contains: 2, yes: 2, may: 1, traces: 1 })[v] ?? 0;

const uid = useId();
const group = ref<HTMLElement>();
const asked = ref<string | null>(null);
const value = computed(() => props.own ?? props.inherited?.value ?? 'unknown');
watch([() => props.own, () => props.inherited?.from], () => (asked.value = null));

/** The browser has already checked the clicked radio; put it back when the value doesn't change. */
function sync() {
    for (const el of group.value?.querySelectorAll('input') ?? [])
        el.checked = el.value === value.value;
}

function choose(v: string) {
    const up = props.inherited;
    if (up && strength(v) < strength(up.value) && strength(v) < strength(value.value)) {
        asked.value = v;
        sync();
        return;
    }
    asked.value = null;
    // "nie wiadomo" with nothing above is the default, not a value of its own
    emit('set', !up && v === 'unknown' ? undefined : v);
}
function confirm() {
    emit('set', asked.value!);
    asked.value = null;
}
</script>

<template>
    <div class="trait">
        <div class="trait__row">
            <div class="trait__text">
                <span
                    :id="uid"
                    class="trait__name"
                    :class="{ 'is-strong': strength(value) }"
                >
                    {{ name }}
                </span>
                <span class="trait__from">
                    <template v-if="own !== undefined">
                        własne
                        <template v-if="inherited">
                            <br />
                            <button
                                type="button"
                                class="trait__back"
                                @click="emit('set', undefined)"
                            >
                                cofnij do: {{ FULL[inherited.value] }}
                            </button>
                            ({{ inherited.from }})
                        </template>
                    </template>
                    <template v-else-if="inherited">z: {{ inherited.from }}</template>
                    <template v-else>brak danych</template>
                </span>
            </div>
            <div
                ref="group"
                class="seg"
                role="radiogroup"
                :aria-labelledby="uid"
            >
                <label
                    v-for="o in options"
                    :key="o.value"
                    class="seg__opt"
                    :class="{ 'is-on': value === o.value, 'is-own': own !== undefined }"
                >
                    <input
                        type="radio"
                        class="sr-only"
                        :name="`${uid}-v`"
                        :value="o.value"
                        :checked="value === o.value"
                        @change="choose(o.value)"
                    />
                    {{ o.label }}
                </label>
            </div>
        </div>
        <p
            v-if="error"
            class="trait__error"
        >
            {{ error }}
        </p>
        <div
            v-if="asked && inherited"
            class="trait__ask"
            role="alert"
        >
            <p>
                „{{ inherited.from }}” {{ FULL[inherited.value] }}: {{ name }}. Tego składnika to na
                pewno nie dotyczy?
            </p>
            <div class="trait__answers">
                <button
                    type="button"
                    class="btn btn--accent btn--sm"
                    @click="confirm"
                >
                    Tak, {{ asked === 'unknown' ? 'ustaw „nie wiadomo”' : FULL[asked] }}
                </button>
                <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    @click="asked = null"
                >
                    Zostaw: {{ FULL[value] }}
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.trait {
    padding: 9px 0;
    border-top: 1px solid var(--rule);
}
.trait__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}
.trait__text {
    min-width: 0;
}
.trait__name {
    display: block;
    font-size: 14.5px;
    font-weight: 500;
}
.trait__name.is-strong {
    font-weight: 700;
}
.trait__from {
    display: block;
    font-size: 12.5px;
    line-height: 1.4;
    color: var(--ink-muted);
}
.trait__back {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
    white-space: nowrap;
    cursor: pointer;
}
.trait__error {
    margin: 4px 0 0;
    font-size: 13px;
    color: var(--danger);
}
.trait__ask {
    margin-top: 8px;
    padding: 8px 0 8px 12px;
    border-left: 3px solid var(--prep);
}
.trait__ask p {
    margin: 0 0 8px;
    font-size: 14px;
    line-height: 1.45;
}
.trait__answers {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
}
/* a frame = inherited, a full background = own; the text on the left says the same */
.seg {
    display: inline-flex;
    flex-shrink: 0;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-md);
    background: var(--bg);
}
.seg__opt {
    position: relative;
    height: 30px;
    padding: 0 8px;
    border: 1.5px solid transparent;
    border-radius: 5px;
    font-size: 13px;
    line-height: 27px;
    white-space: nowrap;
    color: var(--ink-dim);
    cursor: pointer;
}
.seg__opt.is-on {
    border-color: var(--ink);
    font-weight: 600;
    color: var(--ink);
}
.seg__opt.is-on.is-own {
    background: var(--ink);
    color: var(--bg);
}
.seg__opt:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}
@media (max-width: 480px) {
    .trait__row {
        flex-direction: column;
        align-items: flex-start;
    }
}
</style>
