-- New independent lending pilot only; one real catalog item, synthetic copy.
CREATE TABLE pop_library_copy (
 epoch TEXT PRIMARY KEY, title TEXT NOT NULL, copy_no TEXT NOT NULL UNIQUE,
 quantity INTEGER NOT NULL CHECK(quantity=1), protective_wraps INTEGER NOT NULL CHECK(protective_wraps>0),
 wrap_cost INTEGER NOT NULL CHECK(wrap_cost>0), budget INTEGER NOT NULL CHECK(budget>=wrap_cost)
) WITHOUT ROWID;
CREATE TABLE pop_library_receipt (
 epoch TEXT NOT NULL REFERENCES pop_library_copy(epoch),
 stage INTEGER NOT NULL CHECK(stage BETWEEN 1 AND 5), actor TEXT NOT NULL,cid TEXT NOT NULL,gen INTEGER NOT NULL,
 assignment_rev INTEGER NOT NULL,employer_rev INTEGER NOT NULL,shift_start INTEGER NOT NULL,
 performed_at INTEGER NOT NULL CHECK(performed_at>=shift_start),scene_rev INTEGER NOT NULL,
 PRIMARY KEY(epoch,stage)
) WITHOUT ROWID;
