import React from 'react'
import { useRouter } from 'next/router'
import { Button } from './ui/button'
import { Flame, DollarSign, Clock, Utensils, Trash2, Eye, EyeOff, Check } from 'lucide-react'
import StarRating from './StarRating'
import { getColorForName } from '../lib/colors'

export interface Recipe {
    _id: string
    name: string
    image?: string
    hasImage?: boolean
    imageVersion?: number
    cost?: number
    time?: 'short' | 'medium' | 'long'
    genre?: string
    priceCategory?: 'cheap' | 'medium' | 'expensive'
    mealTypes?: string[]
    approxCost?: number
    timesCooked?: number
    rating?: number
    hidden?: boolean
    folderId?: string
    counts?: { total: number; bought: number; unbought: number }
    instructions?: Array<{ time?: number }>
    prepWork?: Array<{ timeEstimate?: number; optional?: boolean }>
}

interface ImageCardProps {
    recipe: Recipe
    allowDelete?: boolean
    onDelete?: (id: string) => void
    onRedirect?: (path: string) => void
    cardHeight?: string
    bulkAction?: 'delete' | 'hide' | 'move' | null
    onToggleHidden?: (recipe: Recipe) => void
    extraTags?: Array<{ type: 'price' | 'genre' | 'mealType', value: string }>
    /** Compact cards show the name in the bottom strip only; the big
        cursive watermark would just double it up on short cards. */
    hidePlaceholderName?: boolean
    /** Folder move mode: clicking the card toggles selection instead of navigating. */
    selectable?: boolean
    selected?: boolean
    onToggleSelected?: (recipe: Recipe) => void
}

const timeConfig: Record<'short' | 'medium' | 'long', { label: string; icon: React.ReactNode; color: string }> = {
    short: { label: 'Quick', icon: <Flame size={10} />, color: 'text-orange-400 bg-orange-400/10' },
    medium: { label: 'Medium', icon: <Clock size={10} />, color: 'text-emerald-400 bg-emerald-400/10' },
    long: { label: 'Slow Cook', icon: <Utensils size={10} />, color: 'text-blue-400 bg-blue-400/10' }
}

const priceConfig: Record<'cheap' | 'medium' | 'expensive', { label: string; color: string }> = {
    cheap: { label: '$', color: 'text-emerald-400 bg-emerald-400/10' },
    medium: { label: '$$', color: 'text-amber-400 bg-amber-400/10' },
    expensive: { label: '$$$', color: 'text-rose-400 bg-rose-400/10' }
}

