import mongoose from 'mongoose'
import { verifyToken, requireFeature } from '../../../lib/auth'
import { logAPI } from '../../../lib/logger'
import dbConnect from '../../../lib/dbConnect'
import RecipeFolder from '../../../models/RecipeFolder'
import Recipe from '../../../models/Recipe'
import User from '../../../models/User'

export default async function handler(req, res) {
    logAPI(req)
    const decoded = await verifyToken(req, res)
    if (!decoded) return
    if (!(await requireFeature(req, res, decoded, 'recipes'))) return

    const folderId = req.query.id
    if (!mongoose.Types.ObjectId.isValid(folderId)) {
        return res.status(400).json({ success: false, message: 'Invalid folder id' })
    }

    try {
        await dbConnect()
        const user = await User.findById(decoded.id).select('email').lean()
        if (!user?.email) {
            return res.status(404).json({ success: false, message: 'User not found, please relog' })
        }

        const folder = await RecipeFolder.findOne({ _id: folderId, owner_email: user.email })
        if (!folder) {
            return res.status(404).json({ success: false, message: 'Folder not found' })
        }

        if (req.method === 'PUT') {
            const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
            if (!name) {
                return res.status(400).json({ success: false, message: 'A folder name is required' })
            }
            folder.name = name
            await folder.save()
            return res.status(200).json({ success: true, data: folder })
        }

        if (req.method === 'DELETE') {
            // Never delete the recipes inside — just drop their folder tag so
            // they fall back to "unfiled" under All Recipes.
            const result = await Recipe.updateMany(
                { folderId: folder._id },
                { $unset: { folderId: '' } }
            )
            await RecipeFolder.deleteOne({ _id: folder._id, owner_email: user.email })
            return res.status(200).json({
                success: true,
                data: { retainedRecipes: result.modifiedCount ?? 0 }
            })
        }

        return res.status(405).json({ success: false, message: 'Method Not Allowed' })
    } catch (error) {
        console.error('API Error in /api/RecipeFolders/[id]:', error)
        return res.status(500).json({ success: false, message: 'Internal Server Error: ' + error.message })
    }
}
