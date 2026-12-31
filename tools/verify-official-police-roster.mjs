// On the original recruitment tab of a dedicated ordinary character only.
// Observe city switches and their actual crew GET. Never inject a roster,
// reload a failed write, collect names or call an employment endpoint.
import assert from 'node:assert/strict';
const site='https://xn--fjqs1p.shop';
export async function verifyStationSwitch(page,{dedicated=false,to}={}){
 assert.ok(dedicated===true&&page.url()===site+'/open-world');
 const panel=page.locator('#society'),city=panel.locator('select').first();
 const office=panel.locator('section > select').filter({has:page.locator('option',{hasText:'公共安全 · '})});
 const from=Number(await city.inputValue());
 assert.ok(Number.isSafeInteger(to)&&to>=0&&to<await city.locator('option').count()&&to!==from);
 assert.equal(await office.inputValue(),String(from*12+1));
 const rows=panel.locator('[data-recruitment-role]');
 const summary=()=>rows.evaluateAll(nodes=>nodes.map(row=>({
  role:Number(row.dataset.recruitmentRole),
  shown:Array.from(row.querySelectorAll('small')).some(n=>n.textContent.startsWith('候补 ')),
  pending:row.textContent.includes('候补信息待确认')
 })));
 const isSociety=r=>r.url().split('?')[0]===site+'/api/world/world63/society';
 let writes=0,received=false;
 const observe=r=>{if(isSociety(r)&&r.method()==='POST')writes++};
 page.on('request',observe);
 try{
  const response=page.waitForResponse(r=>{
   if(!isSociety(r)||r.request().method()!=='GET'||!new URL(r.url()).searchParams.get('crew')?.startsWith(to+','))return false;
   received=true;return true;
  },{timeout:18000});
  await city.selectOption({value:String(to)});
  const initial=await summary(),observedGap=!received;
  const r=await response;
  assert.equal(r.status(),200);
  const d=await r.json(),firm=to*12+1,f=d.firms?.[firm];
  assert.ok(d.preview===false&&d.me&&d.visualReturnScope&&f?.sector===1&&f.city===to);
  assert.equal(await office.inputValue(),String(firm));
  await page.waitForFunction(()=>document.querySelectorAll('#society [data-recruitment-role]').length===5);
  // Confirm each public contact against the matched response in memory.
  // Do not persist the response, candidate names or character information.
  const contacts=Array.from({length:5},(_,i)=>{
   const q=Array.isArray(f.crew)&&f.crew.length<=5?f.crew[i]:null;
   return q?.index===firm*5+i&&typeof q.name==='string'?q.name:null;
  });
  await page.waitForFunction(names=>[...document.querySelectorAll('#society [data-recruitment-role]')].every(row=>{
   const i=Number(row.dataset.recruitmentRole);
   const hint=Array.from(row.querySelectorAll('small')).find(n=>n.textContent.startsWith('候补'));
   return !hint||(names[i]?hint.textContent.startsWith('候补 '+names[i]+'　'):hint.textContent==='候补信息待确认');
  }),contacts,{timeout:6000});
  const final=await summary();
  assert.equal(final.length,5);
  assert.equal(writes,0);
  return {observedGap,initialKnown:initial.filter(v=>v.shown).length,initialPending:initial.filter(v=>v.pending).length,
   verifiedRows:final.filter(v=>v.shown).length,roles:final.length,receivedRows:contacts.filter(Boolean).length,writes};
 }finally{page.off('request',observe)}
}
