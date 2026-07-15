import oracledb from "oracledb";
import dotenv from "dotenv";

dotenv.config();

oracledb.fetchAsString = [oracledb.CLOB];

function env(name, fallback = "") {
  const v = process.env[name] ?? fallback;
  return typeof v === "string" ? v.replace(/^["']|["']$/g, "") : v;
}

function getDbConfig() {
  const host = env("ORACLE_HOST", "localhost");
  const port = parseInt(env("ORACLE_PORT", "1521"), 10);
  const sid = env("ORACLE_SID", "XE");

  return {
    user: env("ORACLE_USER", "C##OCAKTA"),
    password: env("ORACLE_PASSWORD", "ocakta123"),
    connectString:
      env("ORACLE_CONNECT_STRING") ||
      `(DESCRIPTION=(ADDRESS=(PROTOCOL=TCP)(HOST=${host})(PORT=${port}))(CONNECT_DATA=(SID=${sid})))`,
  };
}

export async function getConnection() {
  const { user, password, connectString } = getDbConfig();
  return oracledb.getConnection({ user, password, connectString });
}

export function rowsToObjects(metaData, rows) {
  const cols = metaData.map((c) => c.name.toLowerCase());
  return rows.map((row) => {
    const obj = {};
    row.forEach((val, i) => {
      let v = val;
      if (v && typeof v === "object" && v instanceof Date) {
        v = v.toISOString();
      }
      if (typeof v === "string" && cols[i] === "description") {
        // CLOB already string from oracledb
      }
      obj[cols[i]] = v;
    });
    return obj;
  });
}

export function recipeFromRow(row, ingredients = [], steps = []) {
  const servings = Number(row.servings || 1);
  const caloriesEst = Number(row.calories_est || 0);
  return {
    id: row.recipe_id,
    authorId: row.user_id,
    author: row.author_name || "",
    title: row.title,
    description: row.description || "",
    image: row.image_url || "",
    category: row.category,
    categories: Array.isArray(row.categories) && row.categories.length
      ? row.categories
      : row.category
        ? [row.category]
        : [],
    prepTime: Number(row.prep_time || 0),
    cookTime: Number(row.cook_time || 0),
    servings,
    budget: Number(row.budget || 0),
    tip: row.tip || "",
    likes: Number(row.likes_count || 0),
    ratingAvg: Number(row.rating_avg || 0),
    ratingCount: Number(row.rating_count || 0),
    isPrivate: Boolean(row.is_private),
    calories: caloriesEst,
    ingredients,
    steps,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
  };
}

export async function fetchRecipeParts(conn, recipeId) {
  const ingResult = await conn.execute(
    `SELECT content FROM recipe_ingredients WHERE recipe_id = :id ORDER BY sort_order`,
    { id: recipeId }
  );
  const ingredients = (ingResult.rows || []).map((r) => r[0]);

  const stepResult = await conn.execute(
    `SELECT instruction FROM recipe_steps WHERE recipe_id = :id ORDER BY step_number`,
    { id: recipeId }
  );
  const steps = (stepResult.rows || []).map((r) => r[0]);

  return { ingredients, steps };
}

export async function saveIngredientsSteps(conn, recipeId, data) {
  for (let i = 0; i < (data.ingredients || []).length; i++) {
    await conn.execute(
      `INSERT INTO recipe_ingredients (recipe_id, sort_order, content) VALUES (:recipe_id, :sort_order, :content)`,
      { recipe_id: recipeId, sort_order: i + 1, content: data.ingredients[i] },
      { autoCommit: false }
    );
  }
  for (let i = 0; i < (data.steps || []).length; i++) {
    await conn.execute(
      `INSERT INTO recipe_steps (recipe_id, step_number, instruction) VALUES (:recipe_id, :step_number, :instruction)`,
      { recipe_id: recipeId, step_number: i + 1, instruction: data.steps[i] },
      { autoCommit: false }
    );
  }
}
