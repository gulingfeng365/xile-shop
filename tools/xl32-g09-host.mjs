// Standalone, reversible build-time hook for the owner of the city client.
// No deployment or runtime API changes. The two input assets and their parent
// Worker must all be pinned by the caller. Preserve every unrelated byte.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {streetEntry,workplaceDoorApproach} from '../development/society/world63-workplace-door.mjs';
import {communityDirectory} from '../development/society/world63-workplace-community.mjs';

const footCode=streetEntry.toString()+'\n'+workplaceDoorApproach.toString()+'\n';

const read=file=>readFileSync(file,'utf8');
export const sha=v=>createHash('sha256').update(v).digest('hex');
const city='/city2d.js',page='/open-world.html';
function once(s,anchor,insert) {
  if (!anchor || s.split(anchor).length!==2) throw Error('ambiguous or missing host anchor');
  return s.replace(anchor,()=>insert);
}
const hook=`  if(world63OwnerPlay && indoor() && !inStore() && !inMetro() && !inDetention() && !passage) {
   const snapshot=()=>{
    if(!indoor() || inStore() || inMetro() || inDetention() || passage || !society?.live())return null;
    const id=here(),lot=world.venues.get(id);
    if(!lot || lot.plotId!==id || lot.closed || lot.site || lot.rebuilt || lot.terminal || lot.tower)return null;
    if(lot.firm!=null && id.startsWith('front-')){
     const f=companyList[lot.firm];
     if(f?.open!==true || f.sealed || f.sector!==lot.sector || f.city!==lot.city ||
       !f.sites?.some(n=>Number.isSafeInteger(n) && n>=0 && frontage(f.city,n).id===id))return null;
    }
    return {lot,floor,room:id+':'+floor,points:pois(),position:[x,y],walkable,
     fixtures:{services,counters,seat,schools,libraryTable,stacks,marketStands,furniture,jobAt:workplaceJob,
      isDevelopment:byDoor.has(id),sunnyShowcase:sunnyMallFloor(lot,floor)?sunnyShowcase:null},
     get people(){
      return [...crowd,...(online?.nearby()||[])].map(p=>[p.actualX??p.x,p.actualY??p.y]);
     }};
   };
   workplaceDirectory($('places'),{snapshot,dialog:modal,button,tell,plan,
    title:$('title'),body:$('body'),visit:$('visit'),rides:$('rides'),
    stop:()=>{stop();clearInput()},paused:allowed=>paused(false,allowed)});
  }`;
