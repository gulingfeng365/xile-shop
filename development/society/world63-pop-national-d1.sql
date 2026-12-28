CREATE TABLE nb_meta(id INTEGER PRIMARY KEY CHECK(id=1),pilot TEXT NOT NULL CHECK(pilot='world63-national-pop-v1'),epoch TEXT NOT NULL CHECK(epoch='synthetic.pop.national.v2'),ready INTEGER NOT NULL CHECK(ready IN (0,1)),revision INTEGER NOT NULL,year INTEGER NOT NULL CHECK(year BETWEEN 0 AND 20),cursor INTEGER NOT NULL CHECK(cursor BETWEEN 0 AND 296),manifest TEXT NOT NULL CHECK(json_valid(manifest)));
-- statement
CREATE TABLE nb_district(idx INTEGER PRIMARY KEY CHECK(idx BETWEEN 0 AND 295),city INTEGER NOT NULL,district TEXT NOT NULL UNIQUE,revision INTEGER NOT NULL,year INTEGER NOT NULL,state TEXT NOT NULL CHECK(json_valid(state)),summary TEXT NOT NULL CHECK(json_valid(summary)));
-- statement
CREATE TABLE nb_event(id TEXT PRIMARY KEY,expected INTEGER NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('start','step')),old_year INTEGER NOT NULL,old_cursor INTEGER NOT NULL,district_revision INTEGER NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),summary TEXT NOT NULL CHECK(json_valid(summary)),receipt TEXT NOT NULL CHECK(json_valid(receipt)));
-- statement
CREATE TRIGGER nb_event_guard BEFORE INSERT ON nb_event BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM nb_meta WHERE id=1 AND ready=1 AND revision=NEW.expected AND year=NEW.old_year AND cursor=NEW.old_cursor)
 OR EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view') AND lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('nb_meta','nb_district','nb_event','_cf_kv','_cf_metadata'))
 THEN RAISE(ABORT,'national-version-or-isolation-conflict') END;
 SELECT CASE WHEN NEW.kind='start' AND (NEW.old_cursor!=296 OR NEW.old_year>=20) THEN RAISE(ABORT,'national-batch-still-pending-or-age-limit') END;
 SELECT CASE WHEN NEW.kind='step' AND NOT EXISTS(SELECT 1 FROM nb_district WHERE idx=NEW.old_cursor AND revision=NEW.district_revision AND year=NEW.old_year-1) THEN RAISE(ABORT,'national-district-conflict') END;
END;
-- statement
CREATE TRIGGER nb_event_apply AFTER INSERT ON nb_event BEGIN
 UPDATE nb_district SET state=NEW.body,summary=NEW.summary,revision=json_extract(NEW.body,'$.revision'),year=NEW.old_year WHERE NEW.kind='step' AND idx=NEW.old_cursor;
 UPDATE nb_meta SET revision=revision+1,year=year+CASE WHEN NEW.kind='start' THEN 1 ELSE 0 END,cursor=CASE WHEN NEW.kind='start' THEN 0 ELSE cursor+1 END WHERE id=1;
END;
