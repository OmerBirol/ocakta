import { apiRequest } from "./client";

export async function login(login, password) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: { login, password },
  });
}

export async function register({
  registerMethod = "email",
  email,
  phone,
  password,
  displayName,
  username,
  kvkkAccepted,
}) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: { registerMethod, email, phone, password, displayName, username, kvkkAccepted },
  });
}

export async function verifyAccount(code, token) {
  return apiRequest("/auth/verify", {
    method: "POST",
    body: { code },
    token,
  });
}

export async function resendVerificationCode(token) {
  return apiRequest("/auth/resend-code", { method: "POST", body: {}, token });
}

export async function fetchVerificationStatus(token) {
  return apiRequest("/auth/verification-status", { token });
}

export async function forgotPassword(email) {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    body: { email },
  });
}

export async function resetPassword(token, password) {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    body: { token, password },
  });
}

export async function fetchGoogleConfig() {
  return apiRequest("/auth/google/config");
}

export async function googleAuth({ idToken, intent, kvkkAccepted }) {
  return apiRequest("/auth/google", {
    method: "POST",
    body: { idToken, intent, kvkkAccepted },
  });
}

export async function linkGoogleAccount(idToken, token) {
  return apiRequest("/auth/google/link", {
    method: "POST",
    body: { idToken },
    token,
  });
}
