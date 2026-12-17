import mongoose from 'mongoose'

// Custom cover images for recipe folders, kept separate from recipes and
// dish-list images. Bytes are keyed by folder id + quality.
const RecipeFolderImageSchema = new mongoose.Schema(
    {
        folderId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
        quality: { type: String, enum: ['full', 'thumb'], required: true },
        mime: { type: String, required: true },
        data: { type: Buffer, required: true },
        width: { type: Number },
        height: { type: Number },
        bytes: { type: Number }
    },
    { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
)

RecipeFolderImageSchema.index({ folderId: 1, quality: 1 }, { unique: true })

delete mongoose.models.RecipeFolderImage
export default mongoose.model('RecipeFolderImage', RecipeFolderImageSchema)
