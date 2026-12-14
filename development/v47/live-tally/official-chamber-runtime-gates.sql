-- Apply only to the World D1 after official-chamber-launch-authority.sql.
-- With the real production law, a nomination requires the eligibility release
-- pin and a ballot seal requires both pins. A pin is necessary, not sufficient:
-- the runtime still validates the independent signatures and exact manifests.
CREATE TRIGGER IF NOT EXISTS xile_chamber_official_nomination_pin
BEFORE INSERT ON xile_chamber_nomination
WHEN EXISTS(SELECT 1 FROM xile_chamber_contest WHERE contest_id=NEW.contest_id
  AND rule_version='xile-civic-ballot-policy-2026-12-14')
 AND NOT EXISTS(SELECT 1 FROM xile_chamber_release_pin WHERE contest_id=NEW.contest_id AND kind='eligibility')
BEGIN SELECT RAISE(ABORT,'xile_chamber_signed_eligibility_required'); END;

CREATE TRIGGER IF NOT EXISTS xile_chamber_official_seal_pins
BEFORE INSERT ON xile_chamber_ballot_seal
WHEN EXISTS(SELECT 1 FROM xile_chamber_contest WHERE contest_id=NEW.contest_id
  AND rule_version='xile-civic-ballot-policy-2026-12-14')
 AND (SELECT count(*) FROM xile_chamber_release_pin WHERE contest_id=NEW.contest_id AND kind IN ('eligibility','slate'))<>2
BEGIN SELECT RAISE(ABORT,'xile_chamber_signed_eligibility_and_slate_required'); END;
