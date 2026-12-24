-- Dedicated isolated simulation database only, AFTER the immutable
-- isolated_motion_identity schema. Never apply to official player D1.
CREATE TABLE isolated_login_grants(
 code_hash TEXT PRIMARY KEY CHECK(length(code_hash)=64),
 domain TEXT NOT NULL,
 uid TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 cid TEXT NOT NULL,
 generation INTEGER NOT NULL CHECK(generation>0),
 issued_ms INTEGER NOT NULL CHECK(issued_ms>=0),
 expires_ms INTEGER NOT NULL CHECK(expires_ms>issued_ms AND expires_ms-issued_ms<=120000),
 consumed_ms INTEGER,
 revoked_ms INTEGER,
 session_hash TEXT UNIQUE,
 session_expires_ms INTEGER,
 CHECK(revoked_ms IS NULL OR revoked_ms>=issued_ms),
 CHECK((consumed_ms IS NULL AND session_hash IS NULL AND session_expires_ms IS NULL) OR
       (consumed_ms IS NOT NULL AND session_hash IS NOT NULL AND session_expires_ms IS NOT NULL AND
        consumed_ms>=issued_ms AND consumed_ms<expires_ms AND length(session_hash)=64 AND
        session_expires_ms>consumed_ms AND session_expires_ms-consumed_ms<=1800000))
) STRICT;
CREATE INDEX isolated_login_active ON isolated_login_grants(domain,uid,session_hash,revoked_ms,session_expires_ms);
-- Neither identity mapping nor an issued token digest can be substituted.
CREATE TRIGGER isolated_login_immutable BEFORE UPDATE ON isolated_login_grants
 WHEN OLD.code_hash IS NOT NEW.code_hash OR OLD.domain IS NOT NEW.domain OR OLD.uid IS NOT NEW.uid OR
      OLD.cid IS NOT NEW.cid OR OLD.generation IS NOT NEW.generation OR OLD.issued_ms IS NOT NEW.issued_ms OR
      OLD.expires_ms IS NOT NEW.expires_ms OR
      (OLD.revoked_ms IS NOT NULL AND OLD.revoked_ms IS NOT NEW.revoked_ms) OR
      (OLD.consumed_ms IS NOT NULL AND (OLD.consumed_ms IS NOT NEW.consumed_ms OR
       OLD.session_hash IS NOT NEW.session_hash OR OLD.session_expires_ms IS NOT NEW.session_expires_ms))
 BEGIN SELECT RAISE(ABORT,'immutable isolated login grant'); END;
