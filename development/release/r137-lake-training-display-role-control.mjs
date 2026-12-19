// Read a saved JSON result of the read-only .cloud-check.js. No browser, write or production data.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const extracted=JSON.parse(await readFile(process.argv[2],'utf8'));
const pinned=JSON.parse(await readFile(new URL('./r137-lake-training-display-proof.json',import.meta.url),'utf8'));

function lakeCrossRole(s){
 const ok=(yes,about)=>{if(!yes)throw Error(about)};
 const cssMasksLake=s.blockCss.includes('.world>:not(#world63Loading)')&&s.blockCss.includes('visibility:hidden');
 const cssMasksToast=s.blockCss.includes('#play')&&s.blockCss.includes('visibility:hidden');
 ok(cssMasksLake&&cssMasksToast,'original common loading CSS must suppress both descendants');
 const {streetReentryStatus,visualReturnMemory}=new Function(s.memory.replace(/^export /gm,'')+'\nreturn {streetReentryStatus,visualReturnMemory}')();
 const A={readOnly:true,visualReturnScope:'a'.repeat(64),me:{cid:'synthetic-A',sceneCondition:{swimTrained:true}}};
 const B={readOnly:true,visualReturnScope:'b'.repeat(64),me:{cid:'synthetic-B',sceneCondition:{swimTrained:false}}};
 function scene(lakeSource){
  const society=new Function(
   'const world63OwnerPlay=true;let data=null,visualReturnScope=null,officialFarm=null,pedestrianReadIdentity=null,sessionRejected=false,pedestrianReadStatus="pending";\n'+
   'const apply=(result,command)=>{\n'+s.proof+s.scopeLine+'\ndata=result;};'+
   '\nreturn {apply,'+s.access+'tradeSnapshot:()=>data,visualReturnScope:()=>visualReturnScope,sceneClockReady:()=>true,visualReturnPending:()=>false,roadClockPaused:()=>false};'
  )();
  const locked=visualReturnMemory({storage:()=>({getItem:()=>null}),walkable:()=>true});
  const attrs=new Set(),name={world63Lake:{hidden:true},world63LakeStatus:{textContent:''},world63LakeAssist:{addEventListener(){}},
   world63LoadingText:{textContent:'',dataset:{}},world63Loading:{removeAttribute(){}}};
  const doc={hidden:false,body:{setAttribute:k=>attrs.add(k),hasAttribute:k=>attrs.has(k)}};
  const canvas={dataset:{},parentElement:{setAttribute(){}}};let records=0,toast='已有本角色提示';
  const entry=new Function('env',
   'const {society,canvas,benchPosture,world,world63OwnerPlay,document,streetReentryStatus,visualReturn,$,tell}=env;'+
   'const stableStreetView=()=>true,clearInput=()=>{},queueMainFrame=()=>{},paused=()=>false;'+
   'let mapEntryPainted=true,last=0,visualScope=null,lastSafeStreet=null,path=[],nav="",libraryReaderPage=null;const t=50,mapEntryStarted=0;'+
   s.resume+lakeSource+
   '\nreturn ()=>{'+s.lock+'\nshowLakeStatus({kind:"deep"});return true;};'
  )({society,canvas,benchPosture:{stand(){}},world:{},world63OwnerPlay:true,document:doc,streetReentryStatus,visualReturn:locked,
    $:x=>name[x],tell:x=>{toast=x;records++}});
  return {apply:x=>society.apply(x),tick(){const drawn=entry()===true,gated=attrs.has('data-world63-map-loading');
   return {drawn,gated,visible:!name.world63Lake.hidden&&!(gated&&cssMasksLake),
    oldToastVisible:!(gated&&cssMasksToast),label:name.world63LakeStatus.textContent,reload:name.world63LoadingText.textContent.includes('角色已变更'),records,toast}
  }};
 }
 const old=scene(s.oldLake),candidate=scene(s.newLake);
 const results=[];
 for(const [v,subject] of [['official',old],['candidate',candidate]]){
  subject.apply(A);const inA=subject.tick();subject.apply(B);const switched=subject.tick();
  ok(inA.visible&&inA.label.includes('已具备'),'initial legitimate A HUD '+v);
  ok(switched.gated&&switched.reload&&!switched.drawn&&!switched.visible&&!switched.oldToastVisible,'different proved B legacy UI visible '+v);
  results.push({v,confirmedA:inA.visible,changedBMapAndOldToastHidden:!switched.visible&&!switched.oldToastVisible,reload:switched.reload});
 }
 const b=scene(s.newLake);b.apply(B);const newB=b.tick();
 ok(newB.visible&&newB.label.includes('未确认')&&!newB.gated,'fresh B regained A certificate');
 results.push({v:'candidate fresh B document',showsUnknown:newB.visible&&newB.label.includes('未确认')});
 return results;
}
assert.equal(extracted.archive,pinned.exact.archive);
assert.equal(extracted.candidate,pinned.exact.candidate);
assert.deepEqual(lakeCrossRole(extracted.snippets),pinned.roleControl);
console.log(pinned.roleControl);
