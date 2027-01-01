-- Synthetic registry for inspecting the private scene schema only.
BEGIN;
INSERT INTO isolated_scene_manifest(singleton,domain,owner_id,roster)
VALUES(1,'motion-lab','apricot-north-exclusive-v1',
 '[{"id":"car","kind":"vehicle"},{"id":"guest","kind":"person"},{"id":"barrier","kind":"closure"},{"id":"seat-a","kind":"seat"}]');
INSERT INTO isolated_scene_head(singleton,version,frame) VALUES(1,0,NULL);
COMMIT;
