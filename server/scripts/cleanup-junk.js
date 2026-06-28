/**
 * Test / debug kullanıcılarını ve sahte hesapları veritabanından siler.
 *
 * Kullanım:
 *   cd server && npm run cleanup:junk          # önizleme (silmez)
 *   cd server && npm run cleanup:junk -- --apply
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

/** Demo şefler — seed-demo ile gelen hesaplar, asla silinmez */
const PROTECTED_USER_IDS = new Set([
  "user-elif",
  "user-mehmet",
  "user-can",
  "user-zeynep",
  "user-deniz",
  "user-selin",
  "user-burak",
  "user-ece",
  "user-onur",
]);

const JUNK_USERNAME_PATTERNS = [
  /^test_user$/i,
  /^debug_user$/i,
  /^debug/i,
  /^test$/i,
  /^x$/i,
  /^deneme$/i,
  /^recipe_\d+$/i,
  /^[ab]\d{6,}$/i,
  /^a\d+$/i,
  /^b\d+$/i,
];

const JUNK_EMAIL_PATTERNS = [
  /@ocakta\.com$/i,
  /^debug/i,
  /^test@/i,
  /^recipe\d+@/i,
  /^follow[ab]\d+@/i,
  /^x$/i,
];

const JUNK_DISPLAY_PATTERNS = [
  /^test user$/i,
  /^debug user$/i,
  /^recipe user$/i,
  /^deneme/i,
  /^x$/i,
  /^[ab]$/i,
];

function isJunkUser(user) {
  if (PROTECTED_USER_IDS.has(user.user_id)) return false;

  const username = String(user.username || "");
  const email = String(user.email || "");
  const display = String(user.display_name || "");

  if (JUNK_USERNAME_PATTERNS.some((re) => re.test(username))) return true;
  if (JUNK_EMAIL_PATTERNS.some((re) => re.test(email))) return true;
  if (JUNK_DISPLAY_PATTERNS.some((re) => re.test(display))) return true;

  return false;
}

async function main() {
  const apply = process.argv.includes("--apply");
  let conn;

  try {
    conn = await getConnection();
    const result = await conn.execute(
      `SELECT user_id, email, display_name, username,
              (SELECT COUNT(*) FROM recipes r WHERE r.user_id = users.user_id) AS recipe_count
       FROM users
       ORDER BY created_at`
    );

    const all = (result.rows || []).map((row) => ({
      user_id: row[0],
      email: row[1],
      display_name: row[2],
      username: row[3],
      recipe_count: Number(row[4] || 0),
    }));

    const junk = all.filter(isJunkUser);
    const keep = all.filter((u) => !isJunkUser(u));

    console.log(apply ? "=== SİLİNİYOR ===\n" : "=== ÖNİZLEME (silmez) ===\n");
    console.log(`Korunan demo şef: ${PROTECTED_USER_IDS.size}`);
    console.log(`Kalacak kullanıcı: ${keep.length}`);
    console.log(`Silinecek kullanıcı: ${junk.length}\n`);

    if (!junk.length) {
      console.log("Silinecek sahte hesap yok.");
      return;
    }

    for (const user of junk) {
      console.log(
        `  ✗ ${user.display_name} (@${user.username}) — ${user.email} — ${user.recipe_count} tarif`
      );
    }

    if (!apply) {
      console.log("\nSilmek için: npm run cleanup:junk -- --apply");
      return;
    }

    for (const user of junk) {
      await conn.execute(`DELETE FROM users WHERE user_id = :id`, { id: user.user_id }, { autoCommit: false });
      console.log(`  silindi: ${user.username}`);
    }

    await conn.commit();
    console.log(`\n${junk.length} sahte hesap silindi.`);
  } catch (err) {
    if (conn) await conn.rollback();
    console.error("Hata:", err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
