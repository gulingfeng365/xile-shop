-- Additive nutrition receipt ledger. No existing order, balance or player rows are rewritten.
CREATE TABLE IF NOT EXISTS nutrition_consumption (
  seq INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL CHECK (length(request_id) = 36),
  product_id TEXT NOT NULL CHECK (length(product_id) BETWEEN 1 AND 80),
  food_kind TEXT NOT NULL CHECK (food_kind IN ('food', 'drink')),
  quantity INTEGER NOT NULL CHECK (typeof(quantity) = 'integer' AND quantity BETWEEN 1 AND 10),
  satiation_delta INTEGER NOT NULL CHECK (typeof(satiation_delta) = 'integer' AND satiation_delta BETWEEN -100 AND 100),
  thirst_delta INTEGER NOT NULL CHECK (typeof(thirst_delta) = 'integer' AND thirst_delta BETWEEN -100 AND 100),
  satiation_after INTEGER NOT NULL CHECK (typeof(satiation_after) = 'integer' AND satiation_after BETWEEN 0 AND 100),
  thirst_after INTEGER NOT NULL CHECK (typeof(thirst_after) = 'integer' AND thirst_after BETWEEN 0 AND 100),
  created_at TEXT NOT NULL,
  UNIQUE (user_id, request_id)
);
CREATE INDEX IF NOT EXISTS nutrition_consumption_user_latest ON nutrition_consumption(user_id, seq DESC);
CREATE INDEX IF NOT EXISTS nutrition_consumption_user_product ON nutrition_consumption(user_id, product_id);
CREATE INDEX IF NOT EXISTS order_items_order_product ON order_items(order_id, product_id);
