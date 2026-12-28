import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {blockCoords} from '../../site/city2d-grid.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {reviewResidentialLot} from './xl-map-02-c-residential.mjs';
import {compareDoubleBankPlacement} from './xl-map-02-c-double-bank.mjs';
import {groupCompactBuildingCandidates} from './xl-map-02-c-candidate-archive.mjs';
import {publicResidentialBuildingDirectory} from './xl-map-02-c-public-directory.mjs';
import {createARegistryDistrictReader,createCandidateDemoHandler,readCandidateFloorSvg} from './xl-map-02-c-candidate-demo.mjs';
import {installCandidateDemoUI} from './xl-map-02-c-candidate-demo-client.mjs';
const revision='df9f7d64ef055fa51ee71226381734b749f8b79e',building='road-947021813',district='YD-SY-02-D01',prefix='/xl-map-02-c-demo';
function actual(){
 const map=expand(region(simulate(0)),0,()=>{}),c=blockCoords(Math.floor(Number(building.slice(5))/4)),t=map.at(c.i*width+420,originY(c.j)+220),review=reviewResidentialLot(t.lots.find(l=>l.plotId===building));
 const group=groupCompactBuildingCandidates(review,review.floors.map(f=>compareDoubleBankPlacement(map,review,f.floor)).filter(Boolean));
 const publicRow=publicResidentialBuildingDirectory(map,[{district,review}]).rows[0];
 assert.equal(publicRow.id,building);return {map,review,group,publicRow};
}
async function listen(handler){
 const server=createServer(async(req,res)=>{
  try{let body='';for await(const chunk of req){body+=chunk;if(body.length>18000){res.writeHead(413);res.end();return;}}
   const request=new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'?{}:{body})});
   const r=await handler(request);res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text());
  }catch{res.writeHead(500);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 return {base:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);})};
}
// A DOM-port fixture executes the actual browser client module against real
// loopback HTTP. No claim this shim is a browser or physical Android.
function documentFixture(){
 const nodes=new Map();
 function make(){return {value:'',textContent:'',src:'',children:[],listeners:new Map(),replaceChildren(...v){this.children=v;},addEventListener(k,f){this.listeners.set(k,f)},fire(k){return this.listeners.get(k)?.()}};}
 return {body:{dataset:{revision}},createElement:()=>make(),getElementById(id){if(!nodes.has(id))nodes.set(id,make());return nodes.get(id);}};
}
const storageFixture=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),raw:m}};
test('A registry pagination adapter reads only public building identities',async()=>{
 const all=Array.from({length:205},(_,i)=>({kind:'building',status:i===9?'ambiguous-owner-geometry-or-district':'source-record',id:'fixture-building-'+i,privateRoom:'not-public'}));
 const read=createARegistryDistrictReader({pin:()=>({revision,registryDigest:'fixture-registry'}),readDistrict:async(q)=>({records:all.slice(q.offset,q.offset+100),total:all.length,nextOffset:q.offset+100<all.length?q.offset+100:null,activationEligible:false,registryDigest:'fixture-registry',districtId:q.districtId,offset:q.offset})});
 const r=await read(district,revision);assert.equal(r.rows.length,204);assert.ok(!r.rows.some(x=>x.id==='fixture-building-9'));assert.deepEqual(Object.keys(r.rows[0]),['id']);assert.equal(await read(district,'stale'),null);
});
test('real loopback HTTP + DOM-port candidate demo, auth, 2F door, refresh and same original marker return',async t=>{
 const {map,review,group,publicRow}=actual(),authScopes=new Set(['isolated-A','isolated-B']);
 const handler=createCandidateDemoHandler({revision,secret:Buffer.alloc(32,7),clientSource:readFileSync(new URL('./xl-map-02-c-candidate-demo-client.mjs',import.meta.url),'utf8'),
  readPublicDistrict:(d,v)=>d===district&&v===revision?{district,revision,rows:[{...publicRow,candidateGraphAvailable:true,candidateFloorCount:2,privateRoom:'never-serialize'}]}:null,
  readCandidateGroup:(d,b,v)=>d===district&&b===building&&v===revision?group:null,
  authorizeCandidate:(r,q)=>({allowed:authScopes.has(r.headers.get('x-isolated-scope'))&&q.building===building,scope:r.headers.get('x-isolated-scope')}),
  readFloorSvg:(g,f)=>readCandidateFloorSvg(map,review,g,f)});
 const http=await listen(handler);t.after(http.close);
 const send=(path,body,scope='isolated-A')=>fetch(http.base+prefix+path,{method:'POST',headers:{'content-type':'application/json','x-isolated-scope':scope},body:JSON.stringify({revision,district,building,...body})});
 const doc=await fetch(http.base+prefix);assert.match(await doc.text(),/住宅候选隔离演示/);
 const publicList=await (await fetch(http.base+prefix+'/district?revision='+revision+'&district='+district)).json();
 assert.equal(publicList.rows[0].id,building);assert.ok(!JSON.stringify(publicList).includes('privateRoom')&&!JSON.stringify(publicList).includes('#101'));
 assert.equal((await send('/candidate',{},'unauthorized')).status,403);
 const privateContext=await (await send('/candidate',{})).json();assert.equal(privateContext.floors.length,2);assert.equal(privateContext.floors[1].doors[3].roomNumber,'204');
 const clientFetch=(url,opts={})=>fetch(http.base+url,{...opts,headers:{...opts.headers,'x-isolated-scope':'isolated-A'}});
 const storage=storageFixture(),d1=documentFixture(),ui=installCandidateDemoUI(d1,{fetchImpl:clientFetch,storage});
 d1.getElementById('districtId').value=district;
 await d1.getElementById('loadBuildings').fire('click');assert.equal(d1.getElementById('buildingSelect').value,building);
 await d1.getElementById('openCandidate').fire('click');assert.equal(d1.getElementById('floorSelect').children.length,2);
 d1.getElementById('floorSelect').value='2';await d1.getElementById('floorSelect').fire('change');
 d1.getElementById('roomSelect').value=privateContext.floors[1].doors[3].selector;
 await d1.getElementById('floorPreview').fire('click');assert.match(d1.getElementById('preview').src,/^data:image\/svg\+xml/);
 await d1.getElementById('startRoute').fire('click');assert.equal(ui.getState().cursor.cursor,0);
 await d1.getElementById('advanceRoute').fire('click');await d1.getElementById('advanceRoute').fire('click');
 const st=ui.getState(),receipt=st.cursor.receipt;assert.equal(st.cursor.cursor,2);assert.equal(storage.raw.size,1);
 assert.equal((await send('/resume',{graphDigest:privateContext.graphDigest,receipt},'isolated-B')).status,409);
 assert.equal((await send('/resume',{graphDigest:privateContext.graphDigest,receipt:receipt+'x'})).status,409);
 assert.equal((await send('/resume',{graphDigest:'wrong',receipt})).status,409);
 assert.equal((await send('/advance',{graphDigest:privateContext.graphDigest,receipt,expectedCursor:3})).status,409);
 assert.equal((await send('/route',{graphDigest:privateContext.graphDigest,to:'forged-selector'})).status,400);
 const d2=documentFixture(),fresh=installCandidateDemoUI(d2,{fetchImpl:clientFetch,storage});
 assert.equal(await fresh.resume(),true);assert.equal(fresh.getState().cursor.cursor,2);assert.equal(fresh.getState().cursor.receipt,receipt);
 while(!fresh.getState().cursor.complete)await d2.getElementById('advanceRoute').fire('click');
 assert.equal(fresh.getState().cursor.candidateFloor,2);assert.equal(fresh.getState().cursor.currentLabel,'204室门');
 await d2.getElementById('returnOutside').fire('click');
 while(!fresh.getState().cursor.complete)await d2.getElementById('advanceRoute').fire('click');
 const done=fresh.getState().cursor;assert.deepEqual(done.candidateOriginalDoorPoint,[2553425.5,8183856]);assert.equal(done.mayEnter,false);assert.equal(done.formalRestoreAuthorized,false);assert.equal(done.formalArrivalVerified,false);
 // Receipt and client storage do not carry actual room coordinates or formal state.
 const persisted=JSON.parse([...storage.raw.values()][0]);assert.deepEqual(Object.keys(persisted),['revision','district','building','receipt']);
 const signedBody=JSON.parse(Buffer.from(persisted.receipt.split('.')[0],'base64url').toString());assert.ok(!Object.hasOwn(signedBody,'position')&&!Object.hasOwn(signedBody,'homeId'));
 const revoked=authScopes.delete('isolated-A');assert.equal(revoked,true);
 const d3=documentFixture(),rejected=installCandidateDemoUI(d3,{fetchImpl:clientFetch,storage});
 assert.equal(await rejected.resume(),false);assert.equal(storage.raw.size,0);
 console.log({realHttp:true,domPortFixture:true,actualSourceBuilding:building,forwardFloor:2,roomDoor:'204',refreshCursor:2,originalMarker:done.candidateOriginalDoorPoint,formalWrites:0});
});
