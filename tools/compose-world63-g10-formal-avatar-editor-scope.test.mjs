import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {composeAvatarScope,hostHash} from './compose-world63-g10-formal-avatar-editor-scope.mjs';
const source=readFileSync(process.env.XILE_AVATAR_HOST,'utf8');
const composed=composeAvatarScope(source);
const extract=s=>s.slice(s.indexOf(' let drafting'),s.indexOf('\n function displayCar'));
function fixture(s,{formal=true}={}){
 const token='a'.repeat(64),commands=[],draw=new Proxy({}, {get:()=>()=>{},set:()=>true});
 function el(parent,tag,textContent=''){
  const node={tag,textContent,value:'',isConnected:true,children:[],validity:{valid:true},setAttribute(){},getContext:()=>draw};
  if(parent)parent.children.push(node);return node;
 }
 const button=(parent,label,onclick,disabled=false)=>Object.assign(el(parent,'button',label),{onclick,disabled});
 const base={gender:'男',age:22,height:180,build:1,hair:1,outfit:1};
 const createData=(cid,avatar=base,gen=1,worldEpoch='world-a',scope=token)=>({
  avatar:{...avatar},me:{cid,generation:gen},life:{generation:gen},visualReturnScope:scope,trafficClock:{epoch:worldEpoch},paused:false
 });
 const ctx={world63OwnerPlay:formal,world63ReadOnly:false,sessionRejected:false,visualReturnPending:false,
  document:{hidden:false},dialog:{open:true},tab:3,visualReturnScope:token,data:createData('synthetic-a'),
  showHeights:false,toggleHeights(){},profileLine:v=>v.height+'cm',roleGeneration:r=>r.me?.generation??r.life?.generation,
  el,button,genders:['男','女'],builds:['甲','乙'],hairstyles:['甲','乙'],outfits:['甲','乙'],heightBand:()=>[100,250],figure(){},
  busy:false,pending:null,syncAfterError:false,notice:{textContent:''},sync:c=>{commands.push(c);return Promise.resolve(c)},
  workforceCapacityReadState:{clear(){}},clearListing(){},municipalDutySnapshot:null,journal:null,
  officialShelf:{state:'idle'},body:{querySelector(){return null}}
 };
 const reset=s.slice(s.indexOf(' function resetPersonalView(){'),s.indexOf('\n function observePersonalScope'));
 vm.createContext(ctx);vm.runInContext(extract(s)+'\n'+reset,ctx);
 function render(){
  const box=el(null,'article');ctx.showProfile(box);
  const panel=box.children.find(x=>x.tag==='details');
  const height=panel?.children.find(x=>x.tag==='label'&&x.textContent.includes('身高')).children.find(x=>x.name==='height');
  const save=panel?.children.find(x=>x.tag==='button');
  return {box,panel,height,save};
 }
 const change=(cid,avatar={...base,height:170},gen=1,epoch='world-a',scope=token)=>{ctx.data=createData(cid,avatar,gen,epoch,scope);ctx.visualReturnScope=scope};
 const open=(r,height)=>{r.panel.open=true;r.panel.ontoggle();r.height.value=height;r.height.oninput()};
 return {ctx,commands,render,change,open,base};
}
test('actual R838 reuses earlier same-generation appearance and stale save on new CID',()=>{
 const f=fixture(source);const a=f.render();f.open(a,201);
 f.change('synthetic-b');const b=f.render();assert.equal(b.panel.open,true);assert.equal(b.height.value,201);
 a.save.onclick();assert.equal(f.commands.length,1);assert.equal(f.commands[0].height,201);
});
test('candidate isolates identity across CID generation and epoch, stale drafts and callbacks',()=>{
 for(const change of [
  f=>f.change('synthetic-b'),
  f=>f.change('synthetic-a',{...f.base,height:170},2),
  f=>f.change('synthetic-a',{...f.base,height:170},1,'world-b'),
  f=>f.change('synthetic-a',{...f.base,height:170},1,'world-a','b'.repeat(64))
 ]){
  const f=fixture(composed.output);const a=f.render();f.open(a,201);change(f);
  a.save.onclick();a.height.value=222;a.height.oninput();a.panel.ontoggle();
  assert.equal(f.commands.length,0);
  const b=f.render();assert.equal(b.panel.open,false);assert.equal(b.height.value,170);
  f.open(b,177);b.save.onclick();assert.equal(f.commands.length,1);assert.equal(f.commands[0].height,177);
  assert.deepEqual(Object.keys(f.commands[0]),['type','gender','age','height','build','hair','outfit','generation']);
 }
});
test('same verified user ordinary rerender preserves draft; disconnect or flight cannot submit',()=>{
 const f=fixture(composed.output);const a=f.render();f.open(a,201);a.panel.isConnected=false;
 const b=f.render();assert.equal(b.panel.open,true);assert.equal(b.height.value,201);
 a.save.onclick();assert.equal(f.commands.length,0);
 f.ctx.busy=true;b.save.onclick();assert.equal(f.commands.length,0);
 f.ctx.busy=false;f.ctx.pending={};b.save.onclick();assert.equal(f.commands.length,0);
 f.ctx.pending=null;f.ctx.syncAfterError=true;b.save.onclick();assert.equal(f.commands.length,0);
 f.ctx.syncAfterError=false;b.save.onclick();assert.equal(f.commands.length,1);
});
test('invalid scope, hidden, session loss clear editor and refuse stale data; personal reset removes draft',()=>{
 const f=fixture(composed.output);const a=f.render();f.open(a,201);
 f.ctx.sessionRejected=true;a.save.onclick();assert.equal(f.commands.length,0);
 assert.equal(f.render().panel,undefined);
 f.ctx.sessionRejected=false;const b=f.render();assert.equal(b.panel.open,false);f.open(b,202);
 f.ctx.document.hidden=true;b.save.onclick();assert.equal(f.commands.length,0);assert.equal(f.render().panel,undefined);
 f.ctx.document.hidden=false;const c=f.render();f.open(c,203);f.ctx.resetPersonalView();
 const d=f.render();assert.equal(d.panel.open,false);assert.equal(d.height.value,180);
 f.ctx.visualReturnScope='c'.repeat(64);assert.equal(f.render().panel,undefined);
});
test('preview retains original behavior and candidate exact pin',()=>{
 const f=fixture(composed.output,{formal:false}),a=f.render();f.open(a,195);f.change('synthetic-b');
 const b=f.render();assert.equal(b.height.value,195);b.save.onclick();assert.equal(f.commands[0].height,195);
 assert.equal(composed.before,hostHash);assert.equal(composed.after,'c1aa09c82c70d191f04c2c73bd26a4778d909edbf03ce700e772c6151a46f079');
 assert.throws(()=>composeAvatarScope(source+'\n'),/wrong verified/);
});
test('first accepted role snapshot is not hidden by unrelated initial visual return flag',()=>{
 const f=fixture(composed.output);f.ctx.visualReturnPending=true;
 const a=f.render();assert.ok(a.panel);f.open(a,183);
 f.ctx.busy=true;a.save.onclick();assert.equal(f.commands.length,0);
 f.ctx.busy=false;a.save.onclick();assert.equal(f.commands.length,1);
});
