-- Isolated R49 fixture. Contains no stock, prices, accounts or production migration.
CREATE TABLE world63_bike_fixture_catalog (
 sku TEXT PRIMARY KEY CHECK(sku='world-standard-bicycle-v1'),
 price INTEGER NOT NULL CHECK(price BETWEEN 1 AND 100000)
);
CREATE TABLE world63_bike_fixture_stock (
 unit_id TEXT PRIMARY KEY NOT NULL,
 bay_id TEXT NOT NULL UNIQUE, x INTEGER NOT NULL, y INTEGER NOT NULL,
 UNIQUE(x,y)
);
CREATE TABLE world63_bike_fixture_titles (
 user_id TEXT PRIMARY KEY REFERENCES users(id),
 order_item_id TEXT NOT NULL UNIQUE REFERENCES order_items(id),
 unit_id TEXT NOT NULL UNIQUE REFERENCES world63_bike_fixture_stock(unit_id)
);
CREATE TRIGGER world63_bike_fixture_title AFTER INSERT ON order_items
WHEN NEW.product_id='world-standard-bicycle-v1'
BEGIN
 SELECT CASE WHEN NEW.quantity<>1 OR NEW.unit_price<>NEW.subtotal OR NOT EXISTS(
  SELECT 1 FROM world63_bike_fixture_catalog WHERE sku=NEW.product_id AND price=NEW.unit_price
 ) THEN RAISE(ABORT,'bicycle-invalid-order') END;
 SELECT CASE WHEN EXISTS(
  SELECT 1 FROM world63_bike_fixture_titles t JOIN orders o ON o.user_id=t.user_id WHERE o.id=NEW.order_id
 ) THEN RAISE(ABORT,'bicycle-title-already-owned') END;
 INSERT INTO world63_bike_fixture_titles (user_id,order_item_id,unit_id)
 SELECT o.user_id,NEW.id,s.unit_id FROM orders o CROSS JOIN world63_bike_fixture_stock s
 LEFT JOIN world63_bike_fixture_titles t ON t.unit_id=s.unit_id
 WHERE o.id=NEW.order_id AND t.unit_id IS NULL ORDER BY s.unit_id LIMIT 1;
 SELECT CASE WHEN changes()<>1 THEN RAISE(ABORT,'bicycle-sold-out') END;
END;
