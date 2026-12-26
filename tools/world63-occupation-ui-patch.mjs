// Pure, fail-closed source transform for the occupation directory.
// Never take raw Git as a replacement for a transformed production bundle.
const importRx=/^import \{totals,registryPanel\} from '\.\/city2d-employment\.js([^'\n]*)';$/m;
const bindAnchor=" const citySelect=dialog.querySelector('select'),tabs=dialog.querySelector('nav');";
const drawAnchor='  body.replaceChildren();body.classList.remove("associationPage");';
const cityAnchor="    button(box,'查看本市招聘',()=>show(1))";
const jobsAnchor='  if(tab===1&&towns.length>3)registryPanel(body,city,data,async(key,number)=>{';
const sessionAnchor='journal?.reset();data=null;officialFarm=null;visualReturnScope=null;npcAgeOrigin=null;';
const syncAnchor="   if(!command&&result.me&&typeof result.visualReturnScope==='string')sessionRejected=false;";
const ownerRejectAnchor='    sessionRejected=true;observePersonalScope(null);showCommunications(false)';
const failureAnchor='    body.querySelector(\'[data-court-review]\')?.remove();';
const binder=`
 let occupationPacket=null, occupationOpenKey=null, loadOccupation=null;
 dialog.addEventListener('close',()=>{occupationOpenKey=null});
 const occupationHeaders={'X-Xile-Map-Mode':'national-63'};
 function appendOccupation(host,recruitment,focus){
  const selectedCity=city, selectedSector=sector, currentFirm=recruitment?data?.firms?.[firm]:null;
  const viewKey=JSON.stringify([recruitment,selectedCity,recruitment?selectedSector:null,currentFirm?.name??null]);
  const group=el(host,'details');group.dataset.occupationDirectory=viewKey;
  group.open=occupationOpenKey===viewKey;
  const summary=el(group,'summary','全职业与用工统计');summary.style.minHeight='2.75rem';
  const content=el(group,'div');
  let opened=false;
  const open=()=>{
   if(opened)return;
   opened=true;
   content.textContent='正在加载职业目录…';
   loadOccupation??=import('./city2d-occupation-panel.js?v=world63-pop-ui-v1')
    .then(m=>({mount:m.createOccupationDirectory(),buildModel:m.cityOccupationModel}))
    .catch(error=>{loadOccupation=null;throw error});
   loadOccupation.then(({mount,buildModel})=>{
    if(!group.isConnected||!group.open){opened=false;return}
    content.replaceChildren();
    const controls=mount(content,{
     city:selectedCity,cityName:towns[selectedCity],sector:selectedSector,context:recruitment?'recruitment':'city',
     industries,officialOnly:world63OwnerPlay||world63ReadOnly,readout:occupationPacket,
     model:buildModel(byCity[selectedCity],r=>scaleOf(r,data?.labour)),
     firmName:currentFirm?.city===selectedCity?currentFirm.name:null,
     openRecruitment:recruitment?null:k=>{
      if(city!==selectedCity||!group.isConnected)return;
      const i=data?.firms?.findIndex(f=>f.city===selectedCity&&f.sector===k)??-1;
      if(i<0)return;
      at(data.firms[i]);show(1);
     }
    });
    if(focus?.key===viewKey&&dialog.open&&document.activeElement===document.body){
     const target=focus.tag==='INPUT'?controls.input:controls.select;
     target?.focus({preventScroll:true});
    }
    if((world63OwnerPlay||world63ReadOnly)&&!sessionRejected&&dialog.open){
     const url=endpoint+'?feed=occupation&city='+encodeURIComponent(selectedCity);
     fetch(url,{credentials:'same-origin',cache:'no-store',headers:occupationHeaders})
      .then(r=>r.ok?r.json():null).catch(()=>null)
      .then(reply=>{
       if(!group.isConnected||!group.open||!dialog.open||selectedCity!==city||sessionRejected)return;
       const packet=reply?.occupationReadout;
       const current=packet?.city===selectedCity&&packet.scope==='official'?packet:null;
       occupationPacket=current;
       controls.updateSnapshot(current);
      });
    }
   }).catch(()=>{
    if(group.isConnected)content.textContent='职业目录暂时无法读取；现有招聘仍可使用。';
    opened=false;
   });
  };
  group.ontoggle=()=>{
   if(!group.isConnected)return;
   if(group.open){occupationOpenKey=viewKey;open()}
   else if(occupationOpenKey===viewKey){occupationOpenKey=null}
  };
  if(group.open)open();
 }`;
