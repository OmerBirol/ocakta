import { apiRequest } from "./client";

export async function sendChatMessage(message, history = [], token) {
  return apiRequest("/chat", {
    method: "POST",
    body: { message, history },
    token,
  });
}
