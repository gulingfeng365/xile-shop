// Actual public-map isolated regression; input rosters are synthetic
// projections of the existing canonical fixed slot definitions, not real
// deployed workforce records or formal operation authority.
import assert from 'node:assert/strict';
export function runPoliceObservedRosterRegression({before,after,region,roam,jobs}){
 const mapFor=()=>roam.expand(region.region(region.simulate(0)),0,()=>{});
 const rawFirm=(city,entries)=>({city,sector:1,open:true,sealed:false,crew:entries});
 const entries=city=>Array.from({length:5},(_,slot)=>{
  const firm=city*12+1,n=jobs.resident(firm,slot);return {index:firm*5+slot,name:n.name,activity:'在岗'}
 });
 const list=(city,f)=>{const a=[];if(f!==undefined)a[city*12+1]=f;return a};
 const p=before.identity('civic-66'),city=p.city,slot=p.slot,firm=p.firm,room='district-'+city+'-1:1';
 const from=(R,p)=>(180-R.routinePhase(p,0).time+1728)%1728*R.second;
 const at=from(before,p)+2000,roomAt=(R,w,q)=>R.roomTile(w,q);
 const scene=(R,w,c,t=at)=>R.routineScene(w,[roomAt(R,w,room)].filter(Boolean),room,c,t).filter(q=>q.id===p.id);
 const normalized=(R,f)=>R.sceneCompaniesFromCrew(list(city,f));
 // Real old observed mode conjures a fixed policeman without any observed
 // roster. He is located in the actual public precinct interior.
 const oldMap=mapFor(),oldMissing=before.locate(oldMap,p,at,[],{},false,true);
 assert.equal(oldMissing.id,p.id);assert.equal(oldMissing.room,room);assert.equal(oldMissing.role,'巡逻员');
 assert.equal(scene(before,oldMap,[]).length,1);
 const w=mapFor();assert.equal(after.locate(w,p,at,[],{},false,true),undefined);
 assert.equal(scene(after,w,[]).length,0);
 assert.equal(after.nearbyRoutineReply(w,p,at,[],{},oldMissing),null);
 // A legitimate, explicitly non-observed legacy preview remains possible,
 // and it does not manufacture a street patrol or formal proof.
 const preview=after.locate(w,p,at,[],{},false,false);
 assert.equal(preview.id,oldMissing.id);assert.equal(preview.room,oldMissing.room);
 assert.equal(preview.patrol,undefined);
 // Full existing roster: exact same real route, presence and identity in
 // both old/new and cold fresh map, no new police slot or authority.
 const good=rawFirm(city,entries(city)),left=normalized(before,good),right=normalized(after,good);
 assert.deepEqual(left,right);
 const oldPatrol=before.locate(mapFor(),p,at,left,{},false,true);
 const newPatrol=after.locate(w,p,at,right,{},false,true);
 const proj=q=>q&&{id:q.id,room:q.room,x:q.x,y:q.y,role:q.role,patrol:q.patrol};
 assert.deepEqual(proj(newPatrol),proj(oldPatrol));
 assert.equal(newPatrol.patrol?.kind,'scheduled-patrol');assert.equal(newPatrol.patrol.dispatched,false);
 assert.deepEqual(proj(after.locate(mapFor(),p,at,right,{},false,true)),proj(newPatrol));
 assert.equal(after.routineScene(w,[w.at(newPatrol.x,newPatrol.y)],'street',right,at).filter(q=>q.id===p.id).length,1);
 assert.equal(scene(after,w,right).length,0);
 // One explicit empty public slot, one unobserved hole, one invalid
 // replacement. Independently verified other slots remain available.
 const missing=entries(city);delete missing[slot];
 const empty=entries(city);empty[slot]=null;
 const replaced=entries(city);replaced[slot]={...entries(city)[2]};
 const badName=entries(city);badName[slot]={...badName[slot],name:'fixture mismatch'};
 const short=entries(city).slice(0,1);
 for(const [label,arr,type] of [['missing',missing,'undefined'],['empty',empty,'null'],['replaced',replaced,'undefined'],['bad-name',badName,'undefined'],['short',short,'undefined']]){
  const raw=rawFirm(city,arr),o=normalized(before,raw),n=normalized(after,raw);
  assert.equal(before.locate(mapFor(),p,at,o,{},false,true)?.id,p.id,label+' old ghost');
  assert.equal(after.locate(mapFor(),p,at,n,{},false,true),undefined,label+' no ghost');
  assert.equal(n[firm].crew[slot],type==='null'?null:undefined,label);
  assert.equal(n[firm].crew[0].id,jobs.resident(firm,0).id,label+' valid peer stays');
  const other=after.identity(jobs.resident(firm,0).id);
  const q=after.locate(w,other,from(after,other),n,{},false,true);
  assert.equal(q?.id,other.id,label+' verified peer renders');
  assert.equal(after.nearbyRoutineReply(w,p,at,n,{},oldMissing),null);
 }
 for(const f of [rawFirm(city,undefined),{...good,sector:2},{...good,city:2}])assert.equal(after.locate(mapFor(),p,at,normalized(after,f),{},false,true),undefined);
 // The known patrol officer himself remains a valid modeled occupant; no
 // actual observed coverage means no invented street patrol.
 const only=entries(city).map((e,i)=>i===slot?e:undefined),solo=normalized(after,rawFirm(city,only));
 const noDesk=after.locate(mapFor(),p,at,solo,{},false,true);
 assert.equal(noDesk.id,p.id);assert.equal(noDesk.room,room);assert.equal(noDesk.patrol,undefined);
 // Retain all actual observed former behavior nationwide. Map is shared
 // only within each independent ESM graph; no state or roster is persisted.
 const allRaw=[];for(let c=0;c<63;c++)allRaw[c*12+1]=rawFirm(c,entries(c));
 const allBefore=before.sceneCompaniesFromCrew(allRaw),allAfter=after.sceneCompaniesFromCrew(allRaw);
 const wb=mapFor(),wa=mapFor();let patrols=0,desk=0;
 for(let c=0;c<63;c++){
  const officer=before.identity('civic-'+(c*60+6)),t=from(before,officer)+2000;
  const old=before.locate(wb,officer,t,allBefore,{},false,true),q=after.locate(wa,officer,t,allAfter,{},false,true);
  assert.deepEqual(proj(q),proj(old),'same known city '+c);
  if(q?.patrol)patrols++;else if(q)desk++;
 }
 assert.equal(patrols+desk,63);
 return {nativeActualMap:true,oldObservedGhost:true,unknownHiddenNotVacancy:true,explicitNullPreserved:true,malformedIdentityHidden:true,validPartialPeersPreserved:true,oldUnobservedPreviewRetained:true,actualKnownPatrolUnchanged:true,coldRefreshSameKnownIdentity:true,noUncoveredPatrol:true,knownNationalCities:63,patrols,desk,productionWrites:0};
}
