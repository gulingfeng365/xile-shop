-- M47 parcel post. New world-only ledgers. No cross-schema or monetary writes.
CREATE TABLE IF NOT EXISTS xile_pp_goods(
 item TEXT PRIMARY KEY CHECK(length(item)=36),
 holder TEXT NOT NULL CHECK(length(holder)=64),
 origin TEXT NOT NULL CHECK(origin IN ('bus','sq','nw','dh')),
 station TEXT NOT NULL CHECK(station IN ('bus','sq','nw','dh')),
 rev INTEGER NOT NULL CHECK(rev>0),
 locked_by TEXT,
 created INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS xile_pp_holder ON xile_pp_goods(holder,created DESC);
CREATE TABLE IF NOT EXISTS xile_pp_invites(
 recipient TEXT PRIMARY KEY CHECK(length(recipient)=64),
 issued TEXT NOT NULL CHECK(length(issued)=36),
 proof TEXT NOT NULL UNIQUE CHECK(length(proof)=64),
 station TEXT NOT NULL CHECK(station IN ('bus','sq','nw','dh')),
 expires INTEGER NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS xile_pp_shipments(
 ship TEXT PRIMARY KEY CHECK(length(ship)=36),
 item TEXT NOT NULL REFERENCES xile_pp_goods(item),
 src TEXT NOT NULL CHECK(src IN ('bus','sq','nw','dh')),
 dst TEXT NOT NULL CHECK(dst IN ('bus','sq','nw','dh') AND src<>dst),
 sender TEXT NOT NULL CHECK(length(sender)=64),
 receiver TEXT NOT NULL CHECK(length(receiver)=64),
 job TEXT UNIQUE NOT NULL CHECK(length(job)=36),
 sent INTEGER NOT NULL,
 route TEXT NOT NULL CHECK(json_valid(route) AND json_array_length(route) BETWEEN 1 AND 3),
 depart INTEGER NOT NULL CHECK(depart>sent),
 arrive INTEGER NOT NULL CHECK(arrive>depart),
 sorted INTEGER CHECK(sorted IS NULL OR (sorted>=sent AND sorted<depart)),
 state TEXT NOT NULL CHECK(state IN ('open','picked','cancelled')),
 closed INTEGER,
 CHECK((state='open')=(closed IS NULL)),
 CHECK(state<>'picked' OR closed>=arrive),
 CHECK(state<>'cancelled' OR closed<depart)
) STRICT;
CREATE INDEX IF NOT EXISTS xile_pp_from ON xile_pp_shipments(sender,state,sent DESC);
CREATE INDEX IF NOT EXISTS xile_pp_to ON xile_pp_shipments(receiver,state,sent DESC);
CREATE INDEX IF NOT EXISTS xile_pp_jobs ON xile_pp_shipments(sent) WHERE state='open' AND sorted IS NULL;
CREATE INDEX IF NOT EXISTS xile_pp_history ON xile_pp_shipments(sender,closed DESC);
CREATE INDEX IF NOT EXISTS xile_pp_received ON xile_pp_shipments(receiver,closed DESC);
CREATE UNIQUE INDEX IF NOT EXISTS xile_pp_lock ON xile_pp_shipments(item) WHERE state='open';
CREATE TABLE IF NOT EXISTS xile_pp_events(
 actor TEXT NOT NULL CHECK(length(actor)=64),
 nonce TEXT NOT NULL CHECK(length(nonce)=36),
 intent TEXT NOT NULL CHECK(length(intent)=64),
 op TEXT NOT NULL CHECK(op IN ('collect','invite','disable','send','sort','cancel','pickup')),
 world_ms INTEGER NOT NULL CHECK(world_ms BETWEEN 0 AND 253402271999999),
 server_ms INTEGER NOT NULL,
 day INTEGER NOT NULL,
 item TEXT, station TEXT, proof TEXT, ship TEXT, job TEXT, recipient TEXT, route TEXT, depart INTEGER, arrive INTEGER,
 PRIMARY KEY(actor,nonce)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS xile_pp_one_daily ON xile_pp_events(actor,day) WHERE op='collect';
CREATE INDEX IF NOT EXISTS xile_pp_rate ON xile_pp_events(actor,server_ms DESC);
CREATE INDEX IF NOT EXISTS xile_pp_day ON xile_pp_events(actor,day,op);
-- Each action is a guarded INSERT SELECT. All its effects roll back together on error.
CREATE TRIGGER IF NOT EXISTS xile_pp_apply
AFTER INSERT ON xile_pp_events
BEGIN
 DELETE FROM xile_pp_invites WHERE recipient=NEW.actor AND NEW.op IN ('invite','disable');
 INSERT INTO xile_pp_invites(recipient,issued,proof,station,expires)
   SELECT NEW.actor,NEW.nonce,NEW.proof,NEW.station,NEW.world_ms+86400000 WHERE NEW.op='invite';
 INSERT INTO xile_pp_goods(item,holder,origin,station,rev,created)
   SELECT NEW.item,NEW.actor,NEW.station,NEW.station,1,NEW.world_ms WHERE NEW.op='collect';
 INSERT INTO xile_pp_shipments(ship,item,src,dst,sender,receiver,job,sent,route,depart,arrive,state)
   SELECT NEW.ship,NEW.item,station,NEW.station,NEW.actor,NEW.recipient,NEW.job,NEW.world_ms,NEW.route,NEW.depart,NEW.arrive,'open'
   FROM xile_pp_goods WHERE NEW.op='send' AND item=NEW.item;
 DELETE FROM xile_pp_invites WHERE NEW.op='send' AND proof=NEW.proof AND recipient=NEW.recipient;
 UPDATE xile_pp_goods SET locked_by=NEW.ship,rev=rev+1 WHERE NEW.op='send' AND item=NEW.item;
 UPDATE xile_pp_shipments SET sorted=NEW.world_ms,route=NEW.route,depart=NEW.depart,arrive=NEW.arrive
   WHERE NEW.op='sort' AND ship=NEW.ship;
 UPDATE xile_pp_shipments SET state=CASE NEW.op WHEN 'cancel' THEN 'cancelled' ELSE 'picked' END,closed=NEW.world_ms
   WHERE NEW.op IN ('cancel','pickup') AND ship=NEW.ship;
 UPDATE xile_pp_goods SET locked_by=NULL,rev=rev+1,
   holder=CASE WHEN NEW.op='pickup' THEN NEW.actor ELSE holder END,
   station=CASE WHEN NEW.op='pickup' THEN NEW.station ELSE station END
   WHERE NEW.op IN ('cancel','pickup') AND item=NEW.item AND locked_by=NEW.ship;
END;
