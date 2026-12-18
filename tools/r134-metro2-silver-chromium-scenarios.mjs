// Read-only CDP acceptance recipe for an existing local Chromium harness.
// It deliberately does not seed fixture state, bind a Worker, or log in.
// Reuse the #37 browser driver, plus the existing isolated receipt/clock
// adapter. A local receipt source is mandatory to distinguish synthetic QA
// from a live ride. This runner never invokes account or product APIs itself.
import assert from 'node:assert/strict';

const mapState=`(()=>{
 const game=document.querySelector('#game'),hud=document.querySelector('#silverBusHud'),preview=document.querySelector('#autoTripApproval');
 const board=Array.from(hud?.querySelectorAll('button')??[]).find(b=>b.textContent==='上车');
 return {origin:location.origin,x:+game?.dataset.x,y:+game?.dataset.y,stage:game?.dataset.autoTrip??null,
  passenger:game?.dataset.passenger??null,preview:preview?.open?preview.querySelector('p').textContent:null,
  busText:hud&&!hud.hidden?hud.querySelector('span')?.textContent:null,
  busBoardVisible:!!board&&!board.hidden&&!hud.hidden&&!board.disabled};
})()`;
const fixtures=[
 {tag:'metro-to-silver',from:'喜乐市政厅',to:'银杏路',entry:[7894120,8350068],exit:[7843645,8347164],
  target:'大学路',finder:'bus:大学路',publicBus:true,metroDoor:10000,metroArrive:18001,stop:[7843625,8346762]},
 {tag:'reverse-no-transfer',from:'银杏路',to:'喜乐市政厅',entry:[7843645,8347164],exit:[7894120,8350068],
  target:'喜乐市政厅',finder:'station:地铁:喜乐市政厅',publicBus:false,metroDoor:1000,metroArrive:9001}
];
const near=(s,point)=>Math.hypot(s.x-point[0],s.y-point[1])<=2;

export async function verifyMetroSilverBrowser({origin,openFixture,call,tap,evalIn,until,advance,readReceipt}){
 assert.ok(/^http:\/\/127\.0\.0\.1:\d+$/.test(origin),'local Worker only');
 for(const fn of [openFixture,call,tap,evalIn,until,advance,readReceipt])assert.equal(typeof fn,'function');
 const state=async()=>{const s=await evalIn(mapState);if(s)assert.equal(s.origin,origin);return s;};
 const results=[];
 for(const f of fixtures){
  // Fixture adapter must start the genuine app, with a fresh isolated role at
  // the given exterior door, closed-flag source selectively enabled only in
  // the local build, and known physical services. It must not inject any UI
  // nav, teleport after navigation begins, or invent a boarding receipt.
  await openFixture(f);
  await until(async()=>{const p=await state();return p&&near(p,f.entry)&&!p.passenger&&p},f.tag+': fixture at real station exterior');
  await tap('#trip');
  await tap('#autoPublicTrip');
  if(!f.publicBus)await tap('#publicModeFilters input[value="公交"]:checked');
  await tap('#findMapDestination');
  await call('Input.insertText',{text:f.target});
  const result='#destinationSearchResults button[data-destination='+JSON.stringify(f.finder)+']';
  await until(()=>evalIn('!!document.querySelector('+JSON.stringify(result)+')'),f.tag+': exact Finder result not rendered');
  await tap(result);
  const preview=await until(async()=>{const p=await state();return p?.preview&&p},f.tag+': no preview');
  assert.equal(preview.passenger,null);
  assert.match(preview.preview,new RegExp(f.from+'.*'+f.to));
  if(f.publicBus)assert.match(preview.preview,/A 口出站.*银杏 1 路.*大学路/,
   'First expected failure of acd8859: the real 大学路站牌 result does not select the proposed bus connection');
  else assert.doesNotMatch(preview.preview,/银杏 1 路|公交换乘/);
  const confirm='#autoTripApproval button:nth-of-type(1)';
  assert.equal(await evalIn("document.querySelector('#autoTripApproval button:nth-of-type(1)').textContent"),'确认并开始');
  await tap(confirm);
  await advance(f,{phase:f.metroDoor,point:'existing-metro-door'});
  await until(async()=>{const p=await state();return p?.stage==='metro-riding'&&p},f.tag+': same Metro board callback never reached');
  const boarded=await readReceipt(f,'onboard');
  assert.ok(boarded?.id);assert.equal(boarded.from,f.from);assert.equal(boarded.to,f.to);
  await advance(f,{phase:f.metroArrive,point:'same-trip-arrival-and-bus-not-docked'});
  if(f.publicBus){
   const wait=await until(async()=>{const p=await state();return p?.stage==='wait'&&/银杏路.*等候|候车/.test(p.busText??'')&&p},
    f.tag+': no real bus waiting HUD');
   assert.ok(near(wait,f.stop));assert.equal(wait.busBoardVisible,false);
   assert.notEqual(wait.passenger,'公交');
  }else{
   const exit=await until(async()=>{const p=await state();return p&&near(p,f.exit)&&!p.passenger&&['last','arrived'].includes(p.stage)&&p},f.tag+': no normal exit');
   assert.equal(exit.busText,null);assert.equal(exit.busBoardVisible,false);
  }
  const arrived=await readReceipt(f,'arrival');
  assert.equal(arrived?.id,boarded.id);assert.equal(arrived.to,f.to);
  results.push({scenario:f.tag,result:'browser-isolated-visible',sameMetroReceipt:true,stage:(await state()).stage});
 }
 return results;
}
