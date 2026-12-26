import { ref } from 'vue';

// The "Mise en place" switch: on by default, one choice for all recipes on this device (localStorage `uk:mise-plan`,
// '0' = the reader turned it off).
// The older `uk:mise` is ignored: turning off the earlier list of sentences says nothing about the plan.
// Changes from another browser tab apply too.
const KEY = 'uk:mise-plan';

function load(): boolean {
    try {
        return localStorage.getItem(KEY) !== '0';
    } catch {
        return true;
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
