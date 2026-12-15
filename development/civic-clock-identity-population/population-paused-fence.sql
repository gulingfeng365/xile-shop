-- Database fail-closed guard for population event appenders only. Does not enable a producer or touch sealed elections.
CREATE TRIGGER IF NOT EXISTS xile_population_world_active_1 BEFORE INSERT ON xile_c38_source
WHEN NOT EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0 AND rate>0)
BEGIN SELECT RAISE(ABORT,'population clock paused'); END;
CREATE TRIGGER IF NOT EXISTS xile_population_world_active_2 BEFORE INSERT ON xile_c38_civic_births
WHEN NOT EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0 AND rate>0)
BEGIN SELECT RAISE(ABORT,'population clock paused'); END;
CREATE TRIGGER IF NOT EXISTS xile_population_world_active_3 BEFORE INSERT ON xile_c38_civic_events
WHEN NOT EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0 AND rate>0)
BEGIN SELECT RAISE(ABORT,'population clock paused'); END;
CREATE TRIGGER IF NOT EXISTS xile_population_world_active_4 BEFORE INSERT ON xile_civic_external_mobility
WHEN NOT EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0 AND rate>0)
BEGIN SELECT RAISE(ABORT,'population clock paused'); END;
