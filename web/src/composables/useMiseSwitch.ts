import { ref } from 'vue';

// The "Mise en place" switch: an alternative way to read a recipe, so off by default. One choice for all recipes on this
// device (localStorage `uk:mise-plan`, '1' = the reader turned it on).
// Changes from another browser tab apply too.
const KEY = 'uk:mise-plan';

function load(): boolean {
    try {
        return localStorage.getItem(KEY) === '1';
    } catch {
        return false;
    }
}

const on = ref(load());

if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
        if (e.key === KEY) on.value = load();
    });
}

function setMise(value: boolean) {
    on.value = value;
    try {
        localStorage.setItem(KEY, value ? '1' : '0');
    } catch {
        /* private mode / no storage: works until the session ends */
    }
}

export const useMiseSwitch = () => ({ miseOn: on, setMise });
