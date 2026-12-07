import { verifyToken, requireFeature } from '../../../lib/auth'
import { logAPI } from '../../../lib/logger'
import dbConnect from '../../../lib/dbConnect'
import RecipeFolder from '../../../models/RecipeFolder'
import User from '../../../models/User'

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
            const folder = await RecipeFolder.create({ name, owner_email: user.email })
            return res.status(200).json({ success: true, data: folder })
        }

        return res.status(405).json({ success: false, message: 'Method Not Allowed' })
    } catch (error) {
        console.error('API Error in /api/RecipeFolders:', error)
        return res.status(500).json({ success: false, message: 'Internal Server Error: ' + error.message })
    }
}
