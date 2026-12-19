import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
import {gunzipSync} from 'node:zlib';
function runReadOnlyTableCloseProof({old,next,hunks,reading,html}){
 const yes=(x,t)=>{if(!x)throw Error(t)};
 const eq=(a,b,t)=>yes(JSON.stringify(a)===JSON.stringify(b),t+' actual='+JSON.stringify(a)+' expected='+JSON.stringify(b));
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);yes(i>=0&&j>i,a);return s.slice(i,j)};
 const patch=(s,list)=>list.reduce((t,h)=>{yes(t.split(h.before).length===2,h.before.slice(0,70));return t.replace(h.before,h.after)},s);
 eq(patch(old,hunks),next,'exact map overlay');eq(patch(next,[...hunks].reverse().map(h=>({before:h.after,after:h.before}))),old,'exact backward');
 const model=new Function(cut(reading,'export const stacks=','// The actual in-room pages change markings').replaceAll('export ','')+
  '\nreturn {tableReader,libraryTable,libraryFloor,librarySpread};')();
 yes(html.includes('<p role="status" id="status">'),'actual target is the map status live node');
 yes(html.includes('<form method="dialog"><button autofocus>返回</button></form></dialog>'),'existing native return remains independent from book button');
 function fixture(map,scope='fixture-legal-public-reader',atTable=true){
  const history=[],redraw=[],queue=[],children=[],events=[],status={value:null};
  const modal={open:false,dataset:{},
   showModal(){yes(!this.open,'already shown');this.open=true},
   close(){if(!this.open)return;this.open=false;queue.push(()=>{
    const scheduled=[...events];for(const v of scheduled){if(v.type==='close'){
      if(v.once)events.splice(events.indexOf(v),1);v.fn({type:'close'});
    }}
   })},
   addEventListener(type,fn,opt){events.push({type,fn,once:!!opt?.once})}};
  const actions={replaceChildren(...current){children.splice(0,children.length,...current)}};
  const body={},title={},visit={};
  const document={hidden:false},canvas={dataset:{}};
  const state={scope,atTable,room:'fixture-game-library-3'};
  const context={modal,actions,body,title,visit,document,canvas,state,
    tell:s=>{history.push(s);status.value=s;},
    clearInput:()=>{},refresh:()=>{redraw.push('refresh')},
    silverCurbWait:{cancel:()=>redraw.push('existing close cleanup')},
    ...model};
  const bodyOfMap=cut(map,'const libraryReader=tableReader();','const sunnyLight=showcaseLight();');
  const shared=cut(map,"modal.addEventListener('close',()=>{",'// The camera follows the player at every magnification.');
  const loop=map.split('\n').find(l=>l.includes('if(libraryReaderPage!==null&&(manual||libraryReader.current(libraryReaderContext())===null))closeLibraryReader();'));
  yes(loop,'actual ordinary interruption callback');
  const evalMap=new Function('env',
   'const {modal,actions,body,title,visit,document,canvas,state,tell,clearInput,refresh,silverCurbWait,tableReader,libraryTable,libraryFloor,librarySpread}=env;\n'+
   'const $=id=>({rides:actions,body,title,visit})[id],button=(label,fn)=>({label,fn,disabled:false});\n'+
   'const word={point:{plotId:"school",name:"大学阅览室"}};\n'+
   'const world63OwnerPlay=true,society={visualReturnScope:()=>state.scope,live:()=>true,sessionRejected:()=>false};\n'+
   'const indoor=()=>true,inStore=()=>false,path=[],floor=3,here=()=>"point",locNames={point:"大学阅览室"},world={venues:new Map([["point",word.point]])};\n'+
   'const near=()=>state.atTable?"library-table":null,walkable=()=>true,roomKey=()=>state.room;\n'+
   'const x=libraryTable.x,y=libraryTable.y;let lastPaint="cached";\n'+
   shared+bodyOfMap+'\nconst syntheticFrame=manual=>{\n'+loop+'\n};\nreturn {readPublicLibraryTable,syntheticFrame};');
  const sim=evalMap(context);
  const flush=()=>{while(queue.length)queue.shift()()};
  return {modal,children,history,status,redraw,state,canvas,sim,flush,
   click:label=>{const b=children.find(x=>x.label===label);yes(b&&!b.disabled,label);return b.fn()},
   open:()=>sim.readPublicLibraryTable(),active:()=>title.textContent}
 }
 const done='已合上选读册，可在阅览桌重新翻阅。',generic='回到大学阅览室。';
 const cases=[
  ['real explicit button from a lawful free table replaces generic shared feedback once, with unchanged page closure',map=>{
   const p=fixture(map);p.open();eq(p.canvas.dataset.libraryReadingPage,'1','opening actual local physical table');
   p.click('下一页');eq(p.canvas.dataset.libraryReadingPage,'2','existing turn preserves reading until closure');
   p.click('合上选读册');eq(p.history,[],'native close event is asynchronous');
   eq(p.modal.open,false,'actual modal closes');eq(p.canvas.dataset.libraryReadingPage,undefined,'local display reset');
   p.flush();eq(p.history,[done],'one visible acknowledgement, no generic advert or duplicate');
   eq(p.redraw,['existing close cleanup','refresh'],'generic close mechanics still run');
   p.open();eq(p.canvas.dataset.libraryReadingPage,'1','existing clean reopen, no history saved');
  }],
  ['manual close captured at book but role changes before native event cannot announce current book confirmation',map=>{
   const p=fixture(map);p.open();p.click('合上选读册');p.state.scope='fixture-different-scope';p.flush();
   eq(p.history,[generic],'no stale confirmation after role change');
  }],
  ['leaving the actual eligible table drives the existing automatic close without new book confirmation',map=>{
   const p=fixture(map);p.open();p.state.atTable=false;p.sim.syntheticFrame(false);
   eq(p.canvas.dataset.libraryReadingPage,undefined,'same existing cleanup');p.flush();eq(p.history,[generic],'ordinary automatic fallback');
  }],
  ['original shared native return and a stale book callback leave later unrelated modal alone',map=>{
   const p=fixture(map);p.open();const previous=p.children.find(v=>v.label==='合上选读册').fn;
   p.modal.close();p.flush();eq(p.history,[generic],'native unrelated return remains original');
   p.modal.showModal();previous();p.flush();
   // On old source the stale detached callback still resets only a private
   // book state. It does not own this unrelated modal or write a visible note.
   eq(p.modal.open,true,'unrelated modal remains open');eq(p.history,[generic],'no late status from a detached reader control');
  }],
  ['unable to prove the original free reader prevents opening, and no new status pretends otherwise',map=>{
   const p=fixture(map,null,false);p.open();
   eq(p.modal.open,false,'original access may not be expanded');
   eq(p.history,['请走到阅览桌前再翻阅。'],'existing in-game context requirement intact');
  }]
 ];
 const report={};
 for(const [label,map] of [['original',old],['candidate',next]]){
  const results=[];for(const [title,probe] of cases){try{probe(map);results.push({title,passed:true})}catch(e){results.push({title,passed:false,error:e.message})}}
  report[label]={passed:results.filter(x=>x.passed).length,n:results.length,results}
 }
 return report
}

