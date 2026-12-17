import {personalLegalHistory,personalTrafficHistory} from './personal-legal-history.mjs';
import {readOfficialPayEvidence} from './world63-official-pay-evidence.mjs';
import {readEmploymentHistory} from '../freedom/shark/employment-history.mjs';
import {readRecentLineage,recentAppointmentOutcomes} from '../freedom/shark/world-events.mjs';

// Fetch only this session actor's data, even with a national world. The head,
// hot events and person must come from one snapshot. The cold readers use its
// watermark, so later archive rotation cannot duplicate a hot row.
export async function readPersonalJournal(db,actor){
 const row=await db.prepare(`SELECT w.version,json_extract(w.body,'$.now') AS processed_ms,
   COALESCE(json_extract(w.body,'$.worldEventRelay.archivedThrough'),0) AS cutoff,
   CASE WHEN json_extract(w.body,'$.format')=2 THEN
    (SELECT e.body FROM society_entities e WHERE e.kind='people' AND e.entity_id=?1)
   ELSE (SELECT value FROM json_each(w.body,'$.people') WHERE key=?1) END AS person,
   (SELECT json_group_array(json(value)) FROM (
    SELECT value FROM json_each(w.body,'$.worldEventRelay.events')
    WHERE json_extract(value,'$.actor')=?1 AND json_extract(value,'$.kind') IN
     ('appointment.kept','appointment.cancelled','job.started','work.paid','job.left','life.succeeded')
    ORDER BY key
   )) AS events
  FROM society_world w WHERE w.singleton=1`).bind(actor).first();
 const cutoff=row?.cutoff??0;
 if(!Number.isSafeInteger(cutoff)||cutoff<0)throw new Error('journal watermark invalid');
 const state={people:Object.assign(Object.create(null),{[actor]:row?.person?JSON.parse(row.person):null}),
  worldEventRelay:{archivedThrough:cutoff,events:row?.events?JSON.parse(row.events):[]}};
 let appointmentHistory=recentAppointmentOutcomes(state,actor);
 if(cutoff>0&&appointmentHistory.length<5){
  const {results}=await db.prepare(`SELECT sequence,body FROM freedom_event_archive
    WHERE actor=? AND sequence<=? AND json_extract(body,'$.kind') IN ('appointment.kept','appointment.cancelled')
    ORDER BY sequence DESC LIMIT 5`).bind(actor,cutoff).all();
  const events=results.map(({sequence,body})=>({sequence,event:JSON.parse(body)}))
   .filter(({sequence,event})=>event.sequence===sequence&&sequence<=cutoff)
   .map(({event})=>event).reverse();
  appointmentHistory=recentAppointmentOutcomes(state,actor,events);
 }
 const existing=await readEmploymentHistory(db,state,actor);
 const confirmed=await readOfficialPayEvidence(db,actor,state.people[actor],row?.version);
 const employmentHistory=[...confirmed,...existing].sort((a,b)=>b.worldMs-a.worldMs).slice(0,8);
 const trafficHistory=personalTrafficHistory(state.people[actor],row?.processed_ms);
 return {coverage:'recorded-only',appointmentHistory,employmentHistory,
  lineageHistory:await readRecentLineage(db,state,actor),legalHistory:personalLegalHistory(state.people[actor]),
  ...(trafficHistory.length?{trafficHistory}:{})};
}
