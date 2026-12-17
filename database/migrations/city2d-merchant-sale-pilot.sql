-- Candidate only; standalone pilot schema, never run on production.
CREATE TABLE society_merchant_sale_evidence (
 actor TEXT NOT NULL, request_id TEXT NOT NULL,
 firm INTEGER NOT NULL CHECK(firm >= 0), owner TEXT NOT NULL,
 sector INTEGER NOT NULL, version INTEGER NOT NULL, world_ms INTEGER NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>0),
 before_cash INTEGER NOT NULL, after_cash INTEGER NOT NULL CHECK(after_cash=before_cash+amount),
 before_stock INTEGER NOT NULL CHECK(before_stock>0), after_stock INTEGER NOT NULL CHECK(after_stock=before_stock-1),
 before_items INTEGER NOT NULL, after_items INTEGER NOT NULL CHECK(after_items=before_items+1),
 PRIMARY KEY(actor,request_id)
);
CREATE INDEX society_merchant_sale_owner_period ON society_merchant_sale_evidence(firm,owner,world_ms);
CREATE TRIGGER society_merchant_sale_evidence_matches AFTER INSERT ON society_merchant_sale_evidence BEGIN
 SELECT RAISE(ABORT,'merchant_receipt_mismatch')
 WHERE NOT EXISTS (
  SELECT 1 FROM society_receipts r
  JOIN society_world w ON w.version=r.version
  JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(NEW.firm AS TEXT) AND f.revision=r.version
  JOIN society_entities p ON p.kind='people' AND p.entity_id=r.actor AND p.revision=r.version
  WHERE r.actor=NEW.actor AND r.request_id=NEW.request_id AND r.version=NEW.version AND r.world_ms=NEW.world_ms
    AND r.delta=-NEW.amount AND json_extract(r.command,'$.type')='shop'
    AND json_extract(r.command,'$.firm')=NEW.firm AND json_extract(r.command,'$.price')=NEW.amount
    AND json_extract(f.body,'$.owner')=NEW.owner AND json_extract(f.body,'$.cash')=NEW.after_cash
    AND json_extract(f.body,'$.sector')=NEW.sector AND json_extract(f.body,'$.stock')=NEW.after_stock
    AND json_extract(p.body,'$.bag."' || NEW.sector || '"')=NEW.after_items
 );
END;
