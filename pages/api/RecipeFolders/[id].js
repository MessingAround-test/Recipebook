import mongoose from 'mongoose'
import { verifyToken, requireFeature } from '../../../lib/auth'
import { logAPI } from '../../../lib/logger'
import dbConnect from '../../../lib/dbConnect'
import RecipeFolder from '../../../models/RecipeFolder'
import RecipeFolderImage from '../../../models/RecipeFolderImage'
import Recipe from '../../../models/Recipe'
import User from '../../../models/User'
import { saveFolderImage, deleteFolderImage } from '../../../lib/recipeFolderImageServer'

// Folder cover uploads ride in the JSON body; allow room for base64 photos.
export const config = { api: { bodyParser: { sizeLimit: '10mb' } } }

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
            const hasName = req.body?.name !== undefined
            const hasImage = typeof req.body?.image === 'string' && req.body.image.trim() !== ''
            const wantsRemoveImage = req.body?.removeImage === true
            if (!hasName && !hasImage && !wantsRemoveImage) {
                return res.status(400).json({ success: false, message: 'No data provided to update' })
            }

            if (hasName) {
                const name = String(req.body.name).trim()
                if (!name) {
                    return res.status(400).json({ success: false, message: 'A folder name is required' })
                }
                folder.name = name
                await folder.save()
            }

            if (hasImage) {
                const saved = await saveFolderImage(String(folder._id), req.body.image)
                if (!saved.ok) {
                    return res.status(400).json({ success: false, message: 'Could not process that image' })
                }
            } else if (wantsRemoveImage) {
                await deleteFolderImage(String(folder._id))
            }

            const fresh = await RecipeFolder.findById(folder._id).lean()
            return res.status(200).json({ success: true, data: fresh })
        }

        if (req.method === 'DELETE') {
            // Nothing is ever deleted — directly-filed recipes and child folders
            // are both promoted one level (to this folder's parent, or to the
            // top level when it had none). Grandchildren keep their parents.
            const parentId = folder.parentId ?? null

            const recipeUpdate = parentId
                ? await Recipe.updateMany({ folderId: folder._id }, { $set: { folderId: parentId } })
                : await Recipe.updateMany({ folderId: folder._id }, { $unset: { folderId: '' } })

            const childUpdate = await RecipeFolder.updateMany(
                { parentId: folder._id },
                { $set: { parentId } }
            )

            await RecipeFolderImage.deleteMany({ folderId: folder._id }).catch(() => { })
            await RecipeFolder.deleteOne({ _id: folder._id, owner_email: user.email })
            return res.status(200).json({
                success: true,
                data: {
                    parentId: parentId ? String(parentId) : null,
                    retainedRecipes: recipeUpdate.modifiedCount ?? 0,
                    promotedFolders: childUpdate.modifiedCount ?? 0
                }
            })
        }

        return res.status(405).json({ success: false, message: 'Method Not Allowed' })
    } catch (error) {
        console.error('API Error in /api/RecipeFolders/[id]:', error)
        return res.status(500).json({ success: false, message: 'Internal Server Error: ' + error.message })
    }
}
