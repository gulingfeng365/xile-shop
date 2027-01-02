// Actual R849 statistics entry with its own upstream in-memory fixture.
// No test creates, opens or migrates a world database on disk.

import territories from '../../../../design/world/regions.json' with {type:'json'};
import {createMacro,switchName} from '../src/index.mjs';
import {month,authorityRef} from './settlements.mjs';
export {territories};

export async function statsFixture(){
  process.env.CITY_NATIONAL='1';
  const {statisticsWebFixture,statisticsPath,statisticsOrigin,statisticsSession}=
    await import('../../../society/world63-statistics-fixture.mjs');
  const {world63OwnerEntry}=await import('../../../society/world63-owner-entry.mjs');
  const app=world63OwnerEntry({}),fixture=await statisticsWebFixture();
  const {scope,env,sqlite}=fixture;
  const get=({suffix='&section=economy',owner=true,html=false}={})=>{
    const headers={Cookie:'__Host-xile_session='+(owner?statisticsSession:'fixture-reader'),
      ...(html?{Accept:'text/html'}:{Accept:'application/json','X-Xile-Map-Mode':'national-63'})};
    return app.fetch(new Request(statisticsOrigin+statisticsPath+suffix,{headers}),env);
  };
  const report=await (await get()).json();
  const head={worldId:'xl5_macro_synthetic',epoch:'fixture-01',worldMs:report.asOf.worldMs,
    epochAt:scope.epochAt,worldVersion:report.asOf.version,through:'2026-12',isolated:true};
  const record=(i,options={})=>({...month(i,options),worldMs:scope.epochAt+i*1000});
  return {get,report,head,record,close:()=>sqlite.close(),
    count:()=>sqlite.prepare('SELECT total_changes() AS c').get().c};
}
export function testService(head,records,overrides={}){
  const notices=()=>[...new Map(records.map(e=>[e.eventId,authorityRef(e)])).values()];
  const alarms=[];
  const host={
    access:()=>({statisticsOwner:true,releaseReader:true}),readHead:()=>head,
    listSettled:()=>({head,complete:true,refs:notices()}),
    readRevision:r=>records.find(e=>e.eventId===r.eventId&&r.revision===e.revision),
    alarm:a=>alarms.push(a),...overrides
  };
  const env={[switchName]:true};
  return {service:createMacro({host,env,territories}),env,alarms,host};
}
