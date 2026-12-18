// Integration: a real ordinary-loan wake reaches the exact receipt and UI
// handlers. Only a synthetic role, local mocks and the checked-out source.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const read=path=>readFileSync(new URL('../site/'+path,import.meta.url),'utf8');
const [soc,pocket,map,reader]=globalThis.__xileR119Ordinary??[
 'city2d-society.js','city2d-pocket.js','city2d.js','city2d-owner-equipment-refresh.js'
].map(read);
function block(src,begin,end,from=0){
 const a=src.indexOf(begin,from),b=src.indexOf(end,a+begin.length);
 assert.ok(a>=0&&b>a,begin);
 return src.slice(a,b)
}
const proof=block(soc,' let ordinaryGearView=',' const ambientRoadClock=');
const receive=block(soc,'   if(world63OwnerPlay&&!command){\n    officialFarm=result.officialFarm','   data=result;syncMap');
const wake=block(soc,' if(world63OwnerPlay){',' function flushPending(){',soc.indexOf(' const ownerForeground='));
const badge=block(pocket,' function stampOrdinaryHoldNote(){',' const make=');
const wire=map.match(/^ ordinaryGearConfirmed:held=>(.*),$/m)?.[1];
assert.ok(wire,'R119 map to ordinary evidence adapter');
const createOwnerEquipmentRead=new Function(reader.slice(0,reader.indexOf('// Store only')).replace('export function','function')+
 '\nreturn createOwnerEquipmentRead;')();
const make=new Function('createOwnerEquipmentRead',[
 "const world63OwnerPlay=true, bookings=[], handlers=new Map();",
 "const addEventListener=(type,fn)=>handlers.set(type,[...handlers.get(type)||[],fn]);",
 "const document={hidden:false,addEventListener},window={addEventListener};",
 "let data,visualReturnScope=null,officialFarm=null,sessionRejected=false,ordinaryHoldNote=null;",
 "let ownerEquipmentLastRead=0,ownerEquipSeen=false;",
 "const ownerLease={suspend(){},intended:()=>false,valid:()=>false};",
 "const ownerForeground={wake(){throw Error('no administrator lease')}};",
 proof,
 "const society={ordinaryGearConfirmed};",
 "function accept(result,issuedOrdinaryGearView,command=null){"+receive+"data=result;}",
 "const reads=createOwnerEquipmentRead({ready:()=>true,read:()=>new Promise(resolve=>{bookings.push({view:ordinaryGearView,resolve});})});",
 "function refreshOwnerEquipment(force){if(!force)throw Error('not the actual foreground call');return reads.request();}",
 wake,
 badge.replaceAll('ordinaryGearConfirmed(held)','('+wire+')'),
 "const fire=(event,detail)=>{for(const fn of handlers.get(event)||[])fn(detail)};",
 "return {seed(s){accept(s,ordinaryGearView)},hide(){document.hidden=true;fire('visibilitychange')},",
 "show(){document.hidden=false;fire('visibilitychange');fire('pageshow',{persisted:true})},",
 "take(n,result){const req=bookings[n];accept(result,req.view);req.resolve(result);},",
 "badge(){ordinaryHoldNote={label:{textContent:'',isConnected:true},held:data.me.carried??null};stampOrdinaryHoldNote();return ordinaryHoldNote.label.textContent},",
 "actual(){return data.me.carried}, reads(){return bookings.length}};"
].join('\n'));

test('ordinary borrower return checks the same role without clearing the hand or labeling the old row as proved',async()=>{
 const app=make(createOwnerEquipmentRead);
 const scope='a'.repeat(64);
 const camera=Object.freeze({firm:11,ticket:5,tool:'camera',packed:false});
 const own=carried=>({me:{carried},paused:false,visualReturnScope:scope});
 app.seed(own(camera));assert.equal(app.badge(),'手持 · 已确认');
 app.hide();assert.equal(app.reads(),0);app.show();
 assert.equal(app.reads(),1,'the real foreground handlers coalesce one ordinary GET');
 assert.equal(app.actual(),camera);assert.equal(app.badge(),'上次记录：手持 · 本轮未确认');
 const packed=Object.freeze({...camera,packed:true});
 app.take(0,own(packed));await Promise.resolve();
 assert.equal(app.actual(),packed);assert.equal(app.badge(),'已收纳 · 已确认');
 app.hide();app.show();
 assert.equal(app.reads(),2);
 app.take(1,own(null));await Promise.resolve();
 assert.equal(app.badge(),'当前没有正式领用或拾获的装备。');
});
