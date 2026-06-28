/**
 * Düz metin şifreleri bcrypt hash'e çevirir
 * Kullanım: cd server && npm run hash-passwords
 */
import dotenv from "dotenv";
import { getConnection, rowsToObjects } from "../src/db.js";
import { hashPassword, isPasswordHashed } from "../src/password.js";

dotenv.config();

async function main() {
  let conn;
  try {
    conn = await getConnection();
    const result = await conn.execute(`SELECT user_id, password_hash FROM users`);
    const users = rowsToObjects(result.metaData, result.rows || []);
    let updated = 0;
    for (const user of users) {
      if (isPasswordHashed(user.password_hash)) continue;
      const hashed = await hashPassword(user.password_hash);
      await conn.execute(
        `UPDATE users SET password_hash = :hash WHERE user_id = :id`,
        { hash: hashed, id: user.user_id },
        { autoCommit: false }
      );
      updated += 1;
      console.log("✓", user.user_id);
    }
    await conn.commit();
    console.log(`${updated} şifre hash'lendi.`);
  } catch (err) {
    if (conn) await conn.rollback();
    console.error(err.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
