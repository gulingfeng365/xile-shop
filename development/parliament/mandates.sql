-- Isolated development fixture for atomic appointment constraints, NOT a live migration.
-- All keys supplied by server. Tier-level election and an authorised certification
-- must already have been established. No calculation of seat winners or terms.
CREATE TABLE parliament_terms (
  term_id TEXT NOT NULL PRIMARY KEY,
  person_id TEXT NOT NULL CHECK(length(trim(person_id))>0),
  actor_kind TEXT NOT NULL CHECK(actor_kind IN ('player','npc')),
  actor_id TEXT NOT NULL CHECK(length(trim(actor_id))>0),
  tier TEXT NOT NULL CHECK(tier IN ('federal','state','city','district')),
  area TEXT NOT NULL CHECK(length(trim(area))>0),
  slot_class TEXT NOT NULL CHECK(slot_class IN ('independent','other')),
  slot INTEGER NOT NULL CHECK(slot>=1 AND slot<=CASE tier
    WHEN 'federal' THEN iif(slot_class='independent',150,350)
    WHEN 'state' THEN iif(slot_class='independent',100,150)
    WHEN 'city' THEN iif(slot_class='independent',50,100)
    WHEN 'district' THEN iif(slot_class='independent',20,30)
  END),
  started_at INTEGER NOT NULL,
  ended_at INTEGER CHECK(ended_at IS NULL OR ended_at>=started_at)
) STRICT;
CREATE UNIQUE INDEX parliament_current_person ON parliament_terms(person_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX parliament_current_actor ON parliament_terms(actor_kind,actor_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX parliament_current_slot ON parliament_terms(tier,area,slot_class,slot) WHERE ended_at IS NULL;
