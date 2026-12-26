<script lang="ts" setup>
import { computed } from 'vue';

import TraitRow from './TraitRow.vue';

import type { IOwnTraits, OriginCode } from '@/data/dtos/ingredients/TraitsDto';
import { originText } from '@/shared/traits/impact';
import { chainOf, inheritedValue, type ITraitNode, resolveTraits } from '@/shared/traits/inherit';
import { ALLERGENS, dishDiets, ORIGINS, VERDICT_LABEL } from '@/shared/traits/rules';

// "Alergeny i diety": what the ingredient sets itself on top of what it takes from the tree above it.
const props = defineProps<{
    /** The whole tree, with this ingredient as in the form. */
    nodes: Map<number, ITraitNode>;
    node: ITraitNode;
    errors: Record<string, string>;
}>();
const own = defineModel<IOwnTraits>({ required: true });

const STATES = [
    { value: 'contains', label: 'zawiera' },
    { value: 'may', label: 'może' },
    { value: 'no', label: 'nie' },
    { value: 'unknown', label: 'nie wiadomo' },
];
const RENNET = [
    { value: 'yes', label: 'tak' },
    { value: 'no', label: 'nie' },
    { value: 'unknown', label: 'nie wiadomo' },
];
const LACTOSE = [
    { value: 'yes', label: 'zawiera' },
    { value: 'traces', label: 'śladowa' },
    { value: 'no', label: 'nie' },
    { value: 'unknown', label: 'nie wiadomo' },
];
const COLUMNS = [ALLERGENS.slice(0, 7), ALLERGENS.slice(7)];

const above = computed(() => chainOf(props.nodes, props.node.id).slice(1));
const from = <T = string,>(key: string) => inheritedValue<T>(above.value, key);
const traits = computed(() => resolveTraits(props.nodes, props.node.id));
const diets = computed(() =>
    dishDiets([{ name: props.node.name, optional: false, traits: traits.value }])
);

function setAllergen(code: string, value: string | undefined) {
    const allergens = { ...own.value.allergens };
    if (value === undefined) delete allergens[code];
    else allergens[code] = value as IOwnTraits['allergens'][string];
    own.value = { ...own.value, allergens };
}
const left = computed(() => ALLERGENS.filter((a) => !traits.value.allergens[a.code]));
const restIsNo = () =>
    (own.value = {
        ...own.value,
        allergens: {
            ...own.value.allergens,
            ...Object.fromEntries(left.value.map((a) => [a.code, 'no' as const])),
        },
    });

// ─── Origin: inherited as a whole; a click makes the ingredient's own list ───
const origin = computed(() => traits.value.origin);
const originFrom = computed(() => from<OriginCode[] | null>('origin'));
const setOrigin = (v: OriginCode[] | null | undefined) => (own.value = { ...own.value, origin: v });
function toggleOrigin(code: OriginCode) {
    const now = origin.value ?? [];
    const next = now.includes(code) ? now.filter((c) => c !== code) : [...now, code];
    // the last one off = not known again; without a parent that's the same as no value
    if (!next.length) setOrigin(originFrom.value ? null : undefined);
    else setOrigin(ORIGINS.map((o) => o.code).filter((c) => next.includes(c)));
}
const nothing = computed(() => origin.value?.length === 0);
const toggleNothing = () => setOrigin(nothing.value ? (originFrom.value ? null : undefined) : []);

const dairy = computed(() => !!origin.value?.includes('dairy'));
const conflict = computed(() => {
    const milk = traits.value.allergens.milk;
    if (dairy.value && milk === 'no')
        return 'Nabiał, ale „mleko: nie zawiera”. Sprawdź, co się nie zgadza.';
    if (origin.value && !dairy.value && milk === 'contains')
        return 'Zawiera mleko, ale nabiał nie jest zaznaczony. Sprawdź, co się nie zgadza.';
    return '';
});
/** Lactose doesn't follow from milk (vinegar, aged cheese), but a "no" set for the parent wasn't about this milk. */
const lactoseConflict = computed(() => {
    const milk = own.value.allergens.milk;
    return (milk === 'contains' || milk === 'may') &&
        own.value.lactose === undefined &&
        traits.value.lactose === 'no'
        ? 'Mleko ustawione tutaj, a laktoza „nie” wzięta z nadrzędnego. Ustaw laktozę, inaczej przepisy zostaną „bez laktozy”.'
        : '';
});
</script>

