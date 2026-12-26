import { computed, onBeforeUnmount, onMounted, type Ref, ref } from 'vue';

import type { IMeasure } from '@/shared/utils/miseLayout';

let canvas: CanvasRenderingContext2D | null = null;

/** The fonts of MiseTiles.vue; `big` = cooking mode on a phone. */
const FONTS = {
    normal: { pad: 24, amount: '600 17px', name: '600 15.5px', how: '400 13px' },
    big: { pad: 26, amount: '600 19px', name: '600 17px', how: '400 13px' },
};
const AMOUNT_SPACING = -0.6;

/** Width of the card (0 until mounted) and a ruler for the text of its tiles, remeasured once the fonts load. */
export function useMiseMeasure(root: Ref<HTMLElement | undefined>, big: () => boolean) {
    const width = ref(0);
    const loaded = ref(0);

    const measure = computed<IMeasure>(() => {
        void loaded.value;
        const f = FONTS[big() ? 'big' : 'normal'];
        const css = root.value ? getComputedStyle(root.value) : null;
        const sans = css?.getPropertyValue('--font-sans') || 'sans-serif';
        const mono = css?.getPropertyValue('--font-mono') || 'monospace';
        canvas ??= document.createElement('canvas').getContext('2d');
        const text = (font: string) => (s: string) => {
            if (!canvas) return s.length * 9;
            canvas.font = font;
            return canvas.measureText(s).width;
        };
        const amount = text(`${f.amount} ${mono}`);
        return {
            pad: f.pad,
            amount: (s) => amount(s) + s.length * AMOUNT_SPACING,
            name: text(`${f.name} ${sans}`),
            how: text(`${f.how} ${sans}`),
        };
    });

    let ro: ResizeObserver | null = null;
    onMounted(() => {
        const el = root.value;
        if (!el) return;
        width.value = el.clientWidth;
        ro = new ResizeObserver(() => (width.value = el.clientWidth));
        ro.observe(el);
        void document.fonts?.ready.then(() => loaded.value++);
    });
    onBeforeUnmount(() => ro?.disconnect());

    return { width, measure };
}
