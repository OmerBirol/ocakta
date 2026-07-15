import { Router } from "express";
import crypto from "crypto";
import { verifyToken, signToken } from "../jwt.js";
import { getConnection, rowsToObjects, fetchRecipeParts, saveIngredientsSteps } from "../db.js";
import { resolveTileItems } from "../tileImages.js";
import { resolveRecipeImageUrl } from "../recipeImage.js";
import { saveImageDataUrl, deleteUserUploads } from "../uploads.js";
import { newId, fetchRecipeMadeItFeed, fetchActivityFeed, fetchActivityCount } from "../social.js";
import { hashPassword, verifyPassword } from "../password.js";
import { resolveRecipeNutrition, buildNutritionObject, estimateNutritionHeuristic } from "../nutrition.js";
import { chatWithAi, isChatAiEnabled } from "../chatAi.js";
import { fetchRagContext } from "../chatRag.js";
import { logChatMessage } from "../services/chatLogService.js";
import {
  createNotification,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  getRecipeOwnerId,
} from "../notifications.js";
import {
  fetchShoppingList,
  addShoppingItem,
  addRecipeIngredientsToShopping,
  toggleShoppingItem,
  deleteShoppingItem,
  clearCheckedShoppingItems,
  clearAllShoppingItems,
} from "../shopping.js";
import { fetchPantryItems, replacePantryItems, mergePantryItems } from "../pantry.js";
import {
  fetchRecentSearches,
  addRecentSearch,
  clearRecentSearches,
  removeRecentSearch,
} from "../recentSearches.js";
import { fetchUserSettings, updateUserSettings } from "../userSettings.js";
import { addSseClient, removeSseClient } from "../sse.js";
import { requestPasswordReset, completePasswordReset } from "../passwordReset.js";
import {
  normalizePhone,
  phoneLoginEmail,
  isUserVerified,
  isValidPhone,
  issueVerificationCode,
  verifyUserCode,
  verificationFromRow,
  fetchUserVerification,
} from "../verification.js";
import {
  getGoogleClientId,
  verifyGoogleIdToken,
  authenticateGoogleUser,
  linkGoogleToUser,
  verifyGoogleAccountOwnership,
} from "../googleAuth.js";
import { enrichUserAuth, serializeUserRow } from "../userAuth.js";
import {
  appendRecipeSearch,
  appendPantrySearch,
  buildRecipeOrderBy,
  buildPantryOrderBy,
  withPantryMatchSelect,
} from "../search.js";
import { getRequestUserId } from "../middleware/auth.js";
import {
  authLimiter,
  chatLimiter,
  nutritionLimiter,
  writeLimiter,
} from "../middleware/rateLimit.js";
import {
  validateRegisterBody,
  validateLoginBody,
  validateChatMessage,
  validateRecipePayload,
  validateSearchQuery,
  validateReportBody,
  validateProfileUpdate,
  isValidId,
  isValidCategory,
  clientError,
  clipString,
  parseIntBounded,
} from "../validation.js";
import { buildRecipe, getRecipesWithParts, toggleRecipeRelation } from "../services/recipeService.js";
import { upsertRecipeRating, fetchRecipeRatingSummary, removeRecipeRating } from "../services/ratingService.js";
import { getUserDisplayName, getUserStats, getViewerState, getCollectionCounts } from "../services/userService.js";
import { fetchDishOfTheDay } from "../dishOfDay.js";
import {
  listCategories,
  saveRecipeCategories,
  ensureCategory,
} from "../categories.js";

const router = Router();

router.param("id", (req, res, next, id) => {
  if (!isValidId(id)) {
    return res.status(400).json({ error: "Geçersiz kimlik." });
  }
  next();
});

router.get("/api", (_req, res) => {
  res.json({
    app: "Ocakta API",
    stack: "Node.js + Express + Oracle",
    status: "running",
    endpoints: {
      health: "/api/health",
      recipes: "/api/recipes",
      login: "POST /api/auth/login",
      register: "POST /api/auth/register",
    },
    site: "http://localhost:5000",
  });
});

router.get("/api/health", async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    await conn.execute("SELECT 1 FROM DUAL");
    res.json({ status: "ok", database: "oracle", stack: "nodejs" });
  } catch (e) {
    res.status(503).json({ status: "error", database: "oracle", error: clientError(e, "Veritabanı bağlantısı kurulamadı.") });
  } finally {
    if (conn) await conn.close();
  }
});

// Tarif chatbotu — Groq/Gemini + RAG (Ocakta tarif veritabanı)
router.post("/api/chat", chatLimiter, async (req, res) => {
  const parsed = validateChatMessage(req.body?.message, req.body?.history);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const { message, history } = parsed.data;
  const userId = getRequestUserId(req);

  if (!isChatAiEnabled()) {
    return res.status(503).json({ error: "Asistan şu an kullanılamıyor." });
  }

  let ragContext = "";
  let ragMatches = [];
  try {
    const rag = await fetchRagContext(message);
    ragContext = rag.context;
    ragMatches = rag.matches;
  } catch (e) {
    console.error("[chatRag]", e.message);
  }

  const result = await chatWithAi(message, history, ragContext);
  if (result?.reply) {
    logChatMessage({
      userId,
      userMessage: message,
      assistantReply: result.reply,
      ragMatches,
      provider: result.provider || "groq",
    }).catch(() => {});
    return res.json({ reply: result.reply, recipes: ragMatches });
  }
  return res.status(502).json({ error: "Asistan şu an yanıt veremedi, biraz sonra tekrar dene." });
});

router.post("/api/nutrition/estimate", nutritionLimiter, async (req, res) => {
  const data = req.body || {};
  const validated = validateRecipePayload({
    title: data.title || "Tahmin",
    ingredients: data.ingredients || [],
    servings: data.servings || 1,
  });
  if (!validated.ok) return res.status(400).json({ error: validated.error });
  try {
    const result = await resolveRecipeNutrition({
      title: validated.data.title,
      ingredients: validated.data.ingredients,
      servings: validated.data.servings,
    });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  }
});

