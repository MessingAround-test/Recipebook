import { Check, Folder as FolderIcon, Trash2 } from 'lucide-react'
import { getColorForName } from '../../lib/colors'

export interface RecipeFolder {
    _id: string
    name: string
    parentId?: string | null
    hasImage?: boolean
    imageVersion?: number
}

export interface FolderPreview {
    url?: string
    name: string
}

interface FolderCardProps {
    name: string
    count: number
    previews: FolderPreview[]
    /** Custom folder cover image, shown instead of the recipe stack. */
    image?: string
    active?: boolean
    /** Bulk-delete mode: show a delete control on the folder. */
    deleteMode?: boolean
    /** Move mode: clicking toggles selection instead of opening. */
    selectable?: boolean
    selected?: boolean
    onSelect: () => void
    onDelete?: () => void
    onToggleSelected?: () => void
}

// Records stacked facing the viewer: the front one shows most of itself, the
// ones behind only peek out as higher tabs.
function RecipeStack({ previews }: { previews: FolderPreview[] }) {
    const items = previews.slice(0, 5)
    if (items.length === 0) return null

    // The illustration area is the 11rem card minus the ~4rem info strip.
    const AREA = 112
    const STEP = 8
    const TOP_PAD = 6
    const frontTop = TOP_PAD + (items.length - 1) * STEP
    const height = AREA - frontTop

    return (
        <div className="absolute inset-x-0 top-0 bottom-16 overflow-hidden" aria-hidden>
            {items.map((item, i) => (
                <div
                    key={i}
                    className="absolute inset-x-3 overflow-hidden rounded-md border border-white/15 bg-secondary shadow-[0_-2px_6px_rgba(0,0,0,0.45)]"
                    style={{ top: `${frontTop - i * STEP}px`, height: `${height}px`, zIndex: 20 - i }}
                >
                    {item.url ? (
                        <img src={item.url} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center px-1" style={{ backgroundColor: getColorForName(item.name) }}>
                            <span className="line-clamp-2 text-center text-[9px] font-semibold leading-tight text-white/85">{item.name}</span>
                        </div>
                    )}
                    {/* tab highlight so the peeking edges read as record tops */}
                    <span className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-b from-white/40 to-transparent" />
                </div>
            ))}
        </div>
    )
}

// Same footprint as a recipe ImageCard, but drawn as a stack of its recipes.
export function FolderCard({ name, count, previews, image, active, deleteMode, selectable, selected, onSelect, onDelete, onToggleSelected }: FolderCardProps) {
    return (
        <div
            role="button"
            tabIndex={0}
            onClick={() => {
                if (selectable && onToggleSelected) {
                    onToggleSelected()
                    return
                }
                onSelect()
            }}
            onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                if (selectable && onToggleSelected) onToggleSelected()
                else onSelect()
            }}
            title={active ? 'Tap again to show all recipes' : name}
            className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl bg-secondary/30 backdrop-blur-md transition-all duration-300 hover:bg-secondary/40 hover:shadow-2xl hover:shadow-accent/5 ${active ? 'ring-2 ring-terracotta ring-offset-2 ring-offset-background' : ''} ${selected ? 'ring-2 ring-terracotta ring-offset-2 ring-offset-background' : ''}`}
            style={{ height: '11rem' }}
        >
            {/* Warm folder wash */}
            <div className="absolute inset-0 bg-gradient-to-br from-butter/20 via-secondary/25 to-black/25" />

            {image ? (
                <img src={image} alt={name} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
                <RecipeStack previews={previews} />
            )}

            {/* Selection mode shade + check */}
            {selectable && (
                <>
                    <div className={`pointer-events-none absolute inset-0 z-30 transition-colors ${selected ? 'bg-terracotta/20' : 'bg-black/0 group-hover:bg-black/10'}`} />
                    <div className={`absolute left-2 top-2 z-30 flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-lg transition-colors ${selected ? 'border-terracotta bg-terracotta text-primary-foreground' : 'border-white/80 bg-black/40 text-transparent'}`}>
                        <Check size={13} strokeWidth={3} />
                    </div>
                </>
            )}

            {/* Delete — only offered through Bulk → Delete */}
            {deleteMode && onDelete && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation()
                        if (confirm(`Delete the “${name}” folder?\n\nIts recipes and subfolders move to its parent (or the top level).`)) onDelete()
                    }}
                    className="absolute right-2 top-2 z-30 flex h-8 w-8 items-center justify-center rounded-full bg-berry text-primary-foreground shadow-lg transition-colors hover:bg-berry/85"
                    title="Delete folder"
                    aria-label={`Delete ${name} folder`}
                >
                    <Trash2 size={14} />
                </button>
            )}

            {/* Bottom info strip, matching ImageCard */}
            <div className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/95 via-black/85 to-black/70 backdrop-blur-md">
                <div className="flex flex-col gap-1 p-3">
                    <h3 className="line-clamp-2 text-sm font-bold leading-tight tracking-tight text-white">
                        {name}
                    </h3>
                    <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-white/70">
                        <FolderIcon size={10} />
                        {count} recipe{count === 1 ? '' : 's'}
                    </span>
                </div>
            </div>
        </div>
    )
}
