
import { verifyToken, requireFeature } from "../../../lib/auth.ts";
import dbConnect from '../../../lib/dbConnect'
import User from '../../../models/User'
import mongoose from 'mongoose'
import Recipe from '../../../models/Recipe'
import RecipeFolder from '../../../models/RecipeFolder'
import { saveRecipeImages, deleteRecipeImages, recipeImageUrl } from '../../../lib/recipeImageServer'
import ShoppingListItem from '../../../models/ShoppingListItem'
import IngredientConversion from '../../../models/IngredientConversion'
import { getShorthandForMeasure, addCalculatedFields } from '../../../lib/conversion'
import { logAPI } from "../../../lib/logger.ts";
import { safeToObject } from "../../../lib/utils";
import { determineCategory } from '../../../lib/categoryDetermination';
import { callGroqChat } from '../../../lib/ai';
import { sanitizeDishListRefs, sanitizeRecipeLocation } from '../../../lib/dishLists/recipeLink';
import { sanitizeRating } from '../../../lib/recipeRating';

// Recipe image uploads ride in the JSON body; the default 1mb limit 413s
// mid-sized photos (base64 inflates ~33%) so replacements silently failed.
export const config = { api: { bodyParser: { sizeLimit: '10mb' } } }


async function convertIngredients(originalObject) {
  const ingredients = await Promise.all(originalObject.map(async (item) => {
    const category = await determineCategory(item.Name, { IngredientConversion, ShoppingListItem }, callGroqChat);

    return {
      "_id": item._id,
      "name": item.Name,
      "quantity": item.Amount,
      "quantity_type": item.AmountType,
      "quantity_type_shorthand": getShorthandForMeasure(item.AmountType),
      "category": category,
      "note": item.note
    };
  }));

  return addCalculatedFields(ingredients);
}


