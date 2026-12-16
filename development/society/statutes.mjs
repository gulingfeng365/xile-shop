// Stable identifiers are used by simulation events, receipts and map actions.
export const statuteCatalog={
 redLight:{name:'机动车闯红灯',enabled:true,classification:'违法'},
 motorwayStop:{name:'高速车道违规停车',enabled:true,classification:'违法'},
 railSmoke:{name:'高铁车厢禁烟',enabled:true,classification:'违法'},
 theft:{name:'盗窃',enabled:true,classification:'违法'},
 discharge:{name:'公共区域开火',enabled:true,classification:'违法'},
 assault:{name:'持枪袭击',enabled:true,classification:'犯罪'},
 contraband:{name:'违禁品交易与制作',enabled:true,classification:'犯罪'},
 escape:{name:'越狱',enabled:true,classification:'犯罪'},
 discrimination:{name:'反歧视',enabled:false,classification:'违法'}
};
export function statute(s,id){
 const entry=Object.hasOwn(statuteCatalog,id)&&statuteCatalog[id];
 if(!entry)return;
 return {...entry,...s.statutes?.[id],id};
}
export function codeView(s,p){
 return {revision:s.lawRevision||0,canEnact:canEnact(s,p),statutes:Object.keys(statuteCatalog).map(id=>statute(s,id))};
}
function canEnact(s,p){
 const office=s.firms[p.firm];
 return office?.sector===0&&!office.publicOffice&&p.role===4&&!p.suspended&&office.owner==null;
}
export function enact(s,p,a,check,log){
 check(canEnact(s,p),'需要在任市长身份');
 check(typeof a.enabled==='boolean'&&statute(s,a.statute),'请指定现有条文及启用状态');
 check(a.revision===(s.lawRevision||0),'法典已更新，请刷新后再提交');
 const current=statute(s,a.statute);
 if(current.enabled===a.enabled)return current.name+'条文状态未变';
 s.lawRevision=(s.lawRevision||0)+1;
 (s.statutes??={})[current.id]={enabled:a.enabled,revision:s.lawRevision,at:s.now};
 const summary='法典第 '+s.lawRevision+' 版 · '+current.name+(a.enabled?'条文生效':'条文废止');
 log(s,summary);
 return summary;
}
export function observeCase(s,actor,spot,id,detail){
 if(!spot)return;
 const events=s.legalEvents=(s.legalEvents||[]).filter(e=>e.until>s.now).slice(-95);
 const number=s.legalNumber=(s.legalNumber||0)+1;
 events.push({number,actor,law:id,enabled:statute(s,id)?.enabled===true,revision:s.lawRevision||0,
  room:spot.room,x:spot.x,y:spot.y,alias:spot.alias,detail,until:s.now+4500000});
 return number;
}
export function publicCases(s){
 return (s.legalEvents||[]).filter(e=>e.until>s.now).map(({actor,...e})=>e);
}
