/** Chatbot sohbet kayıtları — Oracle chat_messages tablosu */
import { getConnection } from "../db.js";
import { newId } from "../social.js";

/**
 * @param {object} opts
 * @param {string|null} opts.userId
 * @param {string} opts.userMessage
 * @param {string} opts.assistantReply
 * @param {Array<{recipeId:string,title:string,authorName:string}>} opts.ragMatches
 * @param {string} opts.provider
 */
export async function logChatMessage({
  userId = null,
  userMessage,
  assistantReply,
  ragMatches = [],
  provider = "groq",
}) {
  const conn = await getConnection();
  try {
    const ragJson =
      ragMatches.length > 0
        ? JSON.stringify(ragMatches).slice(0, 2000)
        : null;
    await conn.execute(
      `INSERT INTO chat_messages (
         message_id, user_id, user_message, assistant_reply,
         rag_recipes_json, rag_match_count, provider
       ) VALUES (
         :message_id, :user_id, :user_message, :assistant_reply,
         :rag_recipes_json, :rag_match_count, :provider
       )`,
      {
        message_id: newId("chat"),
        user_id: userId || null,
        user_message: String(userMessage || "").slice(0, 2000),
        assistant_reply: String(assistantReply || ""),
        rag_recipes_json: ragJson,
        rag_match_count: ragMatches.length,
        provider: String(provider || "groq").slice(0, 30),
      },
      { autoCommit: true }
    );
  } catch (e) {
    console.error("[chatLog] kayit hatasi:", e.message);
  } finally {
    await conn.close();
  }
}