router.get("/api/recipes", async (req, res) => {
  const category = req.query.category;
  if (category && category !== "all") {
    // Yerleşik veya özel kategori id'si (slug)
    const slugOk = /^[a-z0-9-]{1,50}$/.test(String(category));
    if (!slugOk) return res.status(400).json({ error: "Geçersiz kategori." });
  }
  const q = validateSearchQuery(req.query.q || "", 120).toLowerCase();
  const followingOnly = req.query.following === "1";
  const userId = getRequestUserId(req);
  const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
  const limit = Math.min(48, Math.max(1, parseInt(req.query.limit || "12", 10) || 12));
  const sort = req.query.sort || "newest";
  const offset = (page - 1) * limit;
  const maxTime = parseInt(req.query.maxTime || "", 10);
  const minTime = parseInt(req.query.minTime || "", 10);
  const maxBudget = parseFloat(req.query.maxBudget);
  const minBudget = parseFloat(req.query.minBudget);
  const maxCalories = parseInt(req.query.maxCalories || "", 10);
  const minCalories = parseInt(req.query.minCalories || "", 10);
  const pantryRaw = req.query.ingredients || req.query.pantry || "";
  const pantryMode = req.query.mode === "pantry" || Boolean(String(pantryRaw).trim());

  let sql = `
    SELECT r.*, u.display_name AS author_name, u.username AS author_username
    FROM recipes r
    JOIN users u ON u.user_id = r.user_id
    WHERE r.status = 'PUBLISHED' AND r.is_private = 0
  `;
  const binds = {};

  if (userId) {
    sql += ` AND r.user_id NOT IN (SELECT blocked_id FROM user_blocks WHERE blocker_id = :viewer_block)`;
    binds.viewer_block = userId;
  }

  if (category && category !== "all") {
    sql += ` AND (
      r.category = :category
      OR EXISTS (
        SELECT 1 FROM recipe_categories rc
        WHERE rc.recipe_id = r.recipe_id AND rc.category_id = :category
      )
    )`;
    binds.category = category;
  }
  if (followingOnly) {
    if (!userId) {
      return res.json({ recipes: [], pagination: { page, limit, total: 0, totalPages: 0 } });
    }
    sql += ` AND r.user_id IN (SELECT following_id FROM user_follows WHERE follower_id = :user_id)`;
    binds.user_id = userId;
  }
  let relevanceSql = null;
  let relevanceBinds = {};
  let pantryScoreSql = null;
  let pantryTerms = [];

  if (pantryMode && String(pantryRaw).trim()) {
    const pantryResult = appendPantrySearch(sql, binds, pantryRaw);
    sql = pantryResult.sql;
    Object.assign(binds, pantryResult.binds);
    pantryScoreSql = pantryResult.pantryScoreSql;
    pantryTerms = pantryResult.pantryTerms;
    sql = withPantryMatchSelect(sql, pantryScoreSql);
  } else if (q) {
    const searchResult = appendRecipeSearch(sql, binds, q);
    sql = searchResult.sql;
    Object.assign(binds, searchResult.binds);
    relevanceSql = searchResult.relevanceSql;
    relevanceBinds = searchResult.relevanceBinds || {};
  }
  if (!Number.isNaN(maxTime) && maxTime > 0) {
    sql += " AND (NVL(r.prep_time, 0) + NVL(r.cook_time, 0)) <= :max_time";
    binds.max_time = maxTime;
  }
  if (!Number.isNaN(minTime) && minTime > 0) {
    sql += " AND (NVL(r.prep_time, 0) + NVL(r.cook_time, 0)) >= :min_time";
    binds.min_time = minTime;
  }
  if (!Number.isNaN(maxBudget) && maxBudget > 0) {
    sql += " AND NVL(r.budget, 0) <= :max_budget";
    binds.max_budget = maxBudget;
  }
  if (!Number.isNaN(minBudget) && minBudget > 0) {
    sql += " AND NVL(r.budget, 0) >= :min_budget";
    binds.min_budget = minBudget;
  }
  if (!Number.isNaN(maxCalories) && maxCalories > 0) {
    sql += " AND NVL(r.calories_est, 0) <= :max_calories";
    binds.max_calories = maxCalories;
  }
  if (!Number.isNaN(minCalories) && minCalories > 0) {
    sql += " AND NVL(r.calories_est, 0) >= :min_calories";
    binds.min_calories = minCalories;
  }

  const orderBy = pantryScoreSql ? buildPantryOrderBy(pantryScoreSql) : buildRecipeOrderBy(sort, relevanceSql);

  const countSql = `SELECT COUNT(*) AS total FROM (${sql}) counted`;
  const pageSql = `${sql} ORDER BY ${orderBy} OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`;
  const pageBinds = { ...binds, ...relevanceBinds, offset, limit };

  let conn;
  try {
    conn = await getConnection();
    const countResult = await conn.execute(countSql, binds);
    const total = Number(countResult.rows?.[0]?.[0] || 0);
    const result = await conn.execute(pageSql, pageBinds);
    const rows = rowsToObjects(result.metaData, result.rows || []);
    const recipes = [];

    for (const row of rows) {
      const { ingredients, steps } = await fetchRecipeParts(conn, row.recipe_id);
      recipes.push(buildRecipe(row, ingredients, steps));
    }

    res.json({
      recipes,
      pantryTerms,
      pagination: {
        page,
        limit,
        total,
        totalPages: total ? Math.ceil(total / limit) : 0,
      },
    });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/categories", async (_req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const categories = await listCategories(conn);
    res.json({ categories });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/categories", writeLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const label = String(req.body?.label || req.body?.name || "").trim();
  if (label.length < 2) return res.status(400).json({ error: "Kategori adı en az 2 karakter olmalı." });
  let conn;
  try {
    conn = await getConnection();
    const id = await ensureCategory(
      conn,
      { label, emoji: req.body?.emoji, color: req.body?.color },
      { userId }
    );
    await conn.commit();
    const categories = await listCategories(conn);
    const created = categories.find((c) => c.id === id);
    res.status(201).json({ category: created || { id, label }, categories });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/recipes/dish-of-the-day", async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const recipe = await fetchDishOfTheDay(conn);
    if (!recipe) return res.json({ recipe: null });
    res.json({ recipe });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/uploads", writeLimiter, (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  try {
    const dataUrl = req.body?.data || req.body?.image;
    if (!dataUrl) return res.status(400).json({ error: "Görsel verisi gerekli" });
    const url = saveImageDataUrl(dataUrl, userId);
    res.status(201).json({ url });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get("/api/recipes/:id", async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(
      `SELECT r.*, u.display_name AS author_name FROM recipes r
       JOIN users u ON u.user_id = r.user_id WHERE r.recipe_id = :id`,
      { id: req.params.id }
    );
    if (!result.rows?.length) {
      return res.status(404).json({ error: "Tarif bulunamadı" });
    }
    const row = rowsToObjects(result.metaData, result.rows)[0];
    const { ingredients, steps } = await fetchRecipeParts(conn, req.params.id);
    res.json(buildRecipe(row, ingredients, steps));
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/recipes/:id/rating", async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const viewerId = getRequestUserId(req);
    const rating = await fetchRecipeRatingSummary(conn, req.params.id, viewerId);
    res.json(rating);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/rating", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const score = parseInt(req.body?.score, 10);
  if (score < 1 || score > 5) {
    return res.status(400).json({ error: "Puan 1 ile 5 arasında olmalı." });
  }

  let conn;
  try {
    conn = await getConnection();
    const exists = await conn.execute(`SELECT 1 FROM recipes WHERE recipe_id = :id`, { id: req.params.id });
    if (!exists.rows?.length) {
      return res.status(404).json({ error: "Tarif bulunamadı" });
    }

    await upsertRecipeRating(conn, userId, req.params.id, score);
    await conn.commit();

    const rating = await fetchRecipeRatingSummary(conn, req.params.id, userId);
    res.json({ ...rating, userScore: score });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/like", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const enabled = req.body?.enabled !== false;
  let conn;
  try {
    conn = await getConnection();
    await toggleRecipeRelation(conn, "user_liked_recipes", userId, req.params.id, enabled);
    // recipes.likes_count, trg_liked_count trigger'ı tarafından otomatik
    // güncellenir (bkz. database/13_triggers_procedures.sql)
    await conn.commit();
    const result = await conn.execute(`SELECT likes_count FROM recipes WHERE recipe_id = :id`, { id: req.params.id });
    if (enabled) {
      const ownerId = await getRecipeOwnerId(conn, req.params.id);
      const actorName = await getUserDisplayName(conn, userId);
      const recipeRow = await conn.execute(`SELECT title FROM recipes WHERE recipe_id = :id`, { id: req.params.id });
      const title = recipeRow.rows?.[0]?.[0] || "tarifin";
      await createNotification(conn, {
        userId: ownerId,
        type: "like",
        actorId: userId,
        recipeId: req.params.id,
        message: `${actorName} "${title}" tarifini beğendi`,
      });
      await conn.commit();
    }
    res.json({ liked: enabled, likes: Number(result.rows?.[0]?.[0] || 0) });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/save", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const enabled = req.body?.enabled !== false;
  let conn;
  try {
    conn = await getConnection();
    await toggleRecipeRelation(conn, "user_saved_recipes", userId, req.params.id, enabled);
    await conn.commit();
    res.json({ saved: enabled });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/cooked", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const enabled = req.body?.enabled !== false;
  let conn;
  try {
    conn = await getConnection();
    await toggleRecipeRelation(conn, "user_cooked_recipes", userId, req.params.id, enabled);
    await conn.commit();
    res.json({ cooked: enabled });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/report", writeLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Geçersiz tarif." });

  const parsed = validateReportBody(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const { reason, details } = parsed.data;

  let conn;
  try {
    conn = await getConnection();
    const recipe = await conn.execute(
      `SELECT 1 FROM recipes WHERE recipe_id = :id`,
      { id: req.params.id }
    );
    if (!recipe.rows?.length) {
      return res.status(404).json({ error: "Tarif bulunamadı" });
    }
    await conn.execute(
      `INSERT INTO recipe_reports (report_id, recipe_id, reporter_id, reason, details)
       VALUES (:id, :recipe_id, :reporter_id, :reason, :details)`,
      {
        id: newId("report"),
        recipe_id: req.params.id,
        reporter_id: userId,
        reason,
        details: details || null,
      },
      { autoCommit: true }
    );
    res.status(201).json({ reported: true });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes", writeLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const validated = validateRecipePayload(req.body || {});
  if (!validated.ok) return res.status(400).json({ error: validated.error });
  const data = validated.data;

  const recipeId = data.id && isValidId(data.id) ? data.id : `user-${crypto.randomBytes(6).toString("hex")}`;
  const status = data.status;
  const isPrivate = data.isPrivate ? 1 : 0;
  const fallback = estimateNutritionHeuristic(data.ingredients || [], data.servings || 1);

  let conn;
  try {
    conn = await getConnection();
    const verified = await isUserVerified(conn, userId);
    if (!verified) {
      return res.status(403).json({
        error: "Tarif paylaşmak için telefon doğrulaması yapmalısın.",
        code: "VERIFICATION_REQUIRED",
      });
    }
    const nutritionResult = await resolveRecipeNutrition({
      title: data.title,
      ingredients: data.ingredients || [],
      servings: data.servings || 1,
    });
    const n = nutritionResult.nutrition || buildNutritionObject({ ...fallback, source: "heuristic" });
    const imageUrl = await resolveRecipeImageUrl(data.image, data.title);
    await conn.execute(
      `INSERT INTO recipes (
        recipe_id, user_id, title, description, image_url, category,
        prep_time, cook_time, servings, budget, tip, is_private, status,
        calories_est, protein_est, carbs_est, fat_est, nutrition_source, updated_at
      ) VALUES (
        :recipe_id, :user_id, :title, :description, :image_url, :category,
        :prep_time, :cook_time, :servings, :budget, :tip, :is_private, :status,
        :calories_est, :protein_est, :carbs_est, :fat_est, :nutrition_source, SYSTIMESTAMP
      )`,
      {
        recipe_id: recipeId,
        user_id: userId,
        title: data.title,
        description: data.description || "",
        image_url: imageUrl,
        category: data.category || "kendim",
        prep_time: data.prepTime || 0,
        cook_time: data.cookTime || 0,
        servings: data.servings || 1,
        budget: data.budget || 0,
        tip: data.tip || "",
        is_private: isPrivate,
        status,
        calories_est: n.calories,
        protein_est: n.protein,
        carbs_est: n.carbs,
        fat_est: n.fat,
        nutrition_source: nutritionResult.source === "ai" ? "ai" : "heuristic",
      },
      { autoCommit: false }
    );
    await saveIngredientsSteps(conn, recipeId, data);
    const categoryIds = await saveRecipeCategories(conn, recipeId, data.categories, {
      userId,
      primaryFallback: data.category || "turk",
    });
    if (categoryIds[0]) {
      await conn.execute(
        `UPDATE recipes SET category = :category WHERE recipe_id = :id`,
        { category: categoryIds[0], id: recipeId },
        { autoCommit: false }
      );
    }
    await conn.commit();
    res.status(201).json({ recipe_id: recipeId, id: recipeId, categories: categoryIds });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.put("/api/recipes/:id", writeLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const recipeId = req.params.id;
  if (!isValidId(recipeId)) return res.status(400).json({ error: "Geçersiz tarif." });

  const validated = validateRecipePayload(req.body || {});
  if (!validated.ok) return res.status(400).json({ error: validated.error });
  const data = validated.data;

  let conn;
  try {
    conn = await getConnection();
    const owner = await conn.execute(
      `SELECT user_id FROM recipes WHERE recipe_id = :id`,
      { id: recipeId }
    );
    if (!owner.rows?.length) return res.status(404).json({ error: "Tarif bulunamadı" });
    if (owner.rows[0][0] !== userId) {
      return res.status(403).json({ error: "Yetkisiz" });
    }

    const status = data.status || "PUBLISHED";
    const isPrivate = data.isPrivate ? 1 : 0;
    const nutritionResult = await resolveRecipeNutrition({
      title: data.title,
      ingredients: data.ingredients || [],
      servings: data.servings || 1,
    });
    const fallback = estimateNutritionHeuristic(data.ingredients || [], data.servings || 1);
    const n = nutritionResult.nutrition || buildNutritionObject({ ...fallback, source: "heuristic" });
    const imageUrl = await resolveRecipeImageUrl(data.image, data.title);

    await conn.execute(
      `UPDATE recipes SET
        title = :title, description = :description, image_url = :image_url,
        category = :category, prep_time = :prep_time, cook_time = :cook_time,
        servings = :servings, budget = :budget, tip = :tip,
        is_private = :is_private, status = :status,
        calories_est = :calories_est, protein_est = :protein_est,
        carbs_est = :carbs_est, fat_est = :fat_est,
        nutrition_source = :nutrition_source,
        updated_at = SYSTIMESTAMP
       WHERE recipe_id = :recipe_id`,
      {
        recipe_id: recipeId,
        title: data.title,
        description: data.description || "",
        image_url: imageUrl,
        category: data.category,
        prep_time: data.prepTime || 0,
        cook_time: data.cookTime || 0,
        servings: data.servings || 1,
        budget: data.budget || 0,
        tip: data.tip || "",
        is_private: isPrivate,
        status,
        calories_est: n.calories,
        protein_est: n.protein,
        carbs_est: n.carbs,
        fat_est: n.fat,
        nutrition_source: nutritionResult.source === "ai" ? "ai" : "heuristic",
      },
      { autoCommit: false }
    );
    await conn.execute(`DELETE FROM recipe_ingredients WHERE recipe_id = :id`, { id: recipeId }, { autoCommit: false });
    await conn.execute(`DELETE FROM recipe_steps WHERE recipe_id = :id`, { id: recipeId }, { autoCommit: false });
    await saveIngredientsSteps(conn, recipeId, data);
    const categoryIds = await saveRecipeCategories(conn, recipeId, data.categories, {
      userId,
      primaryFallback: data.category || "turk",
    });
    if (categoryIds[0]) {
      await conn.execute(
        `UPDATE recipes SET category = :category WHERE recipe_id = :recipe_id`,
        { category: categoryIds[0], recipe_id: recipeId },
        { autoCommit: false }
      );
    }
    await conn.commit();
    res.json({ recipe_id: recipeId, categories: categoryIds });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/recipes/:id", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const owner = await conn.execute(
      `SELECT user_id FROM recipes WHERE recipe_id = :id`,
      { id: req.params.id }
    );
    if (!owner.rows?.length) return res.status(404).json({ error: "Tarif bulunamadı" });
    if (owner.rows[0][0] !== userId) {
      return res.status(403).json({ error: "Yetkisiz" });
    }
    await conn.execute(`DELETE FROM recipes WHERE recipe_id = :id`, { id: req.params.id }, { autoCommit: true });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/login", authLimiter, async (req, res) => {
  const parsed = validateLoginBody(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const { password } = parsed.data;
  let conn;
  try {
    conn = await getConnection();
    let result;
    if (parsed.data.loginType === "phone") {
      const phone = normalizePhone(parsed.data.phone);
      result = await conn.execute(
        `SELECT user_id, email, phone, password_hash, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
                email_verified, phone_verified, google_id, auth_provider, kvkk_accepted_at
         FROM users WHERE phone = :phone`,
        { phone }
      );
    } else {
      result = await conn.execute(
        `SELECT user_id, email, phone, password_hash, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
                email_verified, phone_verified, google_id, auth_provider, kvkk_accepted_at
         FROM users WHERE LOWER(email) = :email`,
        { email: parsed.data.email }
      );
    }
    if (!result.rows?.length) {
      return res.status(401).json({ error: "E-posta/telefon veya şifre hatalı" });
    }
    const user = rowsToObjects(result.metaData, result.rows)[0];
    const valid = await verifyPassword(password || "", user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: "E-posta/telefon veya şifre hatalı" });
    }
    const token = signToken(user.user_id);
    const verification = verificationFromRow(user);
    const serialized = serializeUserRow(user, { isSelf: true });
    res.json({ user: { ...serialized, ...verification, isVerified: verification.isVerified }, token });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/auth/google/config", (_req, res) => {
  const clientId = getGoogleClientId();
  if (!clientId) {
    return res.json({ enabled: false });
  }
  res.json({ enabled: true, clientId });
});

router.post("/api/auth/google", authLimiter, async (req, res) => {
  const idToken = String(req.body?.idToken || req.body?.credential || "").trim();
  const intent = req.body?.intent === "register" ? "register" : "login";
  const kvkkAccepted = Boolean(req.body?.kvkkAccepted);

  if (!idToken) {
    return res.status(400).json({ error: "Google oturum bilgisi gerekli." });
  }

  let profile;
  try {
    profile = await verifyGoogleIdToken(idToken);
  } catch (e) {
    return res.status(401).json({ error: e.message });
  }

  let conn;
  try {
    conn = await getConnection();
    const authResult = await authenticateGoogleUser(conn, profile, { intent, kvkkAccepted });
    if (authResult.error) {
      await conn.rollback().catch(() => {});
      return res.status(authResult.status || 400).json({ error: authResult.error });
    }

    await conn.commit();
    const user = authResult.user;
    const token = signToken(user.user_id);
    const verification = verificationFromRow(user);
    const serialized = serializeUserRow(user, { isSelf: true });
    res.json({
      user: {
        ...serialized,
        ...verification,
        isVerified: verification.isVerified,
      },
      token,
      isNewUser: authResult.isNew,
      needsVerification: false,
    });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/google/link", authLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const idToken = String(req.body?.idToken || req.body?.credential || "").trim();
  if (!idToken) {
    return res.status(400).json({ error: "Google oturum bilgisi gerekli." });
  }

  let profile;
  try {
    profile = await verifyGoogleIdToken(idToken);
  } catch (e) {
    return res.status(401).json({ error: e.message });
  }

  let conn;
  try {
    conn = await getConnection();
    const linkResult = await linkGoogleToUser(conn, userId, profile);
    if (linkResult.error) {
      await conn.rollback().catch(() => {});
      return res.status(linkResult.status || 400).json({ error: linkResult.error });
    }
    await conn.commit();
    const verification = verificationFromRow(linkResult.user);
    const serialized = serializeUserRow(linkResult.user, { isSelf: true });
    res.json({
      user: { ...serialized, ...verification, isVerified: verification.isVerified },
      ok: true,
    });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/register", authLimiter, async (req, res) => {
  const parsed = validateRegisterBody(req.body);
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  const { password, displayName, username, registerMethod } = parsed.data;

  const cleanUsername = (username || displayName)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 20);

  const userId = `user-${Date.now()}`;
  const emailNorm = registerMethod === "phone" ? phoneLoginEmail(parsed.data.phone) : parsed.data.email;
  const phoneNorm = registerMethod === "phone" ? normalizePhone(parsed.data.phone) : null;

  let conn;
  try {
    conn = await getConnection();
    const dup = await conn.execute(
      `SELECT email, username, phone FROM users
       WHERE LOWER(email) = :email OR LOWER(username) = :username OR phone = :phone`,
      { email: emailNorm, username: cleanUsername, phone: phoneNorm || "__none__" }
    );
    if (dup.rows?.length) {
      const row = rowsToObjects(dup.metaData, dup.rows)[0];
      if (row.email?.toLowerCase() === emailNorm && registerMethod === "email") {
        return res.status(409).json({ error: "Bu e-posta zaten kayıtlı." });
      }
      if (phoneNorm && row.phone === phoneNorm) {
        return res.status(409).json({ error: "Bu telefon numarası zaten kayıtlı." });
      }
      return res.status(409).json({ error: "Bu kullanıcı adı alınmış." });
    }

    const passwordHash = await hashPassword(password);

    await conn.execute(
      `INSERT INTO users (
        user_id, email, phone, password_hash, display_name, username, banner_color, avatar_emoji, bio,
        email_verified, phone_verified, auth_provider, kvkk_accepted_at
      ) VALUES (
        :user_id, :email, :phone, :password, :display_name, :username, '#c45c26', N'🍳', '',
        :email_verified, :phone_verified, 'local', SYSTIMESTAMP
      )`,
      {
        user_id: userId,
        email: emailNorm,
        phone: phoneNorm,
        password: passwordHash,
        display_name: displayName.trim(),
        username: cleanUsername,
        email_verified: 0,
        phone_verified: 0,
      },
      { autoCommit: false }
    );

    const verifyChannel = registerMethod === "phone" ? "phone" : "email";
    const issued = await issueVerificationCode(conn, userId, verifyChannel, {
      email: registerMethod === "email" ? emailNorm : null,
      phone: phoneNorm,
      displayName: displayName.trim(),
    });
    await conn.commit();

    const token = signToken(userId);
    res.status(201).json({
      user: {
        user_id: userId,
        email: registerMethod === "email" ? emailNorm : null,
        phone: phoneNorm,
        display_name: displayName.trim(),
        username: cleanUsername,
        banner_color: "#c45c26",
        avatar_emoji: "🍳",
        bio: "",
        email_verified: 0,
        phone_verified: 0,
        isVerified: false,
      },
      token,
      needsVerification: true,
      verifyChannel,
      devCode: issued.devCode || undefined,
    });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(e.status || 500).json({ error: e.status ? e.message : clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/verify", authLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const code = String(req.body?.code || "").trim();
  let conn;
  try {
    conn = await getConnection();
    const result = await verifyUserCode(conn, userId, code);
    if (!result.ok) return res.status(400).json({ error: result.error });
    await conn.commit();
    const verification = await fetchUserVerification(conn, userId);
    res.json({ ok: true, ...verification });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/request-phone-verification", authLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const phoneRaw = String(req.body?.phone || "").trim();
  if (!isValidPhone(phoneRaw)) {
    return res.status(400).json({ error: "Geçerli bir telefon numarası gir (05xx xxx xx xx)." });
  }
  const phone = normalizePhone(phoneRaw);
  let conn;
  try {
    conn = await getConnection();
    const dup = await conn.execute(
      `SELECT user_id FROM users WHERE phone = :phone AND user_id != :id`,
      { phone, id: userId }
    );
    if (dup.rows?.length) {
      return res.status(409).json({ error: "Bu telefon numarası başka bir hesapta kayıtlı." });
    }
    const userResult = await conn.execute(
      `SELECT display_name, phone_verified FROM users WHERE user_id = :id`,
      { id: userId }
    );
    const user = rowsToObjects(userResult.metaData, userResult.rows || [])[0];
    if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    if (user.phone_verified === 1 || user.phone_verified === true) {
      return res.json({ ok: true, alreadyVerified: true });
    }
    await conn.execute(
      `UPDATE users SET phone = :phone, phone_verified = 0 WHERE user_id = :id`,
      { phone, id: userId },
      { autoCommit: false }
    );
    const issued = await issueVerificationCode(conn, userId, "phone", {
      phone,
      displayName: user.display_name,
    });
    await conn.commit();
    res.json({ ok: true, channel: "phone", devCode: issued.devCode || undefined });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(e.status || 500).json({ error: e.status ? e.message : clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/resend-code", authLimiter, async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const verification = await fetchUserVerification(conn, userId);
    if (verification.isVerified) {
      return res.json({ ok: true, alreadyVerified: true });
    }
    const userResult = await conn.execute(
      `SELECT email, phone, display_name, phone_verified, email_verified FROM users WHERE user_id = :id`,
      { id: userId }
    );
    const user = rowsToObjects(userResult.metaData, userResult.rows || [])[0];
    if (!user) return res.status(404).json({ error: "Kullanıcı bulunamadı" });

    let channel = "email";
    if (user.phone && !user.phone_verified) channel = "phone";
    else if (user.email && !user.email_verified && !String(user.email).includes("@phone.ocakta.local")) {
      channel = "email";
    } else if (user.phone) channel = "phone";

    const issued = await issueVerificationCode(conn, userId, channel, {
      email: channel === "email" ? user.email : null,
      phone: user.phone,
      displayName: user.display_name,
    });
    await conn.commit();
    res.json({ ok: true, channel, devCode: issued.devCode || undefined });
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(e.status || 500).json({ error: e.status ? e.message : clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/auth/verification-status", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const verification = await fetchUserVerification(conn, userId);
    res.json(verification);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/forgot-password", authLimiter, async (req, res) => {
  const email = clipString(req.body?.email, 254).toLowerCase();
  if (!email) return res.status(400).json({ error: "E-posta gerekli." });
  let conn;
  try {
    conn = await getConnection();
    const result = await requestPasswordReset(conn, email, req);
    res.json(result);
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/auth/reset-password", authLimiter, async (req, res) => {
  const token = clipString(req.body?.token, 200);
  const password = String(req.body?.password || "");
  if (!token) return res.status(400).json({ error: "Token gerekli." });
  if (password.length < 6) return res.status(400).json({ error: "Şifre en az 6 karakter olmalı." });
  if (password.length > 128) return res.status(400).json({ error: "Geçersiz istek." });
  let conn;
  try {
    conn = await getConnection();
    const result = await completePasswordReset(conn, token, password);
    if (!result.ok) return res.status(400).json({ error: result.error });
    res.json(result);
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/users", async (req, res) => {
  const q = validateSearchQuery(req.query.q || "", 80).toLowerCase();
  if (!q) return res.json([]);
  const viewerId = getRequestUserId(req);
  let conn;
  try {
    conn = await getConnection();
    const blockFilter = viewerId
      ? ` AND user_id NOT IN (SELECT blocked_id FROM user_blocks WHERE blocker_id = :viewer)`
      : "";
    const searchBinds = { q_name: `%${q}%`, q_user: `%${q}%`, q_email: `%${q}%` };
    if (viewerId) searchBinds.viewer = viewerId;
    const result = await conn.execute(
      `SELECT user_id, email, display_name, username, banner_color, avatar_emoji, bio, phone_verified
       FROM users
       WHERE (LOWER(display_name) LIKE :q_name
          OR LOWER(username) LIKE :q_user
          OR LOWER(email) LIKE :q_email)${blockFilter}
       FETCH FIRST 20 ROWS ONLY`,
      searchBinds
    );
    const users = rowsToObjects(result.metaData, result.rows || []);
    const enriched = [];
    for (const user of users) {
      const stats = await getUserStats(conn, user.user_id, viewerId);
      enriched.push({ ...user, ...stats });
    }
    res.json(enriched);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/users/featured", async (req, res) => {
  const limit = Math.min(12, Math.max(1, parseInt(req.query.limit || "6", 10) || 6));
  let conn;
  try {
    conn = await getConnection();
    // Etkileşim skoru: toplam beğeni + (puan sayısı x2) + tarif sayısı.
    // Böylece "öne çıkan şef" = en çok etkileşim alan tariflerin sahibi olur.
    const result = await conn.execute(
      `SELECT u.user_id, u.display_name, u.username, u.banner_color, u.avatar_emoji, u.bio,
              COUNT(r.recipe_id) AS recipe_count,
              NVL(SUM(r.likes_count), 0) AS total_likes,
              NVL(SUM(r.rating_count), 0) AS total_ratings,
              (NVL(SUM(r.likes_count), 0) + NVL(SUM(r.rating_count), 0) * 2 + COUNT(r.recipe_id)) AS engagement
       FROM users u
       JOIN recipes r ON r.user_id = u.user_id
         AND r.status = 'PUBLISHED' AND r.is_private = 0
       GROUP BY u.user_id, u.display_name, u.username, u.banner_color, u.avatar_emoji, u.bio
       ORDER BY engagement DESC, COUNT(r.recipe_id) DESC, u.display_name ASC
       FETCH FIRST :limit ROWS ONLY`,
      { limit }
    );
    const users = rowsToObjects(result.metaData, result.rows || []).map((row) => ({
      user_id: row.user_id,
      display_name: row.display_name,
      username: row.username,
      banner_color: row.banner_color,
      avatar_emoji: row.avatar_emoji,
      bio: row.bio,
      recipe_count: Number(row.recipe_count || 0),
      total_likes: Number(row.total_likes || 0),
      total_ratings: Number(row.total_ratings || 0),
      engagement: Number(row.engagement || 0),
    }));
    res.json(users);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/users/:id", async (req, res) => {
  const viewerId = getRequestUserId(req);
  let conn;
  try {
    conn = await getConnection();
    const isSelf = viewerId === req.params.id;
    const cols = isSelf
      ? `user_id, email, phone, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
         email_verified, phone_verified, google_id, auth_provider, kvkk_accepted_at`
      : `user_id, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
         email_verified, phone_verified, auth_provider`;
    const result = await conn.execute(
      `SELECT ${cols} FROM users WHERE user_id = :id`,
      { id: req.params.id }
    );
    if (!result.rows?.length) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    }
    const row = rowsToObjects(result.metaData, result.rows)[0];
    const stats = await getUserStats(conn, req.params.id, viewerId);
    const serialized = serializeUserRow(row, { isSelf });
    const auth = enrichUserAuth(row, { isSelf });
    const verification = verificationFromRow(row);
    res.json({
      user: {
        ...serialized,
        ...stats,
        phone_verified: verification.phoneVerified ? 1 : 0,
        is_verified: verification.isVerified,
        auth_method_label: auth.authMethodLabel,
        has_google_auth: auth.hasGoogleAuth,
        can_link_google: auth.canLinkGoogle,
      },
    });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.put("/api/users/:id", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  if (userId !== req.params.id) return res.status(403).json({ error: "Yetkisiz" });
  if (!isValidId(req.params.id)) return res.status(400).json({ error: "Geçersiz kullanıcı." });

  const parsed = validateProfileUpdate(req.body || {});
  const { displayName, username, bio, bannerColor, avatarEmoji } = parsed.data;
  if (displayName !== undefined && displayName.length < 2) {
    return res.status(400).json({ error: "Görünen ad en az 2 karakter olmalı." });
  }
  if (username !== undefined) {
    const cleanUsername = username
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 20);
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: "Kullanıcı adı en az 3 karakter olmalı." });
    }
  }
  let conn;
  try {
    conn = await getConnection();
    if (username !== undefined) {
      const cleanUsername = username
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_")
        .replace(/_+/g, "_")
        .slice(0, 20);
      const dup = await conn.execute(
        `SELECT user_id FROM users WHERE LOWER(username) = :username AND user_id != :id`,
        { username: cleanUsername, id: userId }
      );
      if (dup.rows?.length) {
        return res.status(409).json({ error: "Bu kullanıcı adı alınmış." });
      }
    }
    await conn.execute(
      `UPDATE users
       SET display_name = COALESCE(:display_name, display_name),
           username = COALESCE(:username, username),
           bio = COALESCE(:bio, bio),
           banner_color = COALESCE(:banner_color, banner_color),
           avatar_emoji = COALESCE(:avatar_emoji, avatar_emoji)
       WHERE user_id = :user_id`,
      {
        user_id: userId,
        display_name: displayName ?? null,
        username:
          username !== undefined
            ? username
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, "_")
                .replace(/_+/g, "_")
                .slice(0, 20)
            : null,
        bio: bio ?? null,
        banner_color: bannerColor ?? null,
        avatar_emoji: avatarEmoji ?? null,
      },
      { autoCommit: true }
    );
    const result = await conn.execute(
      `SELECT user_id, email, phone, display_name, username, banner_color, avatar_emoji, avatar_url, bio,
              email_verified, phone_verified, google_id, auth_provider, kvkk_accepted_at
       FROM users WHERE user_id = :id`,
      { id: userId }
    );
    const row = rowsToObjects(result.metaData, result.rows || [])[0];
    const serialized = serializeUserRow(row, { isSelf: true });
    res.json({ user: serialized });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/users/:id", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  if (userId !== req.params.id) return res.status(403).json({ error: "Yetkisiz" });

  const { password, googleIdToken } = req.body || {};

  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(
      `SELECT password_hash, google_id, auth_provider FROM users WHERE user_id = :id`,
      { id: userId }
    );
    if (!result.rows?.length) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    }
    const row = rowsToObjects(result.metaData, result.rows)[0];
    const authProvider = row.auth_provider || (row.google_id ? "google" : "local");
    const hasGoogle = Boolean(row.google_id);

    if (googleIdToken) {
      const verified = await verifyGoogleAccountOwnership(conn, userId, googleIdToken);
      if (!verified.ok) {
        return res.status(401).json({ error: verified.error });
      }
    } else if (password) {
      const valid = await verifyPassword(password, row.password_hash);
      if (!valid) {
        return res.status(401).json({ error: "Şifre hatalı" });
      }
    } else {
      return res.status(400).json({
        error: hasGoogle
          ? "Hesabı kapatmak için şifreni gir veya Google ile doğrula."
          : "Hesabı kapatmak için şifreni gir.",
        requiresGoogle: hasGoogle,
        authProvider,
      });
    }

    deleteUserUploads(userId);
    await conn.execute(`DELETE FROM users WHERE user_id = :id`, { id: userId }, { autoCommit: true });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/users/:id/recipes", async (req, res) => {
  const viewerId = getRequestUserId(req);
  const includePrivate = req.query.includePrivate === "1" && viewerId === req.params.id;
  let conn;
  try {
    conn = await getConnection();
    const exists = await conn.execute(`SELECT 1 FROM users WHERE user_id = :id`, { id: req.params.id });
    if (!exists.rows?.length) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    }
    let sql = `
      SELECT r.*, u.display_name AS author_name, u.username AS author_username
      FROM recipes r
      JOIN users u ON u.user_id = r.user_id
      WHERE r.user_id = :id
    `;
    if (!includePrivate) {
      sql += ` AND r.status = 'PUBLISHED' AND r.is_private = 0`;
    }
    sql += ` ORDER BY r.created_at DESC`;
    const recipes = await getRecipesWithParts(conn, sql, { id: req.params.id });
    res.json(recipes);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/users/:id/follows", async (req, res) => {
  const type = req.query.type === "following" ? "following" : "followers";
  const viewerId = getRequestUserId(req);
  let conn;
  try {
    conn = await getConnection();
    const exists = await conn.execute(`SELECT 1 FROM users WHERE user_id = :id`, { id: req.params.id });
    if (!exists.rows?.length) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    }
    const sql =
      type === "following"
        ? `SELECT u.user_id, u.email, u.display_name, u.username, u.banner_color, u.avatar_emoji, u.bio, u.phone_verified
           FROM user_follows f
           JOIN users u ON u.user_id = f.following_id
           WHERE f.follower_id = :id
           ORDER BY f.created_at DESC`
        : `SELECT u.user_id, u.email, u.display_name, u.username, u.banner_color, u.avatar_emoji, u.bio, u.phone_verified
           FROM user_follows f
           JOIN users u ON u.user_id = f.follower_id
           WHERE f.following_id = :id
           ORDER BY f.created_at DESC`;

    const result = await conn.execute(sql, { id: req.params.id });
    const users = rowsToObjects(result.metaData, result.rows || []);
    const enriched = [];
    for (const user of users) {
      const stats = await getUserStats(conn, user.user_id, viewerId);
      enriched.push({ ...user, ...stats });
    }
    res.json({ users: enriched, type });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/users/:id/follow", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    if (userId === req.params.id) {
      return res.status(400).json({ error: "Kendini takip edemezsin." });
    }
    const target = await conn.execute(`SELECT 1 FROM users WHERE user_id = :id`, { id: req.params.id });
    if (!target.rows?.length) {
      return res.status(404).json({ error: "Kullanıcı bulunamadı" });
    }
    const existing = await conn.execute(
      `SELECT 1 FROM user_follows WHERE follower_id = :follower AND following_id = :following`,
      { follower: userId, following: req.params.id }
    );
    if (existing.rows?.length) {
      return res.json({ following: true });
    }
    await conn.execute(
      `INSERT INTO user_follows (follower_id, following_id) VALUES (:follower, :following)`,
      { follower: userId, following: req.params.id },
      { autoCommit: false }
    );
    const actorName = await getUserDisplayName(conn, userId);
    await createNotification(conn, {
      userId: req.params.id,
      type: "follow",
      actorId: userId,
      recipeId: null,
      message: `${actorName} seni takip etmeye başladı`,
    });
    await conn.commit();
    res.json({ following: true });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/users/:id/follow", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await conn.execute(
      `DELETE FROM user_follows WHERE follower_id = :follower AND following_id = :following`,
      { follower: userId, following: req.params.id },
      { autoCommit: true }
    );
    res.json({ following: false });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/blocks", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(
      `SELECT u.user_id, u.display_name, u.username, u.avatar_emoji, u.banner_color
       FROM user_blocks b
       JOIN users u ON u.user_id = b.blocked_id
       WHERE b.blocker_id = :id
       ORDER BY b.created_at DESC`,
      { id: userId }
    );
    res.json(rowsToObjects(result.metaData, result.rows || []));
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/users/:id/block", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  if (userId === req.params.id) {
    return res.status(400).json({ error: "Kendini engelleyemezsin." });
  }
  let conn;
  try {
    conn = await getConnection();
    const existing = await conn.execute(
      `SELECT 1 FROM user_blocks WHERE blocker_id = :blocker AND blocked_id = :blocked`,
      { blocker: userId, blocked: req.params.id }
    );
    if (!existing.rows?.length) {
      await conn.execute(
        `INSERT INTO user_blocks (blocker_id, blocked_id) VALUES (:blocker, :blocked)`,
        { blocker: userId, blocked: req.params.id },
        { autoCommit: false }
      );
    }
    // Engelleyince karşılıklı takip ilişkilerini kaldır.
    await conn.execute(
      `DELETE FROM user_follows
       WHERE (follower_id = :a AND following_id = :b)
          OR (follower_id = :b AND following_id = :a)`,
      { a: userId, b: req.params.id },
      { autoCommit: false }
    );
    await conn.commit();
    res.json({ blocked: true });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/users/:id/block", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await conn.execute(
      `DELETE FROM user_blocks WHERE blocker_id = :blocker AND blocked_id = :blocked`,
      { blocker: userId, blocked: req.params.id },
      { autoCommit: true }
    );
    res.json({ blocked: false });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/state", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const state = await getViewerState(conn, userId);
    res.json(state);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/collection/counts", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  let conn;
  try {
    conn = await getConnection();
    const counts = await getCollectionCounts(conn, userId);
    res.json({ counts });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/collection", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const tab = req.query.tab || "all";
  const q = (req.query.q || "").trim().toLowerCase();
  let conn;
  try {
    conn = await getConnection();
    const state = await getViewerState(conn, userId);
    const counts = await getCollectionCounts(conn, userId);

    const collectionQueries = {
      liked: {
        sql: `SELECT r.*, u.display_name AS author_name, u.username AS author_username
              FROM recipes r
              JOIN users u ON u.user_id = r.user_id
              JOIN user_liked_recipes l ON l.recipe_id = r.recipe_id
              WHERE l.user_id = :user_id`,
      },
      cooked: {
        sql: `SELECT r.*, u.display_name AS author_name, u.username AS author_username
              FROM recipes r
              JOIN users u ON u.user_id = r.user_id
              JOIN user_cooked_recipes c ON c.recipe_id = r.recipe_id
              WHERE c.user_id = :user_id`,
      },
      yours: {
        sql: `SELECT r.*, u.display_name AS author_name, u.username AS author_username
              FROM recipes r
              JOIN users u ON u.user_id = r.user_id
              WHERE r.user_id = :user_id`,
      },
      drafts: {
        sql: `SELECT r.*, u.display_name AS author_name, u.username AS author_username
              FROM recipes r
              JOIN users u ON u.user_id = r.user_id
              WHERE r.user_id = :user_id AND r.status = 'DRAFT'`,
      },
      private: {
        sql: `SELECT r.*, u.display_name AS author_name, u.username AS author_username
              FROM recipes r
              JOIN users u ON u.user_id = r.user_id
              WHERE r.user_id = :user_id AND r.is_private = 1 AND r.status = 'PUBLISHED'`,
      },
      all: {
        sql: `SELECT r.*, u.display_name AS author_name, u.username AS author_username
              FROM recipes r
              JOIN users u ON u.user_id = r.user_id
              WHERE r.user_id = :user_id
                 OR EXISTS (
                   SELECT 1 FROM user_liked_recipes l
                   WHERE l.user_id = :user_id AND l.recipe_id = r.recipe_id
                 )`,
      },
    };

    const selected = collectionQueries[tab] || collectionQueries.all;
    let recipes = await getRecipesWithParts(conn, `${selected.sql} ORDER BY r.created_at DESC`, { user_id: userId });
    if (q) {
      recipes = recipes.filter((recipe) => {
        const haystack = [recipe.title, recipe.author, ...(recipe.ingredients || [])].join(" ").toLowerCase();
        return haystack.includes(q);
      });
    }

    res.json({
      recipes,
      counts,
      state,
    });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/tiles/resolve", async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0) return res.json({ items: [] });

  const baseUrl = `${req.protocol}://${req.get("host")}`;
  try {
    const resolved = await resolveTileItems(items.slice(0, 24), baseUrl);
    res.json({ items: resolved });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  }
});

router.get("/api/recipes/:id/made-it", async (req, res) => {
  let conn;
  try {
    conn = await getConnection();
    const items = await fetchRecipeMadeItFeed(conn, req.params.id);
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/made-it", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  const caption = (req.body?.caption || req.body?.body || "").trim().slice(0, 2000);
  let imageUrl = (req.body?.image || "").trim();
  const score = parseInt(req.body?.score, 10);
  const hasScore = score >= 1 && score <= 5;
  if (!caption && !imageUrl && !hasScore) {
    return res.status(400).json({ error: "Puan, fotoğraf veya yorum ekle." });
  }
  if (imageUrl.startsWith("data:")) {
    try {
      imageUrl = saveImageDataUrl(imageUrl, userId);
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
  }

  const madeItId = newId("made");
  let conn;
  try {
    conn = await getConnection();
    const recipe = await conn.execute(`SELECT recipe_id FROM recipes WHERE recipe_id = :id`, {
      id: req.params.id,
    });
    if (!recipe.rows?.length) return res.status(404).json({ error: "Tarif bulunamadı" });

    if (hasScore) {
      await conn.execute(
        `INSERT INTO recipe_made_it (made_it_id, recipe_id, user_id, image_url, caption, score)
         VALUES (:made_it_id, :recipe_id, :user_id, :image_url, :caption, :rating_score)`,
        {
          made_it_id: madeItId,
          recipe_id: req.params.id,
          user_id: userId,
          image_url: imageUrl,
          caption,
          rating_score: score,
        },
        { autoCommit: false }
      );
      await upsertRecipeRating(conn, userId, req.params.id, score);
    } else {
      await conn.execute(
        `INSERT INTO recipe_made_it (made_it_id, recipe_id, user_id, image_url, caption)
         VALUES (:made_it_id, :recipe_id, :user_id, :image_url, :caption)`,
        {
          made_it_id: madeItId,
          recipe_id: req.params.id,
          user_id: userId,
          image_url: imageUrl,
          caption,
        },
        { autoCommit: false }
      );
    }

    const ownerId = await getRecipeOwnerId(conn, req.params.id);
    const actorName = await getUserDisplayName(conn, userId);
    const recipeRow = await conn.execute(`SELECT title FROM recipes WHERE recipe_id = :id`, { id: req.params.id });
    const title = recipeRow.rows?.[0]?.[0] || "tarifin";
    await createNotification(conn, {
      userId: ownerId,
      type: "made_it",
      actorId: userId,
      recipeId: req.params.id,
      message: `${actorName} "${title}" tarifini yaptı`,
    });
    await conn.commit();

    const items = await fetchRecipeMadeItFeed(conn, req.params.id);
    const rating = await fetchRecipeRatingSummary(conn, req.params.id, userId);
    res.status(201).json({ item: items.find((i) => i.id === madeItId), items, rating });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/made-it/:id", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  let conn;
  try {
    conn = await getConnection();
    const row = await conn.execute(
      `SELECT user_id, recipe_id, score FROM recipe_made_it WHERE made_it_id = :id`,
      { id: req.params.id }
    );
    if (!row.rows?.length) return res.status(404).json({ error: "Paylaşım bulunamadı" });
    if (row.rows[0][0] !== userId) return res.status(403).json({ error: "Yetkisiz" });
    const recipeId = row.rows[0][1];
    const score = row.rows[0][2];

    await conn.execute(`DELETE FROM recipe_made_it WHERE made_it_id = :id`, { id: req.params.id }, { autoCommit: false });
    if (score != null) {
      await removeRecipeRating(conn, userId, recipeId);
    }
    await conn.commit();

    const rating = await fetchRecipeRatingSummary(conn, recipeId, userId);
    res.json({ ok: true, rating });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/activity", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  let conn;
  try {
    conn = await getConnection();
    const items = await fetchActivityFeed(conn, userId, 40);
    res.json({ items });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/activity/count", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });

  let conn;
  try {
    conn = await getConnection();
    const count = await fetchActivityCount(conn, userId);
    res.json({ count });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/notifications", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const limit = parseIntBounded(req.query.limit, { min: 1, max: 100, fallback: 40 });
  const offset = parseIntBounded(req.query.offset, { min: 0, max: 10000, fallback: 0 });
  let conn;
  try {
    conn = await getConnection();
    const notifications = await fetchNotifications(conn, userId, limit, offset);
    const unread = await fetchUnreadNotificationCount(conn, userId);
    res.json({ notifications, unread, hasMore: notifications.length >= limit });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/notifications/count", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.json({ unread: 0 });
  let conn;
  try {
    conn = await getConnection();
    const unread = await fetchUnreadNotificationCount(conn, userId);
    res.json({ unread });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/notifications/stream", (req, res) => {
  const token = (req.query.token || "").trim();
  let userId = null;
  try {
    userId = token ? verifyToken(token) : null;
  } catch {
    return res.status(401).end();
  }
  if (!userId) return res.status(401).end();

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  res.write(": connected\n\n");

  addSseClient(userId, res);
  const ping = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(ping);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(ping);
    removeSseClient(userId, res);
  });
});

router.patch("/api/me/notifications/:id/read", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await markNotificationRead(conn, userId, req.params.id);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/me/notifications/read-all", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await markAllNotificationsRead(conn, userId);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/shopping-list", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const items = await fetchShoppingList(conn, userId);
    res.json({ items });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/me/shopping-list", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const content = clipString(req.body?.content, 200);
  if (!content) return res.status(400).json({ error: "Malzeme boş olamaz" });
  let conn;
  try {
    conn = await getConnection();
    const item = await addShoppingItem(conn, userId, content);
    await conn.commit();
    res.status(201).json({ item });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/recipes/:id/shopping-list", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const { ingredients, steps } = await fetchRecipeParts(conn, req.params.id);
    const recipeRow = await conn.execute(`SELECT title FROM recipes WHERE recipe_id = :id`, { id: req.params.id });
    if (!recipeRow.rows?.length) return res.status(404).json({ error: "Tarif bulunamadı" });
    const title = recipeRow.rows[0][0];
    const result = await addRecipeIngredientsToShopping(conn, userId, req.params.id, ingredients, title);
    await conn.commit();
    const items = await fetchShoppingList(conn, userId);
    res.json({ ...result, items });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.patch("/api/me/shopping-list/:id", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await toggleShoppingItem(conn, userId, req.params.id, req.body?.checked !== false);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/me/shopping-list/all", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await clearAllShoppingItems(conn, userId);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/me/shopping-list/:id", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await deleteShoppingItem(conn, userId, req.params.id);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/me/shopping-list", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    await clearCheckedShoppingItems(conn, userId);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/pantry", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const items = await fetchPantryItems(conn, userId);
    res.json({ items });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.put("/api/me/pantry", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  let conn;
  try {
    conn = await getConnection();
    const saved = await replacePantryItems(conn, userId, items);
    await conn.commit();
    res.json({ items: saved });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/me/pantry/merge", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  let conn;
  try {
    conn = await getConnection();
    const saved = await mergePantryItems(conn, userId, items);
    await conn.commit();
    res.json({ items: saved });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/recent-searches", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const type = req.query.type || "recipes";
  let conn;
  try {
    conn = await getConnection();
    const items = await fetchRecentSearches(conn, userId, type);
    res.json({ items, type: type === "users" ? "users" : "recipes" });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.post("/api/me/recent-searches", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const type = req.body?.type || "recipes";
  const query = req.body?.query || req.body?.q || "";
  let conn;
  try {
    conn = await getConnection();
    const items = await addRecentSearch(conn, userId, type, query);
    await conn.commit();
    res.json({ items });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.delete("/api/me/recent-searches", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  const type = req.query.type || "recipes";
  const query = req.query.q || req.query.query || "";
  let conn;
  try {
    conn = await getConnection();
    const items = query
      ? await removeRecentSearch(conn, userId, type, query)
      : await clearRecentSearches(conn, userId, type);
    await conn.commit();
    res.json({ items });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.get("/api/me/settings", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const settings = await fetchUserSettings(conn, userId);
    res.json({ settings });
  } catch (e) {
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});

router.patch("/api/me/settings", async (req, res) => {
  const userId = getRequestUserId(req);
  if (!userId) return res.status(401).json({ error: "Giriş gerekli" });
  let conn;
  try {
    conn = await getConnection();
    const settings = await updateUserSettings(conn, userId, req.body || {});
    await conn.commit();
    res.json({ settings });
  } catch (e) {
    if (conn) await conn.rollback();
    res.status(500).json({ error: clientError(e) });
  } finally {
    if (conn) await conn.close();
  }
});


export default router;
