import { verifyToken } from "../jwt.js";

export function getRequestUserId(req) {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) {
    try {
      return verifyToken(auth.slice(7));
    } catch {
      return null;
    }
  }
  return null;
}
