import { Buffer } from 'buffer'
import dbConnect from './dbConnect'
import RecipeFolder from '../models/RecipeFolder'
import RecipeFolderImage from '../models/RecipeFolderImage'
import {
    decodeImageValue,
    isImageBuffer,
    sharpResize,
    THUMB_LONG_EDGE,
    FULL_LONG_EDGE
} from './recipeImageServer'

export type Quality = 'thumb' | 'full'

export function folderImageUrl(folderId: string | object, quality: Quality = 'thumb', version?: number | string): string {
    const id = typeof folderId === 'object' ? String((folderId as any)._id) : String(folderId)
    return `/api/RecipeFolders/${id}/image?q=${quality}&v=${version ?? 0}`
}

/**
 * Stores a folder's custom cover image (full + derived thumb) and flags the
 * folder so clients know to show it. Mirrors the recipe/dish-list image flow.
 */
export async function saveFolderImage(folderId: string, imageValue: string): Promise<{ ok: boolean }> {
    if (!folderId || !imageValue) return { ok: false }
    const decoded = await decodeImageValue(imageValue)
    if (!decoded || decoded.buffer.length === 0) return { ok: false }
    if (!(await isImageBuffer(decoded.buffer))) return { ok: false }

    await dbConnect()

    let fullMime = decoded.mime
    let fullBuffer = decoded.buffer
    let width: number | undefined
    let height: number | undefined
    try {
        const resized = await sharpResize(decoded.buffer, FULL_LONG_EDGE, 'jpeg', 80)
        fullBuffer = resized.data
        fullMime = 'image/jpeg'
        width = resized.info.width
        height = resized.info.height
    } catch (e: any) {
        console.error('folderImage full resize failed:', e?.message || e)
    }

    const fullDoc = { mime: fullMime, data: fullBuffer, bytes: fullBuffer.length, width, height }

    try {
        const thumb = await sharpResize(decoded.buffer, THUMB_LONG_EDGE, 'webp', 70)
        await RecipeFolderImage.updateOne(
            { folderId, quality: 'thumb' },
            { mime: 'image/webp', data: thumb.data, width: thumb.info.width, height: thumb.info.height, bytes: thumb.data.length },
            { upsert: true }
        )
    } catch (e: any) {
        console.error('folderImage thumb generation failed:', e?.message || e)
        await RecipeFolderImage.updateOne(
            { folderId, quality: 'thumb' },
            { mime: fullMime, data: fullDoc.data, width: fullDoc.width, height: fullDoc.height, bytes: fullDoc.bytes },
            { upsert: true }
        )
    }

    await RecipeFolderImage.updateOne(
        { folderId, quality: 'full' },
        { mime: fullDoc.mime, data: fullDoc.data, width: fullDoc.width, height: fullDoc.height, bytes: fullDoc.bytes },
        { upsert: true }
    )

    await RecipeFolder.updateOne({ _id: folderId }, { $set: { hasImage: true }, $inc: { imageVersion: 1 } })
    return { ok: true }
}

export async function getFolderImage(folderId: string, quality: Quality = 'thumb'): Promise<{ mime: string; data: Buffer } | null> {
    await dbConnect()
    const doc = await RecipeFolderImage.findOne({ folderId, quality }).select('mime data -_id').lean()
    if (doc?.data) {
        const buf = Buffer.isBuffer(doc.data) ? doc.data : Buffer.from((doc.data as any).buffer)
        return { mime: doc.mime || 'image/jpeg', data: buf }
    }
    return null
}

/** Removes stored variants, clears the flag and busts client caches. */
export async function deleteFolderImage(folderId: string): Promise<void> {
    await dbConnect()
    await RecipeFolderImage.deleteMany({ folderId })
    await RecipeFolder.updateOne({ _id: folderId }, { $set: { hasImage: false }, $inc: { imageVersion: 1 } })
}
