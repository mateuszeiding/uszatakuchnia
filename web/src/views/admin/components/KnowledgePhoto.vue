<script lang="ts" setup>
import { computed, ref } from 'vue';

import { LIMITS } from '../knowledgeForm';

import UFieldError from '@/components/form/UFieldError.vue';
import { API } from '@/data/api/API';
import { uploadPhoto } from '@/data/api/photos/fetch';
import { preparePhoto } from '@/shared/utils/image';

// The card's photo: sent uncropped (the proportions matter here), previewed on both themes because a PNG or WebP
// can be transparent.
defineProps<{ errors: Record<string, string> }>();
const photo = defineModel<string | null>({ required: true });
const alt = defineModel<string>('alt', { required: true });

const MAX_MB = 10;
const TYPES = /^image\/(jpeg|png|webp)$/;
const fileInput = ref<HTMLInputElement>();
const error = ref('');
const progress = ref<number | null>(null);
const src = computed(() => API.resolveUrl(photo.value) ?? undefined);

async function pick(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    error.value = '';
    if (!TYPES.test(f.type)) {
        error.value = 'Obsługiwane formaty: JPG, PNG, WEBP.';
        return;
    }
    if (f.size > MAX_MB * 1024 * 1024) {
        error.value = `Plik ma ${(f.size / 1048576).toFixed(1).replace('.', ',')} MB. Limit to ${MAX_MB} MB.`;
        return;
    }
    progress.value = 0;
    try {
        photo.value = (await uploadPhoto(await preparePhoto(f), (p) => (progress.value = p))).url;
    } catch {
        error.value = 'Nie udało się wysłać zdjęcia. Spróbuj ponownie.';
    } finally {
        progress.value = null;
    }
}
</script>

<template>
    <div class="kp">
        <div
            v-if="photo"
            class="kp__grid"
        >
            <figure class="kp__box kp__box--light">
                <img
                    class="kp__img"
                    :src="src"
                    :alt="alt"
                />
                <figcaption class="kp__cap">jasny</figcaption>
            </figure>
            <figure class="kp__box kp__box--dark">
                <img
                    class="kp__img"
                    :src="src"
                    alt=""
                />
                <figcaption class="kp__cap">ciemny</figcaption>
            </figure>
            <div class="field kp__side">
                <label
                    for="kn-alt"
                    class="field-label"
                >
                    Tekst alternatywny
                    <span
                        class="req"
                        aria-hidden="true"
                    >
                        *
                    </span>
                </label>
                <input
                    id="kn-alt"
                    v-model="alt"
                    class="input"
                    :class="{ 'is-invalid': errors.alt }"
                    :maxlength="LIMITS.alt"
                    aria-describedby="kn-alt-hint"
                />
                <UFieldError v-if="errors.alt">{{ errors.alt }}</UFieldError>
                <span
                    id="kn-alt-hint"
                    class="field-hint"
                >
                    Co widać na zdjęciu — dla kogoś, kto go nie zobaczy.
                </span>
                <span class="kp__actions">
                    <button
                        type="button"
                        class="kp__link"
                        :disabled="progress != null"
                        @click="fileInput?.click()"
                    >
                        Zmień
                    </button>
                    <button
                        type="button"
                        class="kp__link"
                        :disabled="progress != null"
                        @click="photo = null"
                    >
                        Usuń
                    </button>
                </span>
            </div>
        </div>
        <button
            v-else
            type="button"
            class="kp__empty"
            :disabled="progress != null"
            @click="fileInput?.click()"
        >
            <span class="kp__cta">Dodaj zdjęcie</span>
            <span class="kp__formats">JPG · PNG · WEBP · do {{ MAX_MB }} MB</span>
        </button>
        <p
            v-if="progress != null"
            class="kp__progress"
            role="status"
        >
            Wysyłanie… {{ progress }}%
        </p>
        <UFieldError v-if="error || errors.image">{{ error || errors.image }}</UFieldError>
        <input
            ref="fileInput"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="sr-only"
            aria-label="Wybierz zdjęcie"
            tabindex="-1"
            @change="pick"
        />
    </div>
</template>

<style scoped>
.kp {
    display: flex;
    flex-direction: column;
    gap: 8px;
}
.kp__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 200px)) minmax(0, 1fr);
    gap: 14px;
    align-items: start;
}
.kp__box {
    margin: 0;
    padding: 10px;
    border: 1px solid var(--rule);
    border-radius: var(--r-lg);
}
/* both themes at once, whichever is on: the page background of each (--bg in _tokens.scss) */
.kp__box--light {
    background: #f8f8ff;
    color: #62626e;
}
.kp__box--dark {
    background: #0a0a0f;
    color: #a0a0b2;
}
.kp__img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--r-sm);
}
.kp__cap {
    margin-top: 6px;
    font-size: 12px;
}
.kp__actions {
    display: flex;
    gap: 14px;
    margin-top: 4px;
}
.kp__link {
    padding: 4px 0;
    border: none;
    background: none;
    color: var(--ink-dim);
    font-size: 13px;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.kp__empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 24px;
    border: 1px dashed var(--rule-strong);
    border-radius: var(--r-lg);
    background: var(--bg);
    cursor: pointer;
}
.kp__empty:hover {
    border-color: var(--accent);
}
.kp__cta {
    font-size: 14px;
    font-weight: 600;
    color: var(--accent);
}
.kp__formats,
.kp__progress {
    font-size: 12px;
    color: var(--ink-muted);
}

@media (max-width: 900px) {
    .kp__grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .kp__side {
        grid-column: 1 / -1;
    }
}
</style>