export function installWorkplaceClient(source,servicePath) {
  if (source.includes('workplaceDirectory')) throw Error('workplace guide already installed');
  if (!/^\.\/city2d-service\.js(?:\?v=[a-zA-Z0-9_.-]+)?$/.test(servicePath))
    throw Error('unrecognized service import');
  const jobs='import {address,frontage,counters,industries as products}';
  const panel=read(new URL('../development/society/world63-workplace-panel.mjs',import.meta.url));
  const resume=read(new URL('../development/society/world63-workplace-resume.mjs',import.meta.url));
  const layout=read(new URL('../development/society/world63-workplace-layout.mjs',import.meta.url));
  const combined=once(panel,"import {workplaceLayout} from './world63-workplace-layout.mjs';",layout);
  const bundle='const workplaceDirectory=(()=>{\n'+combined.replace(/^export function /gm,'function ')+
    '\nreturn appendFloorGuide;\n})();\n';
  const start='function destinations(){';
  const end="  $('places').hidden=world63OwnerPlay&&!$('places').children.length;";
  let result=once(source,jobs,"import {post as workplacePost} from '"+servicePath+"';\n"+
    'import {address,frontage,counters,industries as products,jobAt as workplaceJob}');
  const beforeReturn="  const district=saved.locationId.startsWith('district-');\n"+
    "  const known=!station&&(district?districtReturnLot(saved):world.venues.get(saved.locationId));\n"+
    "  const lot=!station&&/^road-/.test(saved.locationId)&&(!known||known.use==='residential')";
  const afterReturn="  const workplaceLot=resumeWorkplace(saved,{map:world,national,owner:world63OwnerPlay,\n"+
    "    schools,post:workplacePost,width,originY,blocker,walkable,byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach});\n"+
    "  const district=saved.locationId.startsWith('district-')||workplaceLot!==undefined;\n"+
    "  const known=!station&&(workplaceLot!==undefined?workplaceLot:district?districtReturnLot(saved):world.venues.get(saved.locationId));\n"+
    "  const lot=workplaceLot===undefined&&!station&&/^road-/.test(saved.locationId)&&(!known||known.use==='residential')";
  result=once(result,beforeReturn,afterReturn);
  result=once(result,'function districtReturnLot(saved){',
    footCode+resume.replace(/^export function /m,'function ')+'\nfunction districtReturnLot(saved){');
  result=once(result,start,bundle+start);
  return once(result,end,hook+'\n'+end);
}
export function installRescueLocator(source,servicePath) {
  if (source.includes('workplaceRescueIndex') || !source.includes('const workplaceDirectory=') ||
      !source.includes("import {post as workplacePost} from '"+servicePath+"';"))
    throw Error('expected the verified workplace guide and the map service import');
  const locator=read(new URL('../development/society/world63-workplace-locator.mjs',import.meta.url));
  const setup=locator.replace(/^export function /m,'function ')+
    '\nconst workplaceRescueIndex=rescueDestinations({owner:world63OwnerPlay,national,cityNames,\n'+
    ' post:workplacePost,width,originY,getMap:()=>world,destinationTile,publicDoorPoint,walkable});\n';
  const init="let destinationEntryCache=null,destinationEntryCacheKey='';";
  const before=" const known=new Set([...southFronts.map(s=>s.plotId),'shop','home',...descriptors.map(q=>q.id)]);";
  const after="\n for(const station of workplaceRescueIndex.values()){known.add(station.key.slice(5));rows.push(station)}";
  const guard='if(generated.has(entry.key))continue;';
  let out=once(source,init,setup+init);
  out=once(out,before,before+after);
  // Keep the validated resolver even after the survey discovers a closer
  // copy of the same key. Nearby shortcuts continue to use the original map.
  return once(out,guard,'if(generated.has(entry.key)||workplaceRescueIndex.has(entry.key))continue;');
}
export function installCommunityReturn(source) {
  if (!source.includes('const workplaceDirectory=') || !source.includes('const workplaceRescueIndex=') ||
      !source.includes('import {byDoor,districtSites,builds}') || !source.includes('pedestrianRoadPlace,'))
    throw Error('community return requires the verified owner client');
  const name='function resumeWorkplace(saved,',end='function districtReturnLot(saved){';
  const start=source.indexOf(name),stop=source.indexOf(end);
  if(start<0||stop<=start||source.lastIndexOf(name)!==start||source.lastIndexOf(end)!==stop)
    throw Error('ambiguous return owner');
  const before=source.slice(start,stop);
  const current=read(new URL('../development/society/world63-workplace-resume.mjs',import.meta.url))
    .replace(/^export function /m,'function ');
  const body=current.slice(current.indexOf(name))+'\n';
  const call='schools,post:workplacePost,width,originY,blocker,walkable});';
  const updated='schools,post:workplacePost,width,originY,blocker,walkable,byDoor,builds,development,pedestrianRoadPlace,workplaceDoorApproach});';
  let out=source;
  if(sha(before)==='7ab6d44b9414c74398cba3c8c1d072ad1335f3f51bb81ed93853c8f766e5215c')
    out=once(once(source,before,footCode+body),call,updated);
  else if(!source.includes(footCode)||!source.includes(updated)||before!==body)
    throw Error('unexpected return code');
  if(source.includes('workplaceCommunity'))throw Error('community already installed');
  const index=communityDirectory.toString()+'\n'+
    'const workplaceCommunity=communityDirectory({active:()=>world63OwnerPlay&&national&&society?.live()===true&&!society.sessionRejected(),\n'+
    ' getMap:()=>world,getRecords:()=>development,byDoor,builds,cityNames,width,originY,walkable,pedestrianRoadPlace,workplaceDoorApproach});\n';
  const stamp='function destinationEntriesStamp(operating){';
  out=once(out,stamp,index+stamp);
  out=once(out,'  regionalBus.finderStatus?.(world)??', '  workplaceCommunity.stamp(),\n  regionalBus.finderStatus?.(world)??');
  const add=' for(const station of workplaceRescueIndex.values()){known.add(station.key.slice(5));rows.push(station)}';
  out=once(out,add,add+'\n for(const item of workplaceCommunity.rows()){known.add(item.key.slice(5));rows.push(item)}');
  const guard='if(generated.has(entry.key)||workplaceRescueIndex.has(entry.key))continue;';
  out=once(out,guard,'if(generated.has(entry.key)||workplaceRescueIndex.has(entry.key)||workplaceCommunity.covers(entry.key))continue;');
  const exit='   [x,y]=origin??street[locationId];';
  return once(out,exit,'   [x,y]=origin??workplaceCommunity.exit(locationId,lastSafeStreet)??street[locationId];');
}
function assets(source) {
  const fields=[...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)];
  const map=new Map(fields.map(([,name,encoded])=>[name,encoded]));
  assert.equal(map.size,fields.length);
  return map;
}
const field=(name,v)=>JSON.stringify(name)+':'+JSON.stringify(v);
export function workplacePatch(before,expected,mode='rooms') {
  if (!['rooms','rescue','community'].includes(mode)) throw Error('unknown workplace patch');
  const install=mode==='community'?installCommunityReturn:mode==='rescue'?installRescueLocator:installWorkplaceClient;
  return cityAssetPatch(before,expected,mode,install);
}
export function cityAssetPatch(before,expected,mode,install) {
  assert.match(mode,/^[a-z][a-z0-9-]{0,24}$/);
  assert.equal(sha(before),expected.main,'unverified previous Worker');
  const old=assets(before);
  const unpack=name=>gunzipSync(Buffer.from(old.get(name),'base64')).toString('utf8');
  const client=unpack(city),html=unpack(page);
  assert.equal(sha(client),expected.city,'unverified previous city client');
  assert.equal(sha(html),expected.page,'unverified previous page');
  const paths=[...unpack('/city2d-roam.js').matchAll(/import \{post\} from '(\.\/city2d-service\.js[^']*)'/g)];
  assert.equal(paths.length,1);
  assert.ok(old.has('/city2d-service.js'));
  const newClient=install(client,paths[0][1]);
  assert.ok(typeof newClient==='string'&&newClient!==client,'empty city edit');
  const marks=[...html.matchAll(/\/world63-assets\/city2d\.js\?v=[\w.-]+/g)];
  assert.equal(marks.length,1);
  const newPage=once(html,marks[0][0],marks[0][0]+'-'+mode+'-'+sha(newClient).slice(0,12));
  let body=before;
  const changed=[[city,newClient],[page,newPage]];
  for(const [name,content] of changed) body=once(body,field(name,old.get(name)),
    field(name,gzipSync(content,{level:9}).toString('base64')));
  const after=assets(body);
  assert.deepEqual([...after.keys()],[...old.keys()]);
  let rollback=body;
  for(const [name,content] of changed) {
    assert.equal(gunzipSync(Buffer.from(after.get(name),'base64')).toString('utf8'),content);
    rollback=once(rollback,field(name,after.get(name)),field(name,old.get(name)));
  }
  assert.equal(sha(rollback),expected.main,'unexpected modifications');
  const report={prior:expected,worker:sha(body),city:sha(newClient),page:sha(newPage),
    unchanged:old.size-2,restored:sha(rollback),gzipDelta:gzipSync(body).length-gzipSync(before).length};
  return {body,report};
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [file,main,client,html,output,mode]=process.argv.slice(2);
  if(!output)throw Error('expected PRIOR_MAIN WORKER_SHA256 CITY_SHA256 HTML_SHA256 NEW_FILE');
  const {body,report}=workplacePatch(read(file),{main,city:client,page:html},mode);
  writeFileSync(output,body,{flag:'wx',mode:0o600});
  console.log(JSON.stringify(report));
}
