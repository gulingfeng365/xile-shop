-- Additional data for the original World63 authority. No login, balance,
-- contract, company, map or housing table is replaced. A life is keyed by
-- the owner's existing private scope, never by a body supplied by a player.
CREATE TABLE IF NOT EXISTS world63_transit_operations_v1 (
 event TEXT PRIMARY KEY NOT NULL,
 scope TEXT NOT NULL CHECK(length(scope)=64),
 seq INTEGER NOT NULL CHECK(seq>0),
 epoch TEXT NOT NULL,
 month TEXT NOT NULL CHECK(length(month)=7),
 world_ms INTEGER NOT NULL CHECK(world_ms>=0),
 motion_ms INTEGER NOT NULL CHECK(motion_ms>=0),
 action TEXT NOT NULL CHECK(action IN ('ride','duty','wage','miss','hire','leave','pending','claim','accrued')),
 mode TEXT NOT NULL CHECK(mode IN ('metro','bus','tram','rail','hsr','air')),
 firm INTEGER NOT NULL CHECK(firm BETWEEN 8 AND 752 AND firm%12=8),
 service TEXT NOT NULL,
 run TEXT NOT NULL,
 dispatch_id TEXT NOT NULL,
 dispatch_service TEXT NOT NULL,
 revenue INTEGER NOT NULL CHECK(revenue BETWEEN 0 AND 1000000),
 dispatch INTEGER NOT NULL CHECK(dispatch BETWEEN 0 AND 1000000),
 wages INTEGER NOT NULL CHECK(wages BETWEEN 0 AND 1000000),
 reserve INTEGER NOT NULL CHECK(reserve BETWEEN -1000000 AND 1000000),
 maintenance INTEGER NOT NULL CHECK(maintenance BETWEEN 0 AND 1000000),
 verified INTEGER NOT NULL CHECK(verified=1),
 UNIQUE(scope,seq),
 CHECK(action='ride' OR revenue=0),
 CHECK(action IN ('wage','claim') OR wages=0)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS world63_transit_operations_firm_v1 ON world63_transit_operations_v1(epoch,firm,month,mode);
CREATE INDEX IF NOT EXISTS world63_transit_operations_run_v1 ON world63_transit_operations_v1(epoch,run);
CREATE INDEX IF NOT EXISTS world63_transit_operations_line_v1 ON world63_transit_operations_v1(epoch,service,month);
CREATE TABLE IF NOT EXISTS world63_transit_runs_v1 (
 epoch TEXT NOT NULL,
 run TEXT NOT NULL,
 service TEXT NOT NULL,
 mode TEXT NOT NULL,
 vehicle TEXT NOT NULL,
 firm INTEGER NOT NULL,
 dispatched TEXT NOT NULL REFERENCES world63_transit_operations_v1(event),
 metres INTEGER NOT NULL CHECK(metres>0),
 capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 4096),
 seated INTEGER NOT NULL CHECK(seated>0 AND seated<=capacity AND (mode='metro' OR seated=capacity)),
 cost INTEGER NOT NULL CHECK(cost>=0),
 PRIMARY KEY(epoch,run)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS world63_transit_cards_v1 (
 scope TEXT PRIMARY KEY NOT NULL CHECK(length(scope)=64),
 revision INTEGER NOT NULL CHECK(revision>0),
 updated TEXT NOT NULL REFERENCES world63_transit_operations_v1(event),
 state TEXT NOT NULL CHECK(json_valid(state)),
 CHECK(json_extract(state,'$.spent') BETWEEN 0 AND 36)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS world63_transit_tickets_v1 (
 ticket TEXT PRIMARY KEY NOT NULL REFERENCES world63_transit_operations_v1(event),
 epoch TEXT NOT NULL,
 run TEXT NOT NULL,
 scope TEXT NOT NULL CHECK(length(scope)=64),
 movement TEXT NOT NULL,
 vehicle TEXT NOT NULL,
 seat INTEGER NOT NULL CHECK(seat>0),
 place TEXT NOT NULL CHECK(place IN ('seat','stand')),
 medium TEXT NOT NULL CHECK(medium IN ('card','code','single','ticket','trial')),
 origin TEXT NOT NULL,
 destination TEXT NOT NULL,
 depart_ms INTEGER NOT NULL,
 arrive_ms INTEGER NOT NULL,
 metres INTEGER NOT NULL CHECK(metres>0),
 price INTEGER NOT NULL CHECK(price>=0),
 credit INTEGER NOT NULL CHECK(credit BETWEEN 0 AND 1),
 capped INTEGER NOT NULL CHECK(capped>=0),
 paid INTEGER NOT NULL CHECK(paid=price-credit-capped AND paid>=0),
 trial INTEGER NOT NULL CHECK(trial IN (0,1)),
 valid INTEGER NOT NULL CHECK(valid=1),
 UNIQUE(epoch,vehicle,depart_ms,seat),
 UNIQUE(epoch,run,scope,origin),
 CHECK(trial=0 OR paid=0),
 CHECK(depart_ms<arrive_ms),
 FOREIGN KEY(epoch,movement) REFERENCES world63_transit_runs_v1(epoch,run)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS world63_transit_ticket_interval_v1 ON world63_transit_tickets_v1(epoch,vehicle,arrive_ms,depart_ms,seat);
CREATE INDEX IF NOT EXISTS world63_transit_ticket_person_v1 ON world63_transit_tickets_v1(epoch,scope,arrive_ms,depart_ms);
CREATE INDEX IF NOT EXISTS world63_transit_ticket_run_v1 ON world63_transit_tickets_v1(epoch,run);
CREATE TABLE IF NOT EXISTS world63_transit_crews_v1 (
 epoch TEXT NOT NULL,
 run TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('captain','first-officer','cabin','ground')),
 duty TEXT NOT NULL REFERENCES world63_transit_operations_v1(event),
 contract TEXT NOT NULL,
 scope TEXT NOT NULL CHECK(length(scope)=64),
 wage INTEGER NOT NULL CHECK(wage BETWEEN 1 AND 500),
 held INTEGER NOT NULL CHECK(held BETWEEN 1 AND 1000000),
 prior_carry INTEGER NOT NULL CHECK(prior_carry BETWEEN 0 AND 14399999),
 worked_ms INTEGER CHECK(worked_ms BETWEEN 0 AND 864000000),
 carry INTEGER CHECK(carry BETWEEN 0 AND 14399999),
 earned INTEGER CHECK(earned BETWEEN 0 AND held),
 result TEXT REFERENCES world63_transit_operations_v1(event),
 passed INTEGER CHECK(passed IN (0,1)),
 paid TEXT REFERENCES world63_transit_operations_v1(event),
 PRIMARY KEY(epoch,run,role),
 UNIQUE(epoch,run,scope),
 CHECK((result IS NULL AND passed IS NULL AND paid IS NULL AND worked_ms IS NULL AND carry IS NULL AND earned IS NULL) OR
  (result IS NOT NULL AND passed IS NOT NULL AND worked_ms IS NOT NULL AND carry IS NOT NULL AND earned IS NOT NULL AND
   (passed=1 AND worked_ms>0 OR passed=0 AND worked_ms=0) AND (paid IS NULL OR earned>0) AND
   earned*14400000+carry=worked_ms*wage+prior_carry)),
 FOREIGN KEY(epoch,run) REFERENCES world63_transit_runs_v1(epoch,run)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS world63_transit_crew_lookup_v1 ON world63_transit_crews_v1(scope,result);
CREATE TABLE IF NOT EXISTS world63_transit_jobs_v1 (
 contract TEXT PRIMARY KEY NOT NULL,
 scope TEXT NOT NULL CHECK(length(scope)=64),
 firm INTEGER NOT NULL,
 role TEXT NOT NULL,
 wage INTEGER NOT NULL CHECK(wage BETWEEN 1 AND 500),
 carry INTEGER NOT NULL DEFAULT 0 CHECK(carry BETWEEN 0 AND 14399999),
 rate_source TEXT NOT NULL,
 hired TEXT NOT NULL REFERENCES world63_transit_operations_v1(event),
 resigned TEXT REFERENCES world63_transit_operations_v1(event)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS world63_transit_job_posts_v1 ON world63_transit_jobs_v1(firm,role,resigned);
CREATE UNIQUE INDEX IF NOT EXISTS world63_transit_current_job_v1 ON world63_transit_jobs_v1(scope) WHERE resigned IS NULL;
