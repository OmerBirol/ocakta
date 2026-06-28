/**
 * Demo kullanıcı ve tarifleri Oracle'a yükler.
 * Kullanım: cd server && npm run seed
 */
import { readFileSync } from "fs";
import { runInThisContext } from "vm";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { getConnection, saveIngredientsSteps } from "../src/db.js";
import { hashPassword } from "../src/password.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataJsPath = path.join(__dirname, "../../js/data.js");

function loadSeedFromDataJs() {
  const source = readFileSync(dataJsPath, "utf8");
  return runInThisContext(`(function() {\n${source}\nreturn { users: SEED_USERS, recipes: SEED_RECIPES };\n})()`);
}

async function seedUsers(conn, users) {
  for (const user of users) {
    const passwordHash = await hashPassword(user.password);
    await conn.execute(
      `MERGE INTO users u
       USING (SELECT :user_id AS user_id FROM dual) src
       ON (u.user_id = src.user_id)
       WHEN MATCHED THEN UPDATE SET
         email = :email,
         password_hash = :password_hash,
         display_name = :display_name,
         username = :username,
         banner_color = :banner_color,
         avatar_emoji = :avatar_emoji,
         bio = :bio
       WHEN NOT MATCHED THEN INSERT (
         user_id, email, password_hash, display_name, username,
         banner_color, avatar_emoji, bio
       ) VALUES (
         :user_id, :email, :password_hash, :display_name, :username,
         :banner_color, :avatar_emoji, :bio
       )`,
      {
        user_id: user.id,
        email: user.email,
        password_hash: passwordHash,
        display_name: user.displayName,
        username: user.username,
        banner_color: user.bannerColor || "#c45c26",
        avatar_emoji: user.avatarEmoji || "🍳",
        bio: user.bio || "",
      },
      { autoCommit: false }
    );
  }
}

async function seedRecipe(conn, recipe) {
  await conn.execute(
    `DELETE FROM recipe_steps WHERE recipe_id = :id`,
    { id: recipe.id },
    { autoCommit: false }
  );
  await conn.execute(
    `DELETE FROM recipe_ingredients WHERE recipe_id = :id`,
    { id: recipe.id },
    { autoCommit: false }
  );
  await conn.execute(
    `DELETE FROM user_liked_recipes WHERE recipe_id = :id`,
    { id: recipe.id },
    { autoCommit: false }
  );
  await conn.execute(
    `DELETE FROM user_saved_recipes WHERE recipe_id = :id`,
    { id: recipe.id },
    { autoCommit: false }
  );
  await conn.execute(
    `DELETE FROM user_cooked_recipes WHERE recipe_id = :id`,
    { id: recipe.id },
    { autoCommit: false }
  );
  await conn.execute(`DELETE FROM recipes WHERE recipe_id = :id`, { id: recipe.id }, { autoCommit: false });

  await conn.execute(
    `INSERT INTO recipes (
      recipe_id, user_id, title, description, image_url, category,
      prep_time, cook_time, servings, budget, tip, is_private, status, likes_count
    ) VALUES (
      :recipe_id, :user_id, :title, :description, :image_url, :category,
      :prep_time, :cook_time, :servings, :budget, :tip, 0, 'PUBLISHED', :likes_count
    )`,
    {
      recipe_id: recipe.id,
      user_id: recipe.authorId,
      title: recipe.title,
      description: recipe.description || "",
      image_url: recipe.image || "",
      category: recipe.category,
      prep_time: recipe.prepTime || 0,
      cook_time: recipe.cookTime || 0,
      servings: recipe.servings || 1,
      budget: recipe.budget || 0,
      tip: recipe.tip || "",
      likes_count: recipe.likes || 0,
    },
    { autoCommit: false }
  );

  await saveIngredientsSteps(conn, recipe.id, recipe);
}

async function main() {
  const { users, recipes } = loadSeedFromDataJs();
  let conn;
  try {
    conn = await getConnection();
    console.log(`Yükleniyor: ${users.length} kullanıcı, ${recipes.length} tarif...`);
    await seedUsers(conn, users);
    for (const recipe of recipes) {
      await seedRecipe(conn, recipe);
      console.log(`  ✓ ${recipe.title}`);
    }
    await conn.commit();
    console.log("Demo veri hazır. Giriş: elif@ocakta.com / ocakta123");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Seed hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
