-- Synthetic professional research commission only, dedicated physical D1.
CREATE TABLE pop_research_order (
 epoch TEXT PRIMARY KEY, city INTEGER NOT NULL, product TEXT NOT NULL,
 price INTEGER NOT NULL CHECK(price>=0), material INTEGER NOT NULL CHECK(material>=3),
 unit_cost INTEGER NOT NULL CHECK(unit_cost>=0), opening_float INTEGER NOT NULL CHECK(opening_float>=3*unit_cost)
) WITHOUT ROWID;
CREATE TABLE pop_research_sample (
 epoch TEXT NOT NULL REFERENCES pop_research_order(epoch), ordinal INTEGER NOT NULL CHECK(ordinal BETWEEN 1 AND 3),
 count INTEGER NOT NULL CHECK(count BETWEEN 0 AND 100000), PRIMARY KEY(epoch,ordinal)
) WITHOUT ROWID;
CREATE TABLE pop_research_receipt (
 epoch TEXT NOT NULL REFERENCES pop_research_order(epoch),stage INTEGER NOT NULL CHECK(stage BETWEEN 1 AND 3),
 cid TEXT NOT NULL,actor TEXT NOT NULL,gen INTEGER NOT NULL,assignment_rev INTEGER NOT NULL,employer_rev INTEGER NOT NULL,
 shift_start INTEGER NOT NULL,performed_at INTEGER NOT NULL CHECK(performed_at>=shift_start),scene_rev INTEGER NOT NULL,
 claim INTEGER,approved INTEGER,
 PRIMARY KEY(epoch,stage),CHECK((stage=1 AND claim IS NULL AND approved IS NULL) OR (stage=2 AND claim IS NOT NULL AND approved IS NULL) OR (stage=3 AND claim IS NOT NULL AND approved IN(0,1)))
) WITHOUT ROWID;
