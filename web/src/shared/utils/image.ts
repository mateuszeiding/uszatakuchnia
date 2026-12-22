/** Largest side a "w × h" picture gets scaled down to; never up. */
export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
    const k = Math.min(1, max / Math.max(w, h));
    return { w: Math.round(w * k), h: Math.round(h * k) };
}

const toBlob = (c: HTMLCanvasElement, type: string) =>
    new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, 0.86));

/** A photo ready to send: scaled down, proportions and transparency kept, metadata (e.g. location) dropped. */
export async function preparePhoto(file: File, max = 1600): Promise<Blob> {
    const src = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = src;
        await img.decode();
        const { w, h } = fitWithin(img.naturalWidth, img.naturalHeight, max);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d')!.drawImage(img, 0, 0, w, h);
        const webp = await toBlob(c, 'image/webp');
        // a browser that can't write WebP gives PNG, far too heavy for a photo
        const out =
            webp?.type === 'image/webp' || file.type !== 'image/jpeg'
                ? webp
                : await toBlob(c, 'image/jpeg');
        if (!out) throw new Error('cannot encode the photo');
        return out;
    } finally {
        URL.revokeObjectURL(src);
    }
}
