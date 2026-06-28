import test from "node:test";
import assert from "node:assert/strict";
import { appendRecipeSearch } from "../src/search.js";

test("appendRecipeSearch uses unique bind names per field", () => {
  const baseSql = "SELECT 1 FROM dual WHERE 1=1";
  const { sql, binds } = appendRecipeSearch(baseSql, {}, "ömer");

  const bindKeys = Object.keys(binds);
  assert.ok(bindKeys.length >= 8, "her alan için ayrı bind olmalı");
  assert.ok(sql.includes(":st0_title"));
  assert.ok(sql.includes(":st0_author"));
  assert.ok(!sql.includes(":term"));
});
