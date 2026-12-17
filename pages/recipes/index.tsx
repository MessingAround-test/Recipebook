import Head from 'next/head'
import { useEffect, useState, useRef, Fragment } from 'react'
import type { ChangeEvent } from 'react'
import Router, { useRouter } from 'next/router'
import { Layout } from '../../components/Layout'
import ImageCard, { Recipe } from '../../components/ImageCard'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { useFeatureGuard } from '../../lib/useFeatureGuard'
import { 
    Search, 
    SlidersHorizontal, 
    Plus, 
    Dices, 
    Sparkles,
    ArrowUpDown,
    ChefHat,
    Trash2,
    EyeOff,
    Compass,
    Globe2,
    FolderInput,
    FolderPlus,
    ArrowLeft,
    ChevronRight,
    Camera,
    Loader2
} from 'lucide-react'
import { FilterSheet } from '../../components/recipes/FilterSheet'
import { FolderCard } from '../../components/recipes/FolderCard'
import type { RecipeFolder, FolderPreview } from '../../components/recipes/FolderCard'
import { FolderModal } from '../../components/recipes/FolderModal'
import { FolderPicker } from '../../components/recipes/FolderPicker'
import {
    recipesForView,
    foldersForView,
    folderSubtreeRecipeCounts,
    folderAncestors,
    validFolderMoveTargets
} from '../../lib/recipeFolders'
import pageShell from '../../styles/PageShell.module.css'
import { fileToCompressedBase64 } from '../../lib/recipeImage'

interface UserData {
    _id: string
    username: string
    role: string
    email?: string
}

