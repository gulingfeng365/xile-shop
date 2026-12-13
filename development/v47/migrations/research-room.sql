-- New world DB only. One paper holds the immutable calculation and one optional rerun.
CREATE TABLE IF NOT EXISTS xile_research_papers (
 paper TEXT PRIMARY KEY NOT NULL CHECK(length(paper)=36),
 investigator TEXT NOT NULL CHECK(length(investigator)=64),
 created INTEGER NOT NULL,
 day INTEGER NOT NULL CHECK(day=(created+28800000)/86400000),
 startkey TEXT NOT NULL UNIQUE CHECK(length(startkey)=64),
 plan TEXT NOT NULL CHECK(json_valid(plan) AND length(plan)<=300),
 frame TEXT NOT NULL CHECK(length(frame)=150 AND frame NOT GLOB '*[^0123]*'),
 original TEXT NOT NULL CHECK(json_valid(original) AND length(original)<=1200),
 checksum TEXT NOT NULL CHECK(length(checksum)=64),
 published INTEGER CHECK(published>=created),
 publishkey TEXT UNIQUE CHECK(length(publishkey)=64),
 verifier TEXT CHECK(length(verifier)=64 AND verifier<>investigator),
 replayed INTEGER CHECK(replayed>=published),
 replaykey TEXT UNIQUE CHECK(length(replaykey)=64),
 rerun TEXT CHECK(json_valid(rerun) AND length(rerun)<=1200),
 matched INTEGER CHECK(matched IN (0,1)),
 CHECK((published IS NULL)=(publishkey IS NULL)),
 CHECK(replayed IS NULL OR published IS NOT NULL),
 CHECK((replayed IS NULL)=(verifier IS NULL) AND (replayed IS NULL)=(replaykey IS NULL) AND (replayed IS NULL)=(rerun IS NULL) AND (replayed IS NULL)=(matched IS NULL))
);
CREATE INDEX IF NOT EXISTS xile_research_mine ON xile_research_papers(investigator,created DESC);
CREATE INDEX IF NOT EXISTS xile_research_queue ON xile_research_papers(published,paper) WHERE published IS NOT NULL AND replayed IS NULL;
CREATE INDEX IF NOT EXISTS xile_research_limit ON xile_research_papers(investigator,published) WHERE published IS NOT NULL AND replayed IS NULL;
CREATE INDEX IF NOT EXISTS xile_research_replays ON xile_research_papers(verifier,replayed DESC) WHERE verifier IS NOT NULL;