export default async function handler(req, res) {
  logAPI(req)
  let recipe_id = req.query.id

  const decoded = await verifyToken(req, res);
  if (!decoded) return;
  if (!(await requireFeature(req, res, decoded, 'recipes'))) return;

  if (req.method === "GET") {

    await dbConnect()

    let db_id = decoded.id
    let userData = await User.findById(db_id);
    if (userData === undefined) {
      return res.status(400).json({ res: "user not found, please relog" })
    } else {

      let RecipeData = await Recipe.findOne({ _id: recipe_id })
      if (!RecipeData) {
        return res.status(404).json({ res: "Recipe not found" })
      }

      if (decoded.role !== "admin" && RecipeData.creator_email !== userData.email) {
        return res.status(403).json({ res: "Forbidden: You do not own this recipe" })
      }

      const responseData = {
        ...safeToObject(RecipeData),
        image: RecipeData.hasImage || RecipeData.image ? recipeImageUrl(recipe_id, 'full', RecipeData.imageVersion) : undefined,
        ingredients: await convertIngredients(RecipeData.ingredients)
      }
      return res.status(200).json({ res: responseData })
    }


  } else if (req.method === "PUT") {
    try {
      await dbConnect()

      let db_id = decoded.id
      let userData = await User.findById(db_id);

      if (userData === undefined) {
        return res.status(400).json({ res: "user not found, please relog" })
      } else {
        let RecipeData = await Recipe.findOne({ _id: recipe_id })
        if (!RecipeData) {
          return res.status(404).json({ res: "Recipe not found" })
        }

        if (decoded.role !== "admin" && RecipeData.creator_email !== userData.email) {
          return res.status(403).json({ res: "Forbidden: You do not own this recipe" })
        }

        let updateData = {};
        if (req.body.name !== undefined) updateData.name = req.body.name;
        if (req.body.ingreds !== undefined) updateData.ingredients = req.body.ingreds;
        if (req.body.instructions !== undefined) updateData.instructions = req.body.instructions;
        if (req.body.prepWork !== undefined) updateData.prepWork = req.body.prepWork;
        if (req.body.prepWorkChecked !== undefined) updateData.prepWorkChecked = req.body.prepWorkChecked;
        if (req.body.prepWorkNotesHash !== undefined) updateData.prepWorkNotesHash = req.body.prepWorkNotesHash;
        if (req.body.cookingTimers !== undefined) updateData.cookingTimers = req.body.cookingTimers;
        if (req.body.timersChecked !== undefined) updateData.timersChecked = req.body.timersChecked;
        if (req.body.approxCost !== undefined) updateData.approxCost = req.body.approxCost;
        if (req.body.unitCost !== undefined) updateData.unitCost = req.body.unitCost;
        if (req.body.time !== undefined) updateData.time = req.body.time;
        if (req.body.genre !== undefined) updateData.genre = req.body.genre;
        if (req.body.mealTypes !== undefined) updateData.mealTypes = req.body.mealTypes;
        if (req.body.priceCategory !== undefined) updateData.priceCategory = req.body.priceCategory;
        if (req.body.timesCooked !== undefined) updateData.timesCooked = req.body.timesCooked;
        if (req.body.rating !== undefined) updateData.rating = sanitizeRating(req.body.rating);
        if (req.body.hidden !== undefined) updateData.hidden = req.body.hidden;
        if (req.body.feedback !== undefined) updateData.feedback = req.body.feedback;
        if (req.body.carbType !== undefined) updateData.carbType = req.body.carbType;
        if (req.body.servings !== undefined) updateData.servings = req.body.servings;
        // Side-dish metadata. serveTempSource tracks who decided: a user edit
        // always wins and downgrades the AI/heuristic chip to "user".
        if (req.body.usableAsSide !== undefined) updateData.usableAsSide = req.body.usableAsSide === true;
        if (req.body.sideCategory !== undefined) updateData.sideCategory = req.body.sideCategory || undefined;
        if (req.body.serveTemp !== undefined) {
            const allowed = ['cold', 'reheatable', 'hot'];
            if (req.body.serveTemp === null || req.body.serveTemp === '') {
                updateData.serveTemp = undefined;
                updateData.serveTempSource = undefined;
            } else if (allowed.includes(req.body.serveTemp)) {
                updateData.serveTemp = req.body.serveTemp;
                updateData.serveTempSource = 'user';
            }
        }
        if (req.body.reheatMinutes !== undefined) {
            const mins = Number(req.body.reheatMinutes);
            updateData.reheatMinutes = Number.isFinite(mins) && mins > 0 ? Math.round(mins) : 0;
        }
        if (req.body.sourceUrl !== undefined) updateData.sourceUrl = req.body.sourceUrl;
        if (req.body.sourceNotes !== undefined) updateData.sourceNotes = req.body.sourceNotes;
        if (req.body.dishListRefs !== undefined) updateData.dishListRefs = sanitizeDishListRefs(req.body.dishListRefs);
        if (req.body.location !== undefined) updateData.location = sanitizeRecipeLocation(req.body.location);
        // Folder is an optional tag: null/'' clears it (unfiled at the DB
        // level), a valid owned folder id sets it. Routes never depend on it.
        if (req.body.folderId !== undefined) {
          if (req.body.folderId === null || req.body.folderId === '') {
            await Recipe.collection.updateOne({ _id: new mongoose.Types.ObjectId(recipe_id) }, { $unset: { folderId: '' } });
          } else if (mongoose.Types.ObjectId.isValid(req.body.folderId)) {
            const folder = await RecipeFolder.findOne({ _id: req.body.folderId, owner_email: userData.email }).select('_id').lean();
            if (folder) updateData.folderId = folder._id;
          }
        }
        // carbSide comes from the editor as the user-facing subset; the
        // analysis portion is server-owned and only written by the
        // analyze endpoint / bulk op. Handled after the main update since
        // $unset can't be part of a $set document.
        if (req.body.carbSide !== undefined) {
          if (req.body.carbSide === null) {
            await Recipe.collection.updateOne({ _id: new mongoose.Types.ObjectId(recipe_id) }, { $unset: { carbSide: '' } });
          } else {
            const src = req.body.carbSide;
            const existing = RecipeData.carbSide && typeof RecipeData.carbSide === 'object' ? RecipeData.carbSide : null;
            let nextCarbSide;
            if (src.needs === true) {
              // Editor marks: pending analysis (tracking whether anything actually
              // changed so the AI isn't re-run pointlessly)
              nextCarbSide = {
                needs: true,
                state: 'pending',
                type: typeof src.type === 'string' ? src.type.trim() : '',
                customName: typeof src.customName === 'string' && src.customName.trim() ? src.customName.trim() : undefined
              };
            } else {
              // needs false: AI/user says no carb side — keep it "analyzed"
              // with the note when an analysis exists, otherwise a bare mark
              nextCarbSide = existing && existing.state === 'analyzed'
                ? { ...existing, needs: false }
                : { needs: false, state: 'analyzed' };
            }
            // Also keep prior analysis when the user's marks are unchanged
            // (saves re-running the AI for unrelated edits)
            if (existing
              && existing.state === 'analyzed'
              && existing.needs === nextCarbSide.needs
              && existing.type === nextCarbSide.type
              && (existing.customName || '') === (nextCarbSide.customName || '')) {
              nextCarbSide = existing;
            }
            await Recipe.updateOne({ _id: recipe_id }, { $set: { carbSide: nextCarbSide } });
          }
        }

        if (Object.keys(updateData).length === 0 && req.body.carbSide === undefined && req.body.image === undefined && req.body.folderId === undefined) {
          return res.status(400).json({ res: "No data provided to update" })
        }

        await Recipe.findOneAndUpdate({ _id: recipe_id }, { $set: updateData });

        if (req.body.image !== undefined) {
          if (req.body.image === null || req.body.image === '') {
            // Deletes RecipeImage rows, clears hasImage + any legacy blob and
            // bumps imageVersion so clients drop their cached copy.
            await deleteRecipeImages(recipe_id);
          } else {
            const saved = await saveRecipeImages(recipe_id, req.body.image);
            if (!saved.ok) {
              // Decode failures bail before any write, so the stored image is
              // untouched — say so instead of pretending everything worked.
              return res.status(400).json({
                success: false,
                message: "The recipe was saved, but the image could not be processed and was left unchanged"
              });
            }
          }
        }
        return res.status(200).json({ success: true, message: "Recipe updated successfully" })
      }
    } catch (e) {
      console.log(e)
      return res.status(400).json({ res: "Failed request: " + e.message })
    }  } else if (req.method === "DELETE") {
    await dbConnect()

    let db_id = decoded.id
    let userData = await User.findById(db_id);
    if (userData === undefined) {
      return res.status(400).json({ message: "user not found, please relog" })
    } else if (userData.role !== "admin") {
      return res.status(400).json({ message: "Insufficient Privileges" })
    } else {

      let RecipeData = await Recipe.deleteOne({ _id: recipe_id })
      await deleteRecipeImages(recipe_id)
      return res.status(200).json({ success: true, data: RecipeData, message: "Success" })
    }
  } else {
    return res.status(400).json({ success: false, data: [], message: "Not supported request" })
  }
}
