/**
 * Pure helpers for the recipe folder layer. Folders are purely a client-side
 * organizing tag (`folderId`) on top of recipes — these never affect recipe
 * identity, IDs or routes.
 */

export type ActiveFolder = string | null | undefined

/** The "All Recipes" view is the absence of a folder selection. */
export const isAllFolders = (active: ActiveFolder): boolean =>
    !active || active === 'all'

/**
 * Restricts recipes to the active folder. The "all" selection returns only
 * unfiled recipes — things filed in a folder stay tucked away until you open
 * that folder (see `recipesForView` for the search exception).
 */
export function filterRecipesByFolder<T extends { folderId?: string | null }>(
    recipes: T[],
    active: ActiveFolder
): T[] {
    if (isAllFolders(active)) return recipes.filter(r => r.folderId == null)
    return recipes.filter(r => r.folderId != null && String(r.folderId) === String(active))
}

/**
 * The base recipe set for the current view.
 *  - A folder is open: only that folder's recipes.
 *  - No folder open, searching: every recipe, across all folders.
 *  - No folder open, not searching: only unfiled recipes.
 */
export function recipesForView<T extends { folderId?: string | null }>(
    recipes: T[],
    active: ActiveFolder,
    searching: boolean
): T[] {
    if (isAllFolders(active) && searching) return recipes
    return filterRecipesByFolder(recipes, active)
}

/**
 * Drops folder membership for every recipe in the given folder. Used when a
 * folder is deleted so its recipes fall back to "unfiled" (still visible under
 * All Recipes) rather than being deleted.
 */
export function unfileRecipes<T extends { folderId?: string | null }>(
    recipes: T[],
    folderId: string
): T[] {
    return recipes.map(r =>
        r.folderId != null && String(r.folderId) === String(folderId)
            ? ({ ...r, folderId: undefined } as T)
            : r
    )
}
