/**
 * Mevcut tarifleri başlık/açıklamaya göre yeni mutfak kategorilerine taşır.
 * Kullanım: cd server && npm run reclassify-categories
 */
import dotenv from "dotenv";
import { getConnection, rowsToObjects } from "../src/db.js";

dotenv.config();

const RULES = [
  { id: "japon", keys: ["sushi", "ramen", "miso", "tempura", "teriyaki", "udon", "sashimi", "japon"] },
  { id: "kore", keys: ["kimchi", "bibimbap", "bulgogi", "tteokbokki", "kore", "gochujang"] },
  { id: "cin", keys: ["dim sum", "wonton", "chow mein", "kung pao", "çin"] },
  { id: "hint", keys: ["curry", "masala", "tandoori", "naan", "biryani", "dal", "hint"] },
  { id: "tay", keys: ["pad thai", "tom yum", "green curry", "thai", "tayland"] },
  { id: "italyan", keys: ["pasta", "pizza", "risotto", "lasagna", "lazanya", "pesto", "carbonara", "italyan", "makarna"] },
  { id: "meksika", keys: ["taco", "burrito", "quesadilla", "guacamole", "nachos", "meksika"] },
  { id: "fransiz", keys: ["croissant", "ratatouille", "crepe", "crêpe", "souffle", "fransız", "fransiz"] },
  { id: "yunan", keys: ["moussaka", "musakka", "tzatziki", "souvlaki", "yunan", "feta"] },
  { id: "ispanyol", keys: ["paella", "tapas", "gazpacho", "churro", "ispanyol"] },
  { id: "amerikan", keys: ["burger", "hamburger", "hot dog", "bbq ribs", "amerikan"] },
  { id: "ortadogu", keys: ["falafel", "hummus", "humus", "shawarma", "şavurma", "kebab", "kebap"] },
  { id: "balkani", keys: ["börek", "borek", "cevapi", "balkan"] },
  { id: "anadolu", keys: ["mantı", "manti", "çiğ köfte", "lahmacun", "pide", "kısır", "kisir", "imam bayıldı"] },
  { id: "turk", keys: ["pilav", "köfte", "kofte", "dolma", "sarma", "güveç", "guvec", "türk", "turk"] },
  { id: "akdeniz", keys: ["akdeniz", "zeytinyağlı", "zeytinyagli"] },
  { id: "uzakdogu", keys: ["noodle", "wok", "stir fry", "uzak doğu", "uzakdogu"] },
  { id: "tatli", keys: ["tatlı", "tatli", "kek", "brownie", "cheesecake", "baklava", "sütlaç", "sutlac", "dondurma", "kurabiye"] },
  { id: "corba", keys: ["çorba", "corba", "soup"] },
  { id: "kahvalti", keys: ["kahvaltı", "kahvalti", "omlet", "menemen", "pancake", "yulaf"] },
  { id: "deniz", keys: ["balık", "balik", "karides", "somon", "ton balığı", "midye", "kalamar"] },
  { id: "mangal", keys: ["mangal", "ızgara", "izgara", "bbq", "şiş"] },
  { id: "firin", keys: ["fırın", "firin", "fırında", "firinda"] },
  { id: "sokak", keys: ["dürüm", "durum", "tost", "simit"] },
  { id: "icecek", keys: ["smoothie", "limonata", "çay", "kahve", "içecek", "icecek", "shake"] },
  { id: "vegan", keys: ["vegan"] },
  { id: "vejetaryen", keys: ["vejetaryen", "vegetarian", "etsiz"] },
  { id: "glutensiz", keys: ["glutensiz", "gluten-free"] },
  { id: "sporcu", keys: ["protein", "sporcu"] },
  { id: "mealprep", keys: ["mealprep", "meal prep"] },
];

const LEGACY = new Set(["ogrenci", "misafir", "kendim", "butce", "hizli", "sporcu"]);

function suggest(title, description) {
  const text = `${title || ""} ${description || ""}`.toLocaleLowerCase("tr-TR");
  for (const rule of RULES) {
    if (rule.keys.some((k) => text.includes(k))) return rule.id;
  }
  return null;
}

async function main() {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(
      `SELECT recipe_id, title, description, category FROM recipes`
    );
    const rows = rowsToObjects(result.metaData, result.rows || []);
    let updated = 0;
    let skipped = 0;

    for (const row of rows) {
      const suggested = suggest(row.title, row.description);
      if (!suggested || suggested === row.category) {
        skipped += 1;
        continue;
      }
      // Sadece eski durum kategorilerindekileri veya öneri net olanları taşı
      if (!LEGACY.has(row.category) && !suggested) {
        skipped += 1;
        continue;
      }
      await conn.execute(
        `UPDATE recipes SET category = :category WHERE recipe_id = :id`,
        { category: suggested, id: row.recipe_id },
        { autoCommit: false }
      );
      console.log(`✓ ${row.title}: ${row.category} → ${suggested}`);
      updated += 1;
    }

    await conn.commit();
    console.log(`\nTamam: ${updated} güncellendi, ${skipped} atlandı.`);
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Hata:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