function once(source,oldStr,newStr){
 if(source.split(oldStr).length!==2)throw Error('missing or repeated occupation patch anchor: '+oldStr.slice(0,100));
 return source.replace(oldStr,()=>newStr);
}
export function patchOccupationSociety(source){
 if((source.match(new RegExp(importRx.source,'gm'))??[]).length!==1)throw Error('occupation import anchor mismatch');
 const originalRoutes=source.match(/^const endpoint=.*$/gm)??[];
 const headers=source.split('\n').filter(x=>x.includes('X-Xile-Map-Mode'));
 const capture="  const occupationFocus=document.activeElement?.closest?.('[data-occupation-directory]');\n  const previousOccupationFocus=occupationFocus&&['INPUT','SELECT'].includes(document.activeElement.tagName)?{key:occupationFocus.dataset.occupationDirectory,tag:document.activeElement.tagName}:null;";
 let out=source.replace(importRx,(_,suffix)=>"import {totals,registryPanel,byCity,scaleOf} from './city2d-employment.js"+suffix+"';");
 out=once(out,bindAnchor,bindAnchor+binder);
 out=once(out,drawAnchor,capture+'\n'+drawAnchor);
 out=once(out,"summary.workers.toLocaleString()+' 人 · 岗位 '","summary.workers.toLocaleString()+' 人（模型） · 模型岗位 '");
 out=once(out,cityAnchor,cityAnchor+";\n    appendOccupation(box,false,previousOccupationFocus)");
 out=once(out,jobsAnchor,"  if(tab===1&&towns.length>3)appendOccupation(body,true,previousOccupationFocus);\n"+jobsAnchor);
 out=once(out,sessionAnchor,sessionAnchor+'occupationPacket=null;');
 out=once(out,ownerRejectAnchor,ownerRejectAnchor+";occupationPacket=null;\n    if(dialog.open&&body.querySelector('[data-occupation-directory]')){const y=body.scrollTop;render();body.scrollTop=y}");
 out=once(out,syncAnchor,syncAnchor+'\n   if(!command&&result.occupationReadout)occupationPacket=result.occupationReadout;');
 out=once(out,failureAnchor,failureAnchor+"\n    if(occupationPacket){\n     occupationPacket=null;\n     if(dialog.open&&body.querySelector('[data-occupation-directory]')){const y=body.scrollTop;render();body.scrollTop=y}\n    }");
 if(JSON.stringify(out.match(/^const endpoint=.*$/gm)??[])!==JSON.stringify(originalRoutes)||JSON.stringify(out.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')&&!x.includes('const occupationHeaders=')))!==JSON.stringify(headers))
  throw Error('sphere endpoint or map header changed');
 return out;
}
export function patchOccupationEmployment(source){
 return once(once(once(source,
 "units+' 家单位 · '+workers+' 名在岗 · '+(slots-workers)+' 个空缺'",
 "units+' 家模型单位 · '+workers+' 人模型就业 · '+(slots-workers)+' 个模型空缺'"),
 "unit.staff+' 人在岗 · 编制 '+unit.slots+' 人'",
 "unit.staff+' 人模型就业 · 模型岗位 '+unit.slots+' 个'"),"'本期满员'","'模型显示满额'");
}