export default function Recipes() {
    const isAuthed = useFeatureGuard('recipes')
    const router = useRouter()
    const [userData, setUserData] = useState<UserData | null>(null)
    const [recipes, setRecipes] = useState<Recipe[]>([])
    const [searchTerm, setSearchTerm] = useState('')
    const [idFilter, setIdFilter] = useState<string[]>([])
    const [bulkAction, setBulkAction] = useState<'delete' | 'hide' | 'move' | null>(null)
    const [bulkMenuOpen, setBulkMenuOpen] = useState(false)
    const [folders, setFolders] = useState<RecipeFolder[]>([])
    const [activeFolderId, setActiveFolderId] = useState<string>('all')
    const [folderModalOpen, setFolderModalOpen] = useState(false)
    const [selectedIds, setSelectedIds] = useState<string[]>([])
    const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([])
    const [moveTarget, setMoveTarget] = useState<string>('')
    const [moving, setMoving] = useState(false)
    const [folderImageUploading, setFolderImageUploading] = useState(false)
    const folderImageInputRef = useRef<HTMLInputElement | null>(null)
    const [filterTime, setFilterTime] = useState<string[]>([])
    const [filterPrice, setFilterPrice] = useState<string[]>([])
    const [filterGenre, setFilterGenre] = useState<string[]>([])
    const [filterCooked, setFilterCooked] = useState<string>('')
    const [filterMealTypes, setFilterMealTypes] = useState<string[]>([])
    const [showHidden, setShowHidden] = useState(false)
    const [showFilters, setShowFilters] = useState(false)
    const [loading, setLoading] = useState(true)

    async function getUserDetails() {
        const token = localStorage.getItem('Token')
        if (!token) return
        let res = await fetch("/api/UserDetails", {
            headers: { 'edgetoken': token }
        })
        let data = await res.json()
        setUserData(data.res)
    }

    async function getRecipeDetails() {
        setLoading(true)
        const token = localStorage.getItem('Token')
        if (!token) return
        try {
            let res = await fetch("/api/Recipe", {
                headers: { 'edgetoken': token }
            })
            let data = await res.json()
            setRecipes(data.res || [])
        } finally {
            setLoading(false)
        }
    }

    async function getFolderDetails() {
        const token = localStorage.getItem('Token')
        if (!token) return
        try {
            const res = await fetch('/api/RecipeFolders', {
                headers: { 'edgetoken': token }
            })
            const data = await res.json()
            if (data.success) {
                const list: RecipeFolder[] = data.data || []
                setFolders(list)
                // If the selected folder was deleted elsewhere, fall back to All.
                setActiveFolderId(prev => (prev !== 'all' && !list.some(f => f._id === prev)) ? 'all' : prev)
            }
        } catch (e) {
            console.error('Failed to load recipe folders:', e)
        }
    }

    useEffect(() => {
        if (isAuthed) {
            getUserDetails()
            getRecipeDetails()
            getFolderDetails()
        }
    }, [isAuthed])

    // Filter to a specific set of recipes (e.g. the ones linked to a dish) via
    // /recipes?ids=a,b,c, and seed the search box from ?search=.
    useEffect(() => {
        const rawIds = router.query.ids
        const ids = typeof rawIds === 'string' ? rawIds.split(',').filter(Boolean) : []
        setIdFilter(ids)
        const q = typeof router.query.search === 'string' ? router.query.search : ''
        if (q) setSearchTerm(q)
        const folderQ = typeof router.query.folderId === 'string' ? router.query.folderId : ''
        if (folderQ) setActiveFolderId(folderQ)
    }, [router.query.ids, router.query.search, router.query.folderId])

    const redirect = (page: string) => {
        Router.push(page)
    }

    const pickRandomRecipe = () => {
        if (filteredRecipes.length === 0) return;
        const randomIndex = Math.floor(Math.random() * filteredRecipes.length);
        const randomRecipe = filteredRecipes[randomIndex];
        redirect(`/recipes/${randomRecipe._id}`);
    }

    const hasActiveFilters = filterTime.length > 0 || filterPrice.length > 0 || filterGenre.length > 0 || filterCooked !== '' || filterMealTypes.length > 0 || showHidden

    const clearFilters = () => {
        setFilterTime([])
        setFilterPrice([])
        setFilterGenre([])
        setFilterCooked('')
        setFilterMealTypes([])
        setShowHidden(false)
    }

    const filteredRecipes = recipesForView(recipes, folders, activeFolderId, !!searchTerm)
        .filter(recipe => {
            if (idFilter.length > 0 && !idFilter.includes(recipe._id)) return false
            if (recipe.hidden && !showHidden && !searchTerm && idFilter.length === 0 && bulkAction !== 'hide') return false
            if (searchTerm) {
                const term = searchTerm.toLowerCase()
                const matches = ['name', 'genre', 'time', 'priceCategory'].some(key =>
                    String(recipe[key] || '').toLowerCase().includes(term)
                )
                if (!matches) return false
            }
            if (filterTime.length > 0 && !filterTime.includes(recipe.time)) return false
            if (filterPrice.length > 0 && !filterPrice.includes(recipe.priceCategory)) return false
            if (filterGenre.length > 0 && !filterGenre.includes(recipe.genre)) return false
            if (filterCooked === 'cooked' && (recipe.timesCooked || 0) === 0) return false
            if (filterCooked === 'uncooked' && (recipe.timesCooked || 0) > 0) return false
            if (filterMealTypes.length > 0) {
                const recipeMeals = recipe.mealTypes || []
                if (!filterMealTypes.some(meal => recipeMeals.includes(meal))) return false
            }
            return true
        })
        .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.timesCooked || 0) - (a.timesCooked || 0))

    // Recipes are counted into their folder and every ancestor (subtree count).
    const folderCounts = folderSubtreeRecipeCounts(folders, recipes)

    // Up to five recipe previews per folder, used as the stacked record covers.
    const folderPreviews: Record<string, FolderPreview[]> = {}
    recipes.forEach(r => {
        if (!r.folderId) return
        const list = folderPreviews[r.folderId] || (folderPreviews[r.folderId] = [])
        if (list.length >= 5) return
        list.push({
            url: r.image ?? (r.hasImage ? `/api/Recipe/${r._id}/image?q=thumb&v=${r.imageVersion ?? 0}` : undefined),
            name: r.name
        })
    })

    // Cards for the current view: top-level folders, or the open folder's
    // children. While searching, only folders whose name matches are shown.
    const folderSearch = searchTerm.trim().toLowerCase()
    const visibleFolders = foldersForView(folders, activeFolderId)
        .filter(f => !folderSearch || f.name.toLowerCase().includes(folderSearch))
        .slice()
        .sort((a, b) =>
            (folderCounts[String(b._id)] || 0) - (folderCounts[String(a._id)] || 0) || a.name.localeCompare(b.name))

    const activeFolder = folders.find(f => String(f._id) === String(activeFolderId)) || null
    const activeTrail = activeFolder ? folderAncestors(folders, String(activeFolder._id)) : []

    const moveTargets = validFolderMoveTargets(folders, selectedFolderIds)

    // Browsing everything (no search/filters) reports the whole library,
    // including recipes filed inside folders.
    const displayCount = (activeFolderId === 'all' && !searchTerm && !hasActiveFilters)
        ? recipes.length
        : filteredRecipes.length

    const clearSelections = () => {
        setSelectedIds([])
        setSelectedFolderIds([])
    }

    const openFolder = (id: string) => {
        setActiveFolderId(id)
        clearSelections()
    }

    const handleFolderCreated = () => {
        // Pull the server's version so the new folder lands under the right
        // parent (with the correct path) without trusting the POST echo.
        getFolderDetails()
    }

    const handleFolderDelete = async (folder: RecipeFolder) => {
        const parentTarget = folder.parentId ? String(folder.parentId) : 'all'
        const token = localStorage.getItem('Token')
        try {
            const res = await fetch('/api/RecipeFolders/' + folder._id, {
                method: 'DELETE',
                headers: { 'edgetoken': token || '' }
            })
            const data = await res.json()
            if (data.success === false) {
                alert(data.message || 'Could not delete folder')
                return
            }
            // Recipes + child folders were promoted server-side; reload both so
            // paths, counts and parents are accurate.
            if (activeFolderId === folder._id) setActiveFolderId(parentTarget)
            await Promise.all([getFolderDetails(), getRecipeDetails()])
            clearSelections()
        } catch (e: any) {
            alert(e?.message || 'Could not delete folder')
        }
    }

    const handleFolderImageSelected = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file || !activeFolder) return
        setFolderImageUploading(true)
        const token = localStorage.getItem('Token')
        try {
            const base64 = await fileToCompressedBase64(file)
            const res = await fetch('/api/RecipeFolders/' + activeFolder._id, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'edgetoken': token || ''
                },
                body: JSON.stringify({ image: base64 })
            })
            const data = await res.json()
            if (data.success === false) {
                alert(data.message || 'Could not set the folder picture')
                return
            }
            if (data.data) {
                setFolders(prev => prev.map(f => String(f._id) === String(activeFolder._id)
                    ? { ...f, hasImage: data.data.hasImage, imageVersion: data.data.imageVersion }
                    : f))
            }
        } catch (err: any) {
            alert(err?.message || 'Could not set the folder picture')
        } finally {
            setFolderImageUploading(false)
        }
    }

    const toggleSelected = (recipe: Recipe) => {
        setSelectedIds(prev => prev.includes(recipe._id)
            ? prev.filter(id => id !== recipe._id)
            : [...prev, recipe._id]
        )
    }

    const toggleSelectedFolder = (folder: RecipeFolder) => {
        const id = String(folder._id)
        setSelectedFolderIds(prev => prev.includes(id)
            ? prev.filter(x => x !== id)
            : [...prev, id]
        )
    }

    const selectAllShown = () => {
        setSelectedIds(filteredRecipes.map(r => r._id))
        setSelectedFolderIds(visibleFolders.map(f => String(f._id)))
    }

    const enterMoveMode = () => {
        clearSelections()
        setMoveTarget(activeFolderId !== 'all' ? activeFolderId : '')
        setBulkAction('move')
        setBulkMenuOpen(false)
    }

    const moveTargetValid = !moveTarget || moveTargets.allowed.has(moveTarget)

    const moveSelected = async () => {
        if ((selectedIds.length === 0 && selectedFolderIds.length === 0) || moving || !moveTargetValid) return
        setMoving(true)
        const token = localStorage.getItem('Token')
        try {
            const res = await fetch('/api/RecipeFolders/move', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'edgetoken': token || ''
                },
                body: JSON.stringify({ recipeIds: selectedIds, folderIds: selectedFolderIds, folderId: moveTarget || null })
            })
            const data = await res.json()
            if (data.success === false) {
                alert(data.message || 'Could not move')
                return
            }
            // Folder paths may have changed; reload both lists.
            await Promise.all([getFolderDetails(), getRecipeDetails()])
            clearSelections()
            setBulkAction(null)
        } catch (e: any) {
            alert(e?.message || 'Could not move')
        } finally {
            setMoving(false)
        }
    }

    const deleteRecipe = async (id: string) => {
        const token = localStorage.getItem('Token')
        let res = await fetch("/api/Recipe/" + String(id), {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
                'edgetoken': token || ''
            },
        })
        let data = await res.json()
        if (data.success === false || data.success === undefined) {
            alert(data.message || "failed, unexpected error")
        } else {
            setRecipes((prev) => prev.filter(obj => obj._id !== id))
        }
    }

    const toggleHiddenRecipe = async (recipe: Recipe) => {
        const token = localStorage.getItem('Token')
        const newVal = !recipe.hidden
        setRecipes((prev) => prev.map(obj => obj._id === recipe._id ? { ...obj, hidden: newVal } : obj))
        try {
            const res = await fetch("/api/Recipe/" + String(recipe._id), {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'edgetoken': token || ''
                },
                body: JSON.stringify({ hidden: newVal })
            })
            const data = await res.json()
            if (data.success === false) {
                setRecipes((prev) => prev.map(obj => obj._id === recipe._id ? { ...obj, hidden: !newVal } : obj))
            }
        } catch (e) {
            setRecipes((prev) => prev.map(obj => obj._id === recipe._id ? { ...obj, hidden: !newVal } : obj))
        }
    }

    if (!isAuthed) return null

    return (
        <Layout title="Your Recipes" description="View and manage your recipes">
            <div className={`relative min-h-screen pb-24 ${pageShell.shell}`}>
                {/* Modern Header */}
                <header className="flex flex-col gap-2.5 md:mt-2">
                    <div className="flex items-center justify-between">
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-terracotta/15 text-terracotta">
                                <ChefHat size={18} />
                            </span>
                            <div className="min-w-0">
                                <h1 className="font-cursive truncate text-2xl leading-tight text-foreground md:text-3xl">Your Recipes</h1>
                                {recipes.length > 0 && (
                                    <p className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                                        {displayCount} recipe{displayCount === 1 ? '' : 's'}
                                    </p>
                                )}
                            </div>
                        </div>
                            {recipes.length > 0 && (
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setFolderModalOpen(true)}
                                    className="h-9 w-9 rounded-xl text-muted-foreground hover:text-terracotta hover:bg-terracotta/10"
                                    title="New folder"
                                    aria-label="New folder"
                                >
                                    <FolderPlus size={17} />
                                </Button>
                                {userData && (
                                    <div className="relative">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => {
                                                if (bulkAction) {
                                                    setBulkAction(null)
                                                    clearSelections()
                                                } else {
                                                    setBulkMenuOpen(!bulkMenuOpen)
                                                }
                                            }}
                                            className={bulkAction ? "text-terracotta bg-terracotta/10" : "text-muted-foreground"}
                                        >
                                            {bulkAction ? "Done" : "Bulk Actions"}
                                        </Button>
                                        {bulkMenuOpen && !bulkAction && (
                                            <div className="absolute right-0 top-full mt-2 z-50 w-52 bg-card border border-border rounded-2xl shadow-2xl p-2 space-y-1 animate-in fade-in slide-in-from-top-2 duration-200">
                                                <button
                                                    onClick={enterMoveMode}
                                                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold hover:bg-muted/60 text-left"
                                                >
                                                    <FolderInput size={14} className="text-terracotta" /> Move to folder
                                                </button>
                                                <button
                                                    onClick={() => { setBulkAction('hide'); setBulkMenuOpen(false) }}
                                                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold hover:bg-muted/60 text-left"
                                                >
                                                    <EyeOff size={14} className="text-butter" /> Hide / Unhide
                                                </button>
                                                {userData?.role === "admin" && (
                                                    <button
                                                        onClick={() => { setBulkAction('delete'); setBulkMenuOpen(false) }}
                                                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold hover:bg-muted/60 text-left text-berry"
                                                    >
                                                        <Trash2 size={14} /> Delete
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            )}
                        </div>

                        {/* Search Bar Group */}
                        {recipes.length > 0 && (
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1 group">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-terracotta" size={18} />
                                <Input
                                    placeholder="Search recipes..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-10 h-10 bg-foreground/[0.05] border-none rounded-xl focus-visible:ring-2 focus-visible:ring-terracotta/50 text-sm"
                                />
                            </div>
                            <Button
                                size="icon"
                                variant={hasActiveFilters ? "default" : "secondary"}
                                onClick={() => setShowFilters(true)}
                                className={`h-10 w-10 rounded-xl shrink-0 transition-all ${hasActiveFilters ? 'bg-terracotta text-primary-foreground shadow-lg shadow-terracotta/20' : 'bg-foreground/[0.06]'}`}
                            >
                                <SlidersHorizontal size={18} />
                                {hasActiveFilters && (
                                    <span className="absolute -top-1 -right-1 bg-berry text-primary-foreground text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border border-background shadow-lg">
                                        {filterTime.length + filterPrice.length + filterGenre.length + (filterCooked ? 1 : 0) + filterMealTypes.length + (showHidden ? 1 : 0)}
                                    </span>
                                )}
                            </Button>
                            <Button
                                size="icon"
                                variant="secondary"
                                onClick={pickRandomRecipe}
                                disabled={filteredRecipes.length === 0}
                                className="h-10 w-10 rounded-xl shrink-0 bg-foreground/[0.06] hover:bg-terracotta/15 hover:text-terracotta transition-colors"
                                title="Pick for me"
                            >
                                <Dices size={18} />
                            </Button>
                            <Button
                                size="icon"
                                variant="secondary"
                                onClick={() => redirect('/recipes/quiz')}
                                className="h-10 w-10 rounded-xl shrink-0 bg-foreground/[0.06] hover:bg-terracotta/15 hover:text-terracotta transition-colors"
                                title="Recipe quiz"
                            >
                                <Sparkles size={18} />
                            </Button>
                            <Button
                                size="icon"
                                variant="secondary"
                                onClick={() => redirect('/map?recipes=1&from=/recipes')}
                                className="h-10 w-10 rounded-xl shrink-0 bg-foreground/[0.06] hover:bg-terracotta/15 hover:text-terracotta transition-colors"
                                title="View recipes on the world map"
                            >
                                <Compass size={18} />
                            </Button>
                        </div>
                        )}
                </header>

                {/* Folder path breadcrumb — parents highlighted, current bold */}
                {activeFolder && (
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1 text-xs font-semibold">
                        <button
                            type="button"
                            onClick={() => openFolder('all')}
                            className="shrink-0 rounded-lg px-2 py-1 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                        >
                            All
                        </button>
                        {activeTrail.map(segment => (
                            <Fragment key={String(segment._id)}>
                                <ChevronRight size={12} className="shrink-0 text-muted-foreground" />
                                <button
                                    type="button"
                                    onClick={() => openFolder(String(segment._id))}
                                    className="shrink-0 rounded-lg px-2 py-1 text-terracotta transition-colors hover:bg-terracotta/10"
                                >
                                    {segment.name}
                                </button>
                            </Fragment>
                        ))}
                        <ChevronRight size={12} className="shrink-0 text-muted-foreground" />
                        <button
                            type="button"
                            onClick={() => folderImageInputRef.current?.click()}
                            disabled={folderImageUploading}
                            title="Set folder picture"
                            className="group/current flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 font-bold text-foreground transition-colors hover:bg-secondary disabled:opacity-60"
                        >
                            {activeFolder.name}
                            {folderImageUploading
                                ? <Loader2 size={12} className="animate-spin text-muted-foreground" />
                                : <Camera size={12} className="text-muted-foreground transition-colors group-hover/current:text-terracotta" />}
                        </button>
                        <input
                            ref={folderImageInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleFolderImageSelected}
                        />
                    </div>
                )}

                {/* Mass move bar */}
                {bulkAction === 'move' && (
                    <div className="sticky top-2 z-40 flex flex-wrap items-center gap-2 rounded-2xl border border-terracotta/40 bg-card/95 p-2.5 shadow-lg backdrop-blur">
                        <span className="px-1 text-xs font-bold text-foreground">
                            {selectedIds.length} recipe{selectedIds.length === 1 ? '' : 's'}
                            {selectedFolderIds.length > 0 && ` · ${selectedFolderIds.length} folder${selectedFolderIds.length === 1 ? '' : 's'}`}
                        </span>
                        <button
                            type="button"
                            onClick={selectAllShown}
                            className="rounded-lg px-2 py-1 text-[11px] font-bold text-terracotta hover:bg-terracotta/10"
                        >
                            Select all shown
                        </button>
                        <button
                            type="button"
                            onClick={clearSelections}
                            className="rounded-lg px-2 py-1 text-[11px] font-bold text-muted-foreground hover:bg-muted/60"
                        >
                            Clear
                        </button>
                        <div className="ml-auto flex flex-wrap items-center gap-2">
                            <FolderPicker
                                folders={folders}
                                value={moveTarget}
                                onChange={setMoveTarget}
                                rootLabel="No folder / Top level"
                                allowedIds={moveTargets.allowed}
                                allowRoot={moveTargets.allowRoot}
                                className="w-52"
                            />
                            <Button
                                onClick={moveSelected}
                                disabled={(selectedIds.length === 0 && selectedFolderIds.length === 0) || moving || !moveTargetValid}
                                className="h-9 rounded-xl bg-terracotta px-3 text-primary-foreground hover:bg-terracotta/85"
                            >
                                {moving ? 'Moving…' : 'Move'}
                            </Button>
                            <Button
                                variant="ghost"
                                onClick={() => { setBulkAction(null); clearSelections() }}
                                className="h-9 rounded-xl px-2 text-muted-foreground"
                            >
                                Cancel
                            </Button>
                        </div>
                    </div>
                )}

                 {/* Active Filter Chips (Scrollable Row) */}
                {recipes.length > 0 && hasActiveFilters && (
                    <div className="flex items-center gap-2 py-1 overflow-x-auto no-scrollbar">
                         {filterTime.map(t => (
                            <button key={t} onClick={() => setFilterTime(prev => prev.filter(i => i !== t))} className="shrink-0 px-3 py-1.5 rounded-full bg-terracotta/10 text-terracotta text-xs font-bold flex items-center gap-1">
                                {t} <Plus size={12} className="rotate-45" />
                            </button>
                        ))}
                        {filterPrice.map(p => (
                            <button key={p} onClick={() => setFilterPrice(prev => prev.filter(i => i !== p))} className="shrink-0 px-3 py-1.5 rounded-full bg-terracotta/10 text-terracotta text-xs font-bold flex items-center gap-1">
                                {p === 'cheap' ? '$' : p === 'medium' ? '$$' : '$$$'} <Plus size={12} className="rotate-45" />
                            </button>
                        ))}
                        {filterGenre.map(g => (
                            <button key={g} onClick={() => setFilterGenre(prev => prev.filter(i => i !== g))} className="shrink-0 px-3 py-1.5 rounded-full bg-terracotta/10 text-terracotta text-xs font-bold flex items-center gap-1">
                                {g} <Plus size={12} className="rotate-45" />
                            </button>
                        ))}
                         {filterCooked && (
                            <button onClick={() => setFilterCooked('')} className="shrink-0 px-3 py-1.5 rounded-full bg-terracotta/10 text-terracotta text-xs font-bold flex items-center gap-1">
                                {filterCooked === 'cooked' ? '👨‍🍳 Already Cooked' : '📝 Never Cooked'} <Plus size={12} className="rotate-45" />
                            </button>
                        )}
                        {filterMealTypes.map(m => (
                            <button key={m} onClick={() => setFilterMealTypes(prev => prev.filter(i => i !== m))} className="shrink-0 px-3 py-1.5 rounded-full bg-terracotta/10 text-terracotta text-xs font-bold flex items-center gap-1">
                                🍽️ {m} <Plus size={12} className="rotate-45" />
                            </button>
                        ))}
                        {showHidden && (
                            <button onClick={() => setShowHidden(false)} className="shrink-0 px-3 py-1.5 rounded-full bg-butter/10 text-butter text-xs font-bold flex items-center gap-1">
                                👁️ Hidden <Plus size={12} className="rotate-45" />
                            </button>
                        )}
                        <button onClick={clearFilters} className="text-xs text-muted-foreground hover:text-berry whitespace-nowrap px-2">
                            Clear all
                        </button>
                    </div>
                )}

                {/* Dish-linked filter banner */}
                {recipes.length > 0 && idFilter.length > 0 && (
                    <div className="flex items-center gap-2 py-1">
                        <span className="px-3 py-1.5 rounded-full bg-terracotta/10 text-terracotta text-xs font-bold flex items-center gap-2">
                            <ChefHat size={12} /> Showing recipes for this dish
                        </span>
                        <button
                            onClick={() => { setIdFilter([]); Router.push('/recipes') }}
                            className="text-xs text-muted-foreground hover:text-foreground"
                        >
                            Clear
                        </button>
                    </div>
                )}

                {/* Results Info */}
                {recipes.length > 0 && (
                    <div className="flex items-center justify-between py-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                        <span>{displayCount} Recipes</span>
                        <div className="flex items-center gap-1 hover:text-foreground cursor-pointer transition-colors">
                            <ArrowUpDown size={10} />
                            Sort
                        </div>
                    </div>
                )}

                {/* Grid */}
                {loading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2 pt-2">
                        {Array.from({ length: 12 }).map((_, i) => (
                            <div key={i} className="animate-pulse bg-foreground/[0.05] rounded-2xl" style={{ height: '11rem', animationDelay: `${i * 40}ms` }} />
                        ))}
                    </div>
                ) : recipes.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center px-6 mt-4 border border-dashed border-border rounded-3xl bg-muted/40">
                        <div className="w-20 h-20 bg-terracotta/10 rounded-full flex items-center justify-center mb-6 text-4xl">
                            🍳
                        </div>
                        <h2 className="text-xl font-bold mb-2">Your cookbook is empty</h2>
                        <p className="text-sm text-muted-foreground max-w-[340px] mb-6">
                            Explore dish lists to find dishes from around the world. Tap one, then use its recipe creation flow to save your first recipe.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            <Button onClick={() => redirect('/dishLists')} className="rounded-xl bg-terracotta text-primary-foreground hover:bg-terracotta/85">
                                <Globe2 size={16} /> Explore dish lists
                            </Button>
                            <Button onClick={() => redirect('/createRecipe')} variant="outline" className="rounded-xl">
                                <Plus size={16} /> Create one manually
                            </Button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
                            {/* Folders are card-sized and sit in the same grid as recipes.
                                No folder selected (activeFolderId === 'all') shows everything. */}
                            {visibleFolders.map((folder) => (
                                <FolderCard
                                    key={folder._id}
                                    name={folder.name}
                                    count={folderCounts[String(folder._id)] || 0}
                                    previews={folderPreviews[String(folder._id)] || []}
                                    image={folder.hasImage ? `/api/RecipeFolders/${folder._id}/image?q=thumb&v=${folder.imageVersion ?? 0}` : undefined}
                                    active={activeFolderId === folder._id}
                                    deleteMode={bulkAction === 'delete'}
                                    selectable={bulkAction === 'move'}
                                    selected={selectedFolderIds.includes(String(folder._id))}
                                    onSelect={() => openFolder(String(folder._id))}
                                    onDelete={() => handleFolderDelete(folder)}
                                    onToggleSelected={() => toggleSelectedFolder(folder)}
                                />
                            ))}

                            {filteredRecipes.map((recipe, index) => {
                                const extraTags = []
                                if (filterPrice.length > 1 && recipe.priceCategory) {
                                    extraTags.push({ type: 'price' as const, value: recipe.priceCategory })
                                }
                                if (filterGenre.length > 1 && recipe.genre) {
                                    extraTags.push({ type: 'genre' as const, value: recipe.genre })
                                }
                                if (filterMealTypes.length > 1) {
                                    (recipe.mealTypes || []).forEach(m => {
                                        if (filterMealTypes.includes(m)) {
                                            extraTags.push({ type: 'mealType' as const, value: m })
                                        }
                                    })
                                }
                                return (
                                    <div key={recipe._id} className="animate-in fade-in slide-in-from-bottom-4 duration-500" style={{ animationDelay: `${index * 50}ms` }}>
                                        <ImageCard
                                            recipe={recipe}
                                            bulkAction={bulkAction}
                                            allowDelete={bulkAction === 'delete'}
                                            onDelete={deleteRecipe}
                                            onToggleHidden={toggleHiddenRecipe}
                                            onRedirect={redirect}
                                            extraTags={extraTags}
                                            selectable={bulkAction === 'move'}
                                            selected={selectedIds.includes(recipe._id)}
                                            onToggleSelected={toggleSelected}
                                        />
                                    </div>
                                )
                            })}
                        </div>

                        {filteredRecipes.length === 0 && (activeFolderId === 'all' || visibleFolders.length === 0) && (
                            <div className="mt-4 flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-muted/40 px-6 py-12 text-center">
                                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-terracotta/10 text-3xl">
                                    🍳
                                </div>
                                {activeFolderId !== 'all' ? (
                                    <>
                                        <h2 className="mb-2 text-lg font-bold">This folder is empty</h2>
                                        <p className="mb-5 max-w-[280px] text-sm text-muted-foreground">
                                            Add recipes to this folder, or move some in from the main list with Bulk Actions → Move to folder.
                                        </p>
                                        <Button onClick={() => openFolder('all')} variant="outline" className="rounded-xl">
                                            Back to recipes
                                        </Button>
                                    </>
                                ) : !searchTerm && recipes.length > 0 && recipes.every(r => r.folderId) ? (
                                    <>
                                        <h2 className="mb-2 text-lg font-bold">Your recipes are filed away</h2>
                                        <p className="max-w-[300px] text-sm text-muted-foreground">
                                            Recipes inside folders stay tucked away here. Open a folder to see them, or search to find any recipe across all folders.
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <h2 className="mb-2 text-lg font-bold">No recipes found</h2>
                                        <p className="mb-5 max-w-[280px] text-sm text-muted-foreground">
                                            Try adjusting your filters or search terms to find what you're looking for.
                                        </p>
                                        <Button onClick={clearFilters} variant="outline" className="rounded-xl">
                                            Reset Filters
                                        </Button>
                                    </>
                                )}
                            </div>
                        )}
                    </>
                )}

                {/* Back up a folder level (bottom-left) */}
                {activeFolderId !== 'all' && (
                    <Button
                        onClick={() => openFolder(activeFolder?.parentId ? String(activeFolder.parentId) : 'all')}
                        title="Back"
                        aria-label="Back"
                        className="fixed bottom-24 sm:bottom-6 left-6 w-14 h-14 rounded-full border border-border bg-secondary text-foreground shadow-2xl hover:bg-secondary/80 hover:scale-110 active:scale-95 transition-all z-50 p-0"
                    >
                        <ArrowLeft size={24} />
                    </Button>
                )}

                {/* Mobile Floating Action Button */}
                <Button
                    onClick={() => redirect(activeFolderId !== 'all' ? `/createRecipe?folderId=${activeFolderId}` : "/createRecipe")}
                    className="fixed bottom-24 sm:bottom-6 right-6 w-14 h-14 rounded-full shadow-2xl shadow-terracotta/40 bg-terracotta text-primary-foreground hover:scale-110 active:scale-95 transition-all z-50 p-0"
                >
                    <Plus size={28} />
                </Button>
            </div>

            <FolderModal
                isOpen={folderModalOpen}
                onClose={() => setFolderModalOpen(false)}
                onCreated={handleFolderCreated}
                folders={folders}
                defaultParentId={activeFolderId !== 'all' ? activeFolderId : null}
            />

            <FilterSheet
                isOpen={showFilters}
                onClose={() => setShowFilters(false)}
                filterTime={filterTime}
                setFilterTime={setFilterTime}
                filterPrice={filterPrice}
                setFilterPrice={setFilterPrice}
                filterGenre={filterGenre}
                setFilterGenre={setFilterGenre}
                filterCooked={filterCooked}
                setFilterCooked={setFilterCooked}
                filterMealTypes={filterMealTypes}
                setFilterMealTypes={setFilterMealTypes}
                showHidden={showHidden}
                setShowHidden={setShowHidden}
                clearFilters={clearFilters}
                hasActiveFilters={hasActiveFilters}
            />

            <style jsx global>{`
                .no-scrollbar::-webkit-scrollbar {
                    display: none;
                }
                .no-scrollbar {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                }
            `}</style>
        </Layout>
    )
}
