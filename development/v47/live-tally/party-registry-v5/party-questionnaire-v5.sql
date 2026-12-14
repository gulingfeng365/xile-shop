CREATE TABLE IF NOT EXISTS xile_game_party_questionnaire_v5 (application_id TEXT PRIMARY KEY REFERENCES xile_game_party_application(application_id),version INTEGER NOT NULL CHECK(version=5),form_json TEXT NOT NULL CHECK(json_valid(form_json) AND json_type(form_json)='array' AND json_array_length(form_json)=38 AND length(CAST(form_json AS BLOB))<=65536),base_tags TEXT NOT NULL CHECK(json_valid(base_tags) AND json_type(base_tags)='array' AND json_array_length(base_tags)<=30)) STRICT, WITHOUT ROWID;

CREATE TRIGGER IF NOT EXISTS xile_party_v5_requires_compass BEFORE INSERT ON xile_game_party_questionnaire_v5 WHEN NOT EXISTS(SELECT 1 FROM xile_game_party_application a JOIN xile_party_compass_preflight p ON p.founder_uid=a.founder_uid AND p.input_sha=a.intent_digest WHERE a.application_id=NEW.application_id) BEGIN SELECT RAISE(ABORT,'party_compass_confirmation_required'); END;

CREATE TRIGGER IF NOT EXISTS xile_party_v5_no_replace BEFORE INSERT ON xile_game_party_questionnaire_v5 WHEN EXISTS(SELECT 1 FROM xile_game_party_questionnaire_v5 p WHERE p.application_id=NEW.application_id) BEGIN SELECT RAISE(ABORT,'party_questionnaire_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_party_v5_no_update BEFORE UPDATE ON xile_game_party_questionnaire_v5 BEGIN SELECT RAISE(ABORT,'party_questionnaire_immutable'); END;

CREATE TRIGGER IF NOT EXISTS xile_party_v5_no_delete BEFORE DELETE ON xile_game_party_questionnaire_v5 BEGIN SELECT RAISE(ABORT,'party_questionnaire_immutable'); END;
