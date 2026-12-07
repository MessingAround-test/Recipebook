/**
 * Australian Dietary Guidelines food-group tracking.
 *
 * Foods are assigned to one of the five guide groups using the dietary
 * category already stored on IngredientConversion (Fresh Produce / Meat /
 * Seafood / Nuts / Seeds / Dairy / Grains / Pantry, plus the legacy grocery
 * categories) refined with name keywords. Serves are calculated from the
 * food's weight (grams) or energy (kJ for grains).
 */

export type FoodGroupKey =
    | 'vegetables'
    | 'fruit'
    | 'grains'
    | 'meat_alternatives'
    | 'dairy_alternatives';

export interface FoodGroupDef {
    key: FoodGroupKey;
    label: string;
    emoji: string;
    /** Lower bound of the recommendation (women). */
    minServes: number;
    /** Upper bound of the recommendation (men). */
    maxServes: number;
    /** What one serve is measured in. */
    serveUnit: 'g' | 'kJ';
    /** Human readable serve description shown in the UI. */
    serveDescription: string;
    color: string;
}

export const FOOD_GROUPS: Record<FoodGroupKey, FoodGroupDef> = {
    vegetables: {
        key: 'vegetables',
        label: 'Vegetables',
        emoji: '🥬',
        minServes: 5,
        maxServes: 6,
        serveUnit: 'g',
        serveDescription: '75 g',
        color: '#10b981',
    },
    fruit: {
        key: 'fruit',
        label: 'Fruit',
        emoji: '🍎',
        minServes: 2,
        maxServes: 2,
        serveUnit: 'g',
        serveDescription: '150 g',
        color: '#f97316',
    },
    grains: {
        key: 'grains',
        label: 'Grains',
        emoji: '🌾',
        minServes: 4,
        maxServes: 6,
        serveUnit: 'kJ',
        serveDescription: '500 kJ',
        color: '#eab308',
    },
    meat_alternatives: {
        key: 'meat_alternatives',
        label: 'Lean Meat & Alternatives',
        emoji: '🥩',
        minServes: 2.5,
        maxServes: 3,
        serveUnit: 'g',
        serveDescription: '65–170 g',
        color: '#ef4444',
    },
    dairy_alternatives: {
        key: 'dairy_alternatives',
        label: 'Dairy & Alternatives',
        emoji: '🥛',
        minServes: 2.5,
        maxServes: 4,
        serveUnit: 'g',
        serveDescription: '40–250 g',
        color: '#38bdf8',
    },
};

export const FOOD_GROUP_ORDER: FoodGroupKey[] = [
    'vegetables',
    'fruit',
    'grains',
    'meat_alternatives',
    'dairy_alternatives',
];

export interface GroupServe {
    serves: number;
    grams: number;
}

export function blankGroupTotals(): Record<FoodGroupKey, GroupServe> {
    return {
        vegetables: { serves: 0, grams: 0 },
        fruit: { serves: 0, grams: 0 },
        grains: { serves: 0, grams: 0 },
        meat_alternatives: { serves: 0, grams: 0 },
        dairy_alternatives: { serves: 0, grams: 0 },
    };
}

/** Female = lower bound, male = upper bound, other = midpoint. */
export function targetServesForGender(key: FoodGroupKey, gender?: string | null): number {
    const def = FOOD_GROUPS[key];
    if (gender === 'male') return def.maxServes;
    if (gender === 'female') return def.minServes;
    return (def.minServes + def.maxServes) / 2;
}

// ─── Serve weights by subtype ────────────────────────────────────────────────

const MEAT_SERVE_GRAMS = {
    red: 65,
    poultry: 80,
    fish: 100,
    eggs: 120,
    legumes: 150,
    tofu: 170,
    nuts: 30,
    default: 80,
} as const;

const VEGETABLE_SERVE_GRAMS = 75;
const FRUIT_SERVE_GRAMS = 150;

