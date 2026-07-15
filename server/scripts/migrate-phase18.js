/**
 * Faz 18: Çoklu kategori (etiket) + özel kategoriler
 * Kullanım: cd server && npm run migrate:phase18
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

async function run(conn, label, sql, ignoreCodes = []) {
  try {
    await conn.execute(sql);
    console.log(`✓ ${label}`);
  } catch (e) {
    if (ignoreCodes.some((code) => e.message?.includes(code))) {
      console.log(`• ${label} (zaten var, atlandı)`);
    } else {
      throw e;
    }
  }
}

const CATEGORIES_TABLE = `
CREATE TABLE categories (
  category_id   VARCHAR2(50)   PRIMARY KEY,
  label         VARCHAR2(80)   NOT NULL,
  emoji         VARCHAR2(16)   DEFAULT '',
  color         VARCHAR2(20)   DEFAULT '#c45c26',
  is_builtin    NUMBER(1)      DEFAULT 0 NOT NULL,
  created_by    VARCHAR2(50),
  created_at    TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
  CONSTRAINT fk_cat_user FOREIGN KEY (created_by) REFERENCES users(user_id) ON DELETE SET NULL
)`;

const RECIPE_CATEGORIES_TABLE = `
CREATE TABLE recipe_categories (
  recipe_id     VARCHAR2(50)   NOT NULL,
  category_id   VARCHAR2(50)   NOT NULL,
  sort_order    NUMBER(3)      DEFAULT 1 NOT NULL,
  CONSTRAINT pk_recipe_cats PRIMARY KEY (recipe_id, category_id),
  CONSTRAINT fk_rc_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE,
  CONSTRAINT fk_rc_category FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE CASCADE
)`;

const BUILTIN = [
  ["ogrenci", "Öğrenci için", "", "#4a7c59"],
  ["misafir", "Misafir için", "", "#9b59b6"],
  ["kendim", "Kendim için", "", "#3498db"],
  ["butce", "Düşük bütçe", "", "#e67e22"],
  ["hizli", "Hızlı", "", "#e74c3c"],
  ["sporcu", "Sporcu", "", "#16a085"],
  ["mealprep", "Meal prep", "", "#8e44ad"],
  ["cocuk", "Çocuk dostu", "", "#f39c12"],
  ["turk", "Türk mutfağı", "", "#c0392b"],
  ["anadolu", "Anadolu", "", "#a0522d"],
  ["italyan", "İtalyan", "", "#27ae60"],
  ["fransiz", "Fransız", "", "#5dade2"],
  ["yunan", "Yunan", "", "#2980b9"],
  ["ispanyol", "İspanyol", "", "#e74c3c"],
  ["meksika", "Meksika", "", "#e67e22"],
  ["amerikan", "Amerikan", "", "#34495e"],
  ["akdeniz", "Akdeniz", "", "#1abc9c"],
  ["ortadogu", "Orta Doğu", "", "#d4a017"],
  ["balkani", "Balkan", "", "#7d3c98"],
  ["uzakdogu", "Uzak Doğu", "", "#d35400"],
  ["japon", "Japon", "", "#e74c3c"],
  ["kore", "Kore", "", "#c0392b"],
  ["cin", "Çin", "", "#f1c40f"],
  ["hint", "Hint", "", "#e67e22"],
  ["tay", "Tayland", "", "#16a085"],
  ["vejetaryen", "Vejetaryen", "", "#2ecc71"],
  ["vegan", "Vegan", "", "#27ae60"],
  ["glutensiz", "Glutensiz", "", "#b7950b"],
  ["kahvalti", "Kahvaltı", "", "#f5b041"],
  ["corba", "Çorba", "", "#cd6155"],
  ["deniz", "Deniz ürünleri", "", "#2471a3"],
  ["mangal", "Mangal / BBQ", "", "#922b21"],
  ["firin", "Fırın", "", "#a04000"],
  ["sokak", "Sokak lezzeti", "", "#d35400"],
  ["atistirmalik", "Atıştırmalık", "", "#af7ac5"],
  ["tatli", "Tatlı", "", "#e91e63"],
  ["icecek", "İçecek", "", "#5dade2"],
];

async function main() {
  let conn;
  try {
    conn = await getConnection();
    await run(conn, "categories", CATEGORIES_TABLE, ["ORA-00955"]);
    await run(conn, "recipe_categories", RECIPE_CATEGORIES_TABLE, ["ORA-00955"]);
    await run(
      conn,
      "idx_rc_category",
      `CREATE INDEX idx_rc_category ON recipe_categories(category_id)`,
      ["ORA-00955", "ORA-01408"]
    );

    for (const [id, label, emoji, color] of BUILTIN) {
      await conn.execute(
        `MERGE INTO categories c
         USING (SELECT :id AS category_id FROM dual) src
         ON (c.category_id = src.category_id)
         WHEN NOT MATCHED THEN INSERT (category_id, label, emoji, color, is_builtin)
           VALUES (:id, :label, :emoji, :color, 1)
         WHEN MATCHED THEN UPDATE SET
           label = :label, emoji = :emoji, color = :color, is_builtin = 1`,
        { id, label, emoji, color },
        { autoCommit: false }
      );
    }
    console.log(`✓ ${BUILTIN.length} yerleşik kategori`);

    // Mevcut recipes.category → recipe_categories
    await conn.execute(
      `INSERT INTO recipe_categories (recipe_id, category_id, sort_order)
       SELECT r.recipe_id, r.category, 1
       FROM recipes r
       WHERE r.category IS NOT NULL
         AND EXISTS (SELECT 1 FROM categories c WHERE c.category_id = r.category)
         AND NOT EXISTS (
           SELECT 1 FROM recipe_categories rc
           WHERE rc.recipe_id = r.recipe_id AND rc.category_id = r.category
         )`,
      {},
      { autoCommit: false }
    );
    console.log("✓ mevcut tarif kategorileri taşındı");

    await conn.commit();
    console.log("Faz 18 migration tamam.");
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Migration hatası:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
