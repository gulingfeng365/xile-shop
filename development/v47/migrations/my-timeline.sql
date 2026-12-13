-- XILE_WORLD_DB only; read projection uses indexed owner ranges. No source
-- events, account state, private correspondence or ballot rows are modified.
CREATE INDEX IF NOT EXISTS xile_timeline_stock ON xile_stock_moves(actor,world_ms DESC) WHERE op='shelve';
CREATE INDEX IF NOT EXISTS xile_timeline_jobs ON xile_jobs_events(actor,world_ms DESC) WHERE action IN ('draw','catalogue');
CREATE INDEX IF NOT EXISTS xile_timeline_diary ON xile_diary_events(actor,world_ms DESC) WHERE verb='help';
