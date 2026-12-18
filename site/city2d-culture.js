export const genres=['短篇小说','诗歌','随笔','剧本','地方纪事'];

// Only text nodes and native control values ever contain player-authored text.
export function openCulture({menu,choices,body,modal,state,post,button,back}){
 const node=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt??''});
 function home(){
  const data=state()?.culture;
  if(!data)return back();
  menu('创作与阅读','私下写作，或用笔名把作品放到游戏内阅览架。');
  choices.append(button('写新作品',()=>editor()),button('返回场景行动',back));
  if(data.drafts.length)choices.append(node('h3','我的手稿'));
  for(const q of data.drafts)choices.append(button(q.title+' · 第 '+q.revision+' 版',()=>editor(q)));
  const saved=data.shelf.filter(q=>q.saved);
  if(saved.length){
   choices.append(node('h3','我的收藏'));
   for(const q of saved)choices.append(button('已收藏 · '+q.title,()=>read(q)));
  }
  choices.append(node('h3','游戏内阅览架'));
  if(!data.shelf.length)choices.append(node('p','暂时没有作品'));
  for(const q of data.shelf)choices.append(button(q.title+' · '+q.pen,()=>read(q)));
 }
 function read(q){
  menu(q.title,q.genre+' · '+q.pen+' · 第 '+q.revision+' 版');
  const excerpt=node('p',q.body);
  excerpt.style.whiteSpace='pre-wrap';excerpt.style.overflowWrap='anywhere';
  choices.append(excerpt,node('small',q.rights),node('p','收藏 · '+q.readers+' 位读者'));
  const mine=state()?.culture?.drafts.some(d=>d.edition?.number===q.number);
  if(!mine)choices.append(button(q.saved?'取消收藏':'收藏此版本',async e=>{
   const control=e.currentTarget;control.disabled=true;
   const result=await post({type:'culture',op:'bookmark',number:q.number,saved:!q.saved});
   if(!modal.open||!choices.contains(control))return;
   if(!result?.culture){body.textContent=result?.error??'收藏未保存';control.disabled=false;return}
   const latest=result.culture.shelf.find(x=>x.number===q.number);
   if(latest)read(latest);else home();
  }));
  choices.append(button('回到阅览架',home));
 }
 function editor(q){
  menu(q?'编辑手稿':'写新作品','修改只保存到手稿。更新阅览架需要另行确认。');
  const wrap=(title,input)=>{const label=node('label',title+' ');label.append(input);choices.append(label);return input};
  const title=wrap('标题',node('input')),pen=wrap('笔名',node('input'));
  const genre=wrap('体裁',node('select')),excerpt=wrap('正文',node('textarea'));
  title.value=q?.title??'';title.maxLength=48;pen.value=q?.pen??'';pen.maxLength=20;
  excerpt.value=q?.body??'';excerpt.maxLength=480;excerpt.rows=5;
  for(const name of genres){const option=node('option',name);option.value=name;genre.append(option)}
  genre.value=q?.genre??genres[0];
  let busy=false;
  const send=async(button,op,args,type='culture')=>{
   if(busy)return;
   busy=true;button.disabled=true;
   const res=await post({type,op,...args});
   if(!modal.open||!choices.contains(button))return;
   if(!res?.culture){body.textContent=res?.error??'没有保存，请稍后重试';busy=false;button.disabled=false;return}
   home();
  };
  choices.append(button('保存为私密手稿',e=>send(e.currentTarget,'save',{
   id:q?.id,revision:q?.revision,title:title.value,pen:pen.value,genre:genre.value,body:excerpt.value
  })));
  if(q){
   if(!q.edition||q.revision>q.edition.revision){
    const confirmation=wrap('我有权发布已保存的版本，并同意用笔名在游戏内公开',node('input'));confirmation.type='checkbox';
    const publish=button('发布已保存的版本',e=>{
     if(title.value!==q.title||pen.value!==q.pen||genre.value!==q.genre||excerpt.value!==q.body){
      body.textContent='有未保存修改，请先保存手稿再发布。';return
     }
     if(confirmation.checked)send(e.currentTarget,'publish',{id:q.id,revision:q.revision,confirm:'in-world-original'});
    });
    publish.disabled=true;confirmation.onchange=()=>{publish.disabled=!confirmation.checked};
    choices.append(publish)
   }
   const publishers=(state()?.associations?.groups??[]).filter(g=>g.manager&&g.form!=null&&g.industry===0&&
    !g.issues.some(i=>i.sourceEdition===q.edition?.number));
   if(q.edition?.active&&publishers.length){
    const publisher=wrap('重印这份公开版的出版社',node('select'));
    for(const g of publishers){const option=node('option',g.legalName);option.value=g.id;publisher.append(option)}
    const license=wrap('我同意发行这一版；已购读者在我撤下后仍能阅读',node('input'));license.type='checkbox';
    const licenseButton=button('授权印 6 份 · 法人支付 24 联邦币',e=>{
     if(license.checked)send(e.currentTarget,'reprint',{number:q.edition.number,group:Number(publisher.value),confirm:'license-book-run'},'association');
    });
    licenseButton.disabled=true;license.onchange=()=>{licenseButton.disabled=!license.checked};
    choices.append(licenseButton);
   }
   if(q.edition?.active){
    const already=(state()?.culture?.nightReadings??[]).filter(r=>r.number===q.edition.number&&r.mayWithdraw);
    const candidates=(state()?.projects??[]).filter(p=>p.kind==='library'&&(!p.finished||p.success)&&
      (p.finished?p.end+12:p.due)>state()?.tick&&!already.some(r=>r.project===p.id));
    if(candidates.length){
     const target=wrap('指定夜校公开阅读活动',node('select'));
     for(const p of candidates){
      const option=node('option',p.title+' · '+p.contact+' · 第 '+p.id+' 期');
      option.value=p.id;target.append(option)
     }
     choices.append(node('small','只授权这份已公开版；夜校志愿教师决定是否选入。不收费、不计课时。'),
      button('授权这期夜校阅读此版',e=>send(e.currentTarget,'offerReading',{
       project:Number(target.value),number:q.edition.number,confirm:'in-world-night-reading'
      })));
    }
    for(const r of already)choices.append(button('撤回第 '+r.project+' 期夜校阅读授权',e=>
     send(e.currentTarget,'withdrawReading',{project:r.project,number:r.number})));
   }
   if(q.edition?.active)choices.append(button('从阅览架撤下已发布版本',e=>
    send(e.currentTarget,'withdraw',{id:q.id,number:q.edition.number})));
  }
  choices.append(button('返回创作与阅读',home));
 }
 home();
}
