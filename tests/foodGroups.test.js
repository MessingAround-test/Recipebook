const {
    FOOD_GROUPS,
    FOOD_GROUP_ORDER,
    blankGroupTotals,
    classifyFood,
    servesForItem,
    targetServesForGender,
} = require('../lib/foodGroups');

describe('food group configuration', () => {
    test('has all five Australian guideline groups', () => {
        expect(FOOD_GROUP_ORDER).toEqual([
            'vegetables',
            'fruit',
            'grains',
            'meat_alternatives',
            'dairy_alternatives',
        ]);
        FOOD_GROUP_ORDER.forEach(key => expect(FOOD_GROUPS[key]).toBeTruthy());
    });

    test('blank totals start at zero', () => {
        const totals = blankGroupTotals();
        FOOD_GROUP_ORDER.forEach(key => {
            expect(totals[key].serves).toBe(0);
            expect(totals[key].grams).toBe(0);
        });
    });
});

describe('targetServesForGender', () => {
    test('female uses lower bound, male upper, other midpoint', () => {
        expect(targetServesForGender('vegetables', 'female')).toBe(5);
        expect(targetServesForGender('vegetables', 'male')).toBe(6);
        expect(targetServesForGender('vegetables', 'other')).toBe(5.5);
    });

    test('dairy range midpoint', () => {
        expect(targetServesForGender('dairy_alternatives', 'female')).toBe(2.5);
        expect(targetServesForGender('dairy_alternatives', 'male')).toBe(4);
        expect(targetServesForGender('dairy_alternatives', 'other')).toBe(3.25);
    });
});

describe('classifyFood', () => {
    test('eggs go to meat alternatives even when categorised as dairy', () => {
        const result = classifyFood('free range eggs', 'Dairy');
        expect(result).toEqual({ group: 'meat_alternatives', serveGrams: 120 });
    });

    test('nuts are a 30g meat-alternative serve', () => {
        expect(classifyFood('almonds', 'Nuts')).toEqual({ group: 'meat_alternatives', serveGrams: 30 });
    });

    test('tofu and legumes count as meat alternatives from pantry', () => {
        expect(classifyFood('firm tofu', 'Pantry')).toEqual({ group: 'meat_alternatives', serveGrams: 170 });
        expect(classifyFood('brown lentils', 'Pantry')).toEqual({ group: 'meat_alternatives', serveGrams: 150 });
        expect(classifyFood('chickpeas', 'Canned Goods')).toEqual({ group: 'meat_alternatives', serveGrams: 150 });
    });

    test('green beans stay vegetables, not legumes', () => {
        expect(classifyFood('green beans', 'Fresh Produce')).toEqual({ group: 'vegetables', serveGrams: 75 });
        expect(classifyFood('snow peas', 'Fresh Produce')).toEqual({ group: 'vegetables', serveGrams: 75 });
    });

    test('meat subtypes pick the right serve weight', () => {
        expect(classifyFood('chicken breast', 'Meat')).toEqual({ group: 'meat_alternatives', serveGrams: 80 });
        expect(classifyFood('salmon fillet', 'Seafood')).toEqual({ group: 'meat_alternatives', serveGrams: 100 });
        expect(classifyFood('beef mince', 'Meat')).toEqual({ group: 'meat_alternatives', serveGrams: 65 });
    });

    test('dairy subtypes pick the right serve weight', () => {
        expect(classifyFood('cheddar cheese', 'Dairy')).toEqual({ group: 'dairy_alternatives', serveGrams: 40 });
        expect(classifyFood('greek yoghurt', 'Dairy')).toEqual({ group: 'dairy_alternatives', serveGrams: 200 });
        expect(classifyFood('ricotta', 'Dairy')).toEqual({ group: 'dairy_alternatives', serveGrams: 120 });
        expect(classifyFood('full cream milk', 'Dairy')).toEqual({ group: 'dairy_alternatives', serveGrams: 250 });
    });

    test('fresh produce splits into fruit and vegetables', () => {
        expect(classifyFood('banana', 'Fresh Produce')).toEqual({ group: 'fruit', serveGrams: 150 });
        expect(classifyFood('broccoli', 'Fresh Produce')).toEqual({ group: 'vegetables', serveGrams: 75 });
        expect(classifyFood('tomato', 'Fresh Produce')).toEqual({ group: 'vegetables', serveGrams: 75 });
    });

    test('grains category maps to grains', () => {
        expect(classifyFood('wholemeal bread', 'Grains')).toEqual({ group: 'grains' });
        expect(classifyFood('rolled oats', 'Cereal and Breakfast Foods')).toEqual({ group: 'grains' });
    });

    test('discretionary foods are ignored', () => {
        expect(classifyFood('olive oil', 'Pantry')).toBeNull();
        expect(classifyFood('white sugar', 'Pantry')).toBeNull();
    });
});

describe('servesForItem', () => {
    test('vegetables use 75g per serve', () => {
        const r = servesForItem({ name: 'carrot', category: 'Fresh Produce', grams: 150 });
        expect(r.group).toBe('vegetables');
        expect(r.serves).toBeCloseTo(2, 5);
    });

    test('fruit uses 150g per serve', () => {
        const r = servesForItem({ name: 'apple', category: 'Fresh Produce', grams: 150 });
        expect(r.group).toBe('fruit');
        expect(r.serves).toBeCloseTo(1, 5);
    });

    test('grains use 500kJ per serve', () => {
        const kcal = 500 / 4.184;
        const r = servesForItem({ name: 'wholemeal bread', category: 'Grains', grams: 40, energy_kcal: kcal });
        expect(r.group).toBe('grains');
        expect(r.serves).toBeCloseTo(1, 5);
    });

    test('protein alternatives use their subtype weight', () => {
        expect(servesForItem({ name: 'almonds', category: 'Nuts', grams: 30 }).serves).toBeCloseTo(1, 5);
        expect(servesForItem({ name: 'brown lentils', category: 'Pantry', grams: 150 }).serves).toBeCloseTo(1, 5);
    });

    test('dairy uses its subtype weight', () => {
        expect(servesForItem({ name: 'cheddar cheese', category: 'Dairy', grams: 40 }).serves).toBeCloseTo(1, 5);
        expect(servesForItem({ name: 'full cream milk', category: 'Dairy', grams: 250 }).serves).toBeCloseTo(1, 5);
    });

    test('unclassified food returns null', () => {
        expect(servesForItem({ name: 'olive oil', category: 'Pantry', grams: 20 })).toBeNull();
    });
});
