import test from "node:test";
import assert from "node:assert/strict";
import {
  estimateNutritionHeuristic,
  estimateCaloriesHeuristic,
  buildNutritionObject,
} from "../src/nutrition.js";

test("200g kuşbaşı + pilav + tereyağ ≈ 650 kcal", () => {
  const ing = ["200 gram kuşbaşı et", "1 su bardağı pilav", "tereyağ"];
  const est = estimateNutritionHeuristic(ing, 1);
  assert.ok(est.calories >= 600 && est.calories <= 700);
  assert.ok(est.protein >= 40 && est.protein <= 60);
  assert.ok(est.carbs >= 45 && est.carbs <= 60);
  assert.ok(est.fat >= 20 && est.fat <= 35);
});

test("estimateCaloriesHeuristic matches calories field", () => {
  const ing = ["2 adet yumurta", "50 g peynir"];
  const est = estimateNutritionHeuristic(ing, 1);
  assert.equal(estimateCaloriesHeuristic(ing, 1), est.calories);
});

test("buildNutritionObject preserves macros", () => {
  const n = buildNutritionObject({
    calories: 400,
    protein: 30,
    carbs: 40,
    fat: 15,
    source: "heuristic",
  });
  assert.equal(n.calories, 400);
  assert.equal(n.protein, 30);
  assert.equal(n.note, "Malzemelere göre tahmini değerler");
});
