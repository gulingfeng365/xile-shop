-- Source-only bounded event directory read index, layered on the #1021 draft.
-- No global scan or scheduler/cron registration; no production DDL approval.
CREATE INDEX world63_pop_activity_queue_global_due_v1 ON world63_pop_activity_queue_slot_v1(status,due_world_ms,job_id,state_id);
