/**
 * Çok kelimeli tarif araması — Oracle LIKE + malzeme/adım alt sorguları
 */
export function parseSearchTerms(q) {
  return String(q || "")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/[%_]/g, ""))
    .filter((t) => t.length >= 2 || /^\d+$/.test(t))
    .slice(0, 8);
}

function buildTermMatchClause(termIndex, term, binds) {
  const pattern = `%${term}%`;
  const keys = {
    title: `st${termIndex}_title`,
    desc: `st${termIndex}_desc`,
    tip: `st${termIndex}_tip`,
    cat: `st${termIndex}_cat`,
    author: `st${termIndex}_author`,
    username: `st${termIndex}_username`,
    ing: `st${termIndex}_ing`,
    step: `st${termIndex}_step`,
  };
  Object.values(keys).forEach((key) => {
    binds[key] = pattern;
  });

  return `(
      LOWER(r.title) LIKE :${keys.title}
      OR LOWER(NVL(r.description, '')) LIKE :${keys.desc}
      OR LOWER(NVL(r.tip, '')) LIKE :${keys.tip}
      OR LOWER(r.category) LIKE :${keys.cat}
      OR LOWER(u.display_name) LIKE :${keys.author}
      OR LOWER(u.username) LIKE :${keys.username}
      OR EXISTS (
        SELECT 1 FROM recipe_ingredients ri
        WHERE ri.recipe_id = r.recipe_id AND LOWER(ri.content) LIKE :${keys.ing}
      )
      OR EXISTS (
        SELECT 1 FROM recipe_steps rs
        WHERE rs.recipe_id = r.recipe_id
          AND LOWER(DBMS_LOB.SUBSTR(rs.instruction, 4000, 1)) LIKE :${keys.step}
      )
    )`;
}

export function appendRecipeSearch(sql, binds, q) {
  const terms = parseSearchTerms(q);
  if (!terms.length) {
    return { sql, binds, relevanceSql: null, relevanceBinds: {} };
  }

  let nextSql = sql;
  const nextBinds = { ...binds };

  terms.forEach((term, index) => {
    nextSql += ` AND ${buildTermMatchClause(index, term, nextBinds)}`;
  });

  const primary = terms[0];
  const relTitle = "search_rel_title";
  const relDesc = "search_rel_desc";
  const relIng = "search_rel_ing";
  const relevanceBinds = {
    [relTitle]: `%${primary}%`,
    [relDesc]: `%${primary}%`,
    [relIng]: `%${primary}%`,
  };

  const relevanceSql = `(
    CASE
      WHEN LOWER(r.title) LIKE :${relTitle} THEN 0
      WHEN EXISTS (
        SELECT 1 FROM recipe_ingredients ri
        WHERE ri.recipe_id = r.recipe_id AND LOWER(ri.content) LIKE :${relIng}
      ) THEN 1
      WHEN LOWER(NVL(r.description, '')) LIKE :${relDesc} THEN 2
      ELSE 3
    END
  )`;

  return {
    sql: nextSql,
    binds: nextBinds,
    relevanceSql,
    relevanceBinds,
  };
}

export function buildRecipeOrderBy(sort, relevanceSql) {
  if (relevanceSql) {
    return `${relevanceSql} ASC, r.likes_count DESC, r.created_at DESC`;
  }
  if (sort === "popular") return "r.likes_count DESC, r.created_at DESC";
  if (sort === "quick") return "(NVL(r.prep_time,0) + NVL(r.cook_time,0)) ASC, r.created_at DESC";
  if (sort === "cheap") return "r.budget ASC, r.created_at DESC";
  return "r.created_at DESC";
}

/** Evde ne var? — virgülle ayrılmış malzemeler */
export function parsePantryIngredients(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((t) => String(t).toLowerCase().trim())
      .map((t) => t.replace(/[%_]/g, ""))
      .filter((t) => t.length >= 2)
      .slice(0, 12);
  }
  return String(raw || "")
    .split(/[,+;]/)
    .map((t) => t.trim().toLowerCase())
    .map((t) => t.replace(/[%_]/g, ""))
    .filter((t) => t.length >= 2)
    .slice(0, 12);
}

export function appendPantrySearch(sql, binds, ingredientsRaw) {
  const terms = parsePantryIngredients(ingredientsRaw);
  if (!terms.length) {
    return { sql, binds, pantryScoreSql: null, pantryTerms: [] };
  }

  let nextSql = sql;
  const nextBinds = { ...binds };

  const orParts = terms.map((term, index) => {
    const key = `pantry_term_${index}`;
    nextBinds[key] = `%${term}%`;
    return `EXISTS (
      SELECT 1 FROM recipe_ingredients ri
      WHERE ri.recipe_id = r.recipe_id AND LOWER(ri.content) LIKE :${key}
    )`;
  });
  nextSql += ` AND (${orParts.join(" OR ")})`;

  const scoreParts = terms.map((term, index) => {
    const key = `pantry_score_${index}`;
    nextBinds[key] = `%${term}%`;
    return `CASE WHEN EXISTS (
      SELECT 1 FROM recipe_ingredients ri
      WHERE ri.recipe_id = r.recipe_id AND LOWER(ri.content) LIKE :${key}
    ) THEN 1 ELSE 0 END`;
  });
  const pantryScoreSql = `(${scoreParts.join(" + ")})`;

  return { sql: nextSql, binds: nextBinds, pantryScoreSql, pantryTerms: terms };
}

export function withPantryMatchSelect(sql, pantryScoreSql) {
  if (!pantryScoreSql) return sql;
  return sql.replace(
    "SELECT r.*, u.display_name AS author_name, u.username AS author_username",
    `SELECT r.*, u.display_name AS author_name, u.username AS author_username, ${pantryScoreSql} AS pantry_match`
  );
}

export function buildPantryOrderBy(pantryScoreSql) {
  return `${pantryScoreSql} DESC, r.likes_count DESC, r.created_at DESC`;
}
