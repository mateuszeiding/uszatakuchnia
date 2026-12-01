/**
 * Runs async tasks one after another in the order they were added (a failed task doesn't stop the next), so
 * answers to overlapping saves of the same thing can't be applied in reverse.
 */
export function serialQueue() {
    let tail: Promise<unknown> = Promise.resolve();
    return <T>(task: () => Promise<T>): Promise<T> => {
        const next = tail.then(task, task);
        tail = next.catch(() => undefined);
        return next;
    };
}
