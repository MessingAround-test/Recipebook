/**
 * Pure helpers for the recipe folder layer. Folders are purely a client-side
 * organizing tag (`folderId`) on top of recipes — these never affect recipe
 * identity, IDs or routes. Folders themselves can nest up to FOLDER_MAX_DEPTH
 * levels (a top-level folder counts as level 1).
 */

export type ActiveFolder = string | null | undefined

export interface FolderLike {
    _id: string
    name: string
    parentId?: string | null
    hasImage?: boolean
    imageVersion?: number
}

export interface FolderRecipeLike {
    folderId?: string | null
}

export const FOLDER_MAX_DEPTH = 5

/** The "All Recipes" view is the absence of a folder selection. */
export const isAllFolders = (active: ActiveFolder): boolean =>
    !active || active === 'all'

function folderMap(folders: FolderLike[]): Map<string, FolderLike> {
    const map = new Map<string, FolderLike>()
    for (const f of folders || []) map.set(String(f._id), f)
    return map
}

function childrenMap(folders: FolderLike[]): Map<string, FolderLike[]> {
    const map = new Map<string, FolderLike[]>()
    for (const f of folders || []) {
        const key = f.parentId != null ? String(f.parentId) : ''
        const list = map.get(key) || []
        list.push(f)
        map.set(key, list)
    }
    return map
}

/** Root → parent chain (excludes the folder itself). */
export function folderAncestors(folders: FolderLike[], id: string): FolderLike[] {
    const map = folderMap(folders)
    const out: FolderLike[] = []
    let current = map.get(String(id))
    const seen = new Set<string>()
    while (current && current.parentId != null) {
        const key = String(current.parentId)
        if (seen.has(key)) break
        seen.add(key)
        const parent = map.get(key)
        if (!parent) break
        out.unshift(parent)
        current = parent
    }
    return out
}

/** Root → self chain. */
export function folderPath(folders: FolderLike[], id: string): FolderLike[] {
    const self = folderMap(folders).get(String(id))
    if (!self) return []
    return [...folderAncestors(folders, id), self]
}

/** 1-based depth; 0 when the folder is unknown. */
export function folderDepth(folders: FolderLike[], id: string): number {
    return folderPath(folders, id).length
}

export function folderPathLabel(folders: FolderLike[], id: string, sep = ' / '): string {
    return folderPath(folders, id).map(f => f.name).join(sep)
}

/** Every descendant id (excludes the folder itself). */
export function folderDescendantIds(folders: FolderLike[], id: string): Set<string> {
    const byParent = childrenMap(folders)
    const result = new Set<string>()
    const stack = [String(id)]
    while (stack.length) {
        const current = stack.pop() as string
        for (const child of byParent.get(current) || []) {
            const childId = String(child._id)
            if (result.has(childId)) continue
            result.add(childId)
            stack.push(childId)
        }
    }
    return result
}

/** Number of levels in the subtree including the folder itself (0 if unknown). */
export function folderSubtreeHeight(folders: FolderLike[], id: string): number {
    const byParent = childrenMap(folders)
    const root = String(id)
    if (!folderMap(folders).has(root)) return 0
    let height = 0
    let level = [root]
    while (level.length) {
        height++
        const next: string[] = []
        for (const nodeId of level) {
            for (const child of byParent.get(nodeId) || []) next.push(String(child._id))
        }
        level = next
    }
    return height
}

export function topLevelFolders(folders: FolderLike[]): FolderLike[] {
    return (folders || []).filter(f => f.parentId == null)
}

export function childFolders(folders: FolderLike[], parentId: string): FolderLike[] {
    return (folders || []).filter(f => f.parentId != null && String(f.parentId) === String(parentId))
}

/** Cards to show for the current view: top-level, or the open folder's children. */
export function foldersForView(folders: FolderLike[], active: ActiveFolder): FolderLike[] {
    if (isAllFolders(active)) return topLevelFolders(folders)
    return childFolders(folders, String(active))
}

