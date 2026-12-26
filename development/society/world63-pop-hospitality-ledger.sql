-- Private isolated meal preparation rehearsal only. No formal accounts, shop
-- assets, existing retail pilot balances, food effects or public cash touched.
CREATE TABLE pop_hospitality_order (
 epoch TEXT PRIMARY KEY, city INTEGER NOT NULL, product TEXT NOT NULL,
 portions INTEGER NOT NULL CHECK(portions=2), price INTEGER NOT NULL CHECK(price>=0),
 ingredients INTEGER NOT NULL CHECK(ingredients>=portions), ingredient_cost INTEGER NOT NULL CHECK(ingredient_cost>=0),
 opening_float INTEGER NOT NULL CHECK(opening_float>=ingredient_cost*portions)
) WITHOUT ROWID;
CREATE TABLE pop_hospitality_receipt (
 epoch TEXT NOT NULL REFERENCES pop_hospitality_order(epoch),
 stage INTEGER NOT NULL CHECK(stage BETWEEN 1 AND 3),cid TEXT NOT NULL,actor TEXT NOT NULL,gen INTEGER NOT NULL,
 assignment_rev INTEGER NOT NULL,employer_rev INTEGER NOT NULL,shift_start INTEGER NOT NULL,
 performed_at INTEGER NOT NULL CHECK(performed_at>=shift_start),scene_rev INTEGER NOT NULL,
 PRIMARY KEY(epoch,stage)
) WITHOUT ROWID;
