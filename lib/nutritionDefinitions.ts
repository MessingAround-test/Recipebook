/**
 * Shared client-side cache + loader for per-100g ingredient definitions
 * (including `category`) used by the nutrient breakdown and weekly views.
 *
 * Definitions come from /api/Nutrition which returns the stored
 * IngredientConversion (nutrients + category) scaled to 100g.
 */

const globalDefinitionCache: Record<string, any> = {};
const attemptedNames = new Set<string>();

export function getCachedDefinition(name: string): any | undefined {
    return name ? globalDefinitionCache[name] : undefined;
}

export function hasAttemptedDefinition(name: string): boolean {
    return attemptedNames.has(name);
}

export async function loadDefinition(name: string): Promise<void> {
    if (!name || globalDefinitionCache[name] || attemptedNames.has(name)) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('Token') : null;
    if (!token) return;

    attemptedNames.add(name);
    try {
        const res = await fetch(
            `/api/Nutrition?search_term=${encodeURIComponent(name)}&quantity=100&qType=gram`,
            { headers: { edgetoken: token } }
        ).catch(() => null);

        const json = res ? await res.json().catch(() => null) : null;
        const data = json?.data?.[0] ?? {};
        if (data.name) {
            globalDefinitionCache[name] = data;
        }
    } catch {
        /* ignore — ingredient simply won't contribute data */
    }
}

/**
 * Loads any missing definitions for the given names (in parallel) and
 * returns a map of the currently cached definitions for those names.
 */
export async function loadDefinitions(names: string[]): Promise<Record<string, any>> {
    const unique = Array.from(new Set(names.filter(Boolean)));
    const missing = unique.filter(n => !globalDefinitionCache[n] && !attemptedNames.has(n));

    if (missing.length > 0) {
        await Promise.all(missing.map(n => loadDefinition(n)));
    }

    const merged: Record<string, any> = {};
    unique.forEach(n => {
        if (globalDefinitionCache[n]) merged[n] = globalDefinitionCache[n];
    });
    return merged;
}
