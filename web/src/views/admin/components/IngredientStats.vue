<script lang="ts" setup>
import { useId } from 'vue';

import { inheritedStat, type IStatInput } from '../ingredientForm';

import NumInput from './NumInput.vue';

import type { IOwnStats, StatCode } from '@/data/dtos/ingredients/StatsDto';
import { FEATURES } from '@/shared/stats/features';

// "Statystyki dania": the ingredient's strengths per 100 g, own or from the tree above it.
defineProps<{
    /** Ancestors, nearest first. */
    above: { name: string; ownStats: IOwnStats }[];
    /** Fat comes from the macros. */
    fatFromMacros: boolean;
    errors: Record<string, string>;
}>();
const own = defineModel<Record<StatCode, IStatInput>>({ required: true });

const UNITS: Record<StatCode, { unit: string; what: string }> = {
    heat: { unit: 'SHU', what: 'świeżej masy' },
    salt: { unit: 'g', what: 'soli' },
    acid: { unit: 'g', what: 'kwasów' },
    smoke: { unit: 'pkt', what: 'boczek wędzony = 10' },
    sweet: { unit: 'g', what: 'cukrów' },
    umami: { unit: 'mg', what: 'glutaminianu' },
    fat: { unit: 'g', what: 'tłuszczu' },
};
const uid = useId();
const show = (v: number | null) => (v == null ? 'nie wiadomo' : String(v).replace('.', ','));
const set = (code: StatCode, next: Partial<IStatInput>) =>
    (own.value = { ...own.value, [code]: { ...own.value[code], ...next } });
const isOwn = (s: IStatInput) => s.unknown || !!s.value.trim();
</script>

<template>
    <div>
        <p class="stats__hint">
            Moc w 100 g składnika. 0 = sprawdzone, nie ma. Puste = z nadrzędnego albo nie wiadomo.
            Składnik liczy się w daniu dopiero, gdy ma wszystkie siedem.
        </p>
        <ul class="stats__list">
            <li
                v-for="f in FEATURES"
                :key="f.code"
                class="stats__row"
            >
                <div class="stats__text">
                    <span class="stats__name">{{ f.name }}</span>
                    <span class="stats__what">{{ UNITS[f.code].what }}</span>
                </div>
                <span
                    v-if="f.code === 'fat' && fatFromMacros"
                    class="stats__from"
                >
                    z wartości odżywczych
                </span>
                <template v-else>
                    <NumInput
                        :id="`${uid}-${f.code}`"
                        class="stats__num"
                        :class="{ 'is-off': own[f.code].unknown }"
                        :label="f.name"
                        :unit="UNITS[f.code].unit"
                        :model-value="own[f.code].value"
                        :ghost="
                            own[f.code].unknown
                                ? null
                                : show(inheritedStat(above, f.code)?.value ?? null)
                        "
                        :invalid="!!errors[`stats.${f.code}`]"
                        :describedby="`${uid}-${f.code}-from`"
                        @update:model-value="set(f.code, { value: $event, unknown: false })"
                    />
                    <label class="stats__unknown">
                        <input
                            type="checkbox"
                            :checked="own[f.code].unknown"
                            @change="set(f.code, { value: '', unknown: !own[f.code].unknown })"
                        />
                        nie wiadomo
                    </label>
                    <span
                        :id="`${uid}-${f.code}-from`"
                        class="stats__from"
                    >
                        <template v-if="isOwn(own[f.code])">
                            własne
                            <template v-if="inheritedStat(above, f.code)">
                                ·
                                <button
                                    type="button"
                                    class="stats__back"
                                    @click="set(f.code, { value: '', unknown: false })"
                                >
                                    cofnij do: {{ show(inheritedStat(above, f.code)!.value) }}
                                </button>
                                ({{ inheritedStat(above, f.code)!.from }})
                            </template>
                        </template>
                        <template v-else-if="inheritedStat(above, f.code)">
                            z: {{ inheritedStat(above, f.code)!.from }}
                        </template>
                        <template v-else>brak danych</template>
                    </span>
                    <p
                        v-if="errors[`stats.${f.code}`]"
                        class="stats__error"
                    >
                        {{ errors[`stats.${f.code}`] }}
                    </p>
                </template>
            </li>
        </ul>
    </div>
</template>

<style scoped>
.stats__hint {
    margin: -14px 0 18px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--ink-dim);
}
.stats__list {
    margin: 0;
    padding: 0;
    list-style: none;
}
.stats__row {
    display: grid;
    grid-template-columns: 170px 170px 120px minmax(0, 1fr);
    align-items: center;
    gap: 4px 14px;
    min-height: 56px;
    padding: 8px 0;
    border-top: 1px solid var(--rule);
}
.stats__name {
    display: block;
    font-size: 14.5px;
    font-weight: 500;
}
.stats__what,
.stats__from {
    font-size: 12.5px;
    line-height: 1.4;
    color: var(--ink-muted);
}
.stats__num.is-off {
    opacity: var(--opacity-muted);
}
.stats__unknown {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    white-space: nowrap;
    cursor: pointer;
}
.stats__unknown input {
    accent-color: var(--accent-fill);
}
.stats__back {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--ink);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.stats__error {
    grid-column: 2 / -1;
    margin: 0;
    font-size: 13px;
    color: var(--danger);
}
@media (max-width: 760px) {
    .stats__row {
        grid-template-columns: minmax(0, 1fr) auto;
    }
    .stats__text,
    .stats__from,
    .stats__error {
        grid-column: 1 / -1;
    }
}
</style>
