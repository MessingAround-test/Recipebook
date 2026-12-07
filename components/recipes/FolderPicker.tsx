import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { folderPath, folderPathLabel } from '../../lib/recipeFolders'
import type { FolderLike } from '../../lib/recipeFolders'

interface FolderPickerProps {
    folders: FolderLike[]
    value: string
    onChange: (id: string) => void
    /** Label for the "no folder / root" option. */
    rootLabel?: string
    placeholder?: string
    /** When provided, only these folders can be picked (root still follows allowRoot). */
    allowedIds?: Set<string>
    allowRoot?: boolean
    disabled?: boolean
    className?: string
}

interface PickerItem {
    id: string
    prefix: string
    leaf: string
    label: string
}

export function FolderPicker({
    folders,
    value,
    onChange,
    rootLabel = 'No folder',
    placeholder = 'Select a folder',
    allowedIds,
    allowRoot = true,
    disabled,
    className
}: FolderPickerProps) {
    const [open, setOpen] = useState(false)
    const [query, setQuery] = useState('')
    const wrapRef = useRef<HTMLDivElement | null>(null)

    useEffect(() => {
        if (!open) return
        const onDown = (e: MouseEvent) => {
            if (wrapRef.current?.contains(e.target as Node)) return
            setOpen(false)
        }
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
    }, [open])

    const items = useMemo<PickerItem[]>(() => {
        const list: PickerItem[] = []
        for (const folder of folders || []) {
            const id = String(folder._id)
            if (allowedIds && !allowedIds.has(id)) continue
            const path = folderPath(folders, id)
            const names = path.map(p => p.name)
            const leaf = names[names.length - 1] || folder.name
            const prefix = names.slice(0, -1).join(' / ')
            list.push({ id, prefix, leaf, label: names.join(' / ') })
        }
        list.sort((a, b) => a.label.localeCompare(b.label))
        const q = query.trim().toLowerCase()
        if (!q) return list
        return list.filter(item => item.label.toLowerCase().includes(q))
    }, [folders, allowedIds, query])

    const currentLabel = value ? (folderPathLabel(folders, value) || placeholder) : rootLabel

    const pick = (id: string) => {
        onChange(id)
        setOpen(false)
        setQuery('')
    }

    return (
        <div ref={wrapRef} className={`relative ${className || ''}`}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => setOpen(v => !v)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-secondary px-3 py-2 text-left text-sm font-semibold text-foreground transition-colors hover:border-terracotta/40 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
                <span className={`truncate ${value ? '' : 'text-muted-foreground'}`}>{currentLabel}</span>
                <ChevronDown size={15} className={`shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute left-0 right-0 top-full z-[60] mt-1.5 min-w-[220px] rounded-xl border border-border bg-card p-2 shadow-2xl">
                    <div className="relative mb-1.5">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                        <input
                            autoFocus
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search folders…"
                            className="w-full rounded-lg border-none bg-foreground/[0.06] py-1.5 pl-8 pr-2 text-sm text-foreground focus:outline-none"
                        />
                    </div>
                    <div className="max-h-60 space-y-0.5 overflow-y-auto">
                        {allowRoot && (
                            <button
                                type="button"
                                onClick={() => pick('')}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-secondary ${value === '' ? 'bg-secondary' : ''}`}
                            >
                                <span className="text-muted-foreground">{rootLabel}</span>
                                {value === '' && <Check size={14} className="text-terracotta" />}
                            </button>
                        )}
                        {items.map(item => {
                            const selected = value === item.id
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => pick(item.id)}
                                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-secondary ${selected ? 'bg-secondary' : ''}`}
                                >
                                    <span className="min-w-0 truncate">
                                        {item.prefix && <span className="text-terracotta/90">{item.prefix} / </span>}
                                        <span className="font-semibold text-foreground">{item.leaf}</span>
                                    </span>
                                    {selected && <Check size={14} className="shrink-0 text-terracotta" />}
                                </button>
                            )
                        })}
                        {items.length === 0 && (
                            <p className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                                {query.trim() ? 'No folders match that search' : 'No folders yet'}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
