const {
    isAllFolders,
    filterRecipesByFolder,
    recipesForView,
    unfileRecipes
} = require('../lib/recipeFolders.ts');

const recipes = [
    { _id: '1', name: 'A', folderId: 'f1' },
    { _id: '2', name: 'B', folderId: 'f2' },
    { _id: '3', name: 'C' },
    { _id: '4', name: 'D', folderId: null }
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

describe('filterRecipesByFolder', () => {
    it('returns only unfiled recipes for the all view', () => {
        expect(filterRecipesByFolder(recipes, 'all').map(r => r._id)).toEqual(['3', '4']);
        expect(filterRecipesByFolder(recipes, undefined).map(r => r._id)).toEqual(['3', '4']);
    });

    it('returns only recipes inside the selected folder', () => {
        const result = filterRecipesByFolder(recipes, 'f1');
        expect(result.map(r => r._id)).toEqual(['1']);
    });

    it('leaves unfiled recipes out of a specific folder', () => {
        expect(filterRecipesByFolder(recipes, 'f2').map(r => r._id)).toEqual(['2']);
    });
});

describe('recipesForView', () => {
    it('shows only unfiled recipes when nothing is selected and not searching', () => {
        expect(recipesForView(recipes, 'all', false).map(r => r._id)).toEqual(['3', '4']);
    });

    it('searches across every folder when nothing is selected', () => {
        expect(recipesForView(recipes, 'all', true)).toHaveLength(4);
    });

    it('stays scoped to the open folder even while searching', () => {
        expect(recipesForView(recipes, 'f1', true).map(r => r._id)).toEqual(['1']);
    });
});

describe('unfileRecipes', () => {
    it('clears folderId for recipes in the deleted folder only', () => {
        const result = unfileRecipes(recipes, 'f1');
        expect(result.find(r => r._id === '1').folderId).toBeUndefined();
        expect(result.find(r => r._id === '2').folderId).toBe('f2');
        // recipes are never removed
        expect(result).toHaveLength(recipes.length);
    });

    it('does not mutate the original array', () => {
        unfileRecipes(recipes, 'f1');
        expect(recipes[0].folderId).toBe('f1');
    });
});