const DAIRY_SERVE_GRAMS = {
    cheese: 40,
    ricotta: 120,
    yoghurt: 200,
    evaporated: 120,
    milk: 250,
    default: 250,
} as const;

// ─── Keyword lists ───────────────────────────────────────────────────────────

const EGG_KEYWORDS = ['egg', 'eggs', 'omelette', 'omelet', 'frittata'];

const NUT_SEED_KEYWORDS = [
    'almond', 'almonds', 'cashew', 'cashews', 'walnut', 'walnuts', 'pecan', 'pecans',
    'pistachio', 'pistachios', 'macadamia', 'macadamias', 'hazelnut', 'hazelnuts',
    'peanut', 'peanuts', 'brazil nut', 'brazil nuts', 'pine nut', 'pine nuts',
    'chestnut', 'chestnuts', 'nuts', 'seed', 'seeds', 'chia', 'flax', 'flaxseed',
    'linseed', 'sesame', 'tahini', 'sunflower seed', 'sunflower seeds', 'pepita',
    'pepitas', 'pumpkin seed', 'pumpkin seeds', 'hemp seed', 'hemp seeds',
    'poppy seed', 'poppy seeds', 'nut butter', 'peanut butter', 'almond butter',
];

const VEGETABLE_KEYWORDS = [
    'carrot', 'carrots', 'broccoli', 'broccolini', 'spinach', 'lettuce', 'rocket',
    'tomato', 'tomatoes', 'cucumber', 'cucumbers', 'capsicum', 'capsicums',
    'bell pepper', 'bell peppers', 'onion', 'onions', 'shallot', 'shallots',
    'zucchini', 'zucchinis', 'cauliflower', 'cabbage', 'kale', 'pumpkin',
    'sweet potato', 'sweet potatoes', 'potato', 'potatoes', 'peas', 'green bean',
    'green beans', 'asparagus', 'celery', 'leek', 'leeks', 'mushroom', 'mushrooms',
    'eggplant', 'eggplants', 'avocado', 'avocados', 'corn', 'bok choy', 'pak choy',
    'snow pea', 'snow peas', 'sugar snap', 'brussels sprout', 'brussels sprouts',
    'beetroot', 'radish', 'radishes', 'squash', 'artichoke', 'artichokes', 'okra',
    'vegetable', 'vegetables', 'greens', 'chard', 'silverbeet', 'turnip', 'turnips',
    'parsnip', 'parsnips', 'swede', 'fennel', 'sprout', 'sprouts', 'watercress',
    'endive', 'radicchio', 'cos lettuce', 'coriander', 'parsley', 'basil', 'mint',
];

const LEGUME_TOFU_KEYWORDS = [
    'lentil', 'lentils', 'chickpea', 'chickpeas', 'chick pea', 'chick peas',
    'split pea', 'split peas', 'tofu', 'tempeh', 'edamame', 'soybean', 'soybeans',
    'soy bean', 'soy beans', 'kidney bean', 'kidney beans', 'black bean',
    'black beans', 'cannellini', 'borlotti', 'haricot', 'navy bean', 'navy beans',
    'pinto bean', 'pinto beans', 'mung bean', 'mung beans', 'bean', 'beans',
    'hummus', 'falafel',
];

const FRUIT_KEYWORDS = [
    'apple', 'apples', 'banana', 'bananas', 'orange', 'oranges', 'mandarin',
    'mandarins', 'berry', 'berries', 'blueberry', 'blueberries', 'strawberry',
    'strawberries', 'raspberry', 'raspberries', 'blackberry', 'blackberries',
    'grape', 'grapes', 'grapefruit', 'grapefruits', 'mango', 'mangoes', 'kiwi',
    'kiwifruit', 'peach', 'peaches', 'nectarine', 'nectarines', 'apricot',
    'apricots', 'pear', 'pears', 'plum', 'plums', 'fig', 'figs', 'watermelon',
    'melon', 'melons', 'rockmelon', 'honeydew', 'pineapple', 'pomegranate',
    'papaya', 'lychee', 'lychees', 'fruit', 'fruits', 'cherry', 'cherries',
    'cranberry', 'cranberries', 'currant', 'currants', 'guava', 'passionfruit',
    'persimmon', 'persimmons', 'rhubarb', 'strawberries', 'tangelo', 'kumquat',
    'mulberry', 'mulberries', 'gooseberry', 'gooseberries', 'lemon', 'lemons',
    'lime', 'limes',
];

