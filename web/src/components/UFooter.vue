<script lang="ts" setup>
import { useAuth0 } from '@auth0/auth0-vue';
import { ref } from 'vue';

import { confirmAction } from '@/composables/useConfirm';
import { useTheme } from '@/composables/useTheme';
import { clearNoteBackups, flushNoteBackups } from '@/data/api/ideas/notesBackup';

const { isAuthenticated, isLoading, loginWithRedirect, logout } = useAuth0();
const leaving = ref(false);
const { dark, toggleTheme } = useTheme();

// Sign-out first sends idea notes that are still waiting in the browser, then clears them; if some can't be sent,
// the owner decides whether to sign out anyway (and lose them) or stay and try again later.
async function signOut() {
    leaving.value = true;
    try {
        const failed = await flushNoteBackups();
        if (failed) {
            const ok = await confirmAction({
                title: 'Notatki nie są zapisane',
                body: 'Części notatek z pomysłów nie udało się zapisać (brak połączenia albo zmieniły się w innym miejscu). Po wylogowaniu znikną z tej przeglądarki.',
                confirmLabel: 'Wyloguj mimo to',
                danger: true,
            });
            if (!ok) return;
        }
        clearNoteBackups();
        await logout({ logoutParams: { returnTo: globalThis.location.origin } });
    } finally {
        leaving.value = false;
    }
}

function onAuth() {
    if (isAuthenticated.value) void signOut();
    else loginWithRedirect();
}
</script>

<template>
    <footer class="footer">
        <div class="footer__inner">
            <span>
                uszatakuchnia
                <span class="footer__dot">.</span>
            </span>
            <button
                type="button"
                class="footer__theme"
                @click="toggleTheme"
            >
                <span
                    class="footer__theme-dot"
                    aria-hidden="true"
                >
                    {{ dark ? '☀' : '☾' }}
                </span>
                {{ dark ? 'Jasny motyw' : 'Ciemny motyw' }}
            </button>
            <button
                type="button"
                class="footer__auth"
                :disabled="isLoading || leaving"
                @click="onAuth"
            >
                {{ isAuthenticated ? 'Wyloguj' : 'Zaloguj' }}
            </button>
        </div>
    </footer>
</template>

<style scoped>
.footer {
    margin-top: 72px;
    border-top: 1px solid var(--rule);
}
.footer__inner {
    max-width: 1280px;
    margin: 0 auto;
    padding: 28px 56px 36px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    font-size: 13px;
    color: var(--ink-muted);
}
.footer__dot {
    color: var(--accent);
}
.footer__auth {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--ink-muted);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
}
.footer__auth:hover {
    color: var(--ink);
}
.footer__auth:disabled {
    cursor: default;
}
/* phone only: on desktop the theme button is in the top bar */
.footer__theme {
    display: none;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    margin-left: auto;
    padding: 0 4px;
    border: none;
    background: none;
    color: var(--ink-dim);
    font-size: 14px;
    cursor: pointer;
}
.footer__theme-dot {
    font-size: 16px;
    line-height: 1;
}

@media (max-width: 900px) {
    .footer {
        margin-top: 48px;
    }
    .footer__inner {
        padding: 16px 20px 24px;
    }
    .footer__theme {
        display: inline-flex;
    }
    .footer__auth {
        min-height: 44px;
    }
}
</style>