export default function ImageCard({ recipe, allowDelete, onDelete, onRedirect, cardHeight = '11rem', bulkAction, onToggleHidden, extraTags = [], hidePlaceholderName, selectable, selected, onToggleSelected }: ImageCardProps) {
    const router = useRouter()
    const currentPath = router.pathname

    const extraTagLabels = extraTags.map(t => {
        if (t.type === 'price' && recipe.priceCategory && priceConfig[recipe.priceCategory]) {
            return { key: `${t.type}-${t.value}`, label: priceConfig[recipe.priceCategory].label, color: priceConfig[recipe.priceCategory].color }
        }
        const color = t.type === 'genre' ? 'text-emerald-400 bg-emerald-400/10'
            : t.type === 'mealType' ? 'text-violet-400 bg-violet-400/10'
            : 'text-white bg-white/10'
        return { key: `${t.type}-${t.value}`, label: t.value, color }
    })

    const handleRedirect = (path: string) => {
        if (onRedirect) onRedirect(path)
        else router.push(path)
    }

    const imageUrl = recipe.image ?? (recipe.hasImage ? `/api/Recipe/${recipe._id}/image?q=thumb&v=${recipe.imageVersion ?? 0}` : undefined)
    const isRecipesPage = currentPath.includes('recipes');
    const isListsPage = currentPath.includes('shoppingList');

    const totalMinutes = (recipe.instructions || []).reduce((sum, i) => sum + (i.time || 0), 0)
        + (recipe.prepWork || []).filter(p => !p.optional).reduce((sum, p) => sum + (p.timeEstimate || 0), 0)
    const formatTime = (mins: number) => {
        const h = Math.floor(mins / 60)
        const m = mins % 60
        if (h > 0) return `${h}h${m > 0 ? ` ${m}min` : ''}`
        return `${m} min`
    }
    const timeTag = totalMinutes > 0
        ? formatTime(totalMinutes)
        : (recipe.time && timeConfig[recipe.time] ? timeConfig[recipe.time].label : null)
    const timeTagColor = totalMinutes > 0 && recipe.time && timeConfig[recipe.time]
        ? timeConfig[recipe.time].color
        : totalMinutes > 0 ? 'text-white bg-white/10' : ''

    return (
        <div 
            className={`group relative flex flex-col bg-secondary/30 backdrop-blur-md rounded-2xl overflow-hidden transition-all duration-300 hover:bg-secondary/40 hover:shadow-2xl hover:shadow-accent/5 cursor-pointer ${selected ? 'ring-2 ring-terracotta ring-offset-2 ring-offset-background' : ''}`}
            style={{ height: cardHeight }}
            onClick={() => {
                if (selectable && onToggleSelected) {
                    onToggleSelected(recipe)
                    return
                }
                handleRedirect(`${currentPath}/${recipe._id}`)
            }}
        >
            {/* Selection mode shade */}
            {selectable && (
                <div className={`absolute inset-0 z-30 transition-colors pointer-events-none ${selected ? 'bg-terracotta/20' : 'bg-black/0 group-hover:bg-black/10'}`} />
            )}
            {/* Background Image / Placeholder */}
            <div className="absolute inset-0 w-full h-full overflow-hidden">
                {imageUrl ? (
                    <>
                        <img
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                            src={imageUrl}
                            alt={recipe.name}
                        />
                    </>
                ) : (
                    <div
                        className="w-full h-full flex items-center justify-center relative"
                        style={{ backgroundColor: getColorForName(recipe.name) }}
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-black/30 pointer-events-none" />
                        {!hidePlaceholderName && (
                            <span
                                className="relative px-3 pb-8 text-center text-white/85 leading-tight line-clamp-2 pointer-events-none"
                                style={{ fontFamily: 'var(--font-cursive)' }}
                            >
                                {recipe.name}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Hover overlay */}
            <div className="absolute inset-0 z-10 bg-black/0 group-hover:bg-black/15 transition-colors duration-300 pointer-events-none" />

            {/* Top Actions/Badges */}
            <div className="absolute top-2 left-2 right-2 flex justify-between items-start z-20">
                <div className="flex flex-col gap-1 items-start">
                    {selectable && (
                        <div className={`flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-lg transition-colors ${selected ? 'bg-terracotta border-terracotta text-primary-foreground' : 'bg-black/40 border-white/80 text-transparent'}`}>
                            <Check size={13} strokeWidth={3} />
                        </div>
                    )}
                    {recipe.hidden && (
                        <div className="px-2 py-1 rounded-lg bg-butter/80 backdrop-blur-md text-[9px] font-bold text-primary-foreground uppercase tracking-wider border border-border flex items-center gap-1">
                            <EyeOff size={9} /> Hidden
                        </div>
                    )}
                </div>

                {isListsPage && (
                    /* Info bubbles top right: how much is left to buy, then cost */
                    <div className="ml-auto flex items-center gap-1.5">
                        {recipe.counts && (
                            <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-black/40 text-white backdrop-blur-sm">
                                {recipe.counts.total === 0 && <span className="w-1.5 h-1.5 rounded-full bg-butter" />}
                                {recipe.counts.unbought > 0
                                    ? `${recipe.counts.unbought} to buy`
                                    : recipe.counts.total === 0
                                        ? 'New'
                                        : <>
                                            <span className="w-1.5 h-1.5 rounded-full bg-olive" />
                                            All bought
                                        </>}
                            </span>
                        )}
                        {recipe.cost !== undefined && (
                            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-black/40 text-white/90 backdrop-blur-sm">
                                ${recipe.cost.toFixed(2)}
                            </span>
                        )}
                    </div>
                )}

            {onDelete && (bulkAction === 'delete' || (!bulkAction && allowDelete)) && (
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(recipe._id); }}
                    className={`flex items-center justify-center bg-berry text-primary-foreground rounded-full shadow-lg transition-colors duration-200 hover:bg-berry/85 ${isListsPage ? 'w-7 h-7 opacity-90' : 'w-8 h-8 ml-auto'}`}
                >
                    <Trash2 size={isListsPage ? 13 : 14} />
                </button>
            )}

            {bulkAction === 'hide' && onToggleHidden && (
                <button
                    onClick={(e) => { e.stopPropagation(); onToggleHidden(recipe); }}
                    className={`w-8 h-8 flex items-center justify-center text-primary-foreground rounded-full shadow-lg transition-colors duration-200 hover:opacity-90 ${isListsPage ? '' : 'ml-auto'} ${
                        recipe.hidden ? 'bg-olive hover:bg-olive/85' : 'bg-butter hover:bg-butter/85'
                    }`}
                    title={recipe.hidden ? 'Unhide' : 'Hide'}
                >
                    {recipe.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
            )}
            </div>

            {/* Lists page: name over the background, pill removed */}
            {isListsPage && (
                <span
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 max-w-[calc(100%-6rem)] text-sm font-bold tracking-tight text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
                >
                    {recipe.name}
                </span>
            )}

            {/* Bottom Info Strip (recipes page only) */}
            {!isListsPage && (
                <div className="absolute bottom-0 left-0 right-0 z-20 bg-gradient-to-t from-black/95 via-black/85 to-black/70 backdrop-blur-md">
                    <div className="p-3 flex flex-col gap-1.5">
                        <h3 className="text-sm font-bold leading-tight line-clamp-2 tracking-tight text-white">
                            {recipe.name}
                        </h3>

                        {recipe.rating ? (
                            <StarRating value={recipe.rating} readOnly size={11} />
                        ) : null}

                        {isRecipesPage && (timeTag || extraTagLabels.length > 0) && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {timeTag && (
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold tracking-tighter ${timeTagColor}`}>
                                        <Clock size={10} />
                                        {timeTag}
                                    </span>
                                )}
                                {extraTagLabels.map(tag => (
                                    <span key={tag.key} className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tighter ${tag.color}`}>
                                        {tag.label}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