const manifest=JSON.parse(readFileSync(new URL('./r136-library-explicit-close-preflight.json',import.meta.url),'utf8'));
const path=process.env.XILE_EXACT_R136_WORKER;
if(!path)throw Error('Set XILE_EXACT_R136_WORKER to the verified extracted R136 module');
const raw=readFileSync(path,'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(raw),manifest.workerSha256);
const source=(path,expected)=>{
 const r=[...raw.matchAll(new RegExp('"'+path.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g'))];
 assert.equal(r.length,1,path);const s=gunzipSync(Buffer.from(r[0][1],'base64')).toString('utf8');assert.equal(sha(s),expected,path);return s;
};
const old=source(manifest.asset,manifest.beforeSha256);
const sources=Object.fromEntries(Object.entries(manifest.proofInputs).map(([p,h])=>[p,source(p,h)]));
const next=manifest.hunks.reduce((s,h)=>{assert.equal(s.split(h.before).length,2);return s.replace(h.before,h.after)},old);
assert.equal(sha(next),manifest.afterSha256);
test('the original explicit table close yields the correct local status without replacing other close actions',async t=>{
 const result=runReadOnlyTableCloseProof({old,next,hunks:manifest.hunks,reading:sources['/city2d-reading.js'],html:sources['/open-world.html']});
 assert.equal(result.original.passed,4);
 for(const item of result.candidate.results)await t.test(item.title,()=>assert.equal(item.passed,true,item.error));
});
test('whole exact source modules parse without live requests',()=>{
 new SourceTextModule(old);new SourceTextModule(next);new SourceTextModule(sources['/city2d-reading.js']);
});
