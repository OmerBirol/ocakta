-- Faz 7: tarif puanlama
CREATE TABLE recipe_ratings (
  user_id    VARCHAR2(50) NOT NULL,
  recipe_id  VARCHAR2(50) NOT NULL,
  score      NUMBER(1)    NOT NULL,
  created_at TIMESTAMP    DEFAULT SYSTIMESTAMP,
  CONSTRAINT pk_recipe_ratings PRIMARY KEY (user_id, recipe_id),
  CONSTRAINT fk_rr_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_rr_recipe FOREIGN KEY (recipe_id) REFERENCES recipes(recipe_id) ON DELETE CASCADE,
  CONSTRAINT chk_rr_score CHECK (score BETWEEN 1 AND 5)
);

CREATE INDEX idx_recipe_ratings_recipe ON recipe_ratings(recipe_id);

ALTER TABLE recipes ADD rating_avg NUMBER(4,2) DEFAULT 0;
ALTER TABLE recipes ADD rating_count NUMBER DEFAULT 0;