const POULTRY_KEYWORDS = ['chicken', 'turkey', 'poultry', 'duck'];
const FISH_KEYWORDS = [
    'fish', 'salmon', 'tuna', 'sardine', 'sardines', 'mackerel', 'prawn',
    'prawns', 'shrimp', 'seafood', 'cod', 'trout', 'barramundi', 'snapper',
    'flathead', 'bream', 'calamari', 'squid', 'mussel', 'mussels', 'oyster',
    'oysters', 'scallop', 'scallops', 'crab', 'lobster',
];

const DAIRY_CHEESE_KEYWORDS = ['cheese', 'cheeses', 'cheddar', 'parmesan', 'feta', 'brie'];
const DAIRY_RICOTTA_KEYWORDS = ['ricotta'];
const DAIRY_YOGHURT_KEYWORDS = ['yoghurt', 'yogurt', 'yoghurts', 'yogurts'];
const DAIRY_EVAPORATED_KEYWORDS = ['evaporated'];
const DAIRY_MILK_KEYWORDS = ['milk', 'soy milk', 'rice milk', 'oat milk', 'almond milk', 'cereal drink'];

// ─── Matching helpers ────────────────────────────────────────────────────────

function tokenize(name: string): string[] {
    return name
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
}

function hasAny(tokens: string[], name: string, keywords: string[]): boolean {
    for (const kw of keywords) {
        if (kw.includes(' ')) {
            if (name.includes(kw)) return true;
            continue;
        }
        for (const t of tokens) {
            if (t === kw || t === `${kw}s` || t === `${kw}es`) return true;
        }
    }
    return false;
}

// ─── Classification ──────────────────────────────────────────────────────────

export interface FoodClassification {
    group: FoodGroupKey;
    /** Weight of one serve in grams (undefined for energy-based grains). */
    serveGrams?: number;
}

const MEAT_CATEGORIES = ['meat', 'meat and seafood'];
const SEAFOOD_CATEGORIES = ['seafood'];
const DAIRY_CATEGORIES = ['dairy', 'dairy and eggs'];
const GRAIN_CATEGORIES = ['grains', 'pasta and grains', 'bakery', 'cereal and breakfast foods'];
const FRESH_CATEGORIES = ['fresh produce'];
const NUT_SEED_CATEGORIES = ['nuts', 'seeds'];

function categorize(normalizedCategory: string): string {
    return normalizedCategory.trim().toLowerCase();
}

/**
 * Assigns a food to an Australian Dietary Guidelines group.
 * Uses the stored dietary/grocery category first, with name keywords to
 * disambiguate fruit vs vegetables and meat/dairy serve subtypes.
 */
