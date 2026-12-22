<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';

// Recipes with the card's ingredient: five, the rest on request. Same tab: this is ordinary navigation.
const props = defineProps<{ name: string; recipes: { id: number; name: string }[] }>();

const FIRST = 5;
const all = ref(false);
const shown = computed(() => (all.value ? props.recipes : props.recipes.slice(0, FIRST)));

const list = ref<HTMLUListElement>();
// the button disappears, so the focus goes to the first recipe it revealed
async function showAll() {
    all.value = true;
    await nextTick();
    list.value?.querySelectorAll('a')[FIRST]?.focus();
}
</script>

<template>
    <section aria-labelledby="k-recipes">
        <h2
            id="k-recipes"
            class="kc-label"
        >
            Przepisy z {{ name.toLowerCase() }}
            <span class="kr__count">· {{ recipes.length }}</span>
        </h2>
        <ul
            ref="list"
            class="kr"
        >
            <li
                v-for="r in shown"
                :key="r.id"
            >
                <RouterLink
                    :to="`/recipes/${r.id}`"
                    class="kr__row"
                >
                    <span>{{ r.name }}</span>
                    <span
                        class="kr__arrow"
                        aria-hidden="true"
                    >
                        →
                    </span>
                </RouterLink>
            </li>
        </ul>
        <button
            v-if="!all && recipes.length > FIRST"
            type="button"
            class="kr__more"
            @click="showAll"
        >
            Pokaż wszystkie ({{ recipes.length }})
        </button>
    </section>
</template>

<style scoped>
.kr {
    list-style: none;
    margin: 0;
    padding: 0;
}
.kr__count,
.kr__arrow {
    color: var(--ink-muted);
}
.kr__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 44px;
    padding: 6px 0;
    border-bottom: 1px solid var(--rule);
    color: var(--ink);
    font-size: 15px;
    font-weight: 500;
    line-height: 1.35;
    text-decoration: none;
    overflow-wrap: anywhere;
    transition: color var(--dur-fast);
}
.kr__row:hover {
    color: var(--accent);
}
.kr__more {
    min-height: 44px;
    margin-top: 6px;
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
}

@media (max-width: 900px) {
    .kr__row {
        min-height: 52px;
    }
}
</style>