/** Whether a new child folder can be created under `parentId`. */
export function canCreateChild(folders: FolderLike[], parentId: string | null | undefined, max = FOLDER_MAX_DEPTH): boolean {
    const parentDepth = parentId ? folderDepth(folders, parentId) : 0
    if (parentId && parentDepth === 0) return false
    return parentDepth + 1 <= max
}

/**
 * Recipe counts per folder, including recipes in every descendant folder. Each
 * recipe is counted once for its own folder and once for each ancestor.
 */
export function folderSubtreeRecipeCounts(
    folders: FolderLike[],
    recipes: FolderRecipeLike[]
): Record<string, number> {
    const map = folderMap(folders)
    const counts: Record<string, number> = {}
    for (const folder of folders || []) counts[String(folder._id)] = 0
    for (const recipe of recipes || []) {
        if (recipe.folderId == null) continue
        let current: string | null = String(recipe.folderId)
        const seen = new Set<string>()
        while (current && !seen.has(current)) {
            seen.add(current)
            if (!map.has(current)) break
            counts[current] = (counts[current] || 0) + 1
            const parent = map.get(current)?.parentId
            current = parent != null ? String(parent) : null
        }
    }
    return counts
}

/**
 * Restricts recipes to the active folder (directly filed only).
 */
export function filterRecipesByFolder<T extends FolderRecipeLike>(
    recipes: T[],
    active: ActiveFolder
): T[] {
    if (isAllFolders(active)) return recipes.filter(r => r.folderId == null)
    return recipes.filter(r => r.folderId != null && String(r.folderId) === String(active))
}

/**
 * The base recipe set for the current view.
 *  - No folder open, searching: every recipe, across all folders.
 *  - No folder open, not searching: only unfiled recipes.
 *  - Folder open, not searching: recipes filed directly in that folder.
 *  - Folder open, searching: that folder and all of its subfolders.
 */
export function recipesForView<T extends FolderRecipeLike>(
    recipes: T[],
    folders: FolderLike[],
    active: ActiveFolder,
    searching: boolean
): T[] {
    if (isAllFolders(active)) {
        return searching ? recipes : recipes.filter(r => r.folderId == null)
    }
    const ids = new Set<string>([String(active)])
    if (searching) {
        folderDescendantIds(folders, String(active)).forEach(id => ids.add(id))
    }
    return recipes.filter(r => r.folderId != null && ids.has(String(r.folderId)))
}

/**
 * Valid destinations for moving folders. A folder cannot move into itself or
 * any of its descendants, and the tallest moved subtree must still fit within
 * the depth cap.
 */
export function validFolderMoveTargets(
    folders: FolderLike[],
    selectedFolderIds: string[],
    max = FOLDER_MAX_DEPTH
): { allowed: Set<string>; allowRoot: boolean } {
    const selected = (selectedFolderIds || []).map(String)
    if (selected.length === 0) {
        return { allowed: new Set((folders || []).map(f => String(f._id))), allowRoot: true }
    }

    const blocked = new Set<string>()
    let maxHeight = 0
    for (const id of selected) {
        blocked.add(id)
        folderDescendantIds(folders, id).forEach(descendantId => blocked.add(descendantId))
        maxHeight = Math.max(maxHeight, folderSubtreeHeight(folders, id))
    }

    const allowed = new Set<string>()
    for (const folder of folders || []) {
        const id = String(folder._id)
        if (blocked.has(id)) continue
        const targetDepth = folderDepth(folders, id)
        if (targetDepth + maxHeight <= max) allowed.add(id)
    }
    return { allowed, allowRoot: maxHeight <= max }
}

/**
 * Drops folder membership for every recipe in the given folder. Used when a
 * folder is deleted so its recipes fall back to the parent (or unfiled) rather
 * than being deleted.
 */
export function unfileRecipes<T extends FolderRecipeLike>(
    recipes: T[],
    folderId: string
): T[] {
    return recipes.map(r =>
        r.folderId != null && String(r.folderId) === String(folderId)
            ? ({ ...r, folderId: undefined } as T)
            : r
    )
}
