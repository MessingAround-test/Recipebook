import mongoose from 'mongoose'

// A lightweight, user-owned organizing folder layered on top of recipes.
// Recipes only carry an optional `folderId` tag — their identity and the
// /recipes/[id] routes never depend on a folder existing.
const RecipeFolderSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        owner_email: { type: String, required: true, index: true },
        // Nested folders: null/missing = top level. Max depth is enforced in
        // the API (5 levels, top-level counts as level 1).
        parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'RecipeFolder', default: null, index: true },
        // Optional custom cover image (bytes live in RecipeFolderImage).
        hasImage: { type: Boolean, default: false },
        imageVersion: { type: Number, default: 0 }
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

// Re-register the model on every load so a long-running dev server picks up
// schema additions (e.g. `parentId`) instead of reusing a cached older schema.
delete mongoose.models.RecipeFolder
export default mongoose.model('RecipeFolder', RecipeFolderSchema)
