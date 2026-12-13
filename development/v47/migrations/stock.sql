-- Additive XILE_WORLD_DB migration. This supply cabinet is separate from the paid shop.
CREATE TABLE IF NOT EXISTS xile_stock_moves(
  actor TEXT NOT NULL CHECK(length(actor)=64),
  nonce TEXT NOT NULL CHECK(length(nonce)=64),
  proof TEXT NOT NULL CHECK(length(proof)=64),
  world_day INTEGER NOT NULL,
  world_ms INTEGER NOT NULL,
  real_ms INTEGER NOT NULL,
  op TEXT NOT NULL CHECK(op IN ('claim','shelve','return')),
  sku TEXT NOT NULL CHECK(sku IN ('tissue','oats','water')),
  original TEXT NOT NULL CHECK(length(original)=64),
  PRIMARY KEY(actor,nonce)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS xile_stock_progress ON xile_stock_moves(actor,world_day,op,original);
CREATE INDEX IF NOT EXISTS xile_stock_daily ON xile_stock_moves(world_day,sku,op);
CREATE INDEX IF NOT EXISTS xile_stock_rate ON xile_stock_moves(actor,real_ms DESC);
CREATE UNIQUE INDEX IF NOT EXISTS xile_stock_one_disposition ON xile_stock_moves(original) WHERE op<>'claim';
CREATE TRIGGER IF NOT EXISTS xile_stock_guard
BEFORE INSERT ON xile_stock_moves
BEGIN
  SELECT CASE WHEN (
    SELECT count(*) FROM (SELECT 1 FROM xile_stock_moves WHERE actor=NEW.actor AND real_ms>NEW.real_ms-60000 LIMIT 16)
  )>=16 THEN RAISE(ABORT,'stock-rate') END;
  SELECT CASE WHEN NEW.op='claim' AND (
    NEW.original<>NEW.nonce OR
    EXISTS(SELECT 1 FROM xile_stock_moves s
       WHERE s.actor=NEW.actor AND s.world_day=NEW.world_day AND s.op='claim'
       AND NOT EXISTS(SELECT 1 FROM xile_stock_moves f WHERE f.original=s.nonce AND f.op<>'claim')) OR
    (SELECT count(*) FROM xile_stock_moves s WHERE s.actor=NEW.actor AND s.world_day=NEW.world_day AND s.op='shelve')>=5 OR
    (SELECT count(*) FROM xile_stock_moves s
       WHERE s.world_day=NEW.world_day AND s.sku=NEW.sku AND s.op='claim'
       AND NOT EXISTS(SELECT 1 FROM xile_stock_moves f WHERE f.original=s.nonce AND f.op='return' AND f.op<>'claim')
    ) >= CASE NEW.sku WHEN 'tissue' THEN 5 WHEN 'oats' THEN 4 ELSE 6 END
  ) THEN RAISE(ABORT,'stock-claim') END;
  SELECT CASE WHEN NEW.op<>'claim' AND NOT EXISTS(
    SELECT 1 FROM xile_stock_moves s
      WHERE s.actor=NEW.actor AND s.nonce=NEW.original AND s.op='claim' AND s.world_day=NEW.world_day AND s.sku=NEW.sku
      AND NOT EXISTS(SELECT 1 FROM xile_stock_moves f WHERE f.original=s.nonce AND f.op<>'claim')
      AND (NEW.op='return' OR NEW.world_ms>=s.world_ms+300000)
  ) THEN RAISE(ABORT,'stock-disposition') END;
END;
