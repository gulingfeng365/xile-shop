-- Candidate, apply ONLY with residential registration schema and quota-aware
-- owner code. No existing records changed. The immutable plan limits new
-- initial allocations by district, settlement class, source cohort and size.
CREATE TABLE world63_residential_urban_limit_v1(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,district TEXT NOT NULL,settlement_class TEXT NOT NULL CHECK(settlement_class IN ('main','satellite','town','village','hamlet','dispersed')),
 cohort TEXT NOT NULL CHECK(cohort IN ('first','append')),household_size INTEGER NOT NULL CHECK(household_size BETWEEN 1 AND 4),limit_count INTEGER NOT NULL CHECK(limit_count>=0),
 plan_sha TEXT NOT NULL CHECK(plan_sha='d66fb01f2cbec3b28da486e3b99ae36fc4b6553f4652d0a22f461852f4a2e735'),
 PRIMARY KEY(epoch_id,epoch_at,district,settlement_class,cohort,household_size)
);
CREATE TABLE world63_residential_urban_home_class_v1(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,home_id TEXT NOT NULL,district TEXT NOT NULL,settlement_class TEXT NOT NULL CHECK(settlement_class IN ('main','satellite','town','village','hamlet','dispersed')),
 plan_sha TEXT NOT NULL CHECK(plan_sha='d66fb01f2cbec3b28da486e3b99ae36fc4b6553f4652d0a22f461852f4a2e735'),PRIMARY KEY(epoch_id,epoch_at,home_id),
 FOREIGN KEY(epoch_id,epoch_at,home_id) REFERENCES world63_residential_unit_registration_v1(epoch_id,epoch_at,home_id)
);
CREATE TABLE world63_residential_urban_quota_use_v1(
 epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL,assignment_id TEXT NOT NULL,home_id TEXT NOT NULL,district TEXT NOT NULL,settlement_class TEXT NOT NULL,cohort TEXT NOT NULL,household_size INTEGER NOT NULL,limit_count INTEGER NOT NULL,plan_sha TEXT NOT NULL,
 PRIMARY KEY(epoch_id,epoch_at,assignment_id),UNIQUE(epoch_id,epoch_at,home_id),
 FOREIGN KEY(epoch_id,epoch_at,assignment_id) REFERENCES world63_residential_family_assignment_v1(epoch_id,epoch_at,assignment_id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TRIGGER world63_residential_urban_quota_use_guard_v1 BEFORE INSERT ON world63_residential_urban_quota_use_v1 BEGIN
 SELECT RAISE(ABORT,'residential_urban_quota_exhausted_or_mismatch') WHERE NOT EXISTS(SELECT 1 FROM world63_residential_urban_limit_v1 l JOIN world63_residential_urban_home_class_v1 h ON h.epoch_id=l.epoch_id AND h.epoch_at=l.epoch_at AND h.district=l.district AND h.settlement_class=l.settlement_class AND h.plan_sha=l.plan_sha
 JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=h.epoch_id AND r.epoch_at=h.epoch_at AND r.home_id=h.home_id AND r.district=h.district
 WHERE l.epoch_id=NEW.epoch_id AND l.epoch_at=NEW.epoch_at AND l.district=NEW.district AND l.settlement_class=NEW.settlement_class AND l.cohort=NEW.cohort AND l.household_size=NEW.household_size AND l.plan_sha=NEW.plan_sha AND l.limit_count=NEW.limit_count AND h.home_id=NEW.home_id
 AND l.limit_count>(SELECT count(*) FROM world63_residential_urban_quota_use_v1 a WHERE a.epoch_id=l.epoch_id AND a.epoch_at=l.epoch_at AND a.district=l.district AND a.settlement_class=l.settlement_class AND a.cohort=l.cohort AND a.household_size=l.household_size));
END;
CREATE TRIGGER world63_residential_assignment_quota_required_v1 BEFORE INSERT ON world63_residential_family_assignment_v1 BEGIN
 SELECT RAISE(ABORT,'residential_urban_quota_required') WHERE NOT EXISTS(SELECT 1 FROM world63_residential_urban_quota_use_v1 a JOIN world63_residential_unit_registration_v1 r ON r.epoch_id=a.epoch_id AND r.epoch_at=a.epoch_at AND r.home_id=a.home_id AND r.district=a.district
 WHERE a.epoch_id=NEW.epoch_id AND a.epoch_at=NEW.epoch_at AND a.assignment_id=NEW.assignment_id AND a.home_id=NEW.home_id AND a.household_size=NEW.member_count
 AND NOT EXISTS(SELECT 1 FROM json_each(NEW.members_json) j WHERE CASE WHEN EXISTS(SELECT 1 FROM society_pop_generated_ranges s,json_each(s.ranges_json) v WHERE s.epoch_id=NEW.epoch_id AND s.epoch_at=NEW.epoch_at AND json_extract(j.value,'$.ordinal') BETWEEN json_extract(v.value,'$[0]') AND json_extract(v.value,'$[1]')) THEN 'first' ELSE 'append' END<>a.cohort));
END;
CREATE TRIGGER world63_residential_urban_limit_v1_update_guard BEFORE UPDATE ON world63_residential_urban_limit_v1 BEGIN SELECT RAISE(ABORT,'immutable residential quota'); END;
CREATE TRIGGER world63_residential_urban_limit_v1_delete_guard BEFORE DELETE ON world63_residential_urban_limit_v1 BEGIN SELECT RAISE(ABORT,'immutable residential quota'); END;
CREATE TRIGGER world63_residential_urban_home_class_v1_update_guard BEFORE UPDATE ON world63_residential_urban_home_class_v1 BEGIN SELECT RAISE(ABORT,'immutable residential quota'); END;
CREATE TRIGGER world63_residential_urban_home_class_v1_delete_guard BEFORE DELETE ON world63_residential_urban_home_class_v1 BEGIN SELECT RAISE(ABORT,'immutable residential quota'); END;
CREATE TRIGGER world63_residential_urban_quota_use_v1_update_guard BEFORE UPDATE ON world63_residential_urban_quota_use_v1 BEGIN SELECT RAISE(ABORT,'immutable residential quota'); END;
CREATE TRIGGER world63_residential_urban_quota_use_v1_delete_guard BEFORE DELETE ON world63_residential_urban_quota_use_v1 BEGIN SELECT RAISE(ABORT,'immutable residential quota'); END;
