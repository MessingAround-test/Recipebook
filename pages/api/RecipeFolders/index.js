import mongoose from 'mongoose'
import { verifyToken, requireFeature } from '../../../lib/auth'
import { logAPI } from '../../../lib/logger'
import dbConnect from '../../../lib/dbConnect'
import RecipeFolder from '../../../models/RecipeFolder'
import User from '../../../models/User'

const MAX_DEPTH = 5

export default async function handler(req, res) {
    logAPI(req)
    const decoded = await verifyToken(req, res)
    if (!decoded) return
    if (!(await requireFeature(req, res, decoded, 'recipes'))) return

    try {
        await dbConnect()
        const user = await User.findById(decoded.id).select('email').lean()
        if (!user?.email) {
            return res.status(404).json({ success: false, message: 'User not found, please relog' })
        }

        if (req.method === 'GET') {
            // Folders are personal, so they always follow the owner's email.
            const folders = await RecipeFolder.find({ owner_email: user.email })
                .sort({ created_at: 1 })
                .lean()
            return res.status(200).json({ success: true, data: folders })
        }

        if (req.method === 'POST') {
            const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
            if (!name) {
                return res.status(400).json({ success: false, message: 'A folder name is required' })
            }

            let parentId = null
            const rawParent = req.body?.parentId
            if (rawParent) {
                if (!mongoose.Types.ObjectId.isValid(rawParent)) {
                    return res.status(400).json({ success: false, message: 'Invalid parent folder id' })
                }
                const parent = await RecipeFolder.findOne({ _id: rawParent, owner_email: user.email })
                    .select('parentId')
                    .lean()
                if (!parent) {
                    return res.status(404).json({ success: false, message: 'Parent folder not found' })
                }
                const parentDepth = await depthOf(rawParent, user.email)
                if (parentDepth + 1 > MAX_DEPTH) {
                    return res.status(400).json({ success: false, message: `Folders can only be ${MAX_DEPTH} levels deep` })
                }
                parentId = parent._id
            }

            const folder = await RecipeFolder.create({ name, owner_email: user.email, parentId })
            return res.status(200).json({ success: true, data: folder })
        }

        return res.status(405).json({ success: false, message: 'Method Not Allowed' })
    } catch (error) {
        console.error('API Error in /api/RecipeFolders:', error)
        return res.status(500).json({ success: false, message: 'Internal Server Error: ' + error.message })
    }
}

// 1-based depth of an existing folder (walks up the parent chain).
async function depthOf(folderId, ownerEmail) {
    let depth = 1
    let cursor = await RecipeFolder.findOne({ _id: folderId, owner_email: ownerEmail })
        .select('parentId')
        .lean()
    const seen = new Set([String(folderId)])
    while (cursor && cursor.parentId != null) {
        const key = String(cursor.parentId)
        if (seen.has(key)) break
        seen.add(key)
        const parent = await RecipeFolder.findOne({ _id: cursor.parentId, owner_email: ownerEmail })
            .select('parentId')
            .lean()
        if (!parent) break
        depth++
        cursor = parent
    }
    return depth
}
