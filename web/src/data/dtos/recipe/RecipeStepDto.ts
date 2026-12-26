export class RecipeStepDto {
    stepNo: number = 0;
    section: string | null = null;
    text: string = '';
    /** Step to do ahead (marinade, soaking). */
    prep: boolean = false;
    prepLead: string | null = null;
    /** The cook may skip it: progress and "needs prep" count only the other steps. */
    optional: boolean = false;
    /** Minutes; null = not given, 0 = a moment ("chwila"). timeMax only for a range. */
    timeMin: number | null = null;
    timeMax: number | null = null;
    hints: string[] = [];

    constructor(obj: Partial<RecipeStepDto>) {
        Object.assign(this, obj);
        this.timeMin = obj.timeMin ?? null;
        this.timeMax = obj.timeMax ?? null;
        this.hints = obj.hints ?? [];
    }
}
