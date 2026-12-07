const {
    isAllFolders,
    folderAncestors,
    folderPath,
    folderDepth,
    folderPathLabel,
    folderDescendantIds,
    folderSubtreeHeight,
    topLevelFolders,
    childFolders,
    foldersForView,
    canCreateChild,
    folderSubtreeRecipeCounts,
    filterRecipesByFolder,
    recipesForView,
    validFolderMoveTargets,
    unfileRecipes
} = require('../lib/recipeFolders.ts');

// f1 Dinner > f2 Chicken > f3 Curry ; f4 Dessert ; f5..f9 a five-deep chain
const folders = [
    { _id: 'f1', name: 'Dinner', parentId: null },
    { _id: 'f2', name: 'Chicken', parentId: 'f1' },
    { _id: 'f3', name: 'Curry', parentId: 'f2' },
    { _id: 'f4', name: 'Dessert', parentId: null },
    { _id: 'f5', name: 'L1', parentId: null },
    { _id: 'f6', name: 'L2', parentId: 'f5' },
    { _id: 'f7', name: 'L3', parentId: 'f6' },
    { _id: 'f8', name: 'L4', parentId: 'f7' },
    { _id: 'f9', name: 'L5', parentId: 'f8' }
];

const recipes = [
    { _id: 'r1', folderId: 'f1' },
    { _id: 'r2', folderId: 'f2' },
    { _id: 'r3', folderId: 'f3' },
    { _id: 'r4', folderId: null },
    { _id: 'r5' },
    { _id: 'r6', folderId: 'f4' }
];

describe('isAllFolders', () => {
    it('treats missing / "all" as the everything view', () => {
        expect(isAllFolders(undefined)).toBe(true);
        expect(isAllFolders(null)).toBe(true);
        expect(isAllFolders('')).toBe(true);
        expect(isAllFolders('all')).toBe(true);
    });

    it('treats a real folder id as a selected folder', () => {
        expect(isAllFolders('f1')).toBe(false);
    });
});

describe('folder paths / depth', () => {
    it('resolves ancestors root-first', () => {
        expect(folderAncestors(folders, 'f3').map(f => f._id)).toEqual(['f1', 'f2']);
        expect(folderPath(folders, 'f3').map(f => f._id)).toEqual(['f1', 'f2', 'f3']);
    });

    it('computes 1-based depth and 0 for unknown', () => {
        expect(folderDepth(folders, 'f1')).toBe(1);
        expect(folderDepth(folders, 'f3')).toBe(3);
        expect(folderDepth(folders, 'nope')).toBe(0);
    });

    it('builds slash-separated labels', () => {
        expect(folderPathLabel(folders, 'f3')).toBe('Dinner / Chicken / Curry');
    });
});

describe('descendants / subtree height', () => {
    it('finds all descendants', () => {
        expect(Array.from(folderDescendantIds(folders, 'f1')).sort()).toEqual(['f2', 'f3']);
    });

    it('measures subtree levels including self', () => {
        expect(folderSubtreeHeight(folders, 'f1')).toBe(3);
        expect(folderSubtreeHeight(folders, 'f3')).toBe(1);
        expect(folderSubtreeHeight(folders, 'f5')).toBe(5);
    });
});

describe('view selection', () => {
    it('lists top-level folders or direct children', () => {
        expect(topLevelFolders(folders).map(f => f._id)).toEqual(['f1', 'f4', 'f5']);
        expect(childFolders(folders, 'f1').map(f => f._id)).toEqual(['f2']);
        expect(foldersForView(folders, 'all').map(f => f._id)).toEqual(['f1', 'f4', 'f5']);
        expect(foldersForView(folders, 'f2').map(f => f._id)).toEqual(['f3']);
    });

    it('enforces the 5-level cap for new children', () => {
        expect(canCreateChild(folders, null)).toBe(true);
        expect(canCreateChild(folders, 'f8')).toBe(true);
        expect(canCreateChild(folders, 'f9')).toBe(false);
    });
});

describe('folderSubtreeRecipeCounts', () => {
    it('counts a recipe in its folder and every ancestor', () => {
        const counts = folderSubtreeRecipeCounts(folders, recipes);
        expect(counts.f1).toBe(3);
        expect(counts.f2).toBe(2);
        expect(counts.f3).toBe(1);
        expect(counts.f4).toBe(1);
        expect(counts.f5).toBe(0);
    });
});

describe('filterRecipesByFolder', () => {
    it('returns only unfiled recipes for the all view', () => {
        expect(filterRecipesByFolder(recipes, 'all').map(r => r._id)).toEqual(['r4', 'r5']);
    });

    it('returns directly-filed recipes for a folder', () => {
        expect(filterRecipesByFolder(recipes, 'f1').map(r => r._id)).toEqual(['r1']);
    });
});

describe('recipesForView', () => {
    it('shows only unfiled recipes when nothing is selected and not searching', () => {
        expect(recipesForView(recipes, folders, 'all', false).map(r => r._id)).toEqual(['r4', 'r5']);
    });

    it('searches across every folder when nothing is selected', () => {
        expect(recipesForView(recipes, folders, 'all', true)).toHaveLength(6);
    });

    it('shows only directly-filed recipes when browsing a folder', () => {
        expect(recipesForView(recipes, folders, 'f1', false).map(r => r._id)).toEqual(['r1']);
    });

    it('includes subfolders when searching a folder', () => {
        expect(recipesForView(recipes, folders, 'f1', true).map(r => r._id)).toEqual(['r1', 'r2', 'r3']);
    });
});

describe('validFolderMoveTargets', () => {
    it('allows everything + root when nothing is selected', () => {
        const { allowed, allowRoot } = validFolderMoveTargets(folders, []);
        expect(allowRoot).toBe(true);
        expect(allowed.size).toBe(folders.length);
    });

    it('blocks the folder itself and its descendants', () => {
        const { allowed } = validFolderMoveTargets(folders, ['f2']);
        expect(allowed.has('f2')).toBe(false);
        expect(allowed.has('f3')).toBe(false);
        expect(allowed.has('f1')).toBe(true);
    });

    it('rejects targets that would exceed the depth cap', () => {
        // f6 subtree is four levels; target depth may be at most 1.
        const { allowed, allowRoot } = validFolderMoveTargets(folders, ['f6']);
        expect(allowRoot).toBe(true);
        expect(allowed.has('f1')).toBe(true);
        expect(allowed.has('f2')).toBe(false);
    });

    it('only allows root when the subtree already spans 5 levels', () => {
        const { allowed, allowRoot } = validFolderMoveTargets(folders, ['f5']);
        expect(allowRoot).toBe(true);
        expect(allowed.size).toBe(0);
    });
});

describe('unfileRecipes', () => {
    it('clears folderId for recipes in the folder only', () => {
        const result = unfileRecipes(recipes, 'f1');
        expect(result.find(r => r._id === 'r1').folderId).toBeUndefined();
        expect(result.find(r => r._id === 'r2').folderId).toBe('f2');
        expect(result).toHaveLength(recipes.length);
    });

    it('does not mutate the original array', () => {
        unfileRecipes(recipes, 'f1');
        expect(recipes[0].folderId).toBe('f1');
    });
});
