import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const {homeLeaseTiming}=await import('../site/city2d-world-calendar.js');
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {activeHousing:verifiedHousing,matchesHomeAddress}=await import('../site/city2d-housing-return.js');
const {generate,rect}=await import('../site/city2d-build-model.js');
const {fetchHomeInterior,homeInterior,homeBuildEndpoint,localHomeLease,readHome,freeHomeChange,openHomeEditor}=await import('../site/city2d-home-interior.js');
const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const noPaint=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
 get:(o,k)=>o[k]??(()=>{})
});
const {id:plot,city}=apartment(0);
const binding={scope:'a'.repeat(64),unit:plot+':1',city,until:99};
const ordinary={
 exit:[420,490,'出口','走出公寓',[341,495,158,60]],stairs:[630,450,'楼梯','上楼',[570,472,128,61]],service:[420,250,'值班台','查看',[325,164,190,60]]
};
const base=generate(binding.unit);
const snapshot={unit:binding.unit,city,revision:0,layoutScope:'b'.repeat(64),plan:base,canEdit:true};
const change=(fn,b=base)=>{const p=structuredClone(b);fn(p);return p};
const sofa=p=>p.items.find(q=>q.id==='sofa');
const rotated=change(p=>{Object.assign(sofa(p),{x:450,y:300,r:1});p.floor=1});
function view(snapshot){
 globalThis.document={createElement(){return {getContext:()=>noPaint}}};
 return homeInterior(snapshot,ordinary)
}
test('only the actual formal lease door and matching first-floor official reply may activate the UI',async()=>{
 const a=lease=>localHomeLease({scope:binding.scope,lease,tick:23,plotId:plot,room:binding.unit},apartment);
 const lease={unit:0,city,until:99};
 assert.deepEqual(a(lease),binding);
 assert.equal(a({...lease,until:23}),null);
 assert.equal(a({...lease,city:city+1}),null);
 assert.equal(localHomeLease({scope:binding.scope,lease,tick:23,plotId:plot,room:plot+':2'},apartment),null);
 assert.equal(readHome({...snapshot,unit:'home:1:101'},binding,ordinary),null);
 assert.equal(readHome({...snapshot,canEdit:false},binding,ordinary),null);
 let called=0;
 const reader=async(url,options)=>{
  called++;assert.equal(url,homeBuildEndpoint);assert.equal(options.credentials,'same-origin');assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');
  return new Response(JSON.stringify(snapshot),{headers:{'Content-Type':'application/json'}});
 };
 assert.deepEqual(await fetchHomeInterior(binding,ordinary,reader),snapshot);
 assert.equal(called,1);
 const source=app.slice(app.indexOf('function officialHomeBinding(){'),app.indexOf('function sameOfficialHome('));
 const env=vm.createContext({world63OwnerPlay:true,indoor:()=>true,floor:1,inStore:()=>false,inMetro:()=>false,
  inDetention:()=>false,society:{live:()=>true,sessionRejected:()=>false,
   tradeSnapshot:()=>({me:{lease},tick:23,paused:false,trafficClock:{worldMs:23*14400000,paused:false}}),visualReturnScope:()=>binding.scope},
  apartment,wards,homeLeaseTiming,verifiedHousing,matchesHomeAddress,here:()=>plot,roomKey:()=>binding.unit});
 assert.equal(vm.runInContext(source+'\nofficialHomeBinding()?.unit',env),binding.unit);
 env.here=()=>apartment(1).id;
 assert.equal(vm.runInContext('officialHomeBinding()',env),null);
});
test('placed/rotated furniture, collision and reachable use reflect one confirmed plan',()=>{
 assert.equal(freeHomeChange(base,rotated,ordinary),'');
 const before=view(snapshot),after=view({...snapshot,revision:1,plan:rotated});
 assert.ok(before.canWalk(462,320));assert.equal(after.canWalk(462,320),false);
 assert.equal(after.canWalk(385,183),true);
 assert.deepEqual(after.stops['home-furn-sofa'][4],rect(sofa(rotated)));
 assert.equal(after.canWalk(...after.stops['home-furn-sofa'].slice(0,2)),true);
 assert.equal(after.use('home-furn-sofa',...after.stops['home-furn-sofa'].slice(0,2)),'坐下 · 移动可结束');
 assert.deepEqual(after.stops.exit,ordinary.exit);assert.deepEqual(after.stops.stairs,ordinary.stairs);
 const stored=change(p=>{sofa(p).stored=true},rotated);
 assert.equal(freeHomeChange(rotated,stored,ordinary),'');
 assert.equal(view({...snapshot,revision:2,plan:stored}).stops['home-furn-sofa'],undefined);
 const again=view({...snapshot,revision:1,plan:rotated});assert.deepEqual(again.stops,after.stops);
});
test('new assets, wall edits or blocked fixed portals cannot be submitted by the UI',()=>{
 assert.match(freeHomeChange(base,change(p=>p.items.push({id:'extra',kind:'lamp',x:650,y:400,r:0,stored:false})),ordinary),/只可/);
 assert.match(freeHomeChange(base,change(p=>{p.walls[0].door=300}),ordinary),/只可|通道/);
 const blocked=change(p=>{Object.assign(sofa(p),{x:610,y:431})});
 assert.match(freeHomeChange(base,blocked,ordinary),/通道/);
 assert.equal(openHomeEditor(snapshot,binding,ordinary,'公寓',()=>false,()=>assert.fail()),false);
 assert.doesNotMatch(readFileSync(new URL('../site/city2d-build-editor.js',import.meta.url),'utf8'),/trial_id|隔离账户|添置|出售|扣款|复制/);
 assert.doesNotMatch(readFileSync(new URL('../site/city2d-build-art.js',import.meta.url),'utf8'),/^import .*plot|paintSuite/m);
});
function editorDom(){
 class El{
  constructor(tag){this.tag=tag;this.children=[];this.classList={toggle(){}}}
  append(...children){for(const n of children){n.parent=this;this.children.push(n)}}
  replaceChildren(){this.children=[]}
  get childElementCount(){return this.children.length}
  get lastChild(){return this.children.at(-1)}
  set innerHTML(_){
   const make=(tag,cls='',parent=this)=>{const node=new El(tag);node.className=cls;parent.append(node);return node};
   make('strong','',make('div','row'));make('canvas','',make('div','stage'));make('aside');make('output','',make('div','row foot'))
  }
  querySelector(s){
   for(const node of this.children){
    if(s[0]==='#'?node.id===s.slice(1):s[0]==='.'?(node.className||'').split(' ').includes(s.slice(1)):node.tag===s)return node;
    const found=node.querySelector(s);if(found)return found
   }
  }
  button(label){
   for(const node of this.children){
    if(node.tag==='button'&&node.textContent===label)return node;
    const found=node.button(label);if(found)return found
   }
  }
  setAttribute(){}
  add(){}
  getContext(){return noPaint}
  getBoundingClientRect(){return {left:0,top:0,width:840,height:560}}
  setPointerCapture(){}
  showModal(){this.open=true}
  close(){this.open=false;this.onclose()}
  remove(){this.parent.children=this.parent.children.filter(q=>q!==this)}
 }
 const dom=new El('html');dom.append(new El('head'),new El('body'));
 globalThis.document={head:dom.children[0],body:dom.children[1],hidden:false,createElement:s=>new El(s),
  getElementById:id=>dom.querySelector('#'+id),querySelector:s=>dom.querySelector(s)};
 globalThis.Option=class{};
 const store=new Map();
 globalThis.localStorage={get length(){return store.size},key:i=>[...store.keys()][i],getItem:k=>store.get(k)??null,
  setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 return {store,dialog:()=>document.getElementById('atelier')};
}
function moveAndRotate(d){
 const canvas=d.querySelector('canvas');
 const pointer=(clientX,clientY)=>({clientX,clientY,button:0,pointerId:1});
 canvas.onpointerdown(pointer(396,186));canvas.onpointermove(pointer(486,316));canvas.onpointerup(pointer(486,316));
 d.button('旋转').onclick();
}
test('pointer edit calls the formal save contract and keeps same-room receipt when browser backgrounds',async()=>{
 const {store,dialog}=editorDom();
 const original=globalThis.fetch;
 let receipt,calls=0;
 try{
  globalThis.fetch=async(url,options)=>{
   calls++;assert.equal(url,homeBuildEndpoint);assert.equal(options.method,'POST');assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');
   const {plan,revision,eventId,layoutScope}=JSON.parse(options.body);
   assert.equal(revision,0);assert.match(eventId,/^[a-f0-9-]{36}$/);assert.equal(layoutScope,snapshot.layoutScope);
   assert.deepEqual(rect(sofa(plan)),rect(sofa(rotated)));
   document.hidden=true;
   return new Response(JSON.stringify({...snapshot,revision:1,plan}));
  };
  assert.equal(openHomeEditor(snapshot,binding,ordinary,'公寓',()=>true,data=>{receipt=data}),true);
  const d=dialog();moveAndRotate(d);assert.equal(store.size,1);
  await d.button('确认装修').onclick();
  assert.equal(calls,1);assert.equal(receipt.revision,1);assert.equal(store.size,0);assert.equal(dialog(),undefined);
 }finally{globalThis.fetch=original}
});
test('revoked formal layout freezes stale draft while same-lease conflicts remain recoverable',async()=>{
 const original=globalThis.fetch;
 try{
  for(const same of [true,false]){
   const {store,dialog}=editorDom();
   let writes=0,reads=0;
   globalThis.fetch=async(_,options)=>{
    if(options.method==='POST'){writes++;return new Response('{}',{status:409})}
    reads++;
    return new Response(JSON.stringify({...snapshot,revision:2,layoutScope:same?snapshot.layoutScope:'c'.repeat(64)}));
   };
   openHomeEditor(snapshot,binding,ordinary,'公寓',()=>true,()=>assert.fail('no rejected save as success'));
   const d=dialog();moveAndRotate(d);assert.equal(store.size,1);
   await d.button('确认装修').onclick();
   assert.equal(writes,1);assert.equal(reads,1);assert.equal(d.button('确认装修').disabled,true);
   if(same){
    assert.equal([...store.keys()].filter(k=>k.endsWith('conflict')).length,1);
    const before=[...store];
    d.button('地板').onclick();d.button('撤销').onclick();
    d.onkeydown({key:'ArrowRight',stopPropagation(){},preventDefault(){}});
    assert.deepEqual([...store],before);assert.equal(d.querySelector('canvas').inert,true)
   }
   else{
    assert.equal(store.size,0);assert.equal(d.querySelector('canvas').inert,true);
    d.button('存草稿').onclick();d.button('旋转').onclick();await d.button('确认装修').onclick();
    assert.equal(store.size,0);assert.equal(writes,1);
   }
   d.button('退出').onclick();assert.equal(dialog(),undefined);
  }
 }finally{globalThis.fetch=original}
});

test('收回手势、丢失指针和微调撤销不会留下半次拖动',()=>{
 const {store,dialog}=editorDom();
 openHomeEditor(snapshot,binding,ordinary,'公寓',()=>true,()=>assert.fail());
 const d=dialog(),canvas=d.querySelector('canvas');
 const pointer=(clientX,clientY)=>({clientX,clientY,button:0,pointerId:1});
 for(const end of ['onpointercancel','onlostpointercapture','onpointerup']){
  canvas.onpointerdown(pointer(396,186));canvas.onpointermove(pointer(486,316));
  canvas[end](pointer(396,186));assert.equal(store.size,0)
 }
 const draft=()=>JSON.parse([...store.values()][0]);
 d.button('沙发').onclick();d.button('右移').onclick();
 assert.equal(sofa(draft()).x,366);
 d.onkeydown({key:'ArrowRight',stopPropagation(){},preventDefault(){}});
 assert.equal(sofa(draft()).x,372);
 d.button('撤销').onclick();assert.equal(sofa(draft()).x,366);
 d.button('重做').onclick();assert.equal(sofa(draft()).x,372);
 d.button('退出').onclick()
});

test('只提交同一住房和准确版本的同一份设计，原件返回顺序可以不同',async()=>{
 const original=globalThis.fetch;
 try{
  for(const scenario of ['revision','different','wrongScope','reordered']){
   const {store,dialog}=editorDom();
   let receipt;
   globalThis.fetch=async(_,options)=>{
    const {plan}=JSON.parse(options.body);
    if(scenario==='different')plan.ceiling=2;
    if(scenario==='reordered')plan.items.reverse();
    return Response.json({...snapshot,revision:scenario==='revision'?2:1,plan,
     layoutScope:scenario==='wrongScope'?'c'.repeat(64):snapshot.layoutScope})
   };
   openHomeEditor(snapshot,binding,ordinary,'公寓',()=>true,data=>{receipt=data});
   const d=dialog();d.button('地板').onclick();await d.button('确认装修').onclick();
   if(scenario==='reordered'){
    assert.equal(receipt.plan.floor,1);assert.equal(receipt.revision,1);assert.equal(dialog(),undefined)
   }else{
    assert.equal(receipt,undefined);assert.equal(d.button('确认装修').disabled,true);
    assert.equal(store.size,scenario==='wrongScope'?0:1);d.button('退出').onclick()
   }
  }
 }finally{globalThis.fetch=original}
});

test('暂时失败和中断回执复用原保存号，授权失效只清本住房草稿',async()=>{
 const original=globalThis.fetch;
 try{
  for(const status of [401,403]){
   const {store,dialog}=editorDom(),requests=[];
   const untouched='xile.home-build.'+'c'.repeat(64)+'.other';store.set(untouched,'keep');
   globalThis.fetch=async(_,options)=>{
    requests.push(JSON.parse(options.body));
    return new Response('',{status:[503,408,200,status][requests.length-1]})
   };
   openHomeEditor(snapshot,binding,ordinary,'公寓',()=>true,()=>assert.fail());
   const d=dialog();d.button('地板').onclick();d.button('存草稿').onclick();
   for(let i=0;i<4;i++)await d.button('确认装修').onclick();
   assert.equal(requests.length,4);assert.equal(new Set(requests.map(r=>r.eventId)).size,1);
   assert.deepEqual([...store],[[untouched,'keep']]);assert.equal(d.button('确认装修').disabled,true);
   d.button('退出').onclick()
  }
 }finally{globalThis.fetch=original}
});

test('暂停、取消、通道待核、服务未开放和来源错误不能删除草稿或启动冲突合并',async t=>{
 const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original});
 for(const [status,code] of [[409,'paused'],[409,'cancelled'],[409,'home-access'],[404,'not-open'],[403,'origin']]){
  const {store,dialog}=editorDom(),calls=[];
  globalThis.fetch=async(_,o)=>{calls.push(o.method);return Response.json({code},{status})};
  openHomeEditor(snapshot,binding,ordinary,'公寓',()=>true,()=>assert.fail());
  const d=dialog();d.button('地板').onclick();
  const before=[...store];assert.ok(before.length);
  await d.button('确认装修').onclick();
  assert.deepEqual(calls,['POST']);assert.deepEqual([...store],before);
  d.button('退出').onclick();assert.equal(dialog(),undefined);
 }
});
