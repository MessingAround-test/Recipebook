import mongoose from 'mongoose'

// A lightweight, user-owned organizing folder layered on top of recipes.
// Recipes only carry an optional `folderId` tag — their identity and the
// /recipes/[id] routes never depend on a folder existing.
const RecipeFolderSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        owner_email: { type: String, required: true, index: true }
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

export default mongoose.models.RecipeFolder || mongoose.model('RecipeFolder', RecipeFolderSchema)
