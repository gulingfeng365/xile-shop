// Fictional, isolated training cases. No identity, clock or money authority.
export const cases=[
 {place:'银杏路书亭',old:'A1',photo:'C2',survey:'C2',actual:'C2',file:'YX-024',issuer:'街区测绘室',publicMap:true},
 {place:'南湾轮渡站',old:'C4',photo:'C4',survey:'B3',actual:'B3',file:'NW-108',issuer:'渡口管理处',publicMap:false},
 {place:'石桥邮局',old:'D2',photo:'B2',survey:'B2',actual:'B2',file:'SQ-091',issuer:'邮政建设科',publicMap:false},
 {place:'东湖花市',old:'B1',photo:'D3',survey:'A4',actual:'D3',file:'DH-043',issuer:'花市事务处',publicMap:true}
];
export const grid=Array.from({length:16},(_,i)=>'ABCD'[i%4]+(1+Math.floor(i/4)));
export const categories=['建设图件','口述史','活动影像'];
export const mapCode='17-1021.00',archiveCode='25-4011.00';
export function newCase(index=0){
 if(!Number.isInteger(index)||index<0||index>=cases.length)throw Error('任务编号无效');
 return {index,selected:[],field:false,pin:null,map:null,record:null,provenance:null,classification:null,access:null,copy:null,entry:null,served:null,completed:[],log:[],notice:''};
}
export function sources(state){
 const c=cases[state.index];
 return [{key:'old',text:'旧版底图 · 改造前',pin:c.old,current:false},
  {key:'photo',text:'本期航片判读',pin:c.photo,current:true},
  {key:'survey',text:'本期施工记录',pin:c.survey,current:true},
  ...(state.field?[{key:'field',text:'现场复核 · 入口',pin:c.actual,current:true}]:[])];
}
export function documentFor(s){
 const c=cases[s.index];
 return s.record==='revised'&&s.map ?
  {title:c.place+'修订图',mark:c.file,origin:c.issuer,kind:'建设图件',rights:c.publicMap?'原图可查阅':'仅准提供摘录',content:'新入口位于 '+s.map.cell}:
  {title:c.place+'改造前影像',mark:c.file+'-P',origin:'市摄影社',kind:'活动影像',rights:c.publicMap?'仅准提供摘录':'原图可查阅',content:'改造前的位置为 '+c.old};
}
export function step(prev,action){
 if(!action||typeof action.type!=='string')throw Error('无效操作');
 const {type,value}=action,c=cases[prev.index],s={...prev,notice:''};
 const issue=message=>({...prev,notice:message});
 const ok=(message,task=type)=>({...s,notice:message,log:[...prev.log,{task,message}].slice(-32)});
 if(['compare','resurvey','plot','verify'].includes(type)&&s.map)return issue('图件已交存，不能重复提交。');
 if(['provenance','classify','access','extract','catalogue','serve'].includes(type)&&!s.record)return issue('请先接收一份材料。');
 const d=documentFor(s);
 if(s.entry&&['provenance','classify','access','extract','catalogue'].includes(type))return issue('编目已完成，不能覆盖原有条目。');
 switch(type){
  case 'compare':
   if(!sources(s).some(r=>r.key===value))return issue('没有该项资料。');
   s.selected=s.selected.includes(value)?s.selected.filter(v=>v!==value):[...s.selected,value];
   return ok('已选用 '+s.selected.length+' 份资料。');
  case 'resurvey':
   if(s.field)return issue('已有现场记录。');
   s.field=true;s.selected=[...s.selected,'field'];
   return ok('确认入口位于 '+c.actual+'，复核单已加入资料。');
  case 'plot':
   if(!grid.includes(value))return issue('坐标超出图幅。');
   s.pin=value;return ok('已将新入口标在 '+value+'。');
  case 'verify':{
   if(!s.pin)return issue('请先在图上标注新入口。');
   const evidence=sources(s).filter(r=>r.current&&s.selected.includes(r.key));
   if(evidence.length<2)return issue('还需要至少两份本期资料。旧版底图不能独立证明现址。');
   if(evidence.some(r=>r.pin!==s.pin))return issue('所选资料与标注不一致。可去现场复核，再撤下有误的资料。');
   if(s.pin!==c.actual)return issue('验收发现位置不符，先到现场复核。');
   s.map={file:c.file,cell:s.pin,proof:evidence.map(r=>r.key)};
   return ok('修订图 '+c.file+' 已入档案室待办。');
  }
  case 'shelve':
   if(!s.served)return issue('查档还未办结。');
   return {...s,completed:[...s.completed,{kind:s.record,answer:s.served.answer,entry:s.entry}],record:null,provenance:null,classification:null,access:null,copy:null,entry:null,served:null,notice:'卷宗已归架。'};
  case 'receive':
   if(s.completed.some(row=>row.kind===value))return issue('这份材料已经归架。');
   if(s.record)return issue('本卷已接收。');
   if(!['revised','photo'].includes(value)||(value==='revised'&&!s.map))return issue('还没有相应图件。');
   s.record=value;return ok('已接收材料，请核对来源。','receive');
  case 'provenance':
   if(value!==d.origin)return issue('材料上的移交印章与所选单位不符。');
   s.provenance=value;return ok('移交单位核验通过。');
  case 'classify':
   if(!s.provenance)return issue('先核对移交印章。');
   if(value!==d.kind)return issue('类别不符，请按材料形式归档。');
   s.classification=value;return ok('已按「'+value+'」归类。');
  case 'access':
   if(!s.classification)return issue('先确认馆藏分类。');
   if(value!==d.rights)return issue('权限与移交协议不符，不予放行。');
   s.access=value;return ok('已登记查阅范围：'+value+'。');
  case 'extract':
   if(s.access!=='仅准提供摘录')return issue('当前卷宗无需制作受限摘录。');
   if(value!=='summary')return issue('摘录不得附原件或内部交接备注。');
   s.copy=d.content;return ok('已制作可查阅的文字摘录。');
  case 'catalogue':
   if(!s.access||!s.classification||!s.provenance)return issue('来源、分类、授权必须齐全。');
   if(s.access==='仅准提供摘录'&&!s.copy)return issue('先制作合规摘录。');
   s.entry={key:d.mark,origin:s.provenance,title:d.title,type:s.classification,access:s.access};
   return ok('编目完成。读者要核实地点，请按授权提供资料。');
  case 'serve':
   if(!s.entry)return issue('请先完成编目。');
   if(s.served)return issue('本次查档已办结。');
   if((s.access==='仅准提供摘录'?'summary':'original')!==value)return issue('查阅材料与本卷授权不一致。');
   s.served={callNumber:s.entry.key,medium:value,answer:s.copy||d.content};
   return ok('查档办结：'+s.served.answer+'。');
  default:throw Error('未知操作');
 }
}
