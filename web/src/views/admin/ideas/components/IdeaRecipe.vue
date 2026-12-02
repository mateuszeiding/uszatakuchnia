<script lang="ts" setup>
import { useQueryClient } from '@tanstack/vue-query';
import { ref } from 'vue';

import { useNarrow } from '@/composables/useNarrow';
import type { IIdea } from '@/data/api/ideas/fetch';
import { fetchRecipesWithClient } from '@/data/api/recipe/fetch';
import type { RecipeBaseDto } from '@/data/dtos/recipe/RecipeDto';
import RecipeLinkPicker from '@/views/recipies/auth/components/RecipeLinkPicker.vue';
import type { ILinkedRef } from '@/views/recipies/auth/recipeForm';

// "Przepis": link an existing recipe (drafts too), or on desktop make a draft from the idea. The recipe form
// is desktop-only, so the phone gets only the link.
defineProps<{ idea: IIdea; busy?: boolean }>();
const emit = defineEmits<{ link: [recipeId: number | null]; draft: [] }>();

const narrow = useNarrow();
const qc = useQueryClient();
const picking = ref(false);
const recipes = ref<RecipeBaseDto[]>([]);
const trigger = ref<HTMLButtonElement>();

async function openPicker() {
    picking.value = true;
    try {
        recipes.value = await fetchRecipesWithClient(qc, 'list', true);
    } catch {
        recipes.value = [];
    }
}
function closePicker() {
    picking.value = false;
    trigger.value?.focus();
}
function choose(r: ILinkedRef) {
    picking.value = false;
    emit('link', r.id);
}
</script>

<template>
    <section
        class="irec"
        aria-labelledby="irec-h"
    >
        <h2
            id="irec-h"
            class="irec__label"
        >
            Przepis
        </h2>
        <div
            v-if="idea.recipe"
            class="irec__linked"
        >
            <a
                :href="`/recipes/${idea.recipe.id}`"
                target="_blank"
                rel="noopener"
                class="irec__chip"
            >
                {{ idea.recipe.name }}
                <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M5 2H2.5A.5.5 0 002 2.5v7a.5.5 0 00.5.5h7a.5.5 0 00.5-.5V7M7 2h3v3M10 2L5.5 6.5"
                        stroke="currentColor"
                        stroke-width="1.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
                <span class="sr-only">(otwiera się w nowej karcie)</span>
            </a>
            <span
                class="irec__status"
                :class="{ 'is-published': idea.recipe.status === 'published' }"
            >
                {{ idea.recipe.status === 'published' ? 'opublikowany' : 'szkic' }}
            </span>
            <button
                type="button"
                class="irec__unlink"
                :disabled="busy"
                @click="emit('link', null)"
            >
                Odłącz
            </button>
        </div>
        <template v-else>
            <div class="irec__actions">
                <button
                    v-if="!narrow"
                    type="button"
                    class="btn btn--secondary irec__btn"
                    :class="{ 'btn--saving': busy }"
                    @click="emit('draft')"
                >
                    Zrób z tego szkic
                </button>
                <button
                    ref="trigger"
                    type="button"
                    class="btn btn--secondary irec__btn"
                    :aria-expanded="picking"
                    @click="picking ? closePicker() : openPicker()"
                >
                    Powiąż z przepisem…
                </button>
            </div>
            <RecipeLinkPicker
                v-if="picking"
                id="idea-link"
                class="irec__picker"
                ingredient-name=""
                label="Powiąż z przepisem"
                hint="↑ ↓ wybór · Enter zatwierdza · Esc zamyka. Szkice też są na liście."
                :recipes="recipes"
                :current-id="null"
                @select="choose"
                @close="closePicker"
            />
            <p class="irec__note">
                {{
                    narrow
                        ? 'Szkic przepisu zrobisz na komputerze — formularz jest desktopowy.'
                        : '„Zrób z tego szkic” tworzy szkic z tym tytułem i otwiera formularz w nowej karcie; pomysł dostaje link do niego.'
                }}
            </p>
        </template>
    </section>
</template>

<style scoped>
.irec {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 14px;
    border-top: 1px solid var(--rule);
}
.irec__label {
    margin: 0;
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.5px;
    text-transform: uppercase;
    color: var(--ink-muted);
}
.irec__linked,
.irec__actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 10px;
}
.irec__chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 6px 10px;
    border-radius: var(--r-pill);
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
}
.irec__chip:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
}
.irec__status {
    padding: 2px 8px;
    border: 1px solid var(--rule);
    border-radius: var(--r-pill);
    font-size: 12px;
    font-weight: 600;
    color: var(--prep);
}
.irec__status.is-published {
    color: var(--success);
}
.irec__unlink {
    min-height: 44px;
    padding: 0 4px;
    background: none;
    border: none;
    color: var(--ink-dim);
    font: inherit;
    font-size: 13px;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.irec__unlink:hover {
    color: var(--ink);
}
.irec__btn {
    min-height: 40px;
    font-size: 14px;
}
.irec .irec__picker {
    position: static;
    width: 100%;
    max-width: 440px;
}
.irec__note {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-muted);
    line-height: 1.5;
}
@media (max-width: 900px) {
    .irec__btn {
        min-height: 44px;
    }
}
</style>
