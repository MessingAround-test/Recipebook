import mongoose from 'mongoose'
import { verifyToken, requireFeature } from '../../../lib/auth'
import { logAPI } from '../../../lib/logger'
import dbConnect from '../../../lib/dbConnect'
import RecipeFolder from '../../../models/RecipeFolder'
import Recipe from '../../../models/Recipe'
import User from '../../../models/User'

const MAX_DEPTH = 5

// Bulk move: assign/clear the folder tag on recipes AND re-parent folders.
// Recipes are never deleted — `folderId: null` un-files them; folders move to
// the chosen parent (or the top level).
export default async function handler(req, res) {
    logAPI(req)
    const decoded = await verifyToken(req, res)
    if (!decoded) return
    if (!(await requireFeature(req, res, decoded, 'recipes'))) return

    if (req.method !== 'POST') {
        return res.status(405).json({ success: false, message: 'Method Not Allowed' })
    }

    try {
        await dbConnect()
        const user = await User.findById(decoded.id).select('email').lean()
        if (!user?.email) {
            return res.status(404).json({ success: false, message: 'User not found, please relog' })
        }

        const rawRecipeIds = Array.isArray(req.body?.recipeIds) ? req.body.recipeIds : []
        const recipeIds = Array.from(new Set(rawRecipeIds.filter((id) => mongoose.Types.ObjectId.isValid(id))))
        const rawFolderIds = Array.isArray(req.body?.folderIds) ? req.body.folderIds : []
        const folderIds = Array.from(new Set(rawFolderIds.filter((id) => mongoose.Types.ObjectId.isValid(id))))

        if (recipeIds.length === 0 && folderIds.length === 0) {
            return res.status(400).json({ success: false, message: 'Nothing selected to move' })
        }

        // Resolve + validate the target folder (null = top level / unfiled).
        const rawTarget = req.body?.folderId
        let targetId = null
        if (rawTarget) {
            if (!mongoose.Types.ObjectId.isValid(rawTarget)) {
                return res.status(400).json({ success: false, message: 'Invalid folder id' })
            }
            const target = await RecipeFolder.findOne({ _id: rawTarget, owner_email: user.email })
                .select('_id')
                .lean()
            if (!target) {
                return res.status(404).json({ success: false, message: 'Folder not found' })
            }
            targetId = String(target._id)
        }

        // --- Validate + move folders ---
        let foldersMoved = 0
        if (folderIds.length > 0) {
            const owned = await RecipeFolder.find({
                _id: { $in: folderIds.map((id) => new mongoose.Types.ObjectId(id)) },
                owner_email: user.email
            }).select('_id').lean()
            if (owned.length !== folderIds.length) {
                return res.status(404).json({ success: false, message: 'One or more folders were not found' })
            }

            const targetDepth = targetId ? await depthOf(targetId, user.email) : 0
            for (const folderId of folderIds) {
                if (targetId && String(folderId) === String(targetId)) {
                    return res.status(400).json({ success: false, message: 'A folder cannot be moved into itself' })
                }
                if (targetId && await isDescendantOf(targetId, folderId, user.email)) {
                    return res.status(400).json({ success: false, message: 'A folder cannot be moved into its own subfolder' })
                }
                const height = await subtreeHeight(folderId, user.email)
                if (targetDepth + height > MAX_DEPTH) {
                    return res.status(400).json({ success: false, message: `Folders can only be ${MAX_DEPTH} levels deep` })
                }
            }

            const folderUpdate = targetId
                ? { $set: { parentId: new mongoose.Types.ObjectId(targetId) } }
                : { $set: { parentId: null } }
            const result = await RecipeFolder.updateMany(
                { _id: { $in: folderIds.map((id) => new mongoose.Types.ObjectId(id)) }, owner_email: user.email },
                folderUpdate
            )
            foldersMoved = result.modifiedCount ?? 0
        }

        // --- Move recipes ---
        let recipesMoved = 0
        if (recipeIds.length > 0) {
            const filter = { _id: { $in: recipeIds.map((id) => new mongoose.Types.ObjectId(id)) } }
            // Non-admins may only organise their own recipes (matches the list API).
            if (decoded.role !== 'admin') filter.creator_email = user.email

            const update = targetId
                ? { $set: { folderId: new mongoose.Types.ObjectId(targetId) } }
                : { $unset: { folderId: '' } }
            const result = await Recipe.updateMany(filter, update)
            recipesMoved = result.modifiedCount ?? 0
        }

        return res.status(200).json({
            success: true,
            data: {
                folderId: targetId,
                recipesMoved,
                foldersMoved
            }
        })
    } catch (error) {
        console.error('API Error in /api/RecipeFolders/move:', error)
        return res.status(500).json({ success: false, message: 'Internal Server Error: ' + error.message })
    }
}

async function findMeta(folderId, ownerEmail) {
    return RecipeFolder.findOne({ _id: folderId, owner_email: ownerEmail })
        .select('parentId')
        .lean()
}

// 1-based depth of an existing folder (walks up the parent chain).
async function depthOf(folderId, ownerEmail) {
    let depth = 1
    let cursor = await findMeta(folderId, ownerEmail)
    const seen = new Set([String(folderId)])
    while (cursor && cursor.parentId != null) {
        const key = String(cursor.parentId)
        if (seen.has(key)) break
        seen.add(key)
        const parent = await findMeta(key, ownerEmail)
        if (!parent) break
        depth++
        cursor = parent
    }
    return depth
}

// Number of levels in a folder's subtree including itself.
async function subtreeHeight(folderId, ownerEmail) {
    let height = 0
    let level = [new mongoose.Types.ObjectId(folderId)]
    const seen = new Set()
    while (level.length) {
        height++
        const children = await RecipeFolder.find({ parentId: { $in: level }, owner_email: ownerEmail })
            .select('_id')
            .lean()
        const next = children.map((c) => c._id).filter((id) => !seen.has(String(id)))
        next.forEach((id) => seen.add(String(id)))
        level = next
        if (height > MAX_DEPTH) break
    }
    return height
}

// True when `candidateId` is somewhere beneath `ancestorId`.
async function isDescendantOf(candidateId, ancestorId, ownerEmail) {
    let cursor = await findMeta(candidateId, ownerEmail)
    const seen = new Set([String(candidateId)])
    while (cursor && cursor.parentId != null) {
        if (String(cursor.parentId) === String(ancestorId)) return true
        const key = String(cursor.parentId)
        if (seen.has(key)) break
        seen.add(key)
        cursor = await findMeta(key, ownerEmail)
    }
    return false
}
