import mongoose from 'mongoose'
import { verifyToken, requireFeature } from '../../../lib/auth'
import { logAPI } from '../../../lib/logger'
import dbConnect from '../../../lib/dbConnect'
import RecipeFolder from '../../../models/RecipeFolder'
import Recipe from '../../../models/Recipe'
import User from '../../../models/User'

// Bulk (mass) move: assign or clear the folder tag on many recipes at once.
// Recipes are never deleted here — `folderId: null` simply un-files them.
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

        const rawIds = Array.isArray(req.body?.recipeIds) ? req.body.recipeIds : []
        const ids = Array.from(new Set(rawIds.filter((id) => mongoose.Types.ObjectId.isValid(id))))
        if (ids.length === 0) {
            return res.status(400).json({ success: false, message: 'No valid recipe ids provided' })
        }

        const rawFolderId = req.body?.folderId
        let folderId = null
        if (rawFolderId) {
            if (!mongoose.Types.ObjectId.isValid(rawFolderId)) {
                return res.status(400).json({ success: false, message: 'Invalid folder id' })
            }
            const folder = await RecipeFolder.findOne({ _id: rawFolderId, owner_email: user.email })
                .select('_id')
                .lean()
            if (!folder) {
                return res.status(404).json({ success: false, message: 'Folder not found' })
            }
            folderId = folder._id
        }

        const filter = { _id: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) } }
        // Non-admins may only organise their own recipes (matches the list API).
        if (decoded.role !== 'admin') filter.creator_email = user.email

        const update = folderId
            ? { $set: { folderId } }
            : { $unset: { folderId: '' } }
        const result = await Recipe.updateMany(filter, update)

        return res.status(200).json({
            success: true,
            data: { folderId: folderId ? String(folderId) : null, modified: result.modifiedCount ?? 0 }
        })
    } catch (error) {
        console.error('API Error in /api/RecipeFolders/move:', error)
        return res.status(500).json({ success: false, message: 'Internal Server Error: ' + error.message })
    }
}
