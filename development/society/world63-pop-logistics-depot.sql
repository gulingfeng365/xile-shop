CREATE TABLE pop_logistics_manifest (
 bill TEXT PRIMARY KEY,epoch TEXT NOT NULL,city INTEGER NOT NULL,sku TEXT NOT NULL,
 units INTEGER NOT NULL CHECK(units BETWEEN 1 AND 20),fee INTEGER NOT NULL CHECK(fee>=0),
 cost INTEGER NOT NULL CHECK(cost BETWEEN 0 AND fee),opening_float INTEGER NOT NULL CHECK(opening_float>=cost)
) WITHOUT ROWID;
CREATE TABLE pop_logistics_stamp (
 bill TEXT NOT NULL REFERENCES pop_logistics_manifest(bill),step INTEGER NOT NULL CHECK(step BETWEEN 1 AND 4),
 cid TEXT NOT NULL,gen INTEGER NOT NULL CHECK(gen>0),worker TEXT NOT NULL,assignment_rev INTEGER NOT NULL CHECK(assignment_rev>0),
 partner TEXT,partner_gen INTEGER,partner_id TEXT,partner_rev INTEGER,shift_start INTEGER NOT NULL,
 employer_rev INTEGER NOT NULL,at_ms INTEGER NOT NULL CHECK(at_ms>=shift_start),scene_rev INTEGER NOT NULL,
 PRIMARY KEY(bill,step),CHECK((step<3 AND partner IS NULL) OR (step>=3 AND partner IS NOT NULL AND partner<>cid AND partner_id<>worker AND partner_gen>0 AND partner_rev>0))
) WITHOUT ROWID;
