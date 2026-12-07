import { useState } from 'react'
import { X, Loader2, FolderPlus } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

interface FolderModalProps {
    isOpen: boolean
    onClose: () => void
    onCreated: (folder: { _id: string; name: string }) => void
}

export function FolderModal({ isOpen, onClose, onCreated }: FolderModalProps) {
    const [name, setName] = useState('')
    const [saving, setSaving] = useState(false)

    if (!isOpen) return null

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
                body: JSON.stringify({ name: trimmed })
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

                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block ml-1 mb-1.5">Folder name</label>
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
