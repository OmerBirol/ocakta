import dotenv from "dotenv";
import { getConnection } from "../src/db.js";

dotenv.config();

async function main() {
  let conn;
  try {
    conn = await getConnection();
    const r = await conn.execute(
      `SELECT message_id, user_id, user_message, rag_match_count, provider, created_at
       FROM chat_messages ORDER BY created_at DESC FETCH FIRST 10 ROWS ONLY`
    );
    console.log("chat_messages kayit sayisi (son 10):", r.rows.length);
    for (const row of r.rows) {
      console.log("-", row[0], "| user:", row[1] || "(misafir)", "| matches:", row[3], "| msg:", String(row[2]).slice(0, 40));
    }
  } catch (e) {
    console.error("Hata:", e.message);
    process.exit(1);
  } finally {
    if (conn) await conn.close();
  }
}

main();
