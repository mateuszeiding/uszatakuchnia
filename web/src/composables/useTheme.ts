import { ref } from 'vue';

// Theme: the saved choice, otherwise the system one (prefers-color-scheme). Button state = the visible theme,
// so the first tap always switches to the opposite. Until there's a choice, the button follows the system.
// One state for the whole app: the button is in the top bar on desktop and in the footer on a phone.
const readSaved = () => {
    try {
        const t = localStorage.getItem('theme');
        return t === 'dark' || t === 'light' ? t : null;
    } catch {
        return null;
    }
};
const system = window.matchMedia?.('(prefers-color-scheme: dark)');
const saved = readSaved();
const dark = ref(saved ? saved === 'dark' : !!system?.matches);
if (saved) document.documentElement.setAttribute('data-theme', saved);

system?.addEventListener?.('change', (e) => {
    if (!readSaved()) dark.value = e.matches;
});

function toggleTheme() {
    dark.value = !dark.value;
    const theme = dark.value ? 'dark' : 'light';
    try {
        localStorage.setItem('theme', theme);
    } catch {
        /* private window: the theme works until the end of the visit */
    }
    document.documentElement.setAttribute('data-theme', theme);
}

export const useTheme = () => ({ dark, toggleTheme });
