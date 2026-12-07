import dbConnect from '../../../lib/dbConnect';
import DailyLog from '../../../models/DailyLog';
import IngredientConversion from '../../../models/IngredientConversion';
import { verifyToken } from "../../../lib/auth.ts";
import { logAPI } from '../../../lib/logger.ts';

export default async function handler(req, res) {
    const decoded = await verifyToken(req, res);
    if (!decoded) return;
    logAPI(req)

    await dbConnect();

    const { method } = req;
    const userId = decoded.id;

    if (method !== 'GET') {
        res.setHeader('Allow', ['GET']);
        return res.status(405).end(`Method ${method} Not Allowed`);
    }

    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
        return res.status(400).json({ success: false, message: "startDate and endDate are required" });
    }

    try {
        const logs = await DailyLog.find({
            user_id: userId,
            date: {
                $gte: startDate,
                $lte: endDate
            }
        }).sort({ date: 1 }); // Sort chronologically

        // Attach grams + dietary category to each item so the client can
        // compute Australian Dietary Guidelines food-group serves.
        const plainLogs = logs.map(log => log.toObject());

        const names = new Set();
        plainLogs.forEach(log => (log.items || []).forEach(item => {
            if (item.name) names.add(String(item.name).toLowerCase().trim());
        }));

        if (names.size > 0) {
            const conversions = await IngredientConversion.find({
                ingredient_name: { $in: Array.from(names) }
            });
            const convMap = {};
            conversions.forEach(c => { convMap[c.ingredient_name] = c; });

            const { normalizeToGrams } = require('../../../lib/conversion');

            plainLogs.forEach(log => (log.items || []).forEach(item => {
                const key = String(item.name || '').toLowerCase().trim();
                const conv = convMap[key];
                if (!conv) return;
                const { value: grams } = normalizeToGrams(item.quantity_unit, Number(item.quantity), conv.grams_per_each);
                item.grams = grams ?? (String(item.quantity_unit || '').toLowerCase() === 'gram' ? Number(item.quantity) : undefined);
                item.category = conv.category;
            }));
        }

        return res.status(200).json({ success: true, logs: plainLogs });
    } catch (err) {
        console.error("Error fetching daily logs range:", err);
        return res.status(500).json({ success: false, message: err.message });
    }
}
