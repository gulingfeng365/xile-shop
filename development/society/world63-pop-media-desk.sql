-- Apply ONLY after the operator has verified a dedicated isolated pilot binding.
-- No published items leave the private pilot. No salary, world or player tables.
CREATE TABLE pop_media_sheet (
 epoch TEXT NOT NULL, shift_start INTEGER NOT NULL, city INTEGER NOT NULL,
 reporter TEXT NOT NULL, reporter_gen INTEGER NOT NULL, reporter_actor TEXT NOT NULL,
 role_revision INTEGER NOT NULL, employer TEXT NOT NULL, employer_rev INTEGER NOT NULL,
 captured_at INTEGER NOT NULL, ticket INTEGER NOT NULL, tick INTEGER NOT NULL, claim TEXT NOT NULL,
 editor TEXT, editor_gen INTEGER, reviewed_at INTEGER,
 state TEXT NOT NULL DEFAULT 'filed' CHECK(state IN ('filed','published','rejected')),
 PRIMARY KEY(epoch,city,shift_start),
 CHECK(editor IS NULL OR editor <> reporter),
 CHECK((state='filed' AND editor IS NULL AND editor_gen IS NULL AND reviewed_at IS NULL)
    OR (state<>'filed' AND editor IS NOT NULL AND editor_gen>0 AND reviewed_at >= captured_at))
) WITHOUT ROWID;
CREATE TABLE pop_media_tape (
 epoch TEXT NOT NULL, city INTEGER NOT NULL, shift_start INTEGER NOT NULL,
 reporter TEXT NOT NULL, reporter_gen INTEGER NOT NULL, reporter_actor TEXT NOT NULL,
 role_revision INTEGER NOT NULL, employer_rev INTEGER NOT NULL, heard_at INTEGER NOT NULL,
 ticket INTEGER NOT NULL, tick INTEGER NOT NULL,
 PRIMARY KEY(epoch,city,shift_start)
) WITHOUT ROWID;
