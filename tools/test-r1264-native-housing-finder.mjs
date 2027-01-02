import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {composeR1264NativeHousingFinder,housingFinderEdits} from './compose-r1264-native-housing-finder.mjs';
const H=s=>createHash('sha256').update(s).digest('hex');
const p=JSON.parse(readFileSync(new URL('../development/evidence/r1264-native-housing-finder-proof.json',import.meta.url),'utf8'));
const [city,nativeDir]=process.argv.slice(2);assert.ok(city&&nativeDir,'actual immutable city raw and native source directory');
process.env.CITY_NATIONAL='1';
for(const [name,pin] of Object.entries(p.nativeSourcePins)){
 if(name==='city2d-nation-seats-line'){const line=readFileSync(join(nativeDir,'city2d-nation-data.js'),'utf8').split('\n').find(x=>x.startsWith('export const seats='));assert.equal(H(line),pin)}
 else assert.equal(H(readFileSync(join(nativeDir,name),'utf8')),pin);
}
const {readBlock}=await import(pathToFileURL(resolve(nativeDir,'city2d-rebuild-district.js'))),{housingSlots}=await import(pathToFileURL(resolve(nativeDir,'city2d-rebuild-housing.js')));
const rows=p.nativeBlockInputs.map(q=>{const b=readBlock(q.shard,q.place,q.record),lot=q.id?b.lots.find(l=>l.id===q.id):b.lots.find(l=>l.spec.kind==='housing');return lot});
const helper=housingFinderEdits[0][1].split('\nfunction officialResidenceLandmark')[0];
const {parseNativeResidenceQuery,readNativeResidenceGeometry,nativeResidenceScope,mountNativeResidencePanel}=new Function(helper+';return {parseNativeResidenceQuery,readNativeResidenceGeometry,nativeResidenceScope,mountNativeResidencePanel}')();
const pin={revision:'rev',manifestDigest:'digest',minor:0};let now=pin,active=true,override=null,late=false;
const view={districtFor:id=>rows.find(q=>q.id===id)?.district??null},session={pin,map:{view:()=>view,pin:()=>now},destination:async id=>{if(late)active=false;return override??rows.find(q=>q.id===id)}};
const read=value=>readNativeResidenceGeometry(session,parseNativeResidenceQuery(value),()=>active,async()=>({housingSlots}));
for(let i=0;i<rows.length;i++)assert.deepEqual(await read(rows[i].id),p.good[i]);
assert.deepEqual(await read('plot-ginkgo-003#204'),p.exactSecondFloor);
for(const v of [rows[0].id+'#104',rows[0].id+':2','home#101','xlb-not-registered-1',rows[0].id+'#0101','https://other.example/'])assert.equal(await read(v),null);
override={...rows[0],district:'wrong-district'};assert.equal(await read(rows[0].id),null);
override={...rows[0],spec:{...rows[0].spec,use:'retail'}};assert.equal(await read(rows[0].id),null);override=null;
now={...pin,minor:1};assert.equal(await read(rows[0].id),null);now=pin;active=false;assert.equal(await read(rows[0].id),null);active=true;late=true;assert.equal(await read(rows[0].id),null);

async function mountedContract(){
const lots=rows,pin={revision:p.signedMapPin,manifestDigest:p.signedManifestSHA,minor:0};let mapPin=pin,active=true,scene='street',sessionScope='a'.repeat(64),socScope=sessionScope;
const view={districtFor:id=>lots.find(q=>q.id===id)?.district??null};
const session={scope:sessionScope,pin,map:{view:()=>view,pin:()=>mapPin},scene:()=>scene,destination:async id=>lots.find(q=>q.id===id)},load=async()=>({housingSlots});
const me={cid:'fixture-public-test-actor',generation:1};let data={me,visualReturnScope:sessionScope},live=data;
const society={live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>socScope,tradeSnapshot:()=>live},rebuilt={session},reviewedMapIdentityReady=()=>true,visualScope=null;
const getScope=()=>nativeResidenceScope(rebuilt?.session,society,data,reviewedMapIdentityReady());
if(visualScope!==null||!getScope())throw Error('modern scope shall ignore legacy null');
class Node{constructor(tag){this.tag=tag;this.children=[];this.style={};this.handlers={};this.textContent='';this.value='';this.ownerDocument=doc}append(...a){this.children.push(...a)}replaceChildren(){this.children=[];this.textContent=''}setAttribute(){}addEventListener(k,f){this.handlers[k]=f}}
const doc={createElement:n=>new Node(n)},container=new Node('root'),queue=new Map();let idx=0;const schedule=f=>{queue.set(++idx,f);return idx},cancel=i=>queue.delete(i),tick=()=>{const a=[...queue.entries()];queue.clear();for(const [,f]of a)f()};
let tile={rebuild:true,lots:[{use:'residential',plotId:lots[2].id,measured:lots[2]}]};const panel=mountNativeResidencePanel(container,{getSession:()=>rebuilt?.session,getWorldPoint:()=>lots[2].point,getWorld:()=>({at:()=>tile}),getScope,active:()=>active,loadSlots:load,schedule,cancel});
const search=container.children[1],button=container.children[2],near=container.children[3],status=container.children[4],result=container.children[5];const texts=()=>result.children.map(x=>x.textContent).join('|');const mounted=[];
search.value='plot-ginkgo-003#204';await button.handlers.click();if(!texts().includes('plot-ginkgo-003#204')||!status.textContent.includes('已核对'))throw Error('mounted native positive');mounted.push('native scope positive with legacy visualScope null');
socScope='b'.repeat(64);tick();if(result.children.length||getScope())throw Error('current scope mismatch not cleared');mounted.push('open displayed rows removed on scope mismatch');socScope=sessionScope;
await near.handlers.click();if(!texts().includes(lots[2].id)||!status.textContent.includes('已核对'))throw Error('nearby native signed');mounted.push('nearby exact native signed door');
mapPin={...pin,minor:1};tick();if(result.children.length||getScope())throw Error('stale pin not cleared');await near.handlers.click();if(result.children.length)throw Error('stale pin listed');mounted.push('stale pin clears and denies nearby');mapPin=pin;
await near.handlers.click();live={...data,me:{...me,generation:2}};tick();if(result.children.length||getScope())throw Error('role generation stale');await near.handlers.click();if(result.children.length)throw Error('wrong role listed');mounted.push('actor generation mismatch clears and denies nearby');live=data;
await near.handlers.click();scene='floor';tick();if(result.children.length)throw Error('scene change retained old rows');mounted.push('same actor scene transition clears displayed rows');scene='street';
tile={rebuild:true,lots:[{use:'residential',plotId:lots[2].id,measured:{...lots[2],point:[lots[2].point[0]+1,lots[2].point[1]]}}]};await near.handlers.click();if(result.children.length)throw Error('stale world position listed');mounted.push('same door but stale measured point denied');panel.invalidate();if(queue.size||result.children.length)throw Error('invalidate failed');mounted.push('close invalidates and cancels visual watcher');

assert.deepEqual(mounted,p.mounted);
}
await mountedContract();
const source=readFileSync(city,'utf8'),candidate=composeR1264NativeHousingFinder(source);assert.throws(()=>composeR1264NativeHousingFinder(source+' '));
const file=join(mkdtempSync(join(tmpdir(),'r1264-physical-residence-')),'city2d.mjs');writeFileSync(file,candidate);assert.equal(spawnSync(process.execPath,['--check',file],{stdio:'inherit'}).status,0);
console.log('Original native readBlock, exact housingSlots, source-only helper, inverse and syntax checks PASS. No gameplay.');