export function classifyFood(name: string, category?: string | null): FoodClassification | null {
    const safeName = String(name || '').toLowerCase().trim();
    const tokens = tokenize(safeName);
    const cat = categorize(String(category || ''));

    // 1. Eggs belong with meat alternatives (they often sit in "Dairy").
    if (hasAny(tokens, safeName, EGG_KEYWORDS)) {
        return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.eggs };
    }

    // 2. Nuts and seeds.
    if (hasAny(tokens, safeName, NUT_SEED_KEYWORDS)) {
        return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.nuts };
    }

    // 3. Vegetables first so green beans / peas aren't counted as legumes.
    if (hasAny(tokens, safeName, VEGETABLE_KEYWORDS)) {
        return { group: 'vegetables', serveGrams: VEGETABLE_SERVE_GRAMS };
    }

    // 4. Legumes and tofu (often stored under "Pantry" / "Canned Goods").
    if (hasAny(tokens, safeName, LEGUME_TOFU_KEYWORDS)) {
        if (hasAny(tokens, safeName, ['tofu', 'tempeh'])) {
            return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.tofu };
        }
        return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.legumes };
    }

    // 5. Fruit.
    if (hasAny(tokens, safeName, FRUIT_KEYWORDS)) {
        return { group: 'fruit', serveGrams: FRUIT_SERVE_GRAMS };
    }

    // 6. Category-driven fallbacks.
    if (MEAT_CATEGORIES.includes(cat) || SEAFOOD_CATEGORIES.includes(cat)) {
        if (hasAny(tokens, safeName, FISH_KEYWORDS) || SEAFOOD_CATEGORIES.includes(cat)) {
            return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.fish };
        }
        if (hasAny(tokens, safeName, POULTRY_KEYWORDS)) {
            return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.poultry };
        }
        return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.red };
    }

    if (DAIRY_CATEGORIES.includes(cat)) {
        if (hasAny(tokens, safeName, DAIRY_RICOTTA_KEYWORDS)) {
            return { group: 'dairy_alternatives', serveGrams: DAIRY_SERVE_GRAMS.ricotta };
        }
        if (hasAny(tokens, safeName, DAIRY_CHEESE_KEYWORDS)) {
            return { group: 'dairy_alternatives', serveGrams: DAIRY_SERVE_GRAMS.cheese };
        }
        if (hasAny(tokens, safeName, DAIRY_YOGHURT_KEYWORDS)) {
            return { group: 'dairy_alternatives', serveGrams: DAIRY_SERVE_GRAMS.yoghurt };
        }
        if (hasAny(tokens, safeName, DAIRY_EVAPORATED_KEYWORDS)) {
            return { group: 'dairy_alternatives', serveGrams: DAIRY_SERVE_GRAMS.evaporated };
        }
        if (hasAny(tokens, safeName, DAIRY_MILK_KEYWORDS)) {
            return { group: 'dairy_alternatives', serveGrams: DAIRY_SERVE_GRAMS.milk };
        }
        return { group: 'dairy_alternatives', serveGrams: DAIRY_SERVE_GRAMS.default };
    }

    if (GRAIN_CATEGORIES.includes(cat)) {
        return { group: 'grains' };
    }

    if (FRESH_CATEGORIES.includes(cat)) {
        // Fresh produce with no keyword match — default to vegetables.
        return { group: 'vegetables', serveGrams: VEGETABLE_SERVE_GRAMS };
    }

    if (NUT_SEED_CATEGORIES.includes(cat)) {
        return { group: 'meat_alternatives', serveGrams: MEAT_SERVE_GRAMS.nuts };
    }

    // Pantry / discretionary / unclassified → not counted.
    return null;
}

export interface ItemServeResult {
    group: FoodGroupKey;
    serves: number;
    grams: number;
    /** Grams per serve for the detected subtype (undefined for grains). */
    serveGrams?: number;
    /** Energy per serve in kJ (grains only). */
    serveKj?: number;
}

/**
 * Calculates how many guide serves a single logged item contributes.
 * Grains use the item's energy (500 kJ per serve); everything else uses grams.
 */
export function servesForItem(input: {
    name: string;
    category?: string | null;
    grams?: number | null;
    energy_kcal?: number | null;
}): ItemServeResult | null {
    const { name, category, grams, energy_kcal } = input;
    const classification = classifyFood(name, category);
    if (!classification) return null;

    const gramValue = Number.isFinite(Number(grams)) ? Number(grams) : 0;

    if (classification.group === 'grains') {
        const kj = (Number(energy_kcal) || 0) * 4.184;
        return {
            group: 'grains',
            serves: kj / 500,
            grams: gramValue,
            serveKj: 500,
        };
    }

    const serveGrams = classification.serveGrams;
    if (!serveGrams || serveGrams <= 0) return null;

    return {
        group: classification.group,
        serves: gramValue / serveGrams,
        grams: gramValue,
        serveGrams,
    };
}