<template>
    <div class="traits">
        <p class="traits__hint">
            Przepisy biorą stąd alergeny i diety. Gdy czegoś nie wiesz, zostaw „nie wiadomo”.
            <template v-if="above.length">
                Ramka = wartość odziedziczona, pełne tło = własna.
            </template>
        </p>
        <div class="traits__head">
            <h3 class="traits__label">Alergeny</h3>
            <span
                v-if="left.length"
                class="traits__rest"
            >
                Znasz cały skład?
                <button
                    type="button"
                    class="btn btn--secondary btn--sm"
                    @click="restIsNo"
                >
                    Pozostałe {{ left.length }}: nie zawiera
                </button>
            </span>
        </div>
        <div class="traits__cols">
            <div
                v-for="(col, i) in COLUMNS"
                :key="i"
            >
                <TraitRow
                    v-for="a in col"
                    :key="a.code"
                    :name="a.label"
                    :options="STATES"
                    :inherited="from(a.code)"
                    :own="own.allergens[a.code]"
                    :error="errors[`traits.allergens.${a.code}`]"
                    @set="setAllergen(a.code, $event)"
                />
            </div>
        </div>
        <div class="traits__cols traits__cols--more">
            <div>
                <h3
                    id="ing-origin"
                    class="traits__label"
                >
                    Z czego jest
                </h3>
                <div
                    class="traits__chips"
                    role="group"
                    aria-labelledby="ing-origin"
                >
                    <button
                        v-for="o in ORIGINS"
                        :key="o.code"
                        type="button"
                        class="origin"
                        :class="{
                            'is-on': origin?.includes(o.code),
                            'is-own': own.origin !== undefined,
                        }"
                        :aria-pressed="!!origin?.includes(o.code)"
                        @click="toggleOrigin(o.code)"
                    >
                        {{ o.label }}
                    </button>
                    <button
                        type="button"
                        class="origin"
                        :class="{ 'is-on': nothing, 'is-own': own.origin !== undefined }"
                        :aria-pressed="nothing"
                        @click="toggleNothing"
                    >
                        nic z listy (np. sól, woda)
                    </button>
                </div>
                <p class="traits__from">
                    <template v-if="own.origin !== undefined">
                        własne{{ own.origin === null ? ': nie wiadomo' : '' }}
                        <template v-if="originFrom">
                            ·
                            <button
                                type="button"
                                class="traits__back"
                                @click="setOrigin(undefined)"
                            >
                                cofnij do: {{ originText(originFrom.value) }}
                            </button>
                            ({{ originFrom.from }})
                        </template>
                    </template>
                    <template v-else-if="originFrom">z: {{ originFrom.from }}</template>
                    <template v-else>brak danych</template>
                </p>
                <p
                    v-if="conflict"
                    class="traits__conflict"
                    role="status"
                >
                    {{ conflict }}
                </p>
                <TraitRow
                    v-if="dairy"
                    name="podpuszczka zwierzęca"
                    :options="RENNET"
                    :inherited="from('animalRennet')"
                    :own="own.animalRennet"
                    :error="errors['traits.animalRennet']"
                    @set="own = { ...own, animalRennet: $event as IOwnTraits['animalRennet'] }"
                />
                <TraitRow
                    name="laktoza"
                    :options="LACTOSE"
                    :inherited="from('lactose')"
                    :own="own.lactose"
                    :error="errors['traits.lactose']"
                    @set="own = { ...own, lactose: $event as IOwnTraits['lactose'] }"
                />
                <p
                    v-if="lactoseConflict"
                    class="traits__conflict"
                    role="status"
                >
                    {{ lactoseConflict }}
                </p>
            </div>
            <div>
                <h3 class="traits__label">Co z tego wynika</h3>
                <ul
                    class="traits__diets"
                    aria-live="polite"
                >
                    <li
                        v-for="d in diets"
                        :key="d.code"
                    >
                        <span>{{ d.label }}</span>
                        <span class="traits__why">
                            <strong>{{ VERDICT_LABEL[d.verdict] }}</strong>
                            {{ d.why[0] ? `(${d.why[0].reason})` : '' }}
                        </span>
                    </li>
                </ul>
            </div>
        </div>
    </div>
</template>

<style scoped>
.traits__hint {
    margin: -14px 0 18px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.traits__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 12px;
    min-height: 32px;
    margin-bottom: 4px;
}
.traits__label {
    margin-bottom: 6px;
    font-family: var(--font-mono);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.traits__rest {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 13px;
    color: var(--ink-dim);
}
.traits__cols {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 36px;
    align-items: start;
}
.traits__cols--more {
    margin-top: 24px;
}
.traits__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}
.origin {
    padding: 5px 12px;
    border: 1px solid var(--rule-strong);
    border-radius: var(--r-pill);
    background: transparent;
    font: inherit;
    font-size: 13px;
    color: var(--ink);
    cursor: pointer;
}
.origin.is-on {
    border-color: var(--ink);
    box-shadow: inset 0 0 0 0.5px var(--ink);
    font-weight: 600;
}
.origin.is-on.is-own {
    background: var(--ink);
    color: var(--bg);
}
.traits__from {
    margin: 6px 0 10px;
    font-size: 12.5px;
    color: var(--ink-muted);
}
.traits__back {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.traits__conflict {
    margin: 0 0 10px;
    padding-left: 12px;
    border-left: 3px solid var(--prep);
    font-size: 13.5px;
    line-height: 1.45;
}
.traits__diets {
    margin: 0;
    padding: 0;
    list-style: none;
}
.traits__diets li {
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr);
    gap: 10px;
    padding: 8px 0;
    border-top: 1px solid var(--rule);
    font-size: 14px;
    line-height: 1.45;
}
.traits__why {
    color: var(--ink-dim);
}
.traits__why strong {
    font-weight: 600;
    color: var(--ink);
}
@media (max-width: 1100px) {
    .traits__cols {
        grid-template-columns: minmax(0, 1fr);
    }
    .traits__cols--more {
        row-gap: 24px;
    }
}
</style>
