// No local copy of the reader's private notes, loans or identity is persisted.
const $=id=>document.getElementById(id),show=(id,v)=>$(id).hidden=!v;
const endpoint='/api/world/library-room',text=(id,v)=>$(id).textContent=v;
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
let state=null,selected='',page=1,pending=null,version=0,busy=false,draft=null,interrupted=null;
function notice(msg='',error=false){text('notice',msg);$('notice').classList.toggle('error',error)}
function node(kind,content,css=''){
 const tag=document.createElement(kind);tag.className=css;tag.textContent=content;return tag;
}
function lock(on){
 busy=on;$('main').setAttribute('aria-busy',String(on));
 for(const el of document.querySelectorAll('button,textarea')){
   if(on&&!el.disabled){el.dataset.busy='1';el.disabled=true}
   if(!on&&el.dataset.busy){delete el.dataset.busy;el.disabled=false}
 }
}
function forget(pause=false){
 const book=state?.books.find(x=>x.id===selected);
 interrupted=pause&&state?.reader&&book&&book.loan?.status==='active'?
    {reader:state.reader,id:selected,page,loanRev:book.loanRev,markRev:book.markRev,draft,pending}:null;
 version++;state=null;pending=null;draft=null;
 $('collection').replaceChildren();$('note').value='';$('removal').open=false;
 for(const k of ['card','text','title','genre','page','due','markInfo','stored','clock'])text(k,'');
 show('reader',false);show('actions',false);show('scene',true);notice('正在打开书架…');
 lock(false);
}
function card(b,i){
 const active=b.loan?.status==='active',tile=node('article','','tile'),top=node('div','','book');
 const spine=node('span','0'+(i+1),'spine '+b.id);spine.setAttribute('aria-hidden','true');
 const meta=node('div',''),title=node('h2',b.title);
 meta.append(node('p',b.genre+' · '+b.total+' 页'),title);top.append(spine,meta);
 const detail=active?'借阅中 · '+stamp(b.loan.endsAt)+' 到期':b.loan?.status==='expired'?'已到期归还':b.loan?'已归还':'在架 '+b.available+' / '+state.copies;
 const button=node('button',active?(b.mark?'接着读':'开始读'):'翻开');
 button.setAttribute('aria-label',button.textContent+'《'+b.title+'》');button.dataset.book=b.id;
 button.onclick=()=>{selected=b.id;page=active&&b.mark?b.mark.page:1;notice();render();$('title').focus();window.scrollTo(0,0)};
 tile.append(top,node('p',b.blurb),node('p',detail+(b.mark?' · 书签 '+b.mark.page+' 页':''),'state'),button);
 return tile;
}
function render(){
 const b=state.books.find(item=>item.id===selected);
 const loans=state.books.filter(x=>x.loan?.status==='active').length;
 show('actions',true);show('scene',!b);show('login',!state.reader);show('back',!!b);
 text('card',state.reader?'已借 '+loans+' / '+state.limit+' 本':b?'访客':'访客可读每本的第一页');
 text('clock','馆藏更新于 '+stamp(state.worldMs)+' · 街区时间 UTC+8');
 show('collection',!b);show('reader',!!b);$('collection').replaceChildren();
 if(!b){$('collection').replaceChildren(...state.books.map(card));return}
 const active=b.loan?.status==='active';
 page=Math.min(page,b.pages.length);
 text('title',b.title);text('genre',b.genre+(active?'':' · 试读'));
 text('page',page+' / '+b.total);text('text',b.pages[page-1]);
 $('prev').disabled=page<=1;$('next').disabled=page>=b.pages.length;
 show('prev',active);show('next',active);
 const available=b.available>0&&loans<state.limit;
 const status=b.loan?.status==='expired'?'借期已满，已自动归还。':b.loan?.status==='returned'?'已归还。':'';
 text('due',active?'到期：'+stamp(b.loan.endsAt)+'（街区时间）。到期自动归还。':
   status+'在架 '+b.available+' / '+state.copies+'。'+(!state.reader?'登录后可借阅、做笔记。':!b.available?'暂时借完了，稍后再来。':loans>=state.limit?'已借满两本，请先归还一本。':'借期 14 个游戏日。'));
 show('borrow',!!state.reader&&!active);$('borrow').disabled=!available;
 show('return',active);
 show('notes',active||!!b.mark);show('editor',active);show('save',active);
 show('stored',!!b.mark?.note);text('stored',b.mark?.note||'');
 show('resume',active&&!!b.mark&&page!==b.mark.page);
 show('removal',!!b.mark);$('removal').open=false;
 text('markInfo',b.mark?'已标记第 '+b.mark.page+' 页 · '+stamp(b.mark.savedAt)+(active?'。保存后替换旧书签。':'。可再借后续读。'):'每本书可在当前页留一条私人书签。');
 $('note').value=draft??b.mark?.note??'';
 text('save','保存到第 '+page+' 页');
}
function valid(r){
 return r?.ok===true&&(r.reader===null||/^[a-f0-9]{32}$/.test(r.reader))&&Number.isSafeInteger(r.worldMs)&&
   r.copies===2&&r.limit===2&&r.days===14&&Array.isArray(r.books)&&r.books.length===3&&
   r.books.every((b,i)=>b.id===['rain','lamp','ferry'][i]&&b.total===4&&Array.isArray(b.pages)&&
     b.pages.every(t=>typeof t==='string')&&b.pages.length===(b.loan?.status==='active'?4:1)&&
     Number.isInteger(b.available)&&b.available>=0&&b.available<=2&&
     (r.reader||(!b.loan&&!b.mark))&&(!b.mark||(typeof b.mark.note==='string'&&Number.isInteger(b.mark.page)&&b.mark.page>=1&&b.mark.page<=4)));
}
async function request(body){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);
 try{
  const res=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',signal:ctrl.signal,
   ...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  if(!res.headers.get('content-type')?.includes('application/json'))throw Error();
  const dto=await res.json();
  if(!res.ok||dto?.ok!==true)throw Object.assign(Error(),{status:res.status});
  return dto;
 }finally{clearTimeout(timer)}
}
async function reload(message='',error=false){
 const tick=++version;lock(true);
 try{
  const next=await request();if(tick!==version)return;
  if(!valid(next))throw Error();
  if(next.reader!==state?.reader){pending=null;draft=null;page=1}
  if(interrupted){
   const book=next.books.find(x=>x.id===interrupted.id);
   if(next.reader===interrupted.reader&&book?.loan?.status==='active'&&book.loanRev===interrupted.loanRev&&book.markRev===interrupted.markRev){
     page=interrupted.page;draft=interrupted.draft;pending=interrupted.pending;
   }
   interrupted=null;
  }
  state=next;lock(false);render();notice(message,error);
 }catch{if(tick===version){forget();notice('暂时打不开书架，请点「刷新」重试。',true)}}
}
async function act(action){
 if(busy||!state?.reader)return;
 const b=state.books.find(x=>x.id===selected);
 const payload={reader:state.reader,action,book:b.id,loanRev:b.loanRev,markRev:b.markRev,...action==='mark'?{page,note:$('note').value}:{}};
 const key=JSON.stringify(payload);
 if(pending?.key!==key)pending={key,requestId:crypto.randomUUID()};
 const tick=++version;lock(true);notice('正在办理…');
 try{
  const result=await request({...payload,requestId:pending.requestId});if(tick!==version)return;
  if(result.action!==action||result.book!==selected)throw Error();
  pending=null;draft=null;if(action==='return')page=1;
  await reload(({borrow:'借阅成功。',return:'已归还。',mark:'书签已保存。',erase:'书签和笔记已移除。'})[action]);
 }catch(e){
  if(tick!==version)return;
  if([401,403,409].includes(e.status)){
   forget();await reload(e.status===401?'请登录后再试。':'账户或借阅情况有变化，已刷新书架。',true);return;
  }
  lock(false);notice(e.status===429?'操作过于频繁，请稍后再试。':'未收到确认。可重试同一操作，或刷新查看结果。',true);
 }
}
$('note').oninput=()=>draft=$('note').value;
$('prev').onclick=()=>{if(page>1){page--;render();$('title').focus()}};
$('next').onclick=()=>{if(page<4){page++;render();$('title').focus()}};
$('resume').onclick=()=>{page=state.books.find(x=>x.id===selected).mark.page;render();$('title').focus()};
$('back').onclick=()=>{selected='';page=1;pending=null;draft=null;$('note').value='';text('stored','');notice();render();window.scrollTo(0,0)};
$('refresh').onclick=()=>{pending=null;draft=null;reload()};
for(const [id,action] of [['borrow','borrow'],['return','return'],['save','mark'],['erase','erase']])$(id).onclick=()=>act(action);
window.addEventListener('pagehide',()=>forget());
window.addEventListener('pageshow',e=>{if(e.persisted)reload()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)forget(true);else reload()});
reload();
