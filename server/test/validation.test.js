import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isValidEmail,
  validateRegisterBody,
  validateChatMessage,
  validateRecipePayload,
  validateSearchQuery,
  isValidId,
  isValidCategory,
} from "../src/validation.js";

describe("validation", () => {
  it("email doğrulama", () => {
    assert.equal(isValidEmail("test@example.com"), true);
    assert.equal(isValidEmail("bad"), false);
    assert.equal(isValidEmail(""), false);
  });

  it("kayıt doğrulama", () => {
    const ok = validateRegisterBody({
      email: "a@b.com",
      password: "secret1",
      displayName: "Ali",
      kvkkAccepted: true,
    });
    assert.equal(ok.ok, true);

    const bad = validateRegisterBody({ email: "x", password: "1", displayName: "A", kvkkAccepted: true });
    assert.equal(bad.ok, false);

    const noKvkk = validateRegisterBody({
      email: "a@b.com",
      password: "secret1",
      displayName: "Ali",
      kvkkAccepted: false,
    });
    assert.equal(noKvkk.ok, false);
  });

  it("chat mesajı uzunluk sınırı", () => {
    const ok = validateChatMessage("mercimek çorbası", []);
    assert.equal(ok.ok, true);

    const long = validateChatMessage("x".repeat(3000), []);
    assert.equal(long.ok, true);
    assert.ok(long.data.message.length <= 2000);
  });

  it("tarif payload", () => {
    const ok = validateRecipePayload({
      title: "Mercimek Çorbası",
      ingredients: ["mercimek", "soğan"],
      steps: ["Pişir"],
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.data.servings, 1);

    const bad = validateRecipePayload({ title: "A" });
    assert.equal(bad.ok, false);
  });

  it("arama sorgusu kırpma", () => {
    assert.equal(validateSearchQuery("  hello  ", 10), "hello");
    assert.equal(validateSearchQuery("x".repeat(200), 50).length, 50);
  });

  it("id formatı", () => {
    assert.equal(isValidId("seed-4"), true);
    assert.equal(isValidId("bad id!"), false);
  });

  it("kategori doğrulama", () => {
    assert.equal(isValidCategory("hizli"), true);
    assert.equal(isValidCategory("italyan"), true);
    assert.equal(isValidCategory("japon"), true);
    assert.equal(isValidCategory("vegan"), true);
    assert.equal(isValidCategory("mangal"), true);
    assert.equal(isValidCategory("all"), true);
    assert.equal(isValidCategory(""), true);
    assert.equal(isValidCategory("invalid-cat"), false);
  });
});
