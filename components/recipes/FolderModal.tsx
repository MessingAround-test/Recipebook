import { useEffect, useMemo, useState } from 'react'
import { X, Loader2, FolderPlus } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { FolderPicker } from './FolderPicker'
import { canCreateChild, folderPathLabel } from '../../lib/recipeFolders'
import type { FolderLike } from '../../lib/recipeFolders'

interface FolderModalProps {
    isOpen: boolean
    onClose: () => void
    onCreated: (folder: { _id: string; name: string; parentId?: string | null }) => void
    folders: FolderLike[]
    /** Pre-selected parent (e.g. the folder currently open). */
    defaultParentId?: string | null
}

export function FolderModal({ isOpen, onClose, onCreated, folders, defaultParentId }: FolderModalProps) {
    const [name, setName] = useState('')
    const [parentId, setParentId] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        if (!isOpen) return
        setName('')
        // Seed from the open folder, but fall back to top level if it can't
        // take children (already at the 5-level cap).
        const canNest = defaultParentId && canCreateChild(folders, String(defaultParentId))
        setParentId(canNest ? String(defaultParentId) : '')
    }, [isOpen, defaultParentId, folders])

    // Only folders that can still accept a child (depth < 5).
    const allowedParents = useMemo(() => {
        const set = new Set<string>()
        for (const folder of folders || []) {
            if (canCreateChild(folders, String(folder._id))) set.add(String(folder._id))
        }
        return set
    }, [folders])

    if (!isOpen) return null

    const parentLabel = parentId ? folderPathLabel(folders, parentId) : ''

    const submit = async () => {
        const trimmed = name.trim()
        if (!trimmed || saving) return
        setSaving(true)
        try {
            const res = await fetch('/api/RecipeFolders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'edgetoken': localStorage.getItem('Token') || ''
                },
                body: JSON.stringify({ name: trimmed, parentId: parentId || null })
            })
            const data = await res.json()
            if (data.success && data.data) {
                onCreated(data.data)
                setName('')
                onClose()
            } else {
                alert(data.message || 'Could not create folder')
            }
        } catch (e: any) {
            alert(e?.message || 'Could not create folder')
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[2000] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="absolute inset-0 cursor-pointer" onClick={onClose} />
            <div className="relative w-full max-w-sm bg-card border border-border rounded-t-[2rem] sm:rounded-3xl shadow-2xl p-6 animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-4 duration-300">
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-terracotta/15 text-terracotta">
                            <FolderPlus size={18} />
                        </span>
                        <div>
                            <h2 className="text-lg font-black tracking-tight leading-tight">New folder</h2>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold opacity-60">Group your recipes</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-secondary rounded-full transition-colors" aria-label="Close">
                        <X size={18} />
                    </button>
                </div>

                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block ml-1 mb-1.5">Place inside</label>
                <FolderPicker
                    folders={folders}
                    value={parentId}
                    onChange={setParentId}
                    rootLabel="Top level"
                    allowedIds={allowedParents}
                    allowRoot
                />

                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block ml-1 mt-4 mb-1.5">Folder name</label>
                <div className="mb-1.5 flex min-h-[1.25rem] items-center gap-1 truncate text-sm">
                    <span className="shrink-0 text-terracotta">{parentLabel || 'Top level'} /</span>
                    <span className="truncate font-bold text-foreground">{name.trim() || 'New folder'}</span>
                </div>
                <Input
                    autoFocus
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') submit() }}
                    placeholder="e.g. Weeknight dinners"
                    className="h-11 rounded-xl bg-foreground/[0.05] border-none"
                />

                <div className="flex gap-2 mt-5">
                    <Button variant="outline" onClick={onClose} className="flex-1 rounded-xl">
                        Cancel
                    </Button>
                    <Button
                        onClick={submit}
                        disabled={!name.trim() || saving}
                        className="flex-1 rounded-xl bg-terracotta text-primary-foreground hover:bg-terracotta/85"
                    >
                        {saving ? <Loader2 size={16} className="animate-spin" /> : 'Create folder'}
                    </Button>
                </div>
            </div>
        </div>
    )
}
