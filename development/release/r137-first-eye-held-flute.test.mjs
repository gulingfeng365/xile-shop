import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
const m=JSON.parse(await readFile(new URL('./r137-first-eye-held-flute-package-proof.json',import.meta.url),'utf8'));
const sum=x=>createHash('sha256').update(x).digest('hex');
const once=(s,a,b)=>{assert.equal(s.split(a).length,2);return s.replace(a,b);};
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};

function compareOrdinaryHand(source){
 const eq=(got,expected,message)=>{if(got!==expected)throw Error(message+' actual='+got+' expected='+expected);};
 const cabinetTool=new Function(source.cabinet+'\nreturn cabinetTool;')();
 const legal={firm:5,tool:'flute',ticket:17,at:100};
 const amounts=Object.freeze({7:1}); // ordinary inventory; never interpreted as a flute entitlement
 const open={hidden:false},dialog={open:false},canvas={dataset:{}},pad={hidden:true,firstElementChild:{textContent:''}};
 const held=new Function('cabinetTool','open','dialog','canvas','pad',
  'const official=true,notebookKey="owned-notebook",notebook=null;let key="",held=false,cutUntil=0,localEnabled=true;const reset=()=>{held=false};'+
  'return {'+source.gear.split(',enable:on=>{')[0]+'};'
 )(cabinetTool,open,dialog,canvas,pad);
 const strokes=[],ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes.push(1)}};
 const frame=new Function('ctx','w','h','queue',source.signature+source.paint+'\n}\nreturn frameView;')(ctx,360,640,[]);
 const renderer=new Function(source.itemArt+'\nreturn renderItem;')();
 let input={bag:amounts,carried:legal};
 const eye=new Function('env',
  "const {perspective,renderItem,getInput,gear}=env;const document={hidden:false},world63OwnerPlay=true;"+
  "const society={pedestrianIntentIdentity:()=>({fixture:true})}, sports={active:()=>false};"+
  "const world={},place='synthetic-only',x=0,y=0,t=123,night=false,nightMix=0,alias='fixture',ownHit=null,combat={shots:new Map()};"+
  "const car=false,cab=false,cycleRide=false,bridgeRide=false,passage=false,silverRide=false,coastRide=false,trainRide=false;"+
  "const inDetention=()=>false,manualLakeFooting=()=>null,inStore=()=>false,inMetro=()=>false,patrols=[],players=[],crowd=[],data=null;"+
  "const armory={held:()=>null,aiming:()=>false};"+source.fn+
  "\nreturn ()=>{const {carried}=getInput();"+source.mapBlock+"\n};"
 )({renderItem:renderer,perspective:{frame},getInput:()=>input,gear:held});
 const results=[];
 const face=(name,picked,expectHand,expectDraw)=>{
  input=picked;strokes.length=0;eye();
  eq(input.bag,amounts,'same inventory input identity');
  eq(held.pose().item,expectHand,name+' preexisting hand (not altered by paint)');
  eq(strokes.length,expectDraw,name+' render');
  eq(held.pose().playing,false,name+' passive art does not play sound');
  results.push({name,hand:held.pose().item,strokes:strokes.length,unchangedBag:true});
 };
 held.reconcile(legal);
 face('the already-authorized held cabinet flute paints once',{bag:amounts,carried:legal},'flute',1);
 // Model actual render ordering while the hand UI has not yet consumed its fresh authoritative snapshot.
 face('packed cabinet flute with a stale previous hand does not paint',{bag:amounts,carried:{...legal,packed:true}},'flute',0);
 face('ordinary inventory only with a stale previous hand does not paint',{bag:amounts},'flute',0);
 held.reconcile({...legal,packed:true});
 face('a hand not yet reconciled to the new valid state is not implicitly equipped',{bag:amounts,carried:legal},'',0);
 return results;
}
const file=process.env.XILE_EXACT_R137_WORKER;
test('exact R137 source package and true held-versus-packed predicate', {skip:!file},async()=>{
 const worker=await readFile(file);assert.equal(sum(worker),m.packageProof.archiveSource);
 const src=worker.toString('utf8');
 const read=p=>{const q=src.match(new RegExp('["]'+p.replaceAll('.','\\.')+'["]\\s*:\\s*["]([A-Za-z0-9+/=]+)["]'));assert.ok(q,p);return gunzipSync(Buffer.from(q[1],'base64')).toString('utf8');};
 const candidate={};
 for(const [i,a] of m.exactHunks.entries()){
  const original=read(a.path);assert.equal(sum(original),a.before);
  let s=original;for (const q of a.hunks)s=once(s,q.before,q.after);
  assert.equal(sum(s),m.packageProof.assets[i].after);
  let inverse=s; for(const q of [...a.hunks].reverse())inverse=once(inverse,q.after,q.before);
  assert.equal(inverse,original);candidate[a.path]=s;
 }
 for(const [p,h] of Object.entries(m.packageProof.kept))assert.equal(sum(read(p)),h,p);
 const map=candidate['/city2d.js'],eye=candidate['/city2d-perspective.js'],html=candidate['/open-world.html'],pocket=read('/city2d-pocket.js'),jobs=read('/city2d-jobs.js');
 assert.ok(map.includes(m.packageProof.perspectiveUrl)&&html.includes(m.packageProof.mapUrl));
 new SourceTextModule(map);new SourceTextModule(eye);
 const snippets={
  mapBlock:cut(map,'  if(perspective){\n   const policePeople','  armory.finishFrame(canvas);'),
  fn:cut(map,'function drawEyeHeldFlute(','function heightLabel('),
  signature:cut(eye,' function frameView({','  if(t-frame<24&&w)return;'),
  paint:cut(eye,'  for(const q of queue)q.draw();','  if(hit&&hit.age<330){'),
  gear:cut(pocket,'reconcile:q=>{','},dancing:()=>key==='),
  itemArt:cut(pocket,'function segment(c,x,y,a,b,color','function paper(')+cut(pocket,'export function renderItem(','\n// Unlike the legacy /life iframe').replace('export function','function'),
  cabinet:cut(jobs,'export const counters=','export const emotes=').replaceAll('export ','')
 };
 assert.deepEqual(compareOrdinaryHand(snippets),m.sameAuthorityDifferentHands.comparison);
});
