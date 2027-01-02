// Only pure presentation helpers + static actual source seams. No live browser or game.
import assert from 'node:assert/strict';
import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{spawnSync}from'node:child_process';import{gunzipSync}from'node:zlib';
import{compose,inverse,pins}from './compose-r1273-peer-transient-civilian-presentation.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),entry=readFileSync(process.argv[2],'utf8');assert.equal(sha(entry),'22611ebd19a36aa08a049f8bc4db4cfacd21171e192029cc8e5d114c3c6ceba9');
const slot=n=>{const k=JSON.stringify('/'+n)+':"',i=entry.indexOf(k)+k.length;assert(entry.indexOf(k)>=0&&entry.indexOf(k)===entry.lastIndexOf(k));return gunzipSync(Buffer.from(entry.slice(i,entry.indexOf('"',i)),'base64')).toString('utf8')};
const rawOnline=slot('city2d-online.js'),rawCity=slot('city2d.js'),online=compose('city2d-online.js',rawOnline),city=compose('city2d.js',rawCity);assert.equal(inverse('city2d-online.js',online),rawOnline);assert.equal(inverse('city2d.js',city),rawCity);for(const s of [rawOnline,online,rawCity,city])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);
const m=await import('data:text/javascript;base64,'+Buffer.from(online).toString('base64'));
let tests=0;const check=(x)=>{assert(x);tests++};const same=(a,b)=>{assert.deepEqual(a,b);tests++};
const p={room:'street',last:1000,x:12,y:34,vehicle:0,alias:'not retained',name:'not retained',dx:900,dy:100},a={x:0,y:0,zone:'pin-a|D1'},pos={room:'street',x:0,y:0};
const zone=(x,y)=>x<100?'pin-a|D1':'pin-a|D2';
let rows=m.rememberCivilianPresentation([p,{...p,vehicle:1,style:'sedan',angle:0},{...p,vehicle:1,style:'tram',angle:0},{...p,room:'indoor'},{...p,encounter:{}},{...p,last:0},{...p,x:101}],a,7001,zone);
same(rows.length,2);check(!('alias'in rows[0])&&!('room'in rows[0])&&!('name'in rows[0])&&!('dx'in rows[0])&&!('dy'in rows[0]));check(rows[1].vehicle===true&&rows[1].style==='sedan');same(m.projectCivilianPresentation(rows,7001)[0],{x:12,y:34,vehicle:false,style:null,angle:0,opacity:.45*(1-6001/7000)});same(m.retainCivilianPresentation(rows,pos,7999,zone).length,2);same(m.retainCivilianPresentation(rows,pos,8000,zone).length,0);same(m.retainCivilianPresentation(rows,{...pos,x:241},7001,()=>a.zone).length,0);same(m.retainCivilianPresentation(rows,{...pos,room:'else'},7001,zone).length,0);same(m.retainCivilianPresentation(rows,{...pos,x:101},7001,zone).length,0);same(m.retainCivilianPresentation(rows,pos,7001,()=>null).length,0);same(m.retainCivilianPresentation(rows,pos,7001,()=> 'pin-b|D1').length,0);same(m.retainCivilianPresentation(rows,pos,7001,(x)=>x===0?a.zone:null).length,0);same(m.retainCivilianPresentation(rows,pos,999,zone).length,0);same(m.rememberCivilianPresentation([p],{...a,zone:null},7001,zone).length,0);same(m.rememberCivilianPresentation([p],a,7001,()=>null).length,0);same(m.rememberCivilianPresentation([p],a,7001,()=> 'pin-b|D1').length,0);same(m.rememberCivilianPresentation([p],a,7001,undefined).length,0);check(!m.transientPeerHttp(403)&&!m.transientPeerHttp(401)&&!m.transientPeerHttp(404)&&m.transientPeerHttp(503)&&m.transientPeerHttp(408)&&m.transientPeerHttp(429));check(m.transientPeerTransport(false,'TimeoutError')&&!m.transientPeerTransport(true,'SyntaxError')&&!m.transientPeerTransport(true,'TypeError'));
// Actual capture at send and accept on completion. Mutate only synthetic
// signed view token while the already captured original proof is pending.
let visibleZone='pin-a|minor0|D1';const pendingZone=()=>visibleZone;
const sent=m.captureCivilianPresentationZone(pendingZone,pos,pos);same(sent,'pin-a|minor0|D1');
visibleZone='pin-b|minor0|D1';same(m.verifiedCivilianPresentationZone(sent,pendingZone,pos,pos),null);
visibleZone='pin-a|minor1|D1';same(m.verifiedCivilianPresentationZone(sent,pendingZone,pos,pos),null);
visibleZone='pin-a|minor0|D2';same(m.verifiedCivilianPresentationZone(sent,pendingZone,pos,pos),null);
visibleZone=null;same(m.verifiedCivilianPresentationZone(sent,pendingZone,pos,pos),null);
const unknownSent=m.captureCivilianPresentationZone(pendingZone,pos,pos);same(unknownSent,null);
visibleZone='pin-a|minor0|D1';same(m.verifiedCivilianPresentationZone(unknownSent,pendingZone,pos,pos),null);same(m.verifiedCivilianPresentationZone(sent,pendingZone,pos,pos),sent);
const samePinTwoDistricts=(x)=>x<100?'same-pin|D1':'same-pin|D2';const cross=m.captureCivilianPresentationZone(samePinTwoDistricts,pos,pos);same(m.verifiedCivilianPresentationZone(cross,samePinTwoDistricts,pos,{...pos,x:101}),null);same(m.verifiedCivilianPresentationZone(cross,samePinTwoDistricts,{...pos,x:101},pos),null);same(m.captureCivilianPresentationZone(samePinTwoDistricts,pos,{...pos,room:'indoor'}),null);same(m.captureCivilianPresentationZone(samePinTwoDistricts,{...pos,x:NaN},pos),null);
// Verify actual source captures BEFORE the request await and uses exact
// captured token on accepted fresh anchor, not a newly tagged reply.
check(online.indexOf('const presentationRequestZone=captureCivilianPresentationZone(observedZone,sample,position())')<online.indexOf('const response=await request(sample);responseReceived=true'));
check(online.includes('verifiedCivilianPresentationZone(presentationRequestZone,observedZone,sample,position())'));check(city.includes('sameCivilianPresentationRevision(view.pin,pin)')&&city.includes('pin.major,pin.minor,pin.frame,pin.unitsPerMetre,pin.manifestDigest,pin.revision,district'));
// Reuse the exact native sameRevision implementation and the exact mounted
// pure city zone callback, not a fabricated map identity predicate.
const contract=slot('city2d-map-contract.js');
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
const purePin=between(contract,'export const mapFormat=','if(metre!==')+between(contract,'const identifier=','const count=')+between(contract,'const digest=','export const rectangle=')+'const metre=mapFormat.unitsPerMetre;\n'+between(contract,'export function requirePin(','export function expectRevision(');
const native=await import('data:text/javascript;base64,'+Buffer.from(purePin).toString('base64'));
const pinA={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'r-test',manifestDigest:'a'.repeat(64)},pinB={...pinA,manifestDigest:'b'.repeat(64)};
let activePin=pinA,shownPin=pinA,loaded=true,zoneRead;const state={scope:'same authenticated scope',scene:()=> 'street',get pin(){return activePin},map:{view:()=>({pin:shownPin,districtAt:(x)=>x<100?'D1':'D2'})}};
const rebuilt={session:state,world:{ready:()=>loaded}};
const zoneSource=between(city,'online.bindCivilianPresentationZone((px,py)=>{','void online.refresh();');
Function('online','world63OwnerPlay','rebuilt','reviewedMapIdentityReady','document','sameCivilianPresentationRevision',zoneSource)({bindCivilianPresentationZone:fn=>{zoneRead=fn}},true,rebuilt,()=>true,{hidden:false},native.sameRevision);
const actualSent=m.captureCivilianPresentationZone(zoneRead,pos,pos);check(typeof actualSent==='string');same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,pos),actualSent);
activePin=shownPin=pinB;same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,pos),null);
activePin=shownPin={...pinA,minor:1};same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,pos),null);
activePin=pinA;shownPin=pinB;same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,pos),null);
shownPin=pinA;loaded=false;same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,pos),null);loaded=true;same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,{...pos,x:101}),null);same(m.verifiedCivilianPresentationZone(actualSent,zoneRead,pos,pos),actualSent);
// Exact original gameplay peer lookup and accepted freshness predicate still literal.
const nearMarker='  nearby(){';same(online.slice(online.indexOf(nearMarker)),rawOnline.slice(rawOnline.indexOf(nearMarker)));const fresh=rawOnline.slice(rawOnline.indexOf('   const freshPeers='),rawOnline.indexOf('   if(changedAlias||!freshPeers)'));check(online.includes(fresh));check(online.includes('peerPresentation=[];peerPresentationAnchor=null; // Any accepted response replaces the entire old visual fallback.'));check(online.includes('function discardPeers(){peers.clear();peerPresentation=[];peerPresentationAnchor=null;peerEpoch++}'));check(city.includes('ctx.fillText(\'上次可见\',0,-44)')&&city.includes('!rebuilt.world.ready(px,py)')&&city.includes('sameCivilianPresentationRevision(view.pin,pin)')&&city.includes('view.districtAt(px,py)'));check(city.includes('!world63OwnerPlay||!rebuilt||!reviewedMapIdentityReady()||document.hidden'));check(online.includes('observedZone(current.x,current.y)!==anchor.zone')&&online.includes('anchor.scope!==scope'));assert.throws(()=>compose('city2d-online.js',rawOnline+'\\n'));tests++;
console.log(JSON.stringify({pureAndStaticAssertions:tests,syntax:4,inverse:true,originalFreshLookupUnchanged:true,zoneUnknownDenied:true,absoluteTTL:7000,sourceOnly:true}));
