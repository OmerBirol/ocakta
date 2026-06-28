/**
 * Veritabanındaki kullanıcıları listeler.
 * Kullanım: cd server && node scripts/list-users.js
 */
import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

async function main() {
  let conn;
  try {
    conn = await getConnection();
    const users = await conn.execute(
      `SELECT u.user_id, u.email, u.display_name, u.username, u.created_at,
              (SELECT COUNT(*) FROM recipes r WHERE r.user_id = u.user_id) AS recipe_count
       FROM users u
       ORDER BY u.created_at`
    );
    console.log("Kullanıcılar:\n");
    for (const row of users.rows || []) {
      console.log(
        `  ${row[2]} (@${row[3]}) — ${row[1]} — ${row[5]} tarif — id: ${row[0]}`
      );
    }
    console.log(`\nToplam: ${users.rows?.length || 0}`);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
